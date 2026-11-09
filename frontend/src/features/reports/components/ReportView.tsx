import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { 
  FileSpreadsheet, 
  Download, 
  Calendar, 
  Plus, 
  Minus,
  Store, 
  TrendingUp, 
  DollarSign, 
  Trash2, 
  Loader2, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  User,
  Search,
  Check,
  Pencil,
  Package,
  Layers,
  ArrowRight,
  Filter,
  BarChart3,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Crown,
  Lock,
  Upload,
  UploadCloud,
  FileText,
  CheckCheck,
  Clock,
  UserCheck,
  Eye
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useTeamStore } from '../../settings/store/useTeamStore';

interface TransactionItem {
  id: string;
  transaction_date: string;
  total_omset: number;
  user_id: string;
  store_id: string;
  is_locked?: boolean;
  updated_at?: string;
  updated_by?: string;
  updated_by_name?: string;
  stores?: {
    id?: string;
    store_code: string;
    store_name: string;
    address?: string;
  };
  profiles?: {
    id?: string;
    full_name: string;
    email: string;
  };
  daily_transaction_items?: Array<{
    id: string;
    variant_id: string;
    quantity: number;
    unit_price: number;
    subtotal: number;
    product_variants?: {
      id: string;
      sku: string;
      variant_name: string;
      price: number;
      products?: {
        id: string;
        name: string;
        brand?: string;
      };
    };
  }>;
}

interface ProductVariantItem {
  id: string;
  sku: string;
  variant_name: string;
  price: number;
  is_active: boolean;
  products?: {
    id: string;
    name: string;
    brand?: string;
  };
}

// Color Configuration based on User's Criteria
interface AchievementColorConfig {
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  cardBorder: string;
  omsetText: string;
  progressGradient: string;
  label: string;
  hex: string;
}

export const getAchievementColor = (pct: number): AchievementColorConfig => {
  if (pct < 25) {
    // Kriteria < 25%: Berwarna Merah (Kritis)
    return {
      badgeBg: 'bg-rose-500/15',
      badgeBorder: 'border-rose-500/40',
      badgeText: 'text-rose-600 dark:text-rose-400',
      cardBorder: 'border-rose-500/40 hover:border-rose-500/70',
      omsetText: 'text-rose-600 dark:text-rose-400',
      progressGradient: 'from-rose-600 to-rose-400',
      label: '< 25% (Merah)',
      hex: '#f43f5e'
    };
  } else if (pct < 50) {
    // Kriteria < 50%: Berwarna Kuning (Perlu Perhatian)
    return {
      badgeBg: 'bg-amber-500/15',
      badgeBorder: 'border-amber-500/40',
      badgeText: 'text-amber-600 dark:text-amber-400',
      cardBorder: 'border-amber-500/40 hover:border-amber-500/70',
      omsetText: 'text-amber-600 dark:text-amber-400',
      progressGradient: 'from-amber-600 to-amber-400',
      label: '< 50% (Kuning)',
      hex: '#fbbf24'
    };
  } else if (pct < 75) {
    // Kriteria < 75%: Berwarna Biru (Progres Sedang / Cukup)
    return {
      badgeBg: 'bg-sky-500/15',
      badgeBorder: 'border-sky-500/40',
      badgeText: 'text-sky-600 dark:text-sky-400',
      cardBorder: 'border-sky-500/40 hover:border-sky-500/70',
      omsetText: 'text-sky-600 dark:text-sky-400',
      progressGradient: 'from-sky-600 to-sky-400',
      label: '< 75% (Biru)',
      hex: '#38bdf8'
    };
  } else if (pct < 100) {
    // Kriteria < 100%: Berwarna Teal / Cyan (Mendekati Target)
    return {
      badgeBg: 'bg-teal-500/15',
      badgeBorder: 'border-teal-500/40',
      badgeText: 'text-teal-700 dark:text-teal-300',
      cardBorder: 'border-teal-500/40 hover:border-teal-500/70',
      omsetText: 'text-teal-700 dark:text-teal-300',
      progressGradient: 'from-teal-600 to-teal-400',
      label: '< 100% (Teal)',
      hex: '#2dd4bf'
    };
  } else {
    // Kriteria >= 100%: Berwarna Hijau (Target Tercapai)
    return {
      badgeBg: 'bg-emerald-500/15',
      badgeBorder: 'border-emerald-500/40',
      badgeText: 'text-emerald-700 dark:text-emerald-400',
      cardBorder: 'border-emerald-500/40 hover:border-emerald-500/70',
      omsetText: 'text-emerald-700 dark:text-emerald-400',
      progressGradient: 'from-emerald-600 to-emerald-400',
      label: '≥ 100% (Hijau)',
      hex: '#10b981'
    };
  }
};

interface StoreBranchSummary {
  storeId: string;
  storeCode: string;
  storeName: string;
  address: string;
  totalOmset: number;
  targetNominal: number;
  achievementPct: number;
  txCount: number;
  pctOfTotal: number;
  colorCfg: AchievementColorConfig;
}

// Rekapitulasi Penjualan Bulan Berjalan (Bukan Per Tanggal)
interface MonthlyPlacementItem {
  key: string;
  userId: string;
  userName: string;
  userEmail: string;
  storeId: string;
  storeCode: string;
  storeName: string;
  storeAddress: string;
  month: number;
  year: number;
  periodLabel: string;
  totalOmsetMonth: number;
  storeTargetNominal: number;
  achievementPct: number;
  txCount: number;
  primaryTxId?: string;
  lastUpdatedAt?: string | null;
  lastUpdatedByName?: string;
}

