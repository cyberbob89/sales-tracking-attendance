import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { 
  Gift, 
  Wallet, 
  Receipt, 
  Plus, 
  Check, 
  X, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Search, 
  Upload, 
  Paperclip, 
  Eye, 
  ThumbsUp, 
  ThumbsDown, 
  FileText, 
  Trash2, 
  Loader2, 
  DollarSign, 
  ShieldCheck, 
  Info,
  Calendar,
  Award
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { formatNominalInput, parseNominalInput } from '../../../lib/formatters';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import { resolveHierarchyApprover, createNotification } from '../../notifications/services/approval';

export interface BenefitType {
  id: string;
  code: string;
  name: string;
  description: string | null;
  max_amount: number;
  period_type: 'monthly' | 'yearly' | 'per_claim' | 'once';
  allowed_roles: string[];
  is_active: boolean;
  min_tenure_years?: number;
  max_claims_per_user?: number;
  is_recurring_tenure?: boolean;
}

export interface ReimbursementClaim {
  id: string;
  user_id: string;
  benefit_type_id: string;
  claim_date: string;
  amount: number;
  description: string;
  receipt_url: string | null;
  status: 'pending' | 'approved' | 'rejected';
  designated_approver_id: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  user?: {
    full_name: string;
    email: string;
    role: string;
  };
  benefit_type?: BenefitType;
  approver?: {
    full_name: string;
    role: string;
  };
  designated_approver?: {
    full_name: string;
    role: string;
  };
}

interface BenefitManagementProps {
  activeTab?: 'my_claims' | 'inbox' | 'catalog';
  onTabChange?: (tab: 'my_claims' | 'inbox' | 'catalog') => void;
}

export const BenefitManagement: React.FC<BenefitManagementProps> = ({
  activeTab: propTab,
  onTabChange
}) => {
  const { user } = useAuthStore();
  const { hasMenuAccess } = useRbacStore();
  const isApproverRole = user?.role === 'super_admin' || user?.role === 'admin' || user?.role === 'team_leader';

  const canClaims = hasMenuAccess(user?.role, 'benefit_claims');
  const canInbox = hasMenuAccess(user?.role, 'benefit_inbox') && isApproverRole;
  const canCatalog = hasMenuAccess(user?.role, 'benefit_catalog');

  const defaultTab: 'my_claims' | 'inbox' | 'catalog' = canClaims ? 'my_claims' : (canInbox ? 'inbox' : 'catalog');
  const [internalTab, setInternalTab] = useState<'my_claims' | 'inbox' | 'catalog'>(defaultTab);

  const activeTab = useMemo(() => {
    const candidate = propTab || internalTab;
    if (candidate === 'my_claims' && canClaims) return 'my_claims';
    if (candidate === 'inbox' && canInbox) return 'inbox';
    if (candidate === 'catalog' && canCatalog) return 'catalog';
    return defaultTab;
  }, [propTab, internalTab, canClaims, canInbox, canCatalog, defaultTab]);

  const setActiveTab = (tab: 'my_claims' | 'inbox' | 'catalog') => {
    setInternalTab(tab);
    if (onTabChange) onTabChange(tab);
  };
  const [benefitTypes, setBenefitTypes] = useState<BenefitType[]>([]);
  const [claims, setClaims] = useState<ReimbursementClaim[]>([]);
  const [teamMemberIds, setTeamMemberIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Claim Submission Modal States
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedBenefitId, setSelectedBenefitId] = useState('');
  const [claimDate, setClaimDate] = useState(new Date().toISOString().split('T')[0]);
  const [amount, setAmount] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [receiptFileSize, setReceiptFileSize] = useState('');
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reject Modal State
  const [rejectingItem, setRejectingItem] = useState<ReimbursementClaim | null>(null);
  const [rejectionNotes, setRejectionNotes] = useState('');
  const [isEvaluating, setIsEvaluating] = useState(false);

  // Receipt Preview Modal
  const [previewModalUrl, setPreviewModalUrl] = useState<string | null>(null);

  const triggerSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 3500);
  };

  // Check if an item is within the current user's approver scope (regardless of pending/approved/rejected status)
  const isItemInApproverScope = useCallback((item: ReimbursementClaim) => {
    if (!user) return false;
    if (item.user_id === user.id) return false; // Cannot approve own claim
    if (user.role === 'super_admin' || user.role === 'admin') return true;
    if (user.role === 'team_leader') {
      return item.designated_approver_id === user.id || teamMemberIds.includes(item.user_id) || item.approved_by === user.id;
    }
    return false;
  }, [user, teamMemberIds]);

  // Check if current user can take action (approve/reject) on a given claim (must be pending)
  const canUserApprove = useCallback((item: ReimbursementClaim) => {
    if (!user || item.status !== 'pending') return false;
    return isItemInApproverScope(item);
  }, [user, isItemInApproverScope]);

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);

      // 1. If Team Leader, fetch subordinate sales user IDs
      if (user?.role === 'team_leader' && user.id) {
        const { data: teamsData } = await supabase
          .from('teams')
          .select('id, team_members(user_id)')
          .eq('leader_id', user.id)
          .eq('is_active', true);

        const memberIds: string[] = [];
        (teamsData || []).forEach((t: any) => {
          (t.team_members || []).forEach((m: any) => {
            if (m.user_id) memberIds.push(m.user_id);
          });
        });
        setTeamMemberIds(memberIds);
      }

      // 2. Fetch Benefit Types
      const { data: bTypes, error: bErr } = await supabase
        .from('benefit_types')
        .select('*')
        .order('created_at', { ascending: true });

      if (bErr) throw bErr;
      setBenefitTypes((bTypes || []) as BenefitType[]);

      // 3. Fetch Reimbursements with relations
      const { data: claimsData, error: cErr } = await supabase
        .from('reimbursements')
        .select(`
          *,
          user:profiles!reimbursements_user_id_fkey(full_name, email, role),
          benefit_type:benefit_types!reimbursements_benefit_type_id_fkey(*),
          approver:profiles!reimbursements_approved_by_fkey(full_name, role),
          designated_approver:profiles!reimbursements_designated_approver_id_fkey(full_name, role)
        `)
        .order('created_at', { ascending: false });

      if (cErr) throw cErr;
      setClaims((claimsData || []) as ReimbursementClaim[]);
    } catch (err: any) {
      console.error('Error loading benefit data:', err);
      setErrorMessage(err.message || 'Gagal memuat data benefit & reimbursement');
    } finally {
      setIsLoading(false);
    }
  }, [user?.role, user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Benefits eligible for current user role
  const eligibleBenefits = useMemo(() => {
    if (!user?.role) return [];
    return benefitTypes.filter((b) => b.is_active && b.allowed_roles.includes(user.role));
  }, [benefitTypes, user?.role]);

  // File Upload Handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 8 * 1024 * 1024) {
      setErrorMessage('Ukuran file maksimal adalah 8 MB.');
      return;
    }

    const sizeFormatted = file.size > 1024 * 1024 
      ? `${(file.size / (1024 * 1024)).toFixed(1)} MB` 
      : `${Math.round(file.size / 1024)} KB`;

    setReceiptFileName(file.name);
    setReceiptFileSize(sizeFormatted);

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setReceiptUrl(base64);
      setReceiptPreview(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleClearFile = () => {
    setReceiptUrl('');
    setReceiptFileName('');
    setReceiptFileSize('');
    setReceiptPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleOpenSubmitModal = () => {
    if (eligibleBenefits.length > 0) {
      setSelectedBenefitId(eligibleBenefits[0].id);
    }
    setClaimDate(new Date().toISOString().split('T')[0]);
    setAmount(100000);
    setDescription('');
    handleClearFile();
    setIsSubmitModalOpen(true);
  };

  // Submit Reimbursement Claim
  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBenefitId || !user) {
      setErrorMessage('Pilih jenis benefit terlebih dahulu.');
      return;
    }
    if (amount <= 0) {
      setErrorMessage('Nominal klaim reimbursement harus lebih dari Rp 0.');
      return;
    }
    if (!description.trim()) {
      setErrorMessage('Keterangan pengeluaran reimbursement wajib diisi.');
      return;
    }

    // Validasi syarat masa kerja minimal jika benefit mensyaratkan (misal: Program Umroh 7 Tahun)
    const selectedBenefit = benefitTypes.find(b => b.id === selectedBenefitId);
    if (!selectedBenefit) {
      setErrorMessage('Silakan pilih jenis benefit yang valid.');
      return;
    }

    if (selectedBenefit.min_tenure_years && selectedBenefit.min_tenure_years > 0) {
      const joinStr = user.joined_at || user.created_at;
      if (joinStr) {
        const joinDate = new Date(joinStr);
        const now = new Date();
        const diffMs = now.getTime() - joinDate.getTime();
        const tenureYears = diffMs / (1000 * 60 * 60 * 24 * 365.25);
        if (tenureYears < selectedBenefit.min_tenure_years) {
          const years = Math.floor(tenureYears);
          const months = Math.floor((tenureYears - years) * 12);
          setErrorMessage(`Pengajuan ${selectedBenefit.name} memerlukan masa kerja minimal ${selectedBenefit.min_tenure_years} tahun. Masa kerja Anda saat ini baru ${years} tahun ${months} bulan.`);
          return;
        }
      }
    }

    // Validasi pembatasan kuota dinamis & siklus kelipatan masa kerja
    const maxClaims = selectedBenefit?.max_claims_per_user ?? (selectedBenefit?.period_type === 'once' ? 1 : 0);
    const isRecurring = !!selectedBenefit?.is_recurring_tenure;
    const minTenure = selectedBenefit?.min_tenure_years || 0;

    if (maxClaims > 0 || isRecurring || selectedBenefit?.period_type === 'once' || selectedBenefit?.code === 'UMR-01') {
      const { data: existingClaims } = await supabase
        .from('reimbursements')
        .select('id, status, claim_date')
        .eq('user_id', user.id)
        .eq('benefit_type_id', selectedBenefit.id)
        .neq('status', 'rejected');

      const claimCount = existingClaims ? existingClaims.length : 0;

      // Hitung kuota yang diperoleh berdasarkan masa kerja jika isRecurring
      let allowedQuota = maxClaims > 0 ? maxClaims : 1;
      let nextCycleTenureYears = minTenure;

      if (isRecurring && minTenure > 0) {
        let tenureYears = 0;
        const rawJoin = user.joined_at || user.created_at;
        if (rawJoin) {
          const joinTime = new Date(rawJoin).getTime();
          tenureYears = Math.max(0, (Date.now() - joinTime) / (1000 * 60 * 60 * 24 * 365.25));
        }
        const cyclesEarned = Math.floor(tenureYears / minTenure);
        allowedQuota = maxClaims > 0 ? Math.min(cyclesEarned, maxClaims) : cyclesEarned;
        nextCycleTenureYears = (claimCount + 1) * minTenure;
      }

      if (claimCount >= allowedQuota) {
        if (isRecurring && minTenure > 0) {
          setErrorMessage(
            `Benefit "${selectedBenefit.name}" memiliki siklus perulangan setiap kelipatan ${minTenure} tahun. Anda telah mengajukan ${claimCount} kali. Kuota berikutnya akan terbuka setelah masa kerja mencapai ${nextCycleTenureYears} tahun.`
          );
        } else {
          setErrorMessage(
            `Benefit "${selectedBenefit.name}" dibatasi maksimal ${allowedQuota} kali per karyawan. Anda sudah mengajukan ${claimCount} kali (Status: Tercatat aktif / disetujui).`
          );
        }
        return;
      }
    }

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      // 1. Resolve hierarchical approver (Sales -> TL, TL -> Admin)
      const targetApprover = await resolveHierarchyApprover(user.id, user.role);

      // 2. Insert into reimbursements table
      const { data: newClaim, error: insertErr } = await supabase
        .from('reimbursements')
        .insert({
          user_id: user.id,
          benefit_type_id: selectedBenefitId,
          claim_date: claimDate,
          amount: Number(amount),
          description: description.trim(),
          receipt_url: receiptUrl.trim() || null,
          status: 'pending',
          designated_approver_id: targetApprover.approverId || null,
        })
        .select(`*, benefit_type:benefit_types(*)`)
        .single();

      if (insertErr) throw insertErr;

      // 3. Send Notification to Approver
      if (targetApprover.approverId) {
        const benefitName = newClaim?.benefit_type?.name || 'Reimbursement';
        await createNotification({
          userId: targetApprover.approverId,
          title: 'Pengajuan Reimbursement Baru 💳',
          message: `${user.full_name} (${user.role.toUpperCase()}) mengajukan klaim ${benefitName} sebesar ${formatIDR(amount)}. Menunggu persetujuan Anda.`,
          type: 'reimbursement_request',
          referenceId: newClaim?.id,
        });
      }

      triggerSuccess(`Klaim reimbursement sebesar ${formatIDR(amount)} berhasil diajukan dan diteruskan ke ${targetApprover.approverName} (${targetApprover.approverRole.toUpperCase()}).`);
      setIsSubmitModalOpen(false);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal mengajukan reimbursement');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Approve Claim
  const handleApproveClaim = async (item: ReimbursementClaim) => {
    if (!window.confirm(`Setujui pengajuan reimbursement ${item.user?.full_name || 'Karyawan'} sebesar ${formatIDR(item.amount)}?`)) return;

    try {
      setIsEvaluating(true);
      const { error } = await supabase
        .from('reimbursements')
        .update({
          status: 'approved',
          approved_by: user?.id || null,
          approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', item.id);

      if (error) throw error;

      // Send Notification to Employee
      await createNotification({
        userId: item.user_id,
        title: 'Reimbursement Disetujui ✅',
        message: `Klaim reimbursement Anda sebesar ${formatIDR(item.amount)} (${item.benefit_type?.name || 'Benefit'}) telah disetujui oleh ${user?.full_name}.`,
        type: 'reimbursement_approved',
        referenceId: item.id,
      });

      triggerSuccess(`Pengajuan reimbursement ${item.user?.full_name} berhasil disetujui.`);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menyetujui reimbursement');
    } finally {
      setIsEvaluating(false);
    }
  };

  // Reject Claim
  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingItem) return;

    try {
      setIsEvaluating(true);
      const note = rejectionNotes.trim() || 'Kwitansi/nota tidak memenuhi persyaratan verifikasi klaim.';

      const { error } = await supabase
        .from('reimbursements')
        .update({
          status: 'rejected',
          approved_by: user?.id || null,
          approved_at: new Date().toISOString(),
          rejection_reason: note,
          updated_at: new Date().toISOString(),
        })
        .eq('id', rejectingItem.id);

      if (error) throw error;

      // Send Notification to Employee
      await createNotification({
        userId: rejectingItem.user_id,
        title: 'Reimbursement Ditolak ❌',
        message: `Pengajuan reimbursement Anda sebesar ${formatIDR(rejectingItem.amount)} ditolak oleh ${user?.full_name}. Alasan: ${note}`,
        type: 'reimbursement_rejected',
        referenceId: rejectingItem.id,
      });

      triggerSuccess(`Pengajuan reimbursement ${rejectingItem.user?.full_name} telah ditolak.`);
      setRejectingItem(null);
      setRejectionNotes('');
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menolak reimbursement');
    } finally {
      setIsEvaluating(false);
    }
  };

  // Delete / Cancel Claim
  const handleDeleteClaim = async (id: string) => {
    if (!window.confirm('Yakin ingin membatalkan dan menghapus pengajuan reimbursement ini?')) return;
    try {
      const { error } = await supabase.from('reimbursements').delete().eq('id', id);
      if (error) throw error;
      triggerSuccess('Pengajuan berhasil dihapus.');
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menghapus pengajuan');
    }
  };

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Statistics
  const myClaimsList = useMemo(() => {
    return claims.filter((c) => c.user_id === user?.id);
  }, [claims, user?.id]);

  const inboxClaimsList = useMemo(() => {
    return claims.filter((c) => isItemInApproverScope(c));
  }, [claims, isItemInApproverScope]);

  const totalMyApproved = useMemo(() => {
    return myClaimsList
      .filter((c) => c.status === 'approved')
      .reduce((sum, c) => sum + Number(c.amount), 0);
  }, [myClaimsList]);

  const totalMyPending = useMemo(() => {
    return myClaimsList
      .filter((c) => c.status === 'pending')
      .reduce((sum, c) => sum + Number(c.amount), 0);
  }, [myClaimsList]);

  // Filtered displayed list based on active tab and search
  const displayedClaims = useMemo(() => {
    let base = activeTab === 'my_claims' ? myClaimsList : claims;
    if (activeTab === 'inbox') {
      base = claims.filter((c) => isItemInApproverScope(c));
    }

    return base.filter((c) => {
      const matchesSearch =
        c.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.user?.full_name && c.user.full_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (c.benefit_type?.name && c.benefit_type.name.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [activeTab, myClaimsList, claims, isItemInApproverScope, searchQuery, statusFilter]);

  const selectedBenefitObj = useMemo(() => {
    return benefitTypes.find((b) => b.id === selectedBenefitId);
  }, [benefitTypes, selectedBenefitId]);

  return (
    <div className="space-y-6">
      {/* Alert Notices */}
      {successMessage && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center space-x-2.5 text-emerald-300 text-xs animate-fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center space-x-2.5 text-rose-300 text-xs animate-fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Gift className="w-5 h-5 text-teal-400" />
            <h3 className="text-base font-bold text-white">Program Benefit & Reimbursement Karyawan</h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Pengajuan klaim penggantian biaya operasional, kesehatan, dan tunjangan kerja sesuai hak peruntukan role.
          </p>
        </div>

        <button
          onClick={handleOpenSubmitModal}
          className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-md shadow-teal-600/20 transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Ajukan Reimbursement Baru</span>
        </button>
      </div>

      {/* Sub-menu Tabs */}
      <div className="glass-panel p-1.5 rounded-2xl border border-slate-800 flex flex-wrap gap-1.5">
        {canClaims && (
          <button
            onClick={() => setActiveTab('my_claims')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'my_claims'
                ? 'bg-teal-600 text-white shadow-md shadow-teal-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>Reimbursement Saya</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-black/20 text-inherit">
              {myClaimsList.length}
            </span>
          </button>
        )}

        {canInbox && (
          <button
            onClick={() => setActiveTab('inbox')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'inbox'
                ? 'bg-teal-600 text-white shadow-md shadow-teal-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Persetujuan Masuk (Inbox)</span>
            {inboxClaimsList.filter(c => c.status === 'pending').length > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-amber-500 text-slate-900 font-bold animate-pulse">
                {inboxClaimsList.filter(c => c.status === 'pending').length}
              </span>
            )}
          </button>
        )}

        {canCatalog && (
          <button
            onClick={() => setActiveTab('catalog')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'catalog'
                ? 'bg-teal-600 text-white shadow-md shadow-teal-600/20'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Gift className="w-4 h-4" />
            <span>Katalog Program Benefit</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full font-mono bg-black/20 text-inherit">
              {eligibleBenefits.length} Tersedia
            </span>
          </button>
        )}
      </div>

      {/* Summary KPI Cards for 'my_claims' */}
      {activeTab === 'my_claims' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="glass-panel p-4 rounded-2xl border border-slate-800 bg-slate-900/40">
            <span className="text-xs text-slate-400">Total Klaim Disetujui</span>
            <div className="text-xl font-bold text-emerald-400 font-mono mt-1">
              {formatIDR(totalMyApproved)}
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">Telah cair / diverifikasi tim finance</span>
          </div>

          <div className="glass-panel p-4 rounded-2xl border border-slate-800 bg-slate-900/40">
            <span className="text-xs text-slate-400">Total Klaim Menunggu Persetujuan</span>
            <div className="text-xl font-bold text-amber-400 font-mono mt-1">
              {formatIDR(totalMyPending)}
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">Sedang dalam proses tinjauan atasan</span>
          </div>

          <div className="glass-panel p-4 rounded-2xl border border-slate-800 bg-slate-900/40">
            <span className="text-xs text-slate-400">Hak Benefit Aktif Anda</span>
            <div className="text-xl font-bold text-teal-300 font-mono mt-1">
              {eligibleBenefits.length} Kategori
            </div>
            <span className="text-[10px] text-slate-400 mt-1 block">
              Dapat diajukan untuk role {user?.role.toUpperCase()}
            </span>
          </div>
        </div>
      )}

      {/* TAB CONTENT: CATALOG */}
      {activeTab === 'catalog' ? (
        <div className="space-y-4">
          <div className="p-4 bg-teal-500/10 border border-teal-500/20 rounded-2xl text-xs text-slate-300 flex items-start space-x-3">
            <Info className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-teal-300 block mb-0.5">
                Ketentuan Hak Benefit Karyawan:
              </span>
              Setiap karyawan dapat mengajukan klaim reimbursement sesuai dengan plafon dan syarat yang telah ditetapkan.
              Pastikan selalu menyimpan dan melampirkan foto struk, invoice resmi, atau kwitansi asli saat pengajuan.
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {benefitTypes.map((item) => {
              const isEligible = user?.role && item.allowed_roles.includes(user.role);
              return (
                <div
                  key={item.id}
                  className={`p-5 rounded-2xl border transition-all ${
                    isEligible
                      ? 'bg-slate-900/60 border-teal-500/30'
                      : 'bg-slate-900/30 border-slate-800 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-teal-400 px-2 py-0.5 rounded bg-teal-500/10 border border-teal-500/20">
                      {item.code}
                    </span>
                    {isEligible ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
                        Eligible Untuk Anda
                      </span>
                    ) : (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                        Khusus Role Tertentu
                      </span>
                    )}
                  </div>

                  <h4 className="text-sm font-bold text-white mt-2.5">{item.name}</h4>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.description}</p>

                  <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Plafon Plafond</span>
                      <span className="text-sm font-bold text-emerald-400 font-mono">
                        {item.max_amount > 0 ? formatIDR(item.max_amount) : 'Tanpa Batas'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">Periode</span>
                      <span className="text-xs font-semibold text-slate-200 capitalize">
                        {item.period_type === 'monthly' ? 'Bulanan' : item.period_type === 'yearly' ? 'Tahunan' : 'Per Klaim'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-800/60 flex items-center justify-between">
                    <span className="text-[10px] text-slate-400">Role Berhak:</span>
                    <div className="flex gap-1">
                      {item.allowed_roles.map((r) => (
                        <span key={r} className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono uppercase">
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* TAB CONTENT: CLAIMS TABLE (MY CLAIMS & INBOX) */
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari klaim, nama staf, keterangan..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900/60 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
              />
            </div>

            <div className="flex items-center space-x-2">
              <span className="text-xs text-slate-400">Filter Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="bg-slate-900/80 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
              >
                <option value="all">Semua Status</option>
                <option value="pending">Menunggu Persetujuan</option>
                <option value="approved">Disetujui</option>
                <option value="rejected">Ditolak</option>
              </select>
            </div>
          </div>

          {/* Claims Table */}
          <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-900/80 text-[11px] font-semibold text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Karyawan / Pemohon</th>
                    <th className="py-3 px-4">Jenis Benefit</th>
                    <th className="py-3 px-4">Tanggal Klaim</th>
                    <th className="py-3 px-4 text-right">Nominal Pengajuan</th>
                    <th className="py-3 px-4">Alasan & Struk Bukti</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4">Evaluator / Approver</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {isLoading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <Loader2 className="w-5 h-5 animate-spin mx-auto text-teal-500 mb-2" />
                        <span>Memuat data reimbursement...</span>
                      </td>
                    </tr>
                  ) : displayedClaims.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        Tidak ada riwayat reimbursement yang ditemukan.
                      </td>
                    </tr>
                  ) : (
                    displayedClaims.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">{item.user?.full_name || 'Karyawan'}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{item.user?.email}</div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-teal-300 block">
                            {item.benefit_type?.name || 'Benefit'}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {item.benefit_type?.code}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-300">
                          {item.claim_date}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">
                          {formatIDR(item.amount)}
                        </td>
                        <td className="py-3 px-4 max-w-xs">
                          <p className="text-slate-200 line-clamp-2">"{item.description}"</p>
                          {item.rejection_reason && (
                            <p className="text-rose-400 text-[10px] mt-0.5">Catatan: {item.rejection_reason}</p>
                          )}
                          {item.receipt_url && (
                            <button
                              type="button"
                              onClick={() => setPreviewModalUrl(item.receipt_url)}
                              className="inline-flex items-center space-x-1.5 px-2 py-0.5 mt-1 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/30 text-[10.5px] text-teal-300 transition-colors cursor-pointer"
                            >
                              <Paperclip className="w-3 h-3 text-teal-400" />
                              <span>Lihat Bukti Kwitansi</span>
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            item.status === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : item.status === 'pending'
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          }`}>
                            {item.status === 'approved' && <Check className="w-3 h-3" />}
                            {item.status === 'pending' && <Clock className="w-3 h-3" />}
                            {item.status === 'rejected' && <X className="w-3 h-3" />}
                            <span className="capitalize">{item.status}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {item.status === 'approved' ? (
                            <div className="flex items-center space-x-2">
                              <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold text-[10px] shrink-0">
                                ✓
                              </div>
                              <div>
                                <span className="font-semibold text-white block text-xs">
                                  {item.approver?.full_name || 'Approver'}
                                </span>
                                <span className="text-[10px] text-emerald-400 font-mono block">
                                  {item.approved_at ? new Date(item.approved_at).toLocaleDateString('id-ID') : '-'}
                                </span>
                              </div>
                            </div>
                          ) : item.status === 'rejected' ? (
                            <div className="flex items-center space-x-2">
                              <div className="w-6 h-6 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center justify-center font-bold text-[10px] shrink-0">
                                ✕
                              </div>
                              <div>
                                <span className="font-semibold text-white block text-xs">
                                  {item.approver?.full_name || 'Approver'}
                                </span>
                                <span className="text-[10px] text-rose-400 font-mono block">Ditolak</span>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <span className="text-amber-400/90 font-medium text-xs block">
                                Menunggu: {item.designated_approver?.full_name || 'Team Leader / Admin'}
                              </span>
                              {canUserApprove(item) && (
                                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[9.5px] font-semibold">
                                  Perlu Tindakan Anda
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end space-x-1">
                            {canUserApprove(item) && item.status === 'pending' ? (
                              <>
                                <button
                                  onClick={() => handleApproveClaim(item)}
                                  disabled={isEvaluating}
                                  className="p-1.5 text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors cursor-pointer"
                                  title="Setujui Reimbursement"
                                >
                                  <ThumbsUp className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setRejectingItem(item)}
                                  disabled={isEvaluating}
                                  className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                  title="Tolak Reimbursement"
                                >
                                  <ThumbsDown className="w-4 h-4" />
                                </button>
                              </>
                            ) : null}

                            {(user?.role === 'super_admin' || user?.role === 'admin' || (item.user_id === user?.id && item.status === 'pending')) && (
                              <button
                                onClick={() => handleDeleteClaim(item.id)}
                                className="p-1.5 text-slate-500 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                                title="Batalkan / Hapus"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ajukan Reimbursement Baru */}
      {isSubmitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-850">
              <div className="flex items-center space-x-2">
                <Receipt className="w-4 h-4 text-teal-400" />
                <h4 className="text-sm font-bold text-white">Form Pengajuan Klaim Reimbursement</h4>
              </div>
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitClaim} className="p-5 space-y-4 overflow-y-auto flex-1">
              {/* Hierarchy Info Banner */}
              <div className="p-3 bg-teal-500/10 border border-teal-500/20 rounded-xl flex items-start space-x-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400 mt-0.5 shrink-0" />
                <div className="text-xs text-slate-300">
                  <span className="font-semibold text-teal-300 block">Jalur Persetujuan Hierarki:</span>
                  {user?.role === 'sales'
                    ? 'Klaim Anda akan otomatis diteruskan ke Team Leader Anda untuk ditinjau dan diverifikasi.'
                    : user?.role === 'team_leader'
                    ? 'Klaim Anda akan otomatis diteruskan ke Administrator untuk diverifikasi.'
                    : 'Klaim reimbursement diajukan langsung sebagai Administrator.'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Kategori Benefit <span className="text-rose-400">*</span>
                </label>
                {eligibleBenefits.length === 0 ? (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-300 text-xs">
                    Tidak ada jenis benefit aktif yang dialokasikan untuk role Anda saat ini.
                  </div>
                ) : (
                  <select
                    value={selectedBenefitId}
                    onChange={(e) => setSelectedBenefitId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                  >
                    {eligibleBenefits.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} (Plafon: {b.max_amount > 0 ? formatIDR(b.max_amount) : 'Tanpa Batas'})
                      </option>
                    ))}
                  </select>
                )}
                {selectedBenefitObj && selectedBenefitObj.description && (
                  <p className="text-[10.5px] text-teal-400/90 mt-1">
                    ℹ️ {selectedBenefitObj.description}
                  </p>
                )}
                {selectedBenefitObj && selectedBenefitObj.min_tenure_years && selectedBenefitObj.min_tenure_years > 0 ? (
                  <div className="mt-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start space-x-2 text-[11px] text-amber-300">
                    <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block text-amber-200">
                        Syarat Khusus: Masa Kerja Minimal {selectedBenefitObj.min_tenure_years} Tahun
                      </span>
                      <span>
                        Karyawan yang berhak mengajukan benefit ini harus telah bekerja minimal {selectedBenefitObj.min_tenure_years} tahun berturut-turut.
                      </span>
                    </div>
                  </div>
                ) : null}
                {selectedBenefitObj && (selectedBenefitObj.period_type === 'once' || selectedBenefitObj.max_claims_per_user || selectedBenefitObj.is_recurring_tenure || selectedBenefitObj.code === 'UMR-01') ? (
                  <div className="mt-2 p-2.5 rounded-lg bg-purple-500/10 border border-purple-500/30 flex items-start space-x-2 text-[11px] text-purple-300">
                    <Award className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block text-purple-200">
                        {selectedBenefitObj.is_recurring_tenure 
                          ? `Siklus Perulangan: Setiap ${selectedBenefitObj.min_tenure_years || 7} Tahun Sekali`
                          : (selectedBenefitObj.max_claims_per_user || 1) === 1
                            ? 'Batasan Kuota: 1 Kali per Karyawan (Seumur Hidup)'
                            : `Batasan Kuota: Maksimal ${selectedBenefitObj.max_claims_per_user} Kali per Karyawan`}
                      </span>
                      <span>
                        {selectedBenefitObj.is_recurring_tenure
                          ? `Karyawan mendapatkan kuota klaim baru setiap kelipatan ${selectedBenefitObj.min_tenure_years || 7} tahun masa kerja (Thn ke-${selectedBenefitObj.min_tenure_years || 7}, ${2 * (selectedBenefitObj.min_tenure_years || 7)}, dst).`
                          : `Benefit ini dibatasi maksimal ${selectedBenefitObj.max_claims_per_user || 1} kali klaim per karyawan sesuai kebijakan perusahaan.`}
                      </span>
                    </div>
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tanggal Pengeluaran <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={claimDate}
                    onChange={(e) => setClaimDate(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Nominal Klaim (Rupiah) <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs font-mono text-teal-400 font-bold">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={amount ? formatNominalInput(amount) : ''}
                      onChange={(e) => setAmount(parseNominalInput(e.target.value))}
                      placeholder="Contoh: 100.000"
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Keterangan & Rincian Keperluan <span className="text-rose-400">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="Jelaskan kebutuhan pengeluaran atau alasan klaim reimbursement ini..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 resize-none"
                />
              </div>

              {/* Upload Kwitansi / Struk */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Lampiran Bukti Kwitansi / Struk (Wajib Foto / PDF Asli)
                </label>

                <input 
                  type="file"
                  ref={fileInputRef}
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {!receiptUrl ? (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full border-2 border-dashed border-slate-700 hover:border-teal-500/60 bg-slate-800/40 hover:bg-slate-800/80 rounded-xl p-4 flex flex-col items-center justify-center space-y-2 transition-all cursor-pointer group"
                  >
                    <div className="w-10 h-10 rounded-full bg-teal-500/10 text-teal-400 group-hover:bg-teal-500/20 flex items-center justify-center transition-colors">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div className="text-center">
                      <span className="text-xs font-semibold text-slate-200 group-hover:text-teal-300 block">
                        Pilih Foto Struk / Kwitansi Pembayaran
                      </span>
                      <span className="text-[10px] text-slate-500 block mt-0.5">
                        Klik untuk upload foto nota atau berkas PDF (Maksimal 8 MB)
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="p-3 bg-slate-850 border border-slate-700 rounded-xl flex items-center justify-between">
                    <div className="flex items-center space-x-3 overflow-hidden">
                      {receiptPreview && receiptPreview.startsWith('data:image') ? (
                        <img 
                          src={receiptPreview} 
                          alt="Preview" 
                          className="w-10 h-10 object-cover rounded-lg border border-slate-700 shrink-0" 
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-teal-500/15 text-teal-400 flex items-center justify-center shrink-0 border border-teal-500/30">
                          <FileText className="w-5 h-5" />
                        </div>
                      )}
                      <div className="truncate">
                        <span className="text-xs font-medium text-white block truncate">{receiptFileName || 'bukti_kwitansi'}</span>
                        <span className="text-[10px] text-emerald-400 font-mono flex items-center space-x-1">
                          <CheckCircle2 className="w-3 h-3 inline" />
                          <span>Berkas terlampir ({receiptFileSize})</span>
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center space-x-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-lg text-[10px] font-medium transition-colors cursor-pointer"
                      >
                        Ganti
                      </button>
                      <button
                        type="button"
                        onClick={handleClearFile}
                        className="p-1 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                        title="Hapus berkas"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsSubmitModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || eligibleBenefits.length === 0}
                  className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-md shadow-teal-600/20 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Kirim Pengajuan Klaim</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Penolakan (Reject Modal) */}
      {rejectingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl">
            <div className="flex items-center space-x-2 text-rose-400 font-bold text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>Tolak Pengajuan Reimbursement</span>
            </div>
            <p className="text-xs text-slate-300">
              Berikan alasan penolakan untuk klaim sebesar{' '}
              <span className="font-bold font-mono text-white">{formatIDR(rejectingItem.amount)}</span> dari staf{' '}
              <span className="font-semibold text-white">{rejectingItem.user?.full_name}</span>:
            </p>
            <form onSubmit={handleConfirmReject} className="space-y-4">
              <textarea
                required
                rows={3}
                placeholder="Contoh: Bukti kwitansi buram/tidak terbaca, atau nota tidak memenuhi batas klaim..."
                value={rejectionNotes}
                onChange={(e) => setRejectionNotes(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500 resize-none"
              />
              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setRejectingItem(null)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isEvaluating}
                  className="px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-md shadow-rose-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {isEvaluating ? 'Memproses...' : 'Konfirmasi Tolak'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Preview Berkas Struk */}
      {previewModalUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-850">
              <span className="text-xs font-bold text-white flex items-center space-x-2">
                <Paperclip className="w-4 h-4 text-teal-400" />
                <span>Bukti Kwitansi / Struk Pengeluaran</span>
              </span>
              <button
                type="button"
                onClick={() => setPreviewModalUrl(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-auto flex items-center justify-center bg-black/50 min-h-[300px]">
              {previewModalUrl.startsWith('data:image') || previewModalUrl.match(/\.(jpeg|jpg|png|gif|webp)$/i) ? (
                <img
                  src={previewModalUrl}
                  alt="Bukti Kwitansi"
                  className="max-w-full max-h-[70vh] rounded-lg object-contain shadow-lg"
                />
              ) : (
                <div className="text-center p-8 space-y-3">
                  <FileText className="w-12 h-12 text-teal-400 mx-auto" />
                  <p className="text-xs text-slate-300">
                    Berkas dalam format dokumen atau PDF.
                  </p>
                  <a
                    href={previewModalUrl}
                    download="bukti_kwitansi"
                    className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-md"
                  >
                    <span>Download Berkas</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
