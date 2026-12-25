import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { 
  CalendarCheck, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Plus, 
  Search, 
  Filter, 
  X, 
  Loader2, 
  FileText, 
  User, 
  Paperclip, 
  Check, 
  ThumbsUp, 
  ThumbsDown,
  Trash2,
  AlertTriangle,
  Upload,
  Eye,
  ShieldCheck,
  Download,
  Image as ImageIcon,
  RefreshCw
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { resolveHierarchyApprover, createNotification, ApproverResolution } from '../../notifications/services/approval';

export interface LeaveRequestItem {
  id: string;
  user_id: string;
  leave_type: 'cuti_tahunan' | 'izin_sakit' | 'izin_khusus' | 'dinas_luar';
  start_date: string;
  end_date: string;
  total_days: number;
  reason: string;
  attachment_url: string | null;
  status: 'pending' | 'approved' | 'rejected';
  designated_approver_id?: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  user?: { full_name: string; email: string; role?: string };
  approver?: { full_name: string; role?: string };
  designated_approver?: { full_name: string; role?: string };
}

export const LeaveManagement: React.FC = () => {
  const { user } = useAuthStore();
  const [requests, setRequests] = useState<LeaveRequestItem[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, { full_name: string; role: string }>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  // Modal Create Request State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [leaveType, setLeaveType] = useState<'cuti_tahunan' | 'izin_sakit' | 'izin_khusus' | 'dinas_luar'>('cuti_tahunan');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('');
  
  // File Upload State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);

  // Attachment Preview Modal State
  const [previewModalUrl, setPreviewModalUrl] = useState<string | null>(null);

  // Modal Reject State
  const [rejectingItem, setRejectingItem] = useState<LeaveRequestItem | null>(null);
  const [rejectionNotes, setRejectionNotes] = useState('');
  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);

  // Hierarchy State
  const [teamMemberIds, setTeamMemberIds] = useState<string[]>([]);
  const [viewScope, setViewScope] = useState<'all' | 'inbox' | 'my'>(
    (user?.role === 'super_admin' || user?.role === 'admin') ? 'all' : user?.role === 'team_leader' ? 'inbox' : 'my'
  );

  const triggerSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 3500);
  };

  // Check if an item is within the current user's approver scope (regardless of status)
  const isItemInApproverScope = useCallback((item: LeaveRequestItem) => {
    if (!user) return false;
    if (item.user_id === user.id) return false; // Cannot approve own request
    if (user.role === 'super_admin' || user.role === 'admin') return true; // Administrator can approve any request
    if (user.role === 'team_leader') {
      return item.designated_approver_id === user.id || teamMemberIds.includes(item.user_id) || item.approved_by === user.id;
    }
    return false;
  }, [user, teamMemberIds]);

  // Determine if current user can approve a given leave request based on hierarchy (must be pending)
  const canUserApprove = useCallback((item: LeaveRequestItem) => {
    if (!user || item.status !== 'pending') return false;
    return isItemInApproverScope(item);
  }, [user, isItemInApproverScope]);

  // Load Data
  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);

      // If team leader, load subordinate sales members
      if (user?.role === 'team_leader' && user.id) {
        const { data: teamsData } = await supabase
          .from('teams')
          .select('id, team_members(user_id)')
          .eq('leader_id', user.id)
          .eq('is_active', true);

        const members: string[] = [];
        (teamsData || []).forEach((t: any) => {
          (t.team_members || []).forEach((m: any) => {
            if (m.user_id) members.push(m.user_id);
          });
        });
        setTeamMemberIds(members);
      }

      // Fetch leave requests and all profiles in parallel for full approver resolution
      const [leaveRes, profRes] = await Promise.all([
        supabase
          .from('leave_requests')
          .select(`
            *,
            user:profiles!leave_requests_user_id_fkey(full_name, email, role),
            approver:profiles!leave_requests_approved_by_fkey(full_name, role),
            designated_approver:profiles!leave_requests_designated_approver_id_fkey(full_name, role)
          `)
          .order('created_at', { ascending: false }),
        supabase
          .from('profiles')
          .select('id, full_name, role')
      ]);

      if (leaveRes.error) throw leaveRes.error;

      // Build mapping for approver lookup
      const pMap: Record<string, { full_name: string; role: string }> = {};
      if (profRes.data) {
        profRes.data.forEach((p) => {
          pMap[p.id] = { full_name: p.full_name, role: p.role };
        });
      }
      setProfilesMap(pMap);
      setRequests((leaveRes.data || []) as LeaveRequestItem[]);
    } catch (err: any) {
      console.error('loadData error:', err);
      setErrorMessage(err.message || 'Gagal memuat daftar permohonan cuti');
    } finally {
      setIsLoading(false);
    }
  }, [user?.role, user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Calculate Days
  const calculatedDays = useMemo(() => {
    const s = new Date(startDate);
    const e = new Date(endDate);
    const diffTime = e.getTime() - s.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return diffDays > 0 ? diffDays : 1;
  }, [startDate, endDate]);

  // Handle File Selection & Conversion to Base64 Data URL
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

    setFileName(file.name);
    setFileSize(sizeFormatted);

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setAttachmentUrl(base64);
      setFilePreviewUrl(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleClearFile = () => {
    setAttachmentUrl('');
    setFileName('');
    setFileSize('');
    setFilePreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Submit Leave Request following hierarchy
  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim() || !user) return;

    try {
      setIsSaving(true);
      // 1. Resolve designated approver based on hierarchy
      const targetApprover = await resolveHierarchyApprover(user.id, user.role);

      // 2. Insert into leave_requests
      const { data: newRec, error } = await supabase.from('leave_requests').insert({
        user_id: user.id,
        leave_type: leaveType,
        start_date: startDate,
        end_date: endDate,
        total_days: calculatedDays,
        reason: reason.trim(),
        attachment_url: attachmentUrl.trim() || null,
        status: 'pending',
        designated_approver_id: targetApprover.approverId || null,
      }).select().single();

      if (error) throw error;

      // 3. Send notification to designated approver
      if (targetApprover.approverId) {
        await createNotification({
          userId: targetApprover.approverId,
          title: user.role === 'team_leader' ? 'Permohonan Cuti Team Leader' : 'Permohonan Cuti Sales Staf',
          message: `${user.full_name} (${user.role.toUpperCase()}) mengajukan permohonan cuti selama ${calculatedDays} hari (${startDate} s/d ${endDate}). Menunggu persetujuan Anda.`,
          type: 'leave_request',
          referenceId: newRec?.id,
        });
      }

      triggerSuccess(`Permohonan cuti berhasil diajukan dan diteruskan ke ${targetApprover.approverName} (${targetApprover.approverRole.toUpperCase()}).`);
      setIsCreateModalOpen(false);
      setReason('');
      handleClearFile();
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal mengajukan cuti');
    } finally {
      setIsSaving(false);
    }
  };

  // Approve Request with Leave Balance Deduction and Notification
  const handleApprove = async (item: LeaveRequestItem) => {
    if (!window.confirm(`Setujui permohonan cuti untuk ${item.user?.full_name || 'Sales'}?`)) return;

    try {
      setIsSubmittingApproval(true);
      
      // 1. Update leave_requests status and approval info
      const { error } = await supabase
        .from('leave_requests')
        .update({
          status: 'approved',
          approved_by: user?.id || null,
          approved_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', item.id);

      if (error) throw error;

      // 2. If leave_type is cuti_tahunan, deduct leave_balance from profiles
      if (item.leave_type === 'cuti_tahunan') {
        const { data: prof } = await supabase
          .from('profiles')
          .select('leave_balance')
          .eq('id', item.user_id)
          .single();

        const currentBal = prof?.leave_balance ?? 12;
        const newBal = Math.max(0, currentBal - item.total_days);
        
        await supabase
          .from('profiles')
          .update({ 
            leave_balance: newBal,
            updated_at: new Date().toISOString() 
          })
          .eq('id', item.user_id);
      }

      // 3. Send Notification to Requester
      await createNotification({
        userId: item.user_id,
        title: 'Permohonan Cuti Disetujui ✅',
        message: `Permohonan cuti Anda (${item.start_date} s/d ${item.end_date}) telah disetujui oleh ${user?.full_name} (${user?.role.toUpperCase()}).`,
        type: 'leave_approved',
        referenceId: item.id,
      });

      triggerSuccess(`Permohonan cuti ${item.user?.full_name} berhasil disetujui oleh ${user?.full_name}.`);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menyetujui cuti');
    } finally {
      setIsSubmittingApproval(false);
    }
  };

  // Reject Request and Send Notification
  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingItem) return;

    try {
      setIsSubmittingApproval(true);
      const note = rejectionNotes.trim() || 'Tidak memenuhi kualifikasi kuota izin.';

      const { error } = await supabase
        .from('leave_requests')
        .update({
          status: 'rejected',
          approved_by: user?.id || null,
          approved_at: new Date().toISOString(),
          rejection_reason: note,
          updated_at: new Date().toISOString(),
        })
        .eq('id', rejectingItem.id);

      if (error) throw error;

      // Send Notification to Requester
      await createNotification({
        userId: rejectingItem.user_id,
        title: 'Permohonan Cuti Ditolak ❌',
        message: `Permohonan cuti Anda (${rejectingItem.start_date} s/d ${rejectingItem.end_date}) ditolak oleh ${user?.full_name}. Alasan: ${note}`,
        type: 'leave_rejected',
        referenceId: rejectingItem.id,
      });

      triggerSuccess(`Permohonan cuti ${rejectingItem.user?.full_name} telah ditolak oleh ${user?.full_name}.`);
      setRejectingItem(null);
      setRejectionNotes('');
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menolak permohonan');
    } finally {
      setIsSubmittingApproval(false);
    }
  };

  // Delete Request
  const handleDelete = async (id: string) => {
    if (!window.confirm('Yakin ingin membatalkan dan menghapus pengajuan ini?')) return;
    try {
      const { error } = await supabase.from('leave_requests').delete().eq('id', id);
      if (error) throw error;
      triggerSuccess('Pengajuan berhasil dihapus.');
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menghapus');
    }
  };

  // Requests visible in "Semua Permohonan" based on role hierarchy
  const allScopeRequests = useMemo(() => {
    if (!user) return [];
    if (user.role === 'super_admin' || user.role === 'admin') return requests;
    if (user.role === 'team_leader') {
      return requests.filter((r) => isItemInApproverScope(r));
    }
    return requests.filter((r) => r.user_id === user.id);
  }, [requests, user, isItemInApproverScope]);

  // Statistics (scoped to user's visible hierarchy)
  const totalRequests = allScopeRequests.length;
  const pendingRequests = allScopeRequests.filter((r) => r.status === 'pending').length;
  const approvedRequests = allScopeRequests.filter((r) => r.status === 'approved').length;
  const rejectedRequests = allScopeRequests.filter((r) => r.status === 'rejected').length;

  const pendingInboxCount = useMemo(() => {
    return requests.filter((r) => canUserApprove(r)).length;
  }, [requests, canUserApprove]);

  const filteredRequests = useMemo(() => {
    return requests
      .filter((r) => {
        // 1. Hierarchy View Scope Filtering
        if (viewScope === 'inbox') {
          if (!isItemInApproverScope(r)) return false;
        } else if (viewScope === 'my') {
          if (r.user_id !== user?.id) return false;
        } else {
          // 'all': admin sees all, team_leader sees subordinates only, others see own
          if (user?.role === 'team_leader') {
            if (!isItemInApproverScope(r)) return false;
          } else if (user?.role !== 'super_admin' && user?.role !== 'admin' && r.user_id !== user?.id) {
            return false;
          }
        }

        // 2. Search Query
        const matchesSearch =
          (r.user?.full_name && r.user.full_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
          (r.reason && r.reason.toLowerCase().includes(searchQuery.toLowerCase())) ||
          r.leave_type.toLowerCase().includes(searchQuery.toLowerCase());

        // 3. Status Filter
        const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
        return matchesSearch && matchesStatus;
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [requests, searchQuery, statusFilter, viewScope, isItemInApproverScope, user]);

  const getLeaveTypeBadge = (type: string) => {
    switch (type) {
      case 'cuti_tahunan':
        return <span className="px-2 py-0.5 rounded-md text-[10px] bg-blue-500/20 text-blue-300 border border-blue-500/30 font-medium">Cuti Tahunan</span>;
      case 'izin_sakit':
        return <span className="px-2 py-0.5 rounded-md text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 font-medium">Izin Sakit</span>;
      case 'dinas_luar':
        return <span className="px-2 py-0.5 rounded-md text-[10px] bg-teal-500/20 text-teal-300 border border-teal-500/30 font-medium">Dinas Luar</span>;
      default:
        return <span className="px-2 py-0.5 rounded-md text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/30 font-medium">Izin Khusus</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <CalendarCheck className="w-5 h-5 text-teal-400" />
              <span>Pengajuan Cuti & Izin Lapangan</span>
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Leave & Approval Hub
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Manajemen permohonan cuti tahunan, izin sakit dengan upload berkas surat bukti dokter, dan verifikasi persetujuan pimpinan.
          </p>
        </div>

        <div className="flex items-center space-x-2 self-start sm:self-auto">
          <button
            onClick={async () => {
              if (!window.confirm('Jalankan pembaruan kuota cuti tahunan sekarang? Sistem akan mereset kuota cuti menjadi 12 hari bagi seluruh karyawan yang telah bekerja minimal 1 tahun (Scheduler otomatis berjalan tiap 31 Des jam 23:59:59).')) {
                return;
              }
              try {
                setIsSubmittingApproval(true);
                const { data, error } = await supabase.rpc('renew_annual_leave_balance');
                if (error) throw error;
                const count = data && data[0] ? data[0].affected_count : 0;
                triggerSuccess(`Pembaruan kuota cuti tahunan berhasil diterapkan untuk ${count} karyawan (masa kerja ≥ 1 tahun).`);
                await loadData();
              } catch (err: any) {
                setErrorMessage('Gagal memperbarui kuota cuti: ' + (err.message || ''));
              } finally {
                setIsSubmittingApproval(false);
              }
            }}
            disabled={isSubmittingApproval}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold flex items-center space-x-1.5 cursor-pointer transition-colors"
            title="Reset kuota cuti tahunan menjadi 12 hari bagi karyawan yang telah bekerja >= 1 tahun."
          >
            <RefreshCw className={`w-3.5 h-3.5 text-teal-400 ${isSubmittingApproval ? 'animate-spin' : ''}`} />
            <span>Reset Cuti Tahunan</span>
          </button>

          <button
            onClick={() => {
              handleClearFile();
              setIsCreateModalOpen(true);
            }}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-teal-600/20 transition-all flex items-center space-x-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ajukan Cuti / Izin</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {successMessage && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center space-x-2 text-xs text-emerald-300 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center space-x-2 text-xs text-rose-300 animate-fade-in">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-400 flex items-center justify-center shrink-0 border border-teal-500/20">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Total Permohonan</p>
            <p className="text-lg font-bold text-white">{totalRequests} <span className="text-xs font-normal text-slate-400">Pengajuan</span></p>
          </div>
        </div>

        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Perlu Evaluasi</p>
            <p className="text-lg font-bold text-amber-400">{pendingRequests} <span className="text-xs font-normal text-slate-400">Pending</span></p>
          </div>
        </div>

        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Disetujui</p>
            <p className="text-lg font-bold text-emerald-400">{approvedRequests} <span className="text-xs font-normal text-slate-400">Izin</span></p>
          </div>
        </div>

        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center shrink-0 border border-rose-500/20">
            <XCircle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Ditolak</p>
            <p className="text-lg font-bold text-rose-300">{rejectedRequests} <span className="text-xs font-normal text-slate-400">Berkas</span></p>
          </div>
        </div>
      </div>

      {/* View Scope Tabs for Hierarchy Approvers */}
      {(user?.role === 'super_admin' || user?.role === 'admin' || user?.role === 'team_leader') && (
        <div className="flex items-center space-x-2 border-b border-slate-800 pb-3">
          <button
            onClick={() => setViewScope('inbox')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all cursor-pointer ${
              viewScope === 'inbox'
                ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <span>Persetujuan Masuk (Inbox)</span>
            {pendingInboxCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-500 text-white">
                {pendingInboxCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setViewScope('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
              viewScope === 'all'
                ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <span>Semua Permohonan ({allScopeRequests.length})</span>
          </button>

          <button
            onClick={() => setViewScope('my')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
              viewScope === 'my'
                ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <span>Pengajuan Saya</span>
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari pemohon, alasan cuti..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
          />
        </div>

        <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800 text-xs">
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              statusFilter === 'all' ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Semua ({requests.length})
          </button>
          <button
            onClick={() => setStatusFilter('pending')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              statusFilter === 'pending' ? 'bg-amber-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Pending ({pendingRequests})
          </button>
          <button
            onClick={() => setStatusFilter('approved')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              statusFilter === 'approved' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Disetujui ({approvedRequests})
          </button>
          <button
            onClick={() => setStatusFilter('rejected')}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              statusFilter === 'rejected' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            Ditolak ({rejectedRequests})
          </button>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="glass-panel p-12 text-center text-slate-400 rounded-2xl border border-slate-800 space-y-3">
          <Loader2 className="w-6 h-6 animate-spin text-teal-400 mx-auto" />
          <p className="text-xs font-mono">Memuat permohonan cuti dan izin...</p>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="glass-panel p-12 text-center text-slate-400 rounded-2xl border border-slate-800 space-y-2">
          <CalendarCheck className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-xs font-medium text-slate-300">Tidak ada pengajuan cuti yang sesuai filter.</p>
        </div>
      ) : (
        <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400 font-mono text-[10px] uppercase tracking-wider">
                  <th className="py-3 px-4">Nama Pemohon</th>
                  <th className="py-3 px-4">Jenis Permohonan</th>
                  <th className="py-3 px-4">Periode Tanggal</th>
                  <th className="py-3 px-4">Alasan & Lampiran</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4">Persetujuan / Evaluator</th>
                  <th className="py-3 px-4 text-right">Aksi Evaluasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredRequests.map((item) => {
                  // Resolve approver name accurately
                  const approverObj = item.approved_by ? (profilesMap[item.approved_by] || item.approver) : item.approver;
                  const approverName = approverObj?.full_name || (item.status === 'approved' ? 'Administrator' : null);

                  return (
                    <tr key={item.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white">{item.user?.full_name || 'Sales'}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{item.user?.email}</div>
                      </td>
                      <td className="py-3 px-4">
                        {getLeaveTypeBadge(item.leave_type)}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">
                        <div>{item.start_date} s/d {item.end_date}</div>
                        <div className="text-[10px] text-teal-400 font-bold">{item.total_days} Hari Kerja</div>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <p className="text-slate-200 line-clamp-2">"{item.reason}"</p>
                        {item.rejection_reason && (
                          <p className="text-rose-400 text-[10px] mt-0.5">Catatan: {item.rejection_reason}</p>
                        )}
                        {item.attachment_url && (
                          <button
                            type="button"
                            onClick={() => setPreviewModalUrl(item.attachment_url)}
                            className="inline-flex items-center space-x-1.5 px-2 py-0.5 mt-1.5 rounded-lg bg-teal-500/10 hover:bg-teal-500/20 border border-teal-500/30 text-[10.5px] text-teal-300 transition-colors cursor-pointer"
                          >
                            <Paperclip className="w-3 h-3 text-teal-400" />
                            <span>Lihat Lampiran Berkas</span>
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

                      {/* Tampilkan Nama Approval Cuti */}
                      <td className="py-3 px-4">
                        {item.status === 'approved' ? (
                          <div className="flex items-center space-x-2">
                            <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold text-[10px] shrink-0">
                              ✓
                            </div>
                            <div>
                              <span className="font-semibold text-white block text-xs">
                                {approverName || 'Team Leader / Admin'}
                              </span>
                              <span className="text-[10px] text-emerald-400/90 font-mono block">
                                Disetujui: {item.approved_at ? new Date(item.approved_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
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
                                {approverName || 'Team Leader / Admin'}
                              </span>
                              <span className="text-[10px] text-rose-400/90 font-mono block">
                                Ditolak: {item.approved_at ? new Date(item.approved_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <span className="text-amber-400/90 font-medium text-xs block">
                              Menunggu: {item.designated_approver?.full_name || (item.designated_approver_id ? profilesMap[item.designated_approver_id]?.full_name : null) || 'Team Leader / Admin'}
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
                        {item.status === 'pending' ? (
                          <div className="flex items-center justify-end space-x-1">
                            {canUserApprove(item) ? (
                              <>
                                <button
                                  onClick={() => handleApprove(item)}
                                  disabled={isSubmittingApproval}
                                  className="p-1.5 text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors cursor-pointer"
                                  title="Setujui Cuti"
                                >
                                  <ThumbsUp className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => setRejectingItem(item)}
                                  disabled={isSubmittingApproval}
                                  className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                  title="Tolak Cuti"
                                >
                                  <ThumbsDown className="w-4 h-4" />
                                </button>
                              </>
                            ) : item.user_id === user?.id ? (
                              <span className="text-[10px] text-slate-500 italic mr-1">Pengajuan Anda</span>
                            ) : (
                              <span className="text-[10px] text-slate-500 italic mr-1">Bukan Jalur Approval</span>
                            )}
                            {(user?.role === 'super_admin' || user?.role === 'admin' || item.user_id === user?.id) && (
                              <button
                                onClick={() => handleDelete(item.id)}
                                className="p-1.5 text-slate-500 hover:text-slate-300 rounded-lg transition-colors cursor-pointer"
                                title="Batalkan"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ) : (
                          (user?.role === 'super_admin' || user?.role === 'admin' || item.user_id === user?.id) && (
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="p-1.5 text-slate-500 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                              title="Hapus Arsip"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Ajukan Cuti Baru dengan Button Upload */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center border border-teal-500/30">
                  <CalendarCheck className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-bold text-white">Formulir Pengajuan Cuti / Izin</h4>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateRequest} className="p-5 space-y-4">
              <div className="p-3 bg-teal-500/10 border border-teal-500/20 rounded-xl flex items-start space-x-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-400 mt-0.5 shrink-0" />
                <div className="text-xs text-slate-300">
                  <span className="font-semibold text-teal-300 block">Jalur Persetujuan Hierarki:</span>
                  {user?.role === 'sales'
                    ? 'Pengajuan Anda akan otomatis diteruskan ke Team Leader Anda untuk ditinjau.'
                    : user?.role === 'team_leader'
                    ? 'Pengajuan Anda akan otomatis diteruskan ke Administrator untuk ditinjau.'
                    : 'Pengajuan cuti langsung terdaftar di sistem.'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Kategori Izin / Cuti <span className="text-rose-400">*</span>
                </label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as any)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                >
                  <option value="cuti_tahunan">Cuti Tahunan (Potong Saldo Kuota)</option>
                  <option value="izin_sakit">Izin Sakit (Wajib Lampirkan Surat Dokter)</option>
                  <option value="izin_khusus">Izin Khusus / Keperluan Pribadi</option>
                  <option value="dinas_luar">Dinas Luar / Penugasan Khusus</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tanggal Mulai <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tanggal Selesai <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="p-2.5 bg-slate-800/50 rounded-xl border border-slate-700 text-xs text-slate-300 flex items-center justify-between">
                <span>Durasi Hari Kerja:</span>
                <span className="font-bold font-mono text-teal-400">{calculatedDays} Hari</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Alasan Permohonan <span className="text-rose-400">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="Jelaskan alasan izin atau keperluan pengajuan cuti secara rinci..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 resize-none"
                />
              </div>

              {/* Button Upload File Lampiran Surat / Bukti */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Lampiran Surat Dokter / Bukti Izin (Opsional)
                </label>

                <input 
                  type="file"
                  ref={fileInputRef}
                  accept="image/*,.pdf,.doc,.docx"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {!attachmentUrl ? (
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
                        Pilih Berkas / Upload Surat Izin
                      </span>
                      <span className="text-[10px] text-slate-500 block mt-0.5">
                        Klik untuk upload foto surat dokter atau berkas PDF (Maksimal 8 MB)
                      </span>
                    </div>
                  </button>
                ) : (
                  <div className="p-3 bg-slate-850 border border-slate-700 rounded-xl flex items-center justify-between">
                    <div className="flex items-center space-x-3 overflow-hidden">
                      {filePreviewUrl && filePreviewUrl.startsWith('data:image') ? (
                        <img 
                          src={filePreviewUrl} 
                          alt="Preview" 
                          className="w-10 h-10 object-cover rounded-lg border border-slate-700 shrink-0" 
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-teal-500/15 text-teal-400 flex items-center justify-center shrink-0 border border-teal-500/30">
                          <FileText className="w-5 h-5" />
                        </div>
                      )}
                      <div className="truncate">
                        <span className="text-xs font-medium text-white block truncate">{fileName || 'surat_bukti_izin'}</span>
                        <span className="text-[10px] text-emerald-400 font-mono flex items-center space-x-1">
                          <CheckCircle2 className="w-3 h-3 inline" />
                          <span>Berkas terlampir ({fileSize})</span>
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
                  onClick={() => setIsCreateModalOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-teal-600/20 transition-all flex items-center space-x-2 cursor-pointer disabled:opacity-50"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSaving ? 'Mengirim...' : 'Kirim Pengajuan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Preview Lampiran Dokumen / Gambar */}
      {previewModalUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
              <div className="flex items-center space-x-2 text-teal-400">
                <Paperclip className="w-4 h-4" />
                <h4 className="text-sm font-bold text-white">Preview Lampiran Surat / Bukti Izin</h4>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalUrl(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex flex-col items-center justify-center max-h-[75vh] overflow-y-auto">
              {previewModalUrl.startsWith('data:image') || previewModalUrl.match(/\.(jpeg|jpg|png|gif|webp)$/i) ? (
                <img 
                  src={previewModalUrl} 
                  alt="Lampiran Surat Bukti" 
                  className="max-h-[60vh] max-w-full rounded-xl object-contain border border-slate-800 shadow-lg"
                />
              ) : (
                <div className="p-8 text-center space-y-3">
                  <FileText className="w-16 h-16 text-teal-400 mx-auto" />
                  <p className="text-xs text-slate-300">Dokumen Lampiran (Format Dokumen / PDF)</p>
                  <a
                    href={previewModalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center space-x-2 px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold shadow-md transition-all cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Buka / Unduh Berkas Lengkap</span>
                  </a>
                </div>
              )}
            </div>

            <div className="p-3 border-t border-slate-800 bg-slate-950/40 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewModalUrl(null)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium cursor-pointer"
              >
                Tutup Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Penolakan Cuti */}
      {rejectingItem && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-rose-500/10">
              <div className="flex items-center space-x-2 text-rose-400">
                <AlertTriangle className="w-5 h-5" />
                <h4 className="text-sm font-bold text-white">Tolak Pengajuan Cuti</h4>
              </div>
              <button
                type="button"
                onClick={() => setRejectingItem(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="p-5 space-y-4">
              <p className="text-xs text-slate-300">
                Memberikan evaluasi penolakan untuk permohonan <strong className="text-white">{rejectingItem.user?.full_name}</strong> ({rejectingItem.total_days} hari).
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Alasan Penolakan <span className="text-rose-400">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Misal: Kuota cuti cabang pada tanggal tersebut sudah penuh, silakan ajukan tanggal lain..."
                  value={rejectionNotes}
                  onChange={(e) => setRejectionNotes(e.target.value)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500 resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setRejectingItem(null)}
                  disabled={isSubmittingApproval}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingApproval}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-rose-600/20 transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingApproval && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmittingApproval ? 'Menolak...' : 'Konfirmasi Tolak'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