export const ReportView: React.FC = () => {
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  
  // Tampilan Utama: 'monthly' (Total Bulan Berjalan) vs 'daily' (Log Transaksi Harian)
  const [viewMode, setViewMode] = useState<'monthly' | 'daily'>('monthly');

  const { user } = useAuthStore();
  const { teams, fetchTeams } = useTeamStore();

  // Team Leader & Sales Filter States
  const [filterTlId, setFilterTlId] = useState<string>('ALL');
  const [filterSalesId, setFilterSalesId] = useState<string>('ALL');
  const [allTlProfiles, setAllTlProfiles] = useState<{ id: string; full_name: string; email: string }[]>([]);
  const [allSalesProfiles, setAllSalesProfiles] = useState<{ id: string; full_name: string; email: string }[]>([]);

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [stores, setStores] = useState<any[]>([]);
  const [salesStaff, setSalesStaff] = useState<any[]>([]);
  const [variants, setVariants] = useState<ProductVariantItem[]>([]);
  const [storeTargetsMap, setStoreTargetsMap] = useState<Record<string, number>>({});
  const [assignments, setAssignments] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Sorting Types & States for Data Lists
  type MonthlySortField = 'period' | 'userName' | 'storeCode' | 'storeName' | 'totalOmsetMonth' | 'achievementPct' | 'lastUpdatedAt' | 'lastUpdatedByName';
  type DailySortField = 'transaction_date' | 'userName' | 'storeCode' | 'storeName' | 'total_omset' | 'updated_at' | 'updated_by_name';
  type SortDirection = 'asc' | 'desc';

  const [monthlySortField, setMonthlySortField] = useState<MonthlySortField>('totalOmsetMonth');
  const [monthlySortDirection, setMonthlySortDirection] = useState<SortDirection>('desc');

  const [dailySortField, setDailySortField] = useState<DailySortField>('transaction_date');
  const [dailySortDirection, setDailySortDirection] = useState<SortDirection>('desc');

  // Modal Input Transaksi Cepat
  const [showAddModal, setShowAddModal] = useState(false);
  const [inputDate, setInputDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [inputStoreId, setInputStoreId] = useState<string>('');
  const [inputUserId, setInputUserId] = useState<string>('');
  const [inputOmset, setInputOmset] = useState<number>(1000000);

  // Modal Update Hasil Penjualan Harian & Rincian Item Terjual (Stepper - and +)
  const [showEditItemsModal, setShowEditItemsModal] = useState(false);
  const [targetEditItem, setTargetEditItem] = useState<{
    txId?: string;
    userId: string;
    userName: string;
    userEmail: string;
    storeId: string;
    storeName: string;
    storeCode: string;
    month: number;
    year: number;
    periodLabel: string;
  } | null>(null);

  // Tanggal Penjualan untuk Input Penjualan Pertanggal (Default: Hari ini / Awal Bulan)
  const [selectedModalDate, setSelectedModalDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [modalTxId, setModalTxId] = useState<string | null>(null);
  const modalDatePickerRef = useRef<HTMLInputElement>(null);

  const [itemQuantities, setItemQuantities] = useState<Record<string, number>>({});
  const [loadingItems, setLoadingItems] = useState(false);
  const [itemSearchTerm, setItemSearchTerm] = useState('');
  const [modalActiveTab, setModalActiveTab] = useState<'all' | 'sold'>('all');

  // Global Daily Sales Upload Modal state
  const [showGlobalUploadModal, setShowGlobalUploadModal] = useState(false);
  const [uploadingDailySales, setUploadingDailySales] = useState(false);
  const [globalUploadPreview, setGlobalUploadPreview] = useState<{
    totalRows: number;
    totalQty: number;
    totalOmset: number;
    distinctDates: string[];
    distinctStores: string[];
    groups: any[];
  } | null>(null);

  // Alerts
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const formatDateTime = (dateStr?: string | null): string => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      return `${day}/${month}/${year} ${hours}:${minutes}`;
    } catch {
      return dateStr;
    }
  };

  // Fetch live transactions, stores, sales staff, targets, and assignments from Supabase
  const loadReportData = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

      // 1. Fetch stores
      const { data: storesData, error: sErr } = await supabase
        .from('stores')
        .select('*')
        .eq('is_active', true)
        .order('store_code', { ascending: true });

      if (sErr) throw sErr;

      // 2. Fetch sales profiles & TL profiles
      const { data: profilesData, error: pErr } = await supabase
        .from('profiles')
        .select('id, full_name, email, role')
        .eq('role', 'sales')
        .order('full_name', { ascending: true });

      if (pErr) throw pErr;
      setAllSalesProfiles(profilesData || []);

      const { data: tlData } = await supabase
        .from('profiles')
        .select('id, full_name, email, role')
        .eq('role', 'team_leader')
        .order('full_name', { ascending: true });

      setAllTlProfiles(tlData || []);
      await fetchTeams();

      // 3. Fetch product variants
      const { data: variantsData, error: vErr } = await supabase
        .from('product_variants')
        .select(`
          id,
          sku,
          variant_name,
          price,
          is_active,
          products (
            id,
            name,
            brand
          )
        `)
        .eq('is_active', true)
        .order('sku', { ascending: true });

      if (vErr) throw vErr;
      setVariants((variantsData as any) || []);

      // 4. Fetch store targets from sales_targets for current month/year (Single Source of Truth)
      const { data: targetsData, error: tErr } = await supabase
        .from('sales_targets')
        .select('id, store_id, target_nominal')
        .eq('target_type', 'store')
        .eq('month', selectedMonth)
        .eq('year', selectedYear);

      if (tErr) throw tErr;

      const tMap: Record<string, number> = {};
      (targetsData || []).forEach((t: any) => {
        if (t.store_id) {
          tMap[t.store_id] = Number(t.target_nominal) || 0;
        }
      });
      setStoreTargetsMap(tMap);

      // 5. Fetch user_store_assignments
      const { data: assignData, error: aErr } = await supabase
        .from('user_store_assignments')
        .select('user_id, store_id')
        .eq('is_active', true);

      if (aErr) throw aErr;

      // 6. Fetch daily_transactions for selected month & year
      const startOfMonth = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;
      const lastDay = new Date(selectedYear, selectedMonth, 0).getDate();
      const endOfMonth = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      const { data: txData, error: txErr } = await supabase
        .from('daily_transactions')
        .select(`
          id,
          transaction_date,
          total_omset,
          user_id,
          store_id,
          is_locked,
          updated_at,
          updated_by,
          updated_by_name,
          stores (
            id,
            store_code,
            store_name,
            address
          ),
          profiles:profiles!daily_transactions_user_id_fkey (
            id,
            full_name,
            email
          ),
          daily_transaction_items (
            id,
            variant_id,
            quantity,
            unit_price,
            subtotal,
            product_variants (
              id,
              sku,
              variant_name,
              price,
              products (
                id,
                name,
                brand
              )
            )
          )
        `)
        .gte('transaction_date', startOfMonth)
        .lte('transaction_date', endOfMonth)
        .order('transaction_date', { ascending: false });

      if (txErr) throw txErr;

      setStores(storesData || []);
      setSalesStaff(profilesData || []);
      setAssignments(assignData || []);
      setTransactions((txData as any) || []);

      if (storesData && storesData.length > 0 && !inputStoreId) {
        setInputStoreId(storesData[0].id);
      }
      if (profilesData && profilesData.length > 0 && !inputUserId) {
        setInputUserId(profilesData[0].id);
      }
    } catch (err: any) {
      console.error('Error loading report data:', err);
      setErrorMessage('Gagal memuat transaksi konsolidasi: ' + (err.message || 'Koneksi database bermasalah'));
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear, fetchTeams, inputStoreId, inputUserId]);

  useEffect(() => {
    loadReportData();
  }, [loadReportData]);

  // Synchronize dropdown filter state with active logged-in user role & assigned teams
  useEffect(() => {
    if (!user) return;

    if (user.role === 'team_leader') {
      setFilterTlId(user.id);
      setFilterSalesId('ALL');
    } else if (user.role === 'sales') {
      setFilterSalesId(user.id);
      const userTeam = teams.find(t => t.members.some(m => m.user_id === user.id));
      if (userTeam && userTeam.leader_id) {
        setFilterTlId(userTeam.leader_id);
      } else {
        setFilterTlId('UNASSIGNED');
      }
    } else {
      // Admin: defaults to 'ALL' unless interacted
    }
  }, [user, teams]);

  // Dynamic list of Team Leaders from teams & profiles
  const teamLeadersOptions = useMemo(() => {
    const map = new Map<string, { id: string; full_name: string; team_name?: string }>();
    teams.forEach(t => {
      if (t.leader) {
        map.set(t.leader.id, {
          id: t.leader.id,
          full_name: t.leader.full_name,
          team_name: t.name,
        });
      }
    });
    allTlProfiles.forEach(tl => {
      if (!map.has(tl.id)) {
        map.set(tl.id, {
          id: tl.id,
          full_name: tl.full_name,
          team_name: 'Team Leader',
        });
      }
    });
    return Array.from(map.values());
  }, [teams, allTlProfiles]);

  // Find Sales' Team Leader when logged in as sales
  const salesLeader = useMemo(() => {
    if (user?.role !== 'sales') return null;
    const userTeam = teams.find(t => t.members.some(m => m.user_id === user.id));
    if (userTeam && userTeam.leader) {
      return {
        id: userTeam.leader.id,
        full_name: userTeam.leader.full_name,
        team_name: userTeam.name,
      };
    }
    return null;
  }, [user, teams]);

  // Role-based dropdown disable rules
  const isTlFilterDisabled = user?.role === 'team_leader' || user?.role === 'sales';
  const isSalesFilterDisabled = user?.role === 'sales';

  // Available Sales options based on active role and selected TL
  const availableSalesOptions = useMemo(() => {
    // 1. Sales role: only own self
    if (user?.role === 'sales') {
      return [{ id: user.id, full_name: user.full_name, email: user.email }];
    }

    // 2. Team Leader role: strictly sales belonging to this TL's team
    if (user?.role === 'team_leader') {
      const myTeams = teams.filter(t => t.leader_id === user.id);
      const memberMap = new Map<string, { id: string; full_name: string; email: string }>();
      myTeams.forEach(t => {
        t.members.forEach(m => {
          memberMap.set(m.user_id, { id: m.user_id, full_name: m.full_name, email: m.email });
        });
      });
      return Array.from(memberMap.values());
    }

    // 3. Admin role with a specific TL selected: only sales under that TL
    if (filterTlId !== 'ALL') {
      const selectedTeam = teams.find(t => t.leader_id === filterTlId);
      if (selectedTeam) {
        return selectedTeam.members.map(m => ({ id: m.user_id, full_name: m.full_name, email: m.email }));
      }
    }

    // 4. Admin role with ALL TL selected: all registered sales staff
    return allSalesProfiles;
  }, [user, filterTlId, teams, allSalesProfiles]);

  // Filter change handlers
  const handleTlChange = (newTlId: string) => {
    setFilterTlId(newTlId);
    setFilterSalesId('ALL');
  };

  // Compute scoped user IDs based on dropdown selections
  const filteredUserIds = useMemo(() => {
    // 1. If specific sales selected:
    if (filterSalesId !== 'ALL') {
      return [filterSalesId];
    }

    // 2. If specific TL selected:
    if (filterTlId !== 'ALL') {
      const selectedTeam = teams.find(t => t.leader_id === filterTlId);
      if (selectedTeam) {
        const memberIds = selectedTeam.members.map(m => m.user_id);
        return Array.from(new Set([filterTlId, ...memberIds]));
      }
      return [filterTlId];
    }

    // 3. If Admin with 'ALL' on both:
    if (user?.role === 'admin') {
      return null;
    }

    // 4. If logged in as Sales:
    if (user?.role === 'sales') {
      return [user.id];
    }

    return null;
  }, [filterTlId, filterSalesId, teams, user]);

  // Scoped datasets based on interactive TL & Sales filters
  const effectiveTransactions = useMemo(() => {
    if (filteredUserIds === null) return transactions;
    return transactions.filter(t => filteredUserIds.includes(t.user_id));
  }, [transactions, filteredUserIds]);

  const effectiveAssignments = useMemo(() => {
    if (filteredUserIds === null) return assignments;
    return assignments.filter(a => filteredUserIds.includes(a.user_id));
  }, [assignments, filteredUserIds]);

  const effectiveSalesStaff = useMemo(() => {
    if (filteredUserIds === null) return salesStaff;
    return salesStaff.filter(s => filteredUserIds.includes(s.id));
  }, [salesStaff, filteredUserIds]);

  const effectiveStores = useMemo(() => {
    if (user?.role === 'sales' || filterSalesId !== 'ALL') {
      const storeIds = new Set(effectiveAssignments.map(a => a.store_id));
      effectiveTransactions.forEach(t => storeIds.add(t.store_id));
      return stores.filter(s => storeIds.has(s.id));
    }
    if (filterTlId !== 'ALL') {
      const storeIds = new Set(effectiveAssignments.map(a => a.store_id));
      effectiveTransactions.forEach(t => storeIds.add(t.store_id));
      return stores.filter(s => storeIds.has(s.id));
    }
    return stores;
  }, [stores, user, filterSalesId, filterTlId, effectiveAssignments, effectiveTransactions]);

  // Grand Total Omset from effectiveTransactions
  const grandTotalOmset = useMemo(() => {
    return effectiveTransactions.reduce((acc, curr) => acc + Number(curr.total_omset), 0);
  }, [effectiveTransactions]);

  // Group transactions by store to get exact sum total per branch & evaluate color criteria
  const storeSummaries: StoreBranchSummary[] = effectiveStores.map(st => {
    const branchTxs = effectiveTransactions.filter(t => t.store_id === st.id);
    const sum = branchTxs.reduce((acc, t) => acc + Number(t.total_omset), 0);
    const target = storeTargetsMap[st.id] || 0;
    const achievementPct = target > 0 ? (sum / target) * 100 : 0;
    const pctOfTotal = grandTotalOmset > 0 ? (sum / grandTotalOmset) * 100 : 0;
    const colorCfg = getAchievementColor(achievementPct);

    return {
      storeId: st.id,
      storeCode: st.store_code,
      storeName: st.store_name,
      address: st.address || '',
      totalOmset: sum,
      targetNominal: target,
      achievementPct: achievementPct,
      txCount: branchTxs.length,
      pctOfTotal: pctOfTotal,
      colorCfg: colorCfg,
    };
  });

  // Aggregation for Total Bulan Berjalan per Penugasan (Bukan Per Tanggal)
  const monthlyPlacements: MonthlyPlacementItem[] = [];
  const processedKeys = new Set<string>();

  // 1. Process active user_store_assignments
  effectiveAssignments.forEach((asg) => {
    const u = effectiveSalesStaff.find(s => s.id === asg.user_id);
    const st = effectiveStores.find(store => store.id === asg.store_id);
    if (!u || !st) return;

    const key = `${asg.user_id}_${asg.store_id}`;
    processedKeys.add(key);

    const relatedTxs = effectiveTransactions.filter(t => t.user_id === asg.user_id && t.store_id === asg.store_id);
    const totalOmset = relatedTxs.reduce((acc, t) => acc + Number(t.total_omset), 0);
    const storeTarget = storeTargetsMap[st.id] || 0;
    const achievementPct = storeTarget > 0 ? (totalOmset / storeTarget) * 100 : 0;

    let lastUpdatedAt: string | null = null;
    let lastUpdatedByName: string = '-';
    if (relatedTxs.length > 0) {
      const sortedTxs = [...relatedTxs].sort((a, b) => {
        const timeA = new Date(a.updated_at || a.transaction_date).getTime();
        const timeB = new Date(b.updated_at || b.transaction_date).getTime();
        return timeB - timeA;
      });
      const latestTx = sortedTxs[0];
      lastUpdatedAt = latestTx.updated_at || latestTx.transaction_date;
      lastUpdatedByName = latestTx.updated_by_name || latestTx.profiles?.full_name || u.full_name || 'System';
    }

    monthlyPlacements.push({
      key,
      userId: u.id,
      userName: u.full_name,
      userEmail: u.email,
      storeId: st.id,
      storeCode: st.store_code,
      storeName: st.store_name,
      storeAddress: st.address || '',
      month: selectedMonth,
      year: selectedYear,
      periodLabel: `Bulan ${selectedMonth}/${selectedYear} (Bulan Berjalan)`,
      totalOmsetMonth: totalOmset,
      storeTargetNominal: storeTarget,
      achievementPct: achievementPct,
      txCount: relatedTxs.length,
      primaryTxId: relatedTxs.length > 0 ? relatedTxs[0].id : undefined,
      lastUpdatedAt,
      lastUpdatedByName,
    });
  });

  // 2. Also capture transactions that might not be in assignment table
  effectiveTransactions.forEach((tx) => {
    const key = `${tx.user_id}_${tx.store_id}`;
    if (!processedKeys.has(key)) {
      processedKeys.add(key);

      const u = effectiveSalesStaff.find(s => s.id === tx.user_id) || {
        id: tx.user_id,
        full_name: tx.profiles?.full_name || 'Staf Sales',
        email: tx.profiles?.email || '-',
      };
      const st = effectiveStores.find(store => store.id === tx.store_id) || {
        id: tx.store_id,
        store_code: tx.stores?.store_code || 'STR',
        store_name: tx.stores?.store_name || 'Cabang Toko',
        address: tx.stores?.address || '',
      };

      const relatedTxs = effectiveTransactions.filter(t => t.user_id === tx.user_id && t.store_id === tx.store_id);
      const totalOmset = relatedTxs.reduce((acc, t) => acc + Number(t.total_omset), 0);
      const storeTarget = storeTargetsMap[st.id] || 0;
      const achievementPct = storeTarget > 0 ? (totalOmset / storeTarget) * 100 : 0;

      let lastUpdatedAt: string | null = null;
      let lastUpdatedByName: string = '-';
      if (relatedTxs.length > 0) {
        const sortedTxs = [...relatedTxs].sort((a, b) => {
          const timeA = new Date(a.updated_at || a.transaction_date).getTime();
          const timeB = new Date(b.updated_at || b.transaction_date).getTime();
          return timeB - timeA;
        });
        const latestTx = sortedTxs[0];
        lastUpdatedAt = latestTx.updated_at || latestTx.transaction_date;
        lastUpdatedByName = latestTx.updated_by_name || latestTx.profiles?.full_name || u.full_name || 'System';
      }

      monthlyPlacements.push({
        key,
        userId: u.id,
        userName: u.full_name,
        userEmail: u.email,
        storeId: st.id,
        storeCode: st.store_code,
        storeName: st.store_name,
        storeAddress: st.address || '',
        month: selectedMonth,
        year: selectedYear,
        periodLabel: `Bulan ${selectedMonth}/${selectedYear} (Bulan Berjalan)`,
        totalOmsetMonth: totalOmset,
        storeTargetNominal: storeTarget,
        achievementPct: achievementPct,
        txCount: relatedTxs.length,
        primaryTxId: relatedTxs[0]?.id,
        lastUpdatedAt,
        lastUpdatedByName,
      });
    }
  });

  // Filtered monthly placements
  const filteredMonthlyPlacements = monthlyPlacements.filter(p => {
    const sName = p.storeName.toLowerCase();
    const sCode = p.storeCode.toLowerCase();
    const uName = p.userName.toLowerCase();
    const search = searchTerm.toLowerCase();
    return sName.includes(search) || sCode.includes(search) || uName.includes(search);
  });

  // Filtered daily transactions (from effectiveTransactions)
  const filteredTransactions = effectiveTransactions.filter(tx => {
    const sName = tx.stores?.store_name?.toLowerCase() || '';
    const sCode = tx.stores?.store_code?.toLowerCase() || '';
    const uName = tx.profiles?.full_name?.toLowerCase() || '';
    const search = searchTerm.toLowerCase();
    return sName.includes(search) || sCode.includes(search) || uName.includes(search);
  });

  // Sort Toggle Handlers
  const handleToggleMonthlySort = (field: MonthlySortField) => {
    if (monthlySortField === field) {
      setMonthlySortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setMonthlySortField(field);
      // For numerical omset and percentage, start with descending on first click
      setMonthlySortDirection(field === 'totalOmsetMonth' || field === 'achievementPct' ? 'desc' : 'asc');
    }
  };

  const handleToggleDailySort = (field: DailySortField) => {
    if (dailySortField === field) {
      setDailySortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setDailySortField(field);
      setDailySortDirection(field === 'total_omset' ? 'desc' : 'asc');
    }
  };

  // Sorted Monthly Placements (Total Bulan Berjalan)
  const sortedMonthlyPlacements = useMemo(() => {
    return [...filteredMonthlyPlacements].sort((a, b) => {
      let comparison = 0;
      switch (monthlySortField) {
        case 'period':
          comparison = a.year !== b.year ? a.year - b.year : a.month - b.month;
          break;
        case 'userName':
          comparison = a.userName.localeCompare(b.userName, 'id', { sensitivity: 'base' });
          break;
        case 'storeCode':
          comparison = a.storeCode.localeCompare(b.storeCode, 'id', { numeric: true, sensitivity: 'base' });
          break;
        case 'storeName':
          comparison = a.storeName.localeCompare(b.storeName, 'id', { sensitivity: 'base' });
          break;
        case 'totalOmsetMonth':
          comparison = a.totalOmsetMonth - b.totalOmsetMonth;
          break;
        case 'achievementPct':
          comparison = a.achievementPct - b.achievementPct;
          break;
        case 'lastUpdatedAt': {
          const tA = a.lastUpdatedAt ? new Date(a.lastUpdatedAt).getTime() : 0;
          const tB = b.lastUpdatedAt ? new Date(b.lastUpdatedAt).getTime() : 0;
          comparison = tA - tB;
          break;
        }
        case 'lastUpdatedByName': {
          const nA = a.lastUpdatedByName || '';
          const nB = b.lastUpdatedByName || '';
          comparison = nA.localeCompare(nB, 'id', { sensitivity: 'base' });
          break;
        }
        default:
          comparison = 0;
      }
      return monthlySortDirection === 'asc' ? comparison : -comparison;
    });
  }, [filteredMonthlyPlacements, monthlySortField, monthlySortDirection]);

  // Sorted Daily Transactions (Log Harian)
  const sortedDailyTransactions = useMemo(() => {
    return [...filteredTransactions].sort((a, b) => {
      let comparison = 0;
      switch (dailySortField) {
        case 'transaction_date':
          comparison = new Date(a.transaction_date).getTime() - new Date(b.transaction_date).getTime();
          break;
        case 'userName': {
          const uA = a.profiles?.full_name || '';
          const uB = b.profiles?.full_name || '';
          comparison = uA.localeCompare(uB, 'id', { sensitivity: 'base' });
          break;
        }
        case 'storeCode': {
          const cA = a.stores?.store_code || '';
          const cB = b.stores?.store_code || '';
          comparison = cA.localeCompare(cB, 'id', { numeric: true, sensitivity: 'base' });
          break;
        }
        case 'storeName': {
          const sA = a.stores?.store_name || '';
          const sB = b.stores?.store_name || '';
          comparison = sA.localeCompare(sB, 'id', { sensitivity: 'base' });
          break;
        }
        case 'total_omset':
          comparison = Number(a.total_omset) - Number(b.total_omset);
          break;
        case 'updated_at': {
          const tA = a.updated_at ? new Date(a.updated_at).getTime() : 0;
          const tB = b.updated_at ? new Date(b.updated_at).getTime() : 0;
          comparison = tA - tB;
          break;
        }
        case 'updated_by_name': {
          const nA = a.updated_by_name || '';
          const nB = b.updated_by_name || '';
          comparison = nA.localeCompare(nB, 'id', { sensitivity: 'base' });
          break;
        }
        default:
          comparison = 0;
      }
      return dailySortDirection === 'asc' ? comparison : -comparison;
    });
  }, [filteredTransactions, dailySortField, dailySortDirection]);

  // Human-Readable Labels for Active Sort Display
  const getMonthlySortLabel = (field: MonthlySortField) => {
    switch (field) {
      case 'period': return 'Periode Bulan';
      case 'userName': return 'Nama Sales';
      case 'storeCode': return 'Kode Toko';
      case 'storeName': return 'Toko Cabang';
      case 'totalOmsetMonth': return 'Total Omset';
      case 'achievementPct': return 'Pencapaian Target';
      default: return field;
    }
  };

  const getDailySortLabel = (field: DailySortField) => {
    switch (field) {
      case 'transaction_date': return 'Tanggal';
      case 'userName': return 'Nama Sales';
      case 'storeCode': return 'Kode Toko';
      case 'storeName': return 'Toko Cabang';
      case 'total_omset': return 'Nilai Omset';
      default: return field;
    }
  };

  // Helper renderer for sortable column header
  const renderSortableHeader = (
    label: string,
    field: string,
    currentField: string,
    currentDirection: SortDirection,
    onSort: () => void,
    align: 'left' | 'center' | 'right' = 'left',
    className: string = 'py-2.5 px-3 whitespace-nowrap'
  ) => {
    const isActive = currentField === field;
    return (
      <th
        onClick={onSort}
        className={`${className} cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors select-none group text-[10px] font-semibold uppercase tracking-wider`}
        title={`Urutkan berdasarkan ${label} (${isActive && currentDirection === 'asc' ? 'Klik untuk Z-A / Terbesar' : 'Klik untuk A-Z / Terkecil'})`}
      >
        <div className={`flex items-center space-x-1.5 ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'}`}>
          <span className={isActive ? 'text-teal-700 dark:text-teal-300 font-bold' : 'text-slate-700 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200'}>{label}</span>
          {isActive ? (
            currentDirection === 'asc' ? (
              <ArrowUp className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 stroke-[2.5]" />
            ) : (
              <ArrowDown className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 stroke-[2.5]" />
            )
          ) : (
            <ArrowUpDown className="w-3 h-3 text-slate-500 opacity-60 group-hover:opacity-100 transition-opacity" />
          )}
        </div>
      </th>
    );
  };

  // Filtered variants for modal (Catalog) - Menampilkan seluruh barang terdaftar
  const filteredVariants = useMemo(() => {
    const list = variants.filter(v => {
      const pName = v.products?.name?.toLowerCase() || '';
      const vName = v.variant_name?.toLowerCase() || '';
      const sku = v.sku?.toLowerCase() || '';
      const brand = v.products?.brand?.toLowerCase() || '';
      const search = itemSearchTerm.toLowerCase();
      return pName.includes(search) || vName.includes(search) || sku.includes(search) || brand.includes(search);
    });

    // Urutkan: item yang sudah terupdate/terjual (> 0) berada di urutan atas, lalu diikuti seluruh katalog terdaftar (qty 0)
    return list.slice().sort((a, b) => {
      const qtyA = itemQuantities[a.id] || 0;
      const qtyB = itemQuantities[b.id] || 0;
      if (qtyA > 0 && qtyB === 0) return -1;
      if (qtyA === 0 && qtyB > 0) return 1;
      const nameA = `${a.products?.name || ''} ${a.variant_name || ''}`.toLowerCase();
      const nameB = `${b.products?.name || ''} ${b.variant_name || ''}`.toLowerCase();
      return nameA.localeCompare(nameB);
    });
  }, [variants, itemSearchTerm, itemQuantities]);

  // List of variants that have been sold (> 0) on the active modal date
  const soldVariants = useMemo(() => {
    return variants.filter(v => (itemQuantities[v.id] || 0) > 0);
  }, [variants, itemQuantities]);

  const filteredSoldVariants = useMemo(() => {
    return soldVariants.filter(v => {
      const pName = v.products?.name?.toLowerCase() || '';
      const vName = v.variant_name?.toLowerCase() || '';
      const sku = v.sku?.toLowerCase() || '';
      const brand = v.products?.brand?.toLowerCase() || '';
      const search = itemSearchTerm.toLowerCase();
      return pName.includes(search) || vName.includes(search) || sku.includes(search) || brand.includes(search);
    });
  }, [soldVariants, itemSearchTerm]);

  // 1. Load Items Sold for Specific Date, Store, and Sales Person
  const loadItemsForModalDate = async (userId: string, storeId: string, dateStr: string) => {
    setLoadingItems(true);
    setErrorMessage(null);
    try {
      const { data: tx, error: txErr } = await supabase
        .from('daily_transactions')
        .select('id, total_omset')
        .eq('user_id', userId)
        .eq('store_id', storeId)
        .eq('transaction_date', dateStr)
        .maybeSingle();

      if (txErr) throw txErr;

      const initialQtys: Record<string, number> = {};
      variants.forEach(v => {
        initialQtys[v.id] = 0;
      });

      let hasSoldItems = false;
      if (tx && tx.id) {
        setModalTxId(tx.id);
        const { data: itemsData, error: itemsErr } = await supabase
          .from('daily_transaction_items')
          .select('variant_id, quantity, unit_price')
          .eq('transaction_id', tx.id);

        if (itemsErr) throw itemsErr;

        (itemsData || []).forEach((it: any) => {
          if (it.variant_id) {
            const q = Number(it.quantity) || 0;
            initialQtys[it.variant_id] = q;
            if (q > 0) hasSoldItems = true;
          }
        });
      } else {
        setModalTxId(null);
      }

      setItemQuantities(initialQtys);
      // Selalu default ke tab 'all' agar seluruh data barang terdaftar tampil saat update manual
      setModalActiveTab('all');
    } catch (err: any) {
      console.error('Error fetching daily transaction items:', err);
      setErrorMessage('Gagal memuat rincian item tanggal ' + dateStr + ': ' + err.message);
    } finally {
      setLoadingItems(false);
    }
  };

  // Open Modal directly from Daily Transaction row (Lihat Detail & Edit Item)
  const handleOpenEditItemsDaily = async (tx: TransactionItem) => {
    const txDate = tx.transaction_date;
    const parts = txDate.split('-');
    const year = parseInt(parts[0], 10) || selectedYear;
    const month = parseInt(parts[1], 10) || selectedMonth;

    setSelectedModalDate(txDate);
    setTargetEditItem({
      txId: tx.id,
      userId: tx.user_id,
      userName: tx.profiles?.full_name || 'Sales',
      userEmail: tx.profiles?.email || '',
      storeId: tx.store_id,
      storeName: tx.stores?.store_name || 'Toko',
      storeCode: tx.stores?.store_code || '',
      month: month,
      year: year,
      periodLabel: `Bulan ${month}/${year} (Bulan Berjalan)`,
    });

    setItemSearchTerm('');
    setShowEditItemsModal(true);
    setErrorMessage(null);

    await loadItemsForModalDate(tx.user_id, tx.store_id, txDate);
  };

  // 2. Open Modal for Row (Defaults to Today's date or 1st of active month)
  const handleOpenEditItemsMonthly = async (item: MonthlyPlacementItem) => {
    const now = new Date();
    const isCurrentMonthYear = now.getFullYear() === item.year && (now.getMonth() + 1) === item.month;
    const initialDate = isCurrentMonthYear 
      ? now.toISOString().split('T')[0]
      : `${item.year}-${String(item.month).padStart(2, '0')}-01`;

    setSelectedModalDate(initialDate);
    setTargetEditItem({
      txId: item.primaryTxId,
      userId: item.userId,
      userName: item.userName,
      userEmail: item.userEmail,
      storeId: item.storeId,
      storeName: item.storeName,
      storeCode: item.storeCode,
      month: item.month,
      year: item.year,
      periodLabel: item.periodLabel,
    });

    setItemSearchTerm('');
    setShowEditItemsModal(true);
    setErrorMessage(null);

    await loadItemsForModalDate(item.userId, item.storeId, initialDate);
  };

  // 3. Handle Date Change within Modal (Pertanggal)
  const handleModalDateChange = async (newDate: string) => {
    if (!targetEditItem || !newDate) return;
    setSelectedModalDate(newDate);
    await loadItemsForModalDate(targetEditItem.userId, targetEditItem.storeId, newDate);
  };

  // 4. Download Template from inside Modal (Excel .xlsx with empty quantities for sales to fill)
  // Kolom Kode Toko, Nama Toko, Email Sales, Nama Sales dihilangkan karena relasi penempatan toko & sales sudah terhubung
  const handleDownloadModalTemplate = () => {
    if (!targetEditItem || !selectedModalDate) return;

    try {
      const headers = [
        'No',
        'Tanggal',
        'Brand',
        'Nama Produk',
        'Kode SKU',
        'Nama Varian',
        'Harga Satuan (IDR)',
        'Jumlah Terjual (Qty)'
      ];

      const rows = variants.map((v, idx) => [
        idx + 1,
        selectedModalDate,
        v.products?.brand || 'General',
        v.products?.name || 'Produk',
        v.sku,
        v.variant_name,
        v.price,
        '' // Empty quantity so sales user fills it in
      ]);

      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      ws['!cols'] = [
        { wch: 6 },   // No
        { wch: 14 },  // Tanggal
        { wch: 16 },  // Brand
        { wch: 32 },  // Nama Produk
        { wch: 18 },  // Kode SKU
        { wch: 25 },  // Nama Varian
        { wch: 18 },  // Harga Satuan
        { wch: 20 },  // Jumlah Terjual
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Input_Penjualan");

      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `Template_Penjualan_${targetEditItem.storeCode}_${selectedModalDate}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Error generating Excel template:', err);
      setErrorMessage('Gagal membuat template Excel: ' + err.message);
    }
  };

  // 5. Upload Excel / CSV inside Modal (instantly populates itemQuantities for target store & date)
  // Membaca store dari targetEditItem dan tanggal dari file atau selectedModalDate
  const handleModalFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !targetEditItem) return;

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) throw new Error('File spreadsheet tidak memiliki worksheet.');

      const sheet = wb.Sheets[sheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      if (rows.length === 0) {
        throw new Error('File spreadsheet kosong atau tidak memiliki baris data.');
      }

      // Deteksi tanggal dari baris file (jika dicantumkan)
      let fileDate = '';
      for (const row of rows) {
        for (const key of Object.keys(row)) {
          const k = key.trim().toLowerCase();
          if ((k.includes('tanggal') || k.includes('date')) && !fileDate) {
            const raw = row[key];
            if (typeof raw === 'number' && raw > 30000 && raw < 60000) {
              const d = new Date(Math.round((raw - 25569) * 86400 * 1000));
              fileDate = d.toISOString().split('T')[0];
            } else if (raw) {
              let s = String(raw).trim();
              if (s.includes('/')) {
                const parts = s.split('/');
                if (parts[2]?.length === 4) {
                  s = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                }
              }
              if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
                fileDate = s;
              }
            }
          }
        }
        if (fileDate) break;
      }

      const activeDate = fileDate || selectedModalDate;
      if (fileDate && fileDate !== selectedModalDate) {
        setSelectedModalDate(fileDate);
      }

      const updatedQtys = { ...itemQuantities };
      let matchCount = 0;
      let totalQty = 0;
      let totalOmset = 0;

      for (const row of rows) {
        let rowSku = '';
        let rowQty = NaN;

        for (const key of Object.keys(row)) {
          const lowerKey = key.trim().toLowerCase();
          if (lowerKey.includes('sku') && !rowSku) {
            rowSku = String(row[key]).trim();
          }
          if ((lowerKey.includes('kuantitas') || lowerKey.includes('qty') || lowerKey.includes('jumlah') || lowerKey.includes('terjual')) && isNaN(rowQty)) {
            const raw = row[key];
            if (raw !== '' && raw !== null && raw !== undefined) {
              rowQty = parseInt(String(raw).replace(/[^0-9]/g, ''), 10);
            }
          }
        }

        if (!rowSku || isNaN(rowQty)) continue;

        const foundVariant = variants.find(v => v.sku.toLowerCase() === rowSku.toLowerCase());
        if (foundVariant) {
          const validQty = Math.max(0, rowQty);
          updatedQtys[foundVariant.id] = validQty;
          matchCount++;
          totalQty += validQty;
          totalOmset += validQty * Number(foundVariant.price);
        }
      }

      if (matchCount === 0) {
        throw new Error('Tidak ada kode SKU yang cocok dengan katalog barang master.');
      }

      setItemQuantities(updatedQtys);
      setModalActiveTab('all');
      setSuccessMessage(
        `Berhasil membaca ${matchCount} item untuk penempatan Toko "${targetEditItem.storeName}" (${targetEditItem.storeCode}) pada tanggal ${activeDate}! Total: ${totalQty} unit (${formatIDR(totalOmset)}). Periksa rincian di bawah dan klik Simpan Hasil Penjualan.`
      );
    } catch (err: any) {
      console.error('Error uploading modal spreadsheet:', err);
      setErrorMessage('Gagal memproses file: ' + err.message);
    } finally {
      e.target.value = '';
    }
  };

  // 6. Download General Template from Main Toolbar (Excel .xlsx with empty quantities)
  // Menghilangkan kolom Kode Toko, Nama Toko, Email Sales, Nama Sales
  const handleDownloadGeneralTemplate = () => {
    try {
      const headers = [
        'No',
        'Tanggal',
        'Brand',
        'Nama Produk',
        'Kode SKU',
        'Nama Varian',
        'Harga Satuan (IDR)',
        'Jumlah Terjual (Qty)'
      ];

      const sampleDate = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;

      const rows = variants.map((v, idx) => [
        idx + 1,
        sampleDate,
        v.products?.brand || 'General',
        v.products?.name || 'Produk',
        v.sku,
        v.variant_name,
        v.price,
        '' // Empty quantity so sales only fills in their sold numbers
      ]);

      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      ws['!cols'] = [
        { wch: 6 },   // No
        { wch: 14 },  // Tanggal
        { wch: 16 },  // Brand
        { wch: 32 },  // Nama Produk
        { wch: 18 },  // Kode SKU
        { wch: 25 },  // Nama Varian
        { wch: 18 },  // Harga Satuan
        { wch: 20 },  // Jumlah Terjual
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Input_Penjualan");

      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `Template_Upload_Penjualan_Harian_${selectedYear}_${selectedMonth}.xlsx`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Error generating Excel template:', err);
      setErrorMessage('Gagal membuat template Excel: ' + err.message);
    }
  };

  // 7. Parse and Preview Global Daily Sales Excel / CSV File
  const handleParseGlobalSalesFile = async (file: File) => {
    try {
      setErrorMessage(null);
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) throw new Error('File tidak memiliki worksheet.');

      const sheet = wb.Sheets[sheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      if (rows.length === 0) {
        throw new Error('File spreadsheet kosong atau tidak memiliki baris data.');
      }

      // Deteksi penempatan toko default jika sales yang login
      const myAssignment = user?.id ? assignments.find(a => a.user_id === user.id) : null;
      const defaultStore = myAssignment ? stores.find(s => s.id === myAssignment.store_id) : (stores.length === 1 ? stores[0] : null);

      const groupMap = new Map<string, {
        userId: string;
        userName: string;
        storeId: string;
        storeName: string;
        storeCode: string;
        date: string;
        items: { variantId: string; sku: string; name: string; quantity: number; unitPrice: number; subtotal: number }[];
      }>();

      let rowCount = 0;
      let totalQty = 0;
      let totalOmset = 0;

      for (const row of rows) {
        let dateVal = '';
        let storeCodeVal = '';
        let salesIdentVal = '';
        let skuVal = '';
        let qtyVal = NaN;

        for (const key of Object.keys(row)) {
          const k = key.trim().toLowerCase();
          const val = row[key];

          if ((k.includes('tanggal') || k.includes('date')) && !dateVal) {
            if (typeof val === 'number' && val > 30000 && val < 60000) {
              const d = new Date(Math.round((val - 25569) * 86400 * 1000));
              dateVal = d.toISOString().split('T')[0];
            } else {
              let s = String(val).trim();
              if (s.includes('/')) {
                const parts = s.split('/');
                if (parts[2]?.length === 4) {
                  s = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                }
              }
              dateVal = s;
            }
          } else if ((k.includes('kode toko') || k === 'toko' || k === 'store') && !storeCodeVal) {
            storeCodeVal = String(val).trim();
          } else if ((k.includes('sales') || k.includes('email') || k.includes('user')) && !salesIdentVal) {
            salesIdentVal = String(val).trim();
          } else if (k.includes('sku') && !skuVal) {
            skuVal = String(val).trim();
          } else if ((k.includes('kuantitas') || k.includes('qty') || k.includes('jumlah') || k.includes('terjual')) && isNaN(qtyVal)) {
            if (val !== '' && val !== null && val !== undefined) {
              qtyVal = parseInt(String(val).replace(/[^0-9]/g, ''), 10);
            }
          }
        }

        // Jika tanggal tidak ada di file, defaultkan ke hari ini atau awal bulan
        if (!dateVal) {
          dateVal = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;
        }

        if (!skuVal || isNaN(qtyVal) || qtyVal < 0) continue;

        // Cari Store: Dari kolom jika ada, atau fallback ke penempatan sales yang login
        let foundStore = storeCodeVal 
          ? stores.find(s => s.store_code.toLowerCase() === storeCodeVal.toLowerCase()) 
          : defaultStore;

        if (!foundStore && stores.length > 0) {
          foundStore = stores[0];
        }

        if (!foundStore) continue;

        // Cari Sales: Dari kolom jika ada, atau fallback ke user yang login / penugasan toko
        let foundSales = salesStaff.find(s => 
          (salesIdentVal && s.email.toLowerCase() === salesIdentVal.toLowerCase()) || 
          (salesIdentVal && s.full_name.toLowerCase() === salesIdentVal.toLowerCase())
        );

        if (!foundSales && user?.id) {
          foundSales = salesStaff.find(s => s.id === user.id);
        }

        if (!foundSales) {
          const asg = assignments.find(a => a.store_id === foundStore!.id);
          if (asg) {
            foundSales = salesStaff.find(s => s.id === asg.user_id);
          }
        }

        if (!foundSales && salesStaff.length > 0) {
          foundSales = salesStaff[0];
        }

        if (!foundSales) continue;

        const foundVariant = variants.find(v => v.sku.toLowerCase() === skuVal.toLowerCase());
        if (!foundVariant) continue;

        const groupKey = `${foundSales.id}_${foundStore.id}_${dateVal}`;
        if (!groupMap.has(groupKey)) {
          groupMap.set(groupKey, {
            userId: foundSales.id,
            userName: foundSales.full_name,
            storeId: foundStore.id,
            storeName: foundStore.store_name,
            storeCode: foundStore.store_code,
            date: dateVal,
            items: []
          });
        }

        const group = groupMap.get(groupKey)!;
        const subtotal = qtyVal * foundVariant.price;
        const existingItem = group.items.find(it => it.variantId === foundVariant.id);
        if (existingItem) {
          existingItem.quantity = qtyVal;
          existingItem.subtotal = subtotal;
        } else {
          group.items.push({
            variantId: foundVariant.id,
            sku: foundVariant.sku,
            name: `${foundVariant.products?.name || 'Produk'} (${foundVariant.variant_name})`,
            quantity: qtyVal,
            unitPrice: foundVariant.price,
            subtotal: subtotal
          });
        }

        rowCount++;
        totalQty += qtyVal;
        totalOmset += subtotal;
      }

      if (groupMap.size === 0) {
        throw new Error('Tidak ada data penjualan yang cocok. Harap periksa apakah file memiliki kolom SKU dan Kuantitas Terjual.');
      }

      const distinctDates = Array.from(new Set(Array.from(groupMap.values()).map(g => g.date)));
      const distinctStores = Array.from(new Set(Array.from(groupMap.values()).map(g => `${g.storeName} (${g.storeCode})`)));

      setGlobalUploadPreview({
        totalRows: rowCount,
        totalQty,
        totalOmset,
        distinctDates,
        distinctStores,
        groups: Array.from(groupMap.values())
      });
    } catch (err: any) {
      console.error('Error parsing global sales file:', err);
      setErrorMessage(err.message || 'Gagal membaca file Excel/CSV.');
      setGlobalUploadPreview(null);
    }
  };

  // 8. Execute Global Daily Sales Upload to Supabase
  const handleExecuteGlobalUpload = async () => {
    if (!globalUploadPreview || globalUploadPreview.groups.length === 0) return;

    try {
      setUploadingDailySales(true);
      setErrorMessage(null);

      for (const group of globalUploadPreview.groups) {
        // Check existing transaction for this date, user, and store to ACCUMULATE
        const { data: existingTx } = await supabase
          .from('daily_transactions')
          .select('id, total_omset')
          .eq('user_id', group.userId)
          .eq('store_id', group.storeId)
          .eq('transaction_date', group.date)
          .maybeSingle();

        const existingItemMap: Record<string, number> = {};
        let existingOmset = 0;

        if (existingTx && existingTx.id) {
          existingOmset = Number(existingTx.total_omset) || 0;
          const { data: itemRows } = await supabase
            .from('daily_transaction_items')
            .select('variant_id, quantity')
            .eq('transaction_id', existingTx.id);

          (itemRows || []).forEach((row: any) => {
            if (row.variant_id) {
              existingItemMap[row.variant_id] = Number(row.quantity) || 0;
            }
          });
        }

        // Combine uploaded items on top of existing items
        const combinedMap = { ...existingItemMap };
        group.items.forEach((it: any) => {
          combinedMap[it.variantId] = (combinedMap[it.variantId] || 0) + it.quantity;
        });

        const uploadedOmset = group.items.reduce((acc: number, it: any) => acc + (it.quantity * it.unitPrice), 0);
        const finalOmset = existingOmset + uploadedOmset;

        const { data: newTx, error: txErr } = await supabase
          .from('daily_transactions')
          .upsert({
            user_id: group.userId,
            store_id: group.storeId,
            transaction_date: group.date,
            total_omset: finalOmset,
            updated_at: new Date().toISOString(),
            updated_by: user?.id || group.userId,
            updated_by_name: user?.full_name || group.userName
          }, { onConflict: 'user_id, store_id, transaction_date' })
          .select('id')
          .single();

        if (txErr) throw txErr;

        await supabase
          .from('daily_transaction_items')
          .delete()
          .eq('transaction_id', newTx.id);

        const itemsToInsert = Object.entries(combinedMap)
          .filter(([_, qty]) => qty > 0)
          .map(([varId, qty]) => {
            const v = variants.find(variant => variant.id === varId);
            return {
              transaction_id: newTx.id,
              variant_id: varId,
              quantity: qty,
              unit_price: v ? v.price : 0
            };
          });

        if (itemsToInsert.length > 0) {
          const { error: insItemsErr } = await supabase
            .from('daily_transaction_items')
            .insert(itemsToInsert);

          if (insItemsErr) throw insItemsErr;
        }
      }

      setSuccessMessage(
        `Berhasil mengunggah hasil penjualan harian! ${globalUploadPreview.groups.length} transaksi harian (${globalUploadPreview.totalQty} unit, total omset ${formatIDR(globalUploadPreview.totalOmset)}) berhasil disimpan dan otomatis terakumulasi ke laporan konsolidasi bulanan!`
      );
      setShowGlobalUploadModal(false);
      setGlobalUploadPreview(null);
      await loadReportData();
    } catch (err: any) {
      console.error('Error executing global upload:', err);
      setErrorMessage('Gagal menyimpan hasil penjualan: ' + err.message);
    } finally {
      setUploadingDailySales(false);
    }
  };

  // Stepper handlers
  const handleIncrementItem = (variantId: string) => {
    setItemQuantities(prev => ({
      ...prev,
      [variantId]: (prev[variantId] || 0) + 1
    }));
  };

  const handleDecrementItem = (variantId: string) => {
    setItemQuantities(prev => ({
      ...prev,
      [variantId]: Math.max(0, (prev[variantId] || 0) - 1)
    }));
  };

  const handleSetQuantity = (variantId: string, val: number) => {
    setItemQuantities(prev => ({
      ...prev,
      [variantId]: Math.max(0, val || 0)
    }));
  };

  // Live Summary in Modal
  const summaryTotalQuantity = Object.values(itemQuantities).reduce((acc, qty) => acc + (qty || 0), 0);
  const summaryTotalOmset = variants.reduce((acc, v) => {
    const qty = itemQuantities[v.id] || 0;
    return acc + (qty * Number(v.price));
  }, 0);

  // 9. Handle Save Updated Daily Sales Items from Modal
  const handleSaveUpdatedItems = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetEditItem || !selectedModalDate) return;

    try {
      setSubmitting(true);
      setErrorMessage(null);

      const calculatedOmset = summaryTotalOmset;

      // Upsert transaction for this user, store, and selectedModalDate
      const { data: newTx, error: txErr } = await supabase
        .from('daily_transactions')
        .upsert([
          {
            user_id: targetEditItem.userId,
            store_id: targetEditItem.storeId,
            transaction_date: selectedModalDate,
            total_omset: calculatedOmset,
            updated_at: new Date().toISOString(),
            updated_by: user?.id || targetEditItem.userId,
            updated_by_name: user?.full_name || targetEditItem.userName
          }
        ], { onConflict: 'user_id, store_id, transaction_date' })
        .select()
        .single();

      if (txErr) throw txErr;
      const activeTxId = newTx.id;

      // Delete old items for this transaction
      const { error: delErr } = await supabase
        .from('daily_transaction_items')
        .delete()
        .eq('transaction_id', activeTxId);

      if (delErr) throw delErr;

      // Insert new items where quantity > 0
      const itemsToInsert = variants
        .filter(v => (itemQuantities[v.id] || 0) > 0)
        .map(v => ({
          transaction_id: activeTxId,
          variant_id: v.id,
          quantity: itemQuantities[v.id],
          unit_price: v.price
        }));

      if (itemsToInsert.length > 0) {
        const { error: itemInsErr } = await supabase
          .from('daily_transaction_items')
          .insert(itemsToInsert);

        if (itemInsErr) throw itemInsErr;
      }

      setSuccessMessage(
        `Hasil penjualan tanggal ${selectedModalDate} untuk ${targetEditItem.storeName} berhasil disimpan (${formatIDR(calculatedOmset)})! Laporan konsolidasi bulan ${targetEditItem.month}/${targetEditItem.year} otomatis terakumulasi.`
      );
      setShowEditItemsModal(false);
      setTargetEditItem(null);
      await loadReportData();
    } catch (err: any) {
      console.error('Failed to update daily sales items:', err);
      setErrorMessage('Gagal memperbarui item penjualan: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Quick Seed Demo Data
  const handleSeedSampleData = async () => {
    if (!stores || stores.length === 0 || !salesStaff || salesStaff.length === 0) {
      setErrorMessage('Daftar toko atau staf sales belum tersedia di sistem.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage(null);

      const targetSales = salesStaff[0]; // Budi Pratama
      const storeA = stores[0]; // Cabang A
      const storeB = stores.length > 1 ? stores[1] : stores[0]; // Cabang B
      const storeC = stores.length > 2 ? stores[2] : null;

      const dateStr = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;

      const demoEntries = [
        {
          user_id: targetSales.id,
          store_id: storeA.id,
          transaction_date: dateStr,
          total_omset: 7897000,
        },
        {
          user_id: targetSales.id,
          store_id: storeB.id,
          transaction_date: dateStr,
          total_omset: 1000000,
        }
      ];

      if (storeC && salesStaff.length > 1) {
        demoEntries.push({
          user_id: salesStaff[1].id,
          store_id: storeC.id,
          transaction_date: dateStr,
          total_omset: 5798000,
        });
      }

      for (const entry of demoEntries) {
        await supabase
          .from('daily_transactions')
          .upsert([{
            ...entry,
            updated_at: new Date().toISOString(),
            updated_by: user?.id || entry.user_id,
            updated_by_name: user?.full_name || 'System Demo Seed'
          }], { onConflict: 'user_id, store_id, transaction_date' });
      }

      setSuccessMessage('Data contoh penjualan bulan berjalan berhasil dimuat.');
      await loadReportData();
    } catch (err: any) {
      console.error('Seed demo data error:', err);
      setErrorMessage('Gagal memuat contoh transaksi: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Delete Transaction
  const handleDeleteTransaction = async (txId: string) => {
    if (!window.confirm('Yakin ingin menghapus catatan transaksi omset ini?')) return;

    try {
      const { error } = await supabase
        .from('daily_transactions')
        .delete()
        .eq('id', txId);

      if (error) throw error;
      setSuccessMessage('Catatan transaksi berhasil dihapus.');
      await loadReportData();
    } catch (err: any) {
      console.error('Delete transaction error:', err);
      setErrorMessage('Gagal menghapus transaksi: ' + err.message);
    }
  };

  // CSV Export for Monthly Data (Preserves Active Sort Order)
  const handleExportCSV = () => {
    if (sortedMonthlyPlacements.length === 0) {
      alert('Tidak ada data penjualan bulan berjalan untuk diekspor.');
      return;
    }

    const headers = "Periode,Nama Sales,Email Sales,Kode Toko,Nama Toko Cabang,Target Omset (IDR),Total Omset Bulan Berjalan (IDR),Pencapaian (%),Last Update By,Last Update Date\n";
    const rows = sortedMonthlyPlacements.map(r => {
      return `"${r.periodLabel}","${r.userName}","${r.userEmail}","${r.storeCode}","${r.storeName}",${r.storeTargetNominal},${r.totalOmsetMonth},"${r.achievementPct.toFixed(1)}%","${r.lastUpdatedByName || '-'}","${formatDateTime(r.lastUpdatedAt)}"`;
    }).join("\n");

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Laporan_Konsolidasi_Bulan_Berjalan_${selectedYear}_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-xl font-bold text-white">Laporan Konsolidasi & Rekapitulasi Omset (FR-17)</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Total Bulan Berjalan
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Menampilkan data penjualan akumulasi total bulan berjalan (bukan pertanggal). Realisasi omset toko cabang terikat langsung dengan modul Penetapan Target Penjualan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => loadReportData()}
            disabled={loading}
            title="Refresh data transaksi"
            className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-teal-400' : ''}`} />
          </button>

          <button
            onClick={handleDownloadGeneralTemplate}
            title="Download template Excel (.xlsx) untuk upload hasil penjualan harian"
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 rounded-xl text-xs font-semibold transition-all flex items-center space-x-1.5 cursor-pointer shadow-sm"
          >
            <Download className="w-4 h-4 text-sky-400" />
            <span>Download Template (XLSX)</span>
          </button>

          <button
            onClick={() => {
              setGlobalUploadPreview(null);
              setShowGlobalUploadModal(true);
            }}
            title="Upload file CSV hasil penjualan barang terjual harian"
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 rounded-xl text-xs font-semibold transition-all flex items-center space-x-1.5 cursor-pointer shadow-sm"
          >
            <UploadCloud className="w-4 h-4 text-amber-400" />
            <span>Upload Penjualan Harian</span>
          </button>

          <button
            onClick={handleSeedSampleData}
            disabled={submitting}
            title="Muat data contoh penjualan bulan berjalan"
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-teal-300 border border-slate-700 rounded-xl text-xs font-semibold transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
          >
            <TrendingUp className="w-4 h-4 text-teal-400" />
            <span>Muat Data Contoh</span>
          </button>

          <button 
            onClick={handleExportCSV}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 rounded-xl text-xs font-semibold transition-all flex items-center space-x-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Ekspor CSV</span>
          </button>
        </div>
      </div>

      {/* Notification Alerts */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-rose-300 text-xs animate-fade-in">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-rose-400 hover:text-rose-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-emerald-300 text-xs animate-fade-in">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="text-emerald-400 hover:text-emerald-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Control Bar: Month/Year Filter, Team Leader & Sales Scoping Filters & Total Konsolidasi Display */}
      <div className="glass-panel p-4 rounded-2xl flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Periode Laporan */}
          <div className="flex items-center space-x-2.5 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs">
            <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-slate-400">Periode:</span>
            <select 
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="bg-transparent text-emerald-400 font-bold focus:outline-none cursor-pointer"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => (
                <option key={m} value={m} className="bg-slate-900 text-white">Bulan {m}</option>
              ))}
            </select>
            <select 
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent text-emerald-400 font-bold focus:outline-none cursor-pointer"
            >
              {[2026, 2027, 2028].map(y => (
                <option key={y} value={y} className="bg-slate-900 text-white">{y}</option>
              ))}
            </select>
          </div>

          {/* Filter 1: Team Leader (TL) Dropdown */}
          <div className={`flex items-center space-x-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs transition-opacity ${
            isTlFilterDisabled ? 'bg-slate-900/60 opacity-90' : ''
          }`}>
            <Crown className="w-4 h-4 text-blue-400 shrink-0" />
            <span className="text-slate-400 font-medium">TL:</span>
            <select
              value={filterTlId}
              disabled={isTlFilterDisabled}
              onChange={(e) => handleTlChange(e.target.value)}
              className={`bg-transparent text-white font-medium focus:outline-none text-xs max-w-[180px] truncate ${
                isTlFilterDisabled ? 'cursor-not-allowed text-blue-300 font-bold' : 'cursor-pointer'
              }`}
              title={isTlFilterDisabled ? 'Dropdown Team Leader terkunci sesuai akun Anda' : 'Pilih filter Team Leader'}
            >
              {user?.role === 'admin' && (
                <option value="ALL" className="bg-slate-900 text-white">-- Semua Team Leader --</option>
              )}
              {user?.role === 'team_leader' ? (
                <option value={user.id} className="bg-slate-900 text-white">
                  {user.full_name} (Team Leader Anda)
                </option>
              ) : user?.role === 'sales' ? (
                salesLeader ? (
                  <option value={salesLeader.id} className="bg-slate-900 text-white">
                    {salesLeader.full_name} {salesLeader.team_name ? `(${salesLeader.team_name})` : ''}
                  </option>
                ) : (
                  <option value="UNASSIGNED" className="bg-slate-900 text-slate-400">Tanpa Team Leader</option>
                )
              ) : (
                teamLeadersOptions.map(tl => (
                  <option key={tl.id} value={tl.id} className="bg-slate-900 text-white">
                    {tl.full_name} {tl.team_name ? `(${tl.team_name})` : ''}
                  </option>
                ))
              )}
            </select>
            {isTlFilterDisabled && <Lock className="w-3 h-3 text-slate-500 shrink-0" />}
          </div>

          {/* Filter 2: Sales Dropdown */}
          <div className={`flex items-center space-x-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs transition-opacity ${
            isSalesFilterDisabled ? 'bg-slate-900/60 opacity-90' : ''
          }`}>
            <User className="w-4 h-4 text-teal-400 shrink-0" />
            <span className="text-slate-400 font-medium">Sales:</span>
            <select
              value={filterSalesId}
              disabled={isSalesFilterDisabled}
              onChange={(e) => setFilterSalesId(e.target.value)}
              className={`bg-transparent text-white font-medium focus:outline-none text-xs max-w-[180px] truncate ${
                isSalesFilterDisabled ? 'cursor-not-allowed text-teal-300 font-bold' : 'cursor-pointer'
              }`}
              title={isSalesFilterDisabled ? 'Dropdown Sales terkunci pada akun Anda' : 'Pilih filter staf sales'}
            >
              {isSalesFilterDisabled ? (
                <option value={user?.id || ''} className="bg-slate-900 text-white">
                  {user?.full_name} (Akun Anda)
                </option>
              ) : (
                <>
                  <option value="ALL" className="bg-slate-900 text-white">
                    {user?.role === 'team_leader' ? '-- Semua Sales Anggota Tim --' : '-- Semua Sales Staf --'}
                  </option>
                  {availableSalesOptions.map(s => (
                    <option key={s.id} value={s.id} className="bg-slate-900 text-white">
                      {s.full_name}
                    </option>
                  ))}
                </>
              )}
            </select>
            {isSalesFilterDisabled && <Lock className="w-3 h-3 text-slate-500 shrink-0" />}
          </div>
        </div>

        <div className="flex items-center space-x-6 shrink-0 self-end xl:self-auto">
          <div className="text-xs">
            <span className="text-slate-400 block uppercase text-[10px] font-mono">Toko Terkait</span>
            <span className="font-mono font-bold text-white text-sm">{effectiveStores.length} Cabang</span>
          </div>
          <div className="text-xs border-l border-slate-800 pl-6">
            <span className="text-slate-400 block uppercase text-[10px] font-mono">Total Omset Konsolidasi</span>
            <span className="font-mono font-bold text-emerald-400 text-base">{formatIDR(grandTotalOmset)}</span>
          </div>
        </div>
      </div>

      {/* SECTION: Rekapitulasi Total Penjualan per Cabang Toko (Dengan Indikator Warna Dinamis Sesuai Kriteria) */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Store className="w-4 h-4 text-teal-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Rekapitulasi Total Penjualan per Cabang Toko
            </h3>
          </div>

          {/* KPI Color Legend as Requested */}
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
            <span className="text-slate-400 mr-1">Status Target:</span>
            <span className="px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 font-semibold">
              &lt;25% Merah
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 font-semibold">
              &lt;50% Kuning
            </span>
            <span className="px-2 py-0.5 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-400 font-semibold">
              &lt;75% Biru
            </span>
            <span className="px-2 py-0.5 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300 font-semibold">
              &lt;100% Teal
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-semibold">
              ≥100% Hijau
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {storeSummaries.map((summary) => {
            const { colorCfg } = summary;

            return (
              <div 
                key={summary.storeId}
                className={`glass-panel p-4 rounded-2xl border transition-all flex flex-col justify-between space-y-3 ${colorCfg.cardBorder}`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                      {summary.storeCode}
                    </span>

                    {/* Achievement Percentage Badge with Dynamic Color (Persentase Saja) */}
                    <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${colorCfg.badgeBg} ${colorCfg.badgeBorder} ${colorCfg.badgeText}`}>
                      {summary.achievementPct.toFixed(1)}%
                    </span>
                  </div>

                  <h4 className="text-xs font-bold text-white mt-2 line-clamp-1">{summary.storeName}</h4>
                  <p className="text-[10px] text-slate-400 line-clamp-1">{summary.address || 'Cabang Resmi'}</p>
                </div>

                <div className="pt-2 border-t border-slate-800/80 space-y-2">
                  <div>
                    <span className="text-[10px] text-slate-500 uppercase font-mono block">
                      Total Omset Bulan Berjalan
                    </span>
                    <span className={`text-base font-bold font-mono block mt-0.5 ${colorCfg.omsetText}`}>
                      {formatIDR(summary.totalOmset)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                    <span>Target: {formatIDR(summary.targetNominal)}</span>
                    <span className={colorCfg.badgeText}>Pencapaian: {summary.achievementPct.toFixed(1)}%</span>
                  </div>

                  {/* Dynamic Progress Bar */}
                  <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden border border-slate-800">
                    <div 
                      className={`h-full rounded-full transition-all bg-gradient-to-r ${colorCfg.progressGradient}`}
                      style={{ width: `${Math.min(100, summary.achievementPct)}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION: Rekapitulasi Penjualan Bulan Berjalan (Bukan Per Tanggal) */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Rincian Penjualan Terkonsolidasi Bulan Berjalan
              </h3>
              <p className="text-[11px] text-slate-400">
                Data terakumulasi total bulan berjalan per penugasan cabang (bukan pertanggal harian).
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* View Switcher: Monthly vs Daily */}
            <div className="flex items-center p-0.5 bg-slate-900 border border-slate-800 rounded-xl text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode('monthly')}
                className={`px-3 py-1 rounded-lg transition-all cursor-pointer font-medium ${
                  viewMode === 'monthly' ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                Total Bulan Berjalan
              </button>
              <button
                type="button"
                onClick={() => setViewMode('daily')}
                className={`px-3 py-1 rounded-lg transition-all cursor-pointer font-medium ${
                  viewMode === 'daily' ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                Log Harian
              </button>
            </div>

            {/* Active Sort Pill Indicator */}
            <div className="hidden lg:flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-mono">
              <span className="text-slate-400">Sort:</span>
              <span className="text-teal-300 font-bold">
                {viewMode === 'monthly' ? getMonthlySortLabel(monthlySortField) : getDailySortLabel(dailySortField)}
              </span>
              <span className="text-teal-400 font-bold">
                {(viewMode === 'monthly' ? monthlySortDirection : dailySortDirection) === 'asc' ? '▲ ASC' : '▼ DESC'}
              </span>
            </div>

            <div className="relative w-48 sm:w-60">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input 
                type="text"
                placeholder="Cari toko atau sales..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-teal-500 transition-colors"
              />
            </div>
          </div>
        </div>

        {/* TABEL VIEW 1: Total Bulan Berjalan (Default & Sesuai Permintaan User) */}
        {viewMode === 'monthly' ? (
          <div className="glass-panel rounded-2xl border border-slate-800/80 overflow-x-auto shadow-sm">
            {loading ? (
              <div className="p-12 flex flex-col items-center justify-center space-y-3 text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-teal-400" />
                <p className="text-xs font-mono">Memuat rekapitulasi penjualan bulan berjalan...</p>
              </div>
            ) : sortedMonthlyPlacements.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-xs space-y-3">
                <p>Belum ada data penugasan atau penjualan pada periode bulan berjalan.</p>
                <button
                  onClick={handleSeedSampleData}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-teal-300 rounded-xl text-xs font-semibold border border-slate-700 inline-flex items-center space-x-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Muat Contoh Penjualan Bulan Berjalan</span>
                </button>
              </div>
            ) : (
              <table className="w-full text-left text-xs min-w-[960px]">
                <thead className="bg-slate-900/60 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                  <tr>
                    {renderSortableHeader('Bulan / Periode', 'period', monthlySortField, monthlySortDirection, () => handleToggleMonthlySort('period'))}
                    {renderSortableHeader('Nama Sales', 'userName', monthlySortField, monthlySortDirection, () => handleToggleMonthlySort('userName'))}
                    {renderSortableHeader('Kode Toko', 'storeCode', monthlySortField, monthlySortDirection, () => handleToggleMonthlySort('storeCode'))}
                    {renderSortableHeader('Toko Cabang Penempatan', 'storeName', monthlySortField, monthlySortDirection, () => handleToggleMonthlySort('storeName'))}
                    {renderSortableHeader('Total Omset', 'totalOmsetMonth', monthlySortField, monthlySortDirection, () => handleToggleMonthlySort('totalOmsetMonth'), 'right')}
                    {renderSortableHeader('Pencapaian', 'achievementPct', monthlySortField, monthlySortDirection, () => handleToggleMonthlySort('achievementPct'), 'center')}
                    {renderSortableHeader('Last Update By', 'lastUpdatedByName', monthlySortField, monthlySortDirection, () => handleToggleMonthlySort('lastUpdatedByName'))}
                    {renderSortableHeader('Last Update Date', 'lastUpdatedAt', monthlySortField, monthlySortDirection, () => handleToggleMonthlySort('lastUpdatedAt'))}
                    <th className="py-2.5 px-3 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {sortedMonthlyPlacements.map((item) => {
                    const colorCfg = getAchievementColor(item.achievementPct);

                    return (
                      <tr key={item.key} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-teal-300 font-mono text-[11px] font-medium inline-flex items-center space-x-1.5">
                            <Calendar className="w-3 h-3 text-teal-400 shrink-0" />
                            <span>Bulan {item.month}/{item.year}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-white">
                          <div className="flex items-center space-x-2">
                            <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <div className="min-w-0">
                              <span className="block text-xs font-semibold whitespace-nowrap">{item.userName}</span>
                              <span className="text-[10px] text-slate-400 font-mono block whitespace-nowrap">{item.userEmail}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-teal-400 text-xs whitespace-nowrap font-semibold">{item.storeCode}</td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-white text-xs block whitespace-nowrap">{item.storeName}</span>
                          {item.storeAddress && (
                            <span className="text-[10px] text-slate-400 block truncate max-w-[170px]">{item.storeAddress}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-xs whitespace-nowrap">
                          <span className={colorCfg.omsetText}>
                            {formatIDR(item.totalOmsetMonth)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold border inline-block ${colorCfg.badgeBg} ${colorCfg.badgeBorder} ${colorCfg.badgeText}`}>
                            {item.achievementPct.toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-[11px] font-medium inline-flex items-center space-x-1.5">
                            <UserCheck className="w-3 h-3 text-blue-400 shrink-0" />
                            <span>{item.lastUpdatedByName || '-'}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 inline-flex items-center space-x-1.5">
                            <Clock className="w-3 h-3 text-emerald-400 shrink-0" />
                            <span>{formatDateTime(item.lastUpdatedAt)}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <button
                            onClick={() => handleOpenEditItemsMonthly(item)}
                            className="px-2.5 py-1.5 bg-teal-500/10 hover:bg-teal-500/20 text-teal-300 border border-teal-500/30 rounded-xl text-xs font-semibold inline-flex items-center space-x-1.5 transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                            title="Update hasil penjualan bulan berjalan dengan item terjual"
                          >
                            <Pencil className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                            <span>Update Penjualan</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-slate-900/80 font-semibold border-t border-slate-700">
                  <tr>
                    <td colSpan={4} className="py-2.5 px-3 text-slate-300 text-right whitespace-nowrap">Total Akumulasi Bulan Berjalan:</td>
                    <td className="py-2.5 px-3 text-right font-mono text-emerald-400 text-sm whitespace-nowrap">
                      {formatIDR(grandTotalOmset)}
                    </td>
                    <td colSpan={4}></td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        ) : (
          /* TABEL VIEW 2: Log Harian (Jika Dibutuhkan) */
          <div className="glass-panel rounded-2xl border border-slate-800/80 overflow-x-auto shadow-sm">
            <table className="w-full text-left text-xs min-w-[960px]">
              <thead className="bg-slate-900/60 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                <tr>
                  {renderSortableHeader('Tanggal', 'transaction_date', dailySortField, dailySortDirection, () => handleToggleDailySort('transaction_date'))}
                  {renderSortableHeader('Nama Sales', 'userName', dailySortField, dailySortDirection, () => handleToggleDailySort('userName'))}
                  {renderSortableHeader('Kode Toko', 'storeCode', dailySortField, dailySortDirection, () => handleToggleDailySort('storeCode'))}
                  {renderSortableHeader('Toko Cabang Penempatan', 'storeName', dailySortField, dailySortDirection, () => handleToggleDailySort('storeName'))}
                  <th className="py-2.5 px-3 text-left text-[10px] font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap">Rincian Item Terjual</th>
                  {renderSortableHeader('Nilai Omset', 'total_omset', dailySortField, dailySortDirection, () => handleToggleDailySort('total_omset'), 'right')}
                  {renderSortableHeader('Last Update By', 'updated_by_name', dailySortField, dailySortDirection, () => handleToggleDailySort('updated_by_name'))}
                  {renderSortableHeader('Last Update Date', 'updated_at', dailySortField, dailySortDirection, () => handleToggleDailySort('updated_at'))}
                  <th className="py-2.5 px-3 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400 whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {sortedDailyTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-slate-400 whitespace-nowrap">{tx.transaction_date}</td>
                    <td className="py-2.5 px-3 font-medium text-white whitespace-nowrap">{tx.profiles?.full_name || 'Sales'}</td>
                    <td className="py-2.5 px-3 font-mono text-teal-400 text-xs whitespace-nowrap">{tx.stores?.store_code || '-'}</td>
                    <td className="py-2.5 px-3">
                      <span className="font-semibold text-white text-xs block whitespace-nowrap">{tx.stores?.store_name || '-'}</span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {tx.daily_transaction_items && tx.daily_transaction_items.length > 0 ? (
                        <div className="flex flex-col">
                          <span className="px-2 py-0.5 rounded-lg bg-teal-500/10 border border-teal-500/30 text-teal-300 font-semibold text-[11px] inline-flex items-center space-x-1 w-fit">
                            <Package className="w-3 h-3 text-teal-400 shrink-0" />
                            <span>{tx.daily_transaction_items.length} item ({tx.daily_transaction_items.reduce((acc, it) => acc + (it.quantity || 0), 0)} unit)</span>
                          </span>
                          <span className="text-[10px] text-slate-400 mt-0.5 max-w-[220px] truncate" title={tx.daily_transaction_items.map(it => `${it.product_variants?.products?.name || 'Produk'} (${it.quantity}x)`).join(', ')}>
                            {tx.daily_transaction_items.map(it => `${it.product_variants?.products?.name || 'Produk'} (${it.quantity}x)`).join(', ')}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500 font-mono">-</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-400 text-xs whitespace-nowrap">
                      {formatIDR(Number(tx.total_omset))}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-[11px] font-medium inline-flex items-center space-x-1.5">
                        <UserCheck className="w-3 h-3 text-blue-400 shrink-0" />
                        <span>{tx.updated_by_name || tx.profiles?.full_name || '-'}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 inline-flex items-center space-x-1.5">
                        <Clock className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span>{formatDateTime(tx.updated_at)}</span>
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center space-x-1.5">
                        <button
                          onClick={() => handleOpenEditItemsDaily(tx)}
                          className="px-2.5 py-1.5 bg-teal-500/10 hover:bg-teal-500/20 text-teal-300 border border-teal-500/30 rounded-xl text-xs font-semibold inline-flex items-center space-x-1.5 transition-all shadow-sm cursor-pointer whitespace-nowrap"
                          title="Lihat rincian item barang & edit kuantitas hasil penjualan"
                        >
                          <Eye className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                          <span>Detail & Edit</span>
                        </button>
                        <button
                          onClick={() => handleDeleteTransaction(tx.id)}
                          className="p-1.5 hover:bg-rose-500/20 text-slate-500 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                          title="Hapus transaksi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL 1: Update Hasil Penjualan Harian & Rincian Item Terjual (Pertanggal) */}
      {showEditItemsModal && targetEditItem && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="glass-panel p-6 rounded-3xl max-w-2xl w-full border border-slate-700 shadow-2xl animate-scale-up flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-800 pb-4 mb-4">
              <div className="flex-1">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
                    <Package className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Detail Penjualan Item Barang & Update Hasil Penjualan</h3>
                    <p className="text-xs text-slate-400">
                      Rincian barang terjual pertanggal. Anda dapat menyesuaikan kuantitas (edit), menambah barang, atau mengunggah CSV. Omset otomatis dihitung ulang dan terakumulasi.
                    </p>
                  </div>
                </div>

                {/* Metadata & Interactive Date Filter (Pertanggal) */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 mt-3 text-[11px] font-mono">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Filter Tanggal (Date Picker Interaktif Langsung Muncul saat Diklik) */}
                    <div 
                      onClick={() => {
                        try {
                          modalDatePickerRef.current?.showPicker?.();
                        } catch {
                          modalDatePickerRef.current?.focus();
                        }
                      }}
                      className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-teal-500/50 hover:border-teal-400 hover:bg-slate-800 text-teal-300 shadow-sm cursor-pointer transition-all group"
                      title="Klik di sini untuk langsung membuka kalender (pilih tanggal hari ini atau tanggal yang terlewat)"
                    >
                      <Calendar className="w-3.5 h-3.5 text-teal-400 group-hover:scale-110 transition-transform shrink-0" />
                      <span className="text-slate-400 font-sans font-medium text-xs">Tanggal:</span>
                      <input
                        ref={modalDatePickerRef}
                        type="date"
                        value={selectedModalDate}
                        max={new Date().toISOString().split('T')[0]}
                        onChange={(e) => handleModalDateChange(e.target.value)}
                        onClick={(e) => {
                          e.stopPropagation();
                          try {
                            (e.target as any).showPicker?.();
                          } catch (_) {}
                        }}
                        className="bg-transparent text-teal-300 font-mono font-bold focus:outline-none cursor-pointer text-xs [color-scheme:dark]"
                        title="Klik untuk memilih tanggal penjualan"
                      />
                    </div>

                    <span className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 flex items-center space-x-1.5">
                      <Store className="w-3.5 h-3.5 text-teal-400" />
                      <span className="font-semibold text-white">{targetEditItem.storeName}</span>
                      <span className="text-teal-400">({targetEditItem.storeCode})</span>
                    </span>

                    <span className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 flex items-center space-x-1.5">
                      <User className="w-3.5 h-3.5 text-blue-400" />
                      <span className="font-semibold text-white">{targetEditItem.userName}</span>
                    </span>
                  </div>

                  {/* Action Buttons: Download Template & Upload Excel/CSV for this Day */}
                  <div className="flex items-center space-x-1.5">
                    <button
                      type="button"
                      onClick={handleDownloadModalTemplate}
                      title="Download template Excel (.xlsx) kosong untuk diisi quantity penjualan tanggal ini"
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 text-[11px] font-semibold inline-flex items-center space-x-1.5 cursor-pointer shadow-sm transition-all"
                    >
                      <Download className="w-3.5 h-3.5 text-sky-400" />
                      <span>Download Template (XLSX)</span>
                    </button>

                    <label
                      title="Upload file Excel (.xlsx, .xls) atau CSV barang terjual untuk tanggal ini"
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-teal-300 border border-slate-700 text-[11px] font-semibold inline-flex items-center space-x-1.5 cursor-pointer shadow-sm transition-all"
                    >
                      <Upload className="w-3.5 h-3.5 text-teal-400" />
                      <span>Upload Excel / CSV</span>
                      <input 
                        type="file" 
                        accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" 
                        onChange={handleModalFileUpload} 
                        className="hidden" 
                      />
                    </label>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => {
                  setShowEditItemsModal(false);
                  setTargetEditItem(null);
                }}
                className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg cursor-pointer ml-2"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* View Tab Switcher: Semua Barang Terdaftar vs Hanya Item Terjual */}
            <div className="flex items-center space-x-2 my-2 border-b border-slate-800 pb-2">
              <button
                type="button"
                onClick={() => setModalActiveTab('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  modalActiveTab === 'all'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-teal-300" />
                <span>Semua Barang Terdaftar ({variants.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setModalActiveTab('sold')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  modalActiveTab === 'sold'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                <Package className="w-3.5 h-3.5 text-teal-300" />
                <span>Hanya Item Terjual ({soldVariants.length})</span>
              </button>
            </div>

            {/* Search Filter for Product List */}
            <div className="relative mb-3">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input 
                type="text"
                placeholder={modalActiveTab === 'sold' ? "Cari nama barang / SKU di item terjual..." : "Cari di seluruh barang terdaftar (nama barang, brand, kode SKU)..."}
                value={itemSearchTerm}
                onChange={(e) => setItemSearchTerm(e.target.value)}
                className="w-full bg-slate-900/90 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 transition-colors"
              />
            </div>

            {/* List Barang dengan Stepper - dan + */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-2.5 my-1">
              {loadingItems ? (
                <div className="p-10 flex flex-col items-center justify-center space-y-2 text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin text-teal-400" />
                  <span className="text-xs font-mono">Memuat rincian transaksi tanggal {selectedModalDate}...</span>
                </div>
              ) : modalActiveTab === 'sold' && soldVariants.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs bg-slate-900/40 rounded-2xl border border-slate-800 flex flex-col items-center space-y-3">
                  <Package className="w-8 h-8 text-slate-600" />
                  <p>Belum ada rincian item barang yang dicatat terjual untuk tanggal <b>{selectedModalDate}</b>.</p>
                  <button
                    type="button"
                    onClick={() => setModalActiveTab('all')}
                    className="px-3.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-medium text-xs flex items-center space-x-1.5 transition-all cursor-pointer shadow-sm"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Lihat Semua Barang Terdaftar ({variants.length})</span>
                  </button>
                </div>
              ) : (modalActiveTab === 'sold' ? filteredSoldVariants : filteredVariants).length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-xs bg-slate-900/40 rounded-2xl border border-slate-800">
                  Tidak ditemukan barang yang sesuai dengan kata kunci pencarian.
                </div>
              ) : (
                (modalActiveTab === 'sold' ? filteredSoldVariants : filteredVariants).map((item) => {
                  const qty = itemQuantities[item.id] || 0;
                  const itemSubtotal = qty * Number(item.price);

                  return (
                    <div 
                      key={item.id}
                      className={`p-3.5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        qty > 0 
                          ? 'bg-slate-900/90 border-emerald-500/40 shadow-sm shadow-emerald-500/5' 
                          : 'bg-slate-900/40 border-slate-800/80 hover:border-slate-700'
                      }`}
                    >
                      {/* Product Detail */}
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-blue-500/15 text-blue-400 border border-blue-500/30 uppercase">
                            {item.products?.brand || 'General'}
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-teal-300 font-semibold border border-teal-500/30">
                            {item.sku}
                          </span>
                          {qty > 0 ? (
                            <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                              <span>Terupdate: {qty} Unit</span>
                            </span>
                          ) : (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                              0 Unit
                            </span>
                          )}
                          <span className="text-xs font-bold text-white">
                            {item.products?.name || 'Produk'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-1">
                          {item.variant_name}
                        </p>
                        <div className="flex items-center space-x-3 mt-1 text-[11px] font-mono">
                          <span className="text-slate-400">Harga Satuan:</span>
                          <span className="text-emerald-400 font-semibold">{formatIDR(item.price)}</span>
                        </div>
                      </div>

                      {/* Stepper Buttons: [-] and [+] with Quantity and Subtotal */}
                      <div className="flex items-center justify-between sm:justify-end space-x-3 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-800">
                        {/* Stepper Control */}
                        <div className="flex items-center space-x-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                          <button
                            type="button"
                            onClick={() => handleDecrementItem(item.id)}
                            disabled={qty <= 0}
                            className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors cursor-pointer"
                            title="Kurang 1 item"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          <input
                            type="number"
                            min="0"
                            value={qty}
                            onChange={(e) => handleSetQuantity(item.id, parseInt(e.target.value) || 0)}
                            className="w-12 text-center bg-transparent text-xs font-mono font-bold text-white focus:outline-none"
                          />

                          <button
                            type="button"
                            onClick={() => handleIncrementItem(item.id)}
                            className="w-7 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center transition-colors shadow-sm shadow-emerald-600/30 cursor-pointer"
                            title="Tambah 1 item"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Subtotal */}
                        <div className="text-right min-w-[105px]">
                          <span className="text-[10px] text-slate-500 uppercase font-mono block">Subtotal</span>
                          <span className={`text-xs font-mono font-bold ${qty > 0 ? 'text-emerald-400' : 'text-slate-500'}`}>
                            {formatIDR(itemSubtotal)}
                          </span>
                        </div>

                        {/* Quick Delete / Reset to 0 */}
                        {qty > 0 && (
                          <button
                            type="button"
                            onClick={() => handleSetQuantity(item.id, 0)}
                            className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                            title="Hapus item ini dari penjualan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Bottom Summary Bar */}
            <div className="pt-4 mt-3 border-t border-slate-800 space-y-3">
              {/* Linked Indicator Callout */}
              <div className="p-3 rounded-2xl bg-teal-500/10 border border-teal-500/30 flex items-start space-x-2.5 text-[11px] text-teal-300">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-teal-400 mt-0.5" />
                <div>
                  <span className="font-bold block text-teal-200">
                    Input Per Tanggal & Akumulasi Otomatis ke Laporan Bulanan:
                  </span>
                  <span>
                    Item tersimpan untuk tanggal <b>{selectedModalDate}</b>. Seluruh omset harian pada bulan ini otomatis terakumulasi ke dalam <b>Laporan Konsolidasi</b> dan mengupdate realisasi omset pada <b>Penetapan Target Penjualan Bulanan (FR-16)</b>.
                  </span>
                </div>
              </div>

              {/* Aggregated Totals Footer */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/90 p-4 rounded-2xl border border-slate-800">
                <div className="flex items-center space-x-6">
                  <div>
                    <span className="text-[10px] font-mono text-slate-400 uppercase block">Terjual ({selectedModalDate})</span>
                    <span className="text-sm font-mono font-bold text-white">{summaryTotalQuantity} Unit</span>
                  </div>
                  <div className="border-l border-slate-800 pl-6">
                    <span className="text-[10px] font-mono text-slate-400 uppercase block">Omset Tanggal Ini</span>
                    <span className="text-base font-mono font-bold text-emerald-400">{formatIDR(summaryTotalOmset)}</span>
                  </div>
                  <div className="border-l border-slate-800 pl-6 hidden md:block">
                    <span className="text-[10px] font-mono text-slate-400 uppercase block">Akumulasi Bulan {targetEditItem.month}/{targetEditItem.year}</span>
                    <span className="text-sm font-mono font-bold text-teal-400">
                      {formatIDR(
                        effectiveTransactions
                          .filter(t => t.user_id === targetEditItem.userId && t.store_id === targetEditItem.storeId && t.transaction_date !== selectedModalDate)
                          .reduce((acc, t) => acc + Number(t.total_omset), 0) + summaryTotalOmset
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEditItemsModal(false);
                      setTargetEditItem(null);
                    }}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium cursor-pointer transition-colors"
                  >
                    Batal
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveUpdatedItems}
                    disabled={submitting}
                    className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 cursor-pointer disabled:opacity-50 transition-all"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Menyimpan...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Simpan Hasil Penjualan</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Global Daily Sales Upload Modal (Upload CSV Hasil Penjualan Harian) */}
      {showGlobalUploadModal && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="glass-panel p-6 rounded-3xl max-w-2xl w-full border border-slate-700 shadow-2xl animate-scale-up flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-800 pb-4 mb-4">
              <div className="flex items-center space-x-2">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Upload Hasil Penjualan Harian (CSV)</h3>
                  <p className="text-xs text-slate-400">
                    Unggah file CSV barang terjual perhari. Transaksi disimpan per tanggal dan otomatis diakumulasikan ke laporan bulanan.
                  </p>
                </div>
              </div>

              <button 
                onClick={() => {
                  setShowGlobalUploadModal(false);
                  setGlobalUploadPreview(null);
                }}
                className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Template Download Banner */}
            <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs mb-4">
              <div className="flex items-center space-x-2.5 text-slate-300">
                <FileSpreadsheet className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Belum memiliki format template Excel penjualan harian?</span>
              </div>
              <button
                type="button"
                onClick={handleDownloadGeneralTemplate}
                className="px-3 py-1.5 bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 rounded-xl text-xs font-semibold inline-flex items-center space-x-1.5 cursor-pointer transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Template Excel (.xlsx)</span>
              </button>
            </div>

            {/* File Dropzone */}
            <div className="border-2 border-dashed border-slate-700 hover:border-teal-500 rounded-2xl p-6 text-center transition-colors mb-4 bg-slate-900/30">
              <UploadCloud className="w-8 h-8 mx-auto text-slate-500 mb-2" />
              <p className="text-xs font-semibold text-white mb-1">
                Pilih atau seret file Excel / CSV penjualan harian ke sini
              </p>
              <p className="text-[11px] text-slate-400 mb-3">
                Mendukung format .xlsx, .xls, .csv (Kolom: Tanggal, Kode Toko, Email Sales, Brand, SKU, Kuantitas Terjual)
              </p>
              <label className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-teal-300 border border-slate-700 rounded-xl text-xs font-semibold inline-flex items-center space-x-1.5 cursor-pointer shadow-sm transition-all">
                <Upload className="w-3.5 h-3.5" />
                <span>Pilih File Excel / CSV</span>
                <input 
                  type="file" 
                  accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" 
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleParseGlobalSalesFile(f);
                  }}
                  className="hidden" 
                />
              </label>
            </div>

            {/* Preview Section if file is parsed */}
            {globalUploadPreview && (
              <div className="flex-1 overflow-y-auto space-y-3 mb-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-mono">TOTAL ITEM</span>
                    <span className="text-sm font-bold text-white font-mono">{globalUploadPreview.totalQty} Unit</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-mono">TOTAL OMSET</span>
                    <span className="text-sm font-bold text-emerald-400 font-mono">{formatIDR(globalUploadPreview.totalOmset)}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-mono">TANGGAL</span>
                    <span className="text-xs font-bold text-teal-300 font-mono line-clamp-1">{globalUploadPreview.distinctDates.join(', ')}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block font-mono">CABANG TOKO</span>
                    <span className="text-xs font-bold text-sky-300 font-mono line-clamp-1">{globalUploadPreview.distinctStores.length} Toko</span>
                  </div>
                </div>

                <div className="border border-slate-800 rounded-2xl overflow-hidden max-h-52 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900 text-slate-400 uppercase text-[10px] font-mono sticky top-0">
                      <tr>
                        <th className="py-2 px-3">Tanggal</th>
                        <th className="py-2 px-3">Toko Cabang</th>
                        <th className="py-2 px-3">Sales</th>
                        <th className="py-2 px-3 text-right">Qty Item</th>
                        <th className="py-2 px-3 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300 font-mono text-[11px]">
                      {globalUploadPreview.groups.map((grp: any, idx: number) => {
                        const grpQty = grp.items.reduce((acc: number, it: any) => acc + it.quantity, 0);
                        const grpOmset = grp.items.reduce((acc: number, it: any) => acc + (it.quantity * it.unitPrice), 0);
                        return (
                          <tr key={idx} className="hover:bg-slate-800/20">
                            <td className="py-2 px-3 text-teal-300">{grp.date}</td>
                            <td className="py-2 px-3 font-sans font-medium text-white">{grp.storeName} ({grp.storeCode})</td>
                            <td className="py-2 px-3 font-sans">{grp.userName}</td>
                            <td className="py-2 px-3 text-right">{grpQty} Unit</td>
                            <td className="py-2 px-3 text-right text-emerald-400 font-bold">{formatIDR(grpOmset)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-800 flex items-center justify-end space-x-2">
              <button
                type="button"
                onClick={() => {
                  setShowGlobalUploadModal(false);
                  setGlobalUploadPreview(null);
                }}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium cursor-pointer transition-colors"
              >
                Tutup
              </button>

              <button
                type="button"
                disabled={!globalUploadPreview || uploadingDailySales}
                onClick={handleExecuteGlobalUpload}
                className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 cursor-pointer disabled:opacity-50 transition-all"
              >
                {uploadingDailySales ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memproses Upload Penjualan...</span>
                  </>
                ) : (
                  <>
                    <CheckCheck className="w-4 h-4" />
                    <span>Simpan & Akumulasikan Penjualan</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
