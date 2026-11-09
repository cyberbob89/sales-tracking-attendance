import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { 
  Award, 
  TrendingUp, 
  DollarSign, 
  Users, 
  Download, 
  Plus, 
  Edit, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  X, 
  Search, 
  Filter, 
  Calendar, 
  Sparkles,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  ChevronRight
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import * as XLSX from 'xlsx';

export interface IncentiveSchemeItem {
  id: string;
  tier_name: string;
  min_achievement_pct: number;
  max_achievement_pct: number | null;
  reward_amount: number;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface SalesIncentiveRow {
  userId: string;
  salesName: string;
  email: string;
  storeNames?: string;
  storesCount?: number;
  targetNominal: number;
  actualOmset: number;
  achievementPct: number;
  eligibleTier: IncentiveSchemeItem | null;
  rewardAmount: number;
}

interface IncentiveManagementProps {
  activeTab?: 'summary' | 'schemes';
  onTabChange?: (tab: 'summary' | 'schemes') => void;
}

export const IncentiveManagement: React.FC<IncentiveManagementProps> = ({
  activeTab: propTab,
  onTabChange
}) => {
  const { user } = useAuthStore();
  const { hasMenuAccess } = useRbacStore();

  const canSummary = hasMenuAccess(user?.role, 'incentive_summary');
  const canSchemes = hasMenuAccess(user?.role, 'incentive_schemes');
  const defaultTab: 'summary' | 'schemes' = canSummary ? 'summary' : 'schemes';

  const [internalTab, setInternalTab] = useState<'summary' | 'schemes'>(defaultTab);

  const activeTab = useMemo(() => {
    const candidate = propTab || internalTab;
    if (candidate === 'summary' && canSummary) return 'summary';
    if (candidate === 'schemes' && canSchemes) return 'schemes';
    return defaultTab;
  }, [propTab, internalTab, canSummary, canSchemes, defaultTab]);

  const setActiveTab = (t: 'summary' | 'schemes') => {
    setInternalTab(t);
    if (onTabChange) onTabChange(t);
  };
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Month & Year Filter
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [searchQuery, setSearchQuery] = useState('');

  // Data states
  const [schemes, setSchemes] = useState<IncentiveSchemeItem[]>([]);
  const [salesRows, setSalesRows] = useState<SalesIncentiveRow[]>([]);

  // Modal Scheme State
  const [isSchemeModalOpen, setIsSchemeModalOpen] = useState(false);
  const [editingScheme, setEditingScheme] = useState<IncentiveSchemeItem | null>(null);
  const [schemeName, setSchemeName] = useState('');
  const [schemeMinPct, setSchemeMinPct] = useState<number>(100);
  const [schemeMaxPct, setSchemeMaxPct] = useState<string>('');
  const [schemeReward, setSchemeReward] = useState<number>(1000000);
  const [schemeDescription, setSchemeDescription] = useState('');
  const [schemeIsActive, setSchemeIsActive] = useState(true);

  // Currency Formatter
  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const triggerSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 3500);
  };

  // Load Data
  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);

      // 1. Fetch Incentive Schemes
      const { data: schemeData, error: sErr } = await supabase
        .from('incentive_schemes')
        .select('*')
        .order('min_achievement_pct', { ascending: true });

      if (sErr) throw sErr;
      const loadedSchemes: IncentiveSchemeItem[] = schemeData || [];
      setSchemes(loadedSchemes);

      // 2. Fetch Sales Users
      const { data: salesUsers, error: uErr } = await supabase
        .from('profiles')
        .select('id, full_name, email, role')
        .eq('role', 'sales')
        .eq('is_active', true)
        .order('full_name', { ascending: true });

      if (uErr) throw uErr;

      // 3. Fetch user_store_assignments (Penugasan Toko dari Laporan Konsolidasi)
      const { data: assignData, error: aErr } = await supabase
        .from('user_store_assignments')
        .select('user_id, store_id, is_active')
        .eq('is_active', true);

      if (aErr) throw aErr;

      // 4. Fetch Stores
      const { data: storesData, error: stErr } = await supabase
        .from('stores')
        .select('id, store_code, store_name, address')
        .eq('is_active', true);

      if (stErr) throw stErr;
      const storeMap: Record<string, { store_code: string; store_name: string }> = {};
      (storesData || []).forEach((s) => {
        storeMap[s.id] = { store_code: s.store_code, store_name: s.store_name };
      });

      // 5. Fetch Store Targets from sales_targets (Single Source of Truth Laporan Konsolidasi)
      const { data: targets, error: tErr } = await supabase
        .from('sales_targets')
        .select('*')
        .order('year', { ascending: false })
        .order('month', { ascending: false });

      if (tErr) throw tErr;

      const getStoreTarget = (storeId: string): number => {
        const exact = (targets || []).find(
          (t: any) =>
            t.store_id === storeId &&
            t.target_type === 'store' &&
            t.month === selectedMonth &&
            t.year === selectedYear
        );
        if (exact) return Number(exact.target_nominal) || 0;

        const latest = (targets || []).find(
          (t: any) => t.store_id === storeId && t.target_type === 'store'
        );
        return latest ? Number(latest.target_nominal) || 0 : 0;
      };

      // 6. Fetch Actual Transactions from daily_transactions (Laporan Konsolidasi)
      const startIso = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;
      const lastDay = new Date(selectedYear, selectedMonth, 0).getDate();
      const endIso = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      const { data: txs, error: txErr } = await supabase
        .from('daily_transactions')
        .select('user_id, store_id, total_omset, transaction_date')
        .gte('transaction_date', startIso)
        .lte('transaction_date', endIso);

      if (txErr) throw txErr;

      // Active schemes sorted descending to find best matching tier
      const activeTiers = [...loadedSchemes]
        .filter((s) => s.is_active)
        .sort((a, b) => b.min_achievement_pct - a.min_achievement_pct);

      // 7. Map rows using Laporan Konsolidasi (Omset Realisasi & Target per Penugasan)
      const rows: SalesIncentiveRow[] = (salesUsers || []).map((u) => {
        const userAssignments = (assignData || []).filter((a) => a.user_id === u.id);
        const userStoreIds = userAssignments.map((a) => a.store_id);
        const userStoreNames = userStoreIds
          .map((id) => storeMap[id]?.store_name)
          .filter(Boolean)
          .join(', ');

        // Target Konsolidasi: akumulasi target toko cabang penempatan sales di Laporan Konsolidasi
        let target = 0;
        userStoreIds.forEach((sId) => {
          target += getStoreTarget(sId);
        });

        // Realisasi Omset Konsolidasi: total transaksi pada penempatan toko sales di Laporan Konsolidasi
        const userTxs = (txs || []).filter(
          (t) => t.user_id === u.id && (userStoreIds.length === 0 || userStoreIds.includes(t.store_id))
        );
        const actual = userTxs.reduce((sum, t) => sum + Number(t.total_omset || 0), 0);
        const pct = target > 0 ? (actual / target) * 100 : 0;

        // Match highest eligible tier
        let eligibleTier: IncentiveSchemeItem | null = null;
        for (const tier of activeTiers) {
          const passMin = pct >= tier.min_achievement_pct;
          const passMax = tier.max_achievement_pct === null || pct <= tier.max_achievement_pct;
          if (passMin && passMax) {
            eligibleTier = tier;
            break;
          }
        }

        const reward = eligibleTier ? eligibleTier.reward_amount : 0;

        return {
          userId: u.id,
          salesName: u.full_name,
          email: u.email,
          storeNames: userStoreNames || 'Belum Ada Penempatan',
          storesCount: userStoreIds.length,
          targetNominal: target,
          actualOmset: actual,
          achievementPct: pct,
          eligibleTier,
          rewardAmount: reward,
        };
      });

      setSalesRows(rows);
    } catch (err: any) {
      console.error('loadData error:', err);
      setErrorMessage(err.message || 'Gagal memuat kalkulasi insentif sales');
    } finally {
      setIsLoading(false);
    }
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle Export Excel
  const handleExportExcel = () => {
    const headers = [
      'Nama Sales',
      'Email Sales',
      'Cabang Penempatan (Laporan Konsolidasi)',
      'Bulan/Tahun',
      'Target Omset (IDR)',
      'Realisasi Omset (IDR)',
      'Pencapaian (%)',
      'Kualifikasi Tier',
      'Nominal Insentif (IDR)',
    ];

    const data = salesRows.map((r) => [
      r.salesName,
      r.email,
      r.storeNames || '-',
      `${selectedMonth}/${selectedYear}`,
      r.targetNominal,
      r.actualOmset,
      r.achievementPct.toFixed(1) + '%',
      r.eligibleTier ? r.eligibleTier.tier_name : 'Belum Memenuhi Syarat',
      r.rewardAmount,
    ]);

    const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rekap_Insentif');
    XLSX.writeFile(wb, `Rekap_Insentif_Sales_${selectedMonth}_${selectedYear}.xlsx`);
  };

  // Open Scheme Modal
  const handleOpenCreateScheme = () => {
    setEditingScheme(null);
    setSchemeName('');
    setSchemeMinPct(100);
    setSchemeMaxPct('');
    setSchemeReward(1000000);
    setSchemeDescription('');
    setSchemeIsActive(true);
    setIsSchemeModalOpen(true);
  };

  const handleOpenEditScheme = (scheme: IncentiveSchemeItem) => {
    setEditingScheme(scheme);
    setSchemeName(scheme.tier_name);
    setSchemeMinPct(scheme.min_achievement_pct);
    setSchemeMaxPct(scheme.max_achievement_pct !== null ? String(scheme.max_achievement_pct) : '');
    setSchemeReward(scheme.reward_amount);
    setSchemeDescription(scheme.description || '');
    setSchemeIsActive(scheme.is_active);
    setIsSchemeModalOpen(true);
  };

  // Submit Scheme
  const handleSaveScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schemeName.trim()) return;

    try {
      setIsSaving(true);
      const maxVal = schemeMaxPct.trim() !== '' ? parseFloat(schemeMaxPct) : null;

      if (editingScheme) {
        const { error } = await supabase
          .from('incentive_schemes')
          .update({
            tier_name: schemeName.trim(),
            min_achievement_pct: schemeMinPct,
            max_achievement_pct: maxVal,
            reward_amount: schemeReward,
            description: schemeDescription.trim() || null,
            is_active: schemeIsActive,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingScheme.id);

        if (error) throw error;
        triggerSuccess(`Skema insentif "${schemeName}" berhasil diperbarui.`);
      } else {
        const { error } = await supabase
          .from('incentive_schemes')
          .insert({
            tier_name: schemeName.trim(),
            min_achievement_pct: schemeMinPct,
            max_achievement_pct: maxVal,
            reward_amount: schemeReward,
            description: schemeDescription.trim() || null,
            is_active: schemeIsActive,
          });

        if (error) throw error;
        triggerSuccess(`Skema insentif baru "${schemeName}" berhasil dibuat.`);
      }

      setIsSchemeModalOpen(false);
      await loadData();
    } catch (err: any) {
      console.error('handleSaveScheme error:', err);
      setErrorMessage(err.message || 'Gagal menyimpan skema insentif');
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle Scheme Status
  const handleToggleSchemeStatus = async (scheme: IncentiveSchemeItem) => {
    try {
      const next = !scheme.is_active;
      const { error } = await supabase
        .from('incentive_schemes')
        .update({ is_active: next, updated_at: new Date().toISOString() })
        .eq('id', scheme.id);

      if (error) throw error;
      triggerSuccess(`Status tier "${scheme.tier_name}" diubah menjadi ${next ? 'Aktif' : 'Non-Aktif'}.`);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal mengubah status skema');
    }
  };

  // Delete Scheme
  const handleDeleteScheme = async (id: string, name: string) => {
    if (!window.confirm(`Yakin ingin menghapus skema tier "${name}"?`)) return;
    try {
      const { error } = await supabase.from('incentive_schemes').delete().eq('id', id);
      if (error) throw error;
      triggerSuccess(`Skema "${name}" berhasil dihapus.`);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menghapus skema');
    }
  };

  // KPI Calculations
  const totalProjectedIncentive = salesRows.reduce((acc, r) => acc + r.rewardAmount, 0);
  const eligibleSalesCount = salesRows.filter((r) => r.rewardAmount > 0).length;
  const avgAchievement = salesRows.length > 0 
    ? salesRows.reduce((acc, r) => acc + r.achievementPct, 0) / salesRows.length 
    : 0;

  const filteredSalesRows = salesRows.filter((r) => 
    r.salesName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.email.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Award className="w-5 h-5 text-amber-400" />
              <span>Insentif & Komisi Penjualan Sales (FR-20)</span>
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
              Kalkulator Komisi
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Kalkulasi otomatis proyeksi insentif dan bonus sales berdasarkan persentase pencapaian omset vs target bulanan.
          </p>
        </div>

        <div className="flex items-center space-x-2 self-start sm:self-auto">
          {activeTab === 'summary' && (
            <button
              onClick={handleExportExcel}
              disabled={isLoading || salesRows.length === 0}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold flex items-center space-x-2 cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>Download Rekap (.XLSX)</span>
            </button>
          )}

          {activeTab === 'schemes' && (
            <button
              onClick={handleOpenCreateScheme}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-teal-600/20 transition-all flex items-center space-x-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Tier Skema</span>
            </button>
          )}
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

      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Total Proyeksi Insentif</p>
            <p className="text-lg font-bold text-amber-400">{formatIDR(totalProjectedIncentive)}</p>
          </div>
        </div>

        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Sales Lolos Reward</p>
            <p className="text-lg font-bold text-white">{eligibleSalesCount} <span className="text-xs font-normal text-slate-400">/ {salesRows.length} Sales</span></p>
          </div>
        </div>

        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0 border border-blue-500/20">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Rata-rata Target Tercapai</p>
            <p className="text-lg font-bold text-blue-300">{avgAchievement.toFixed(1)}%</p>
          </div>
        </div>

        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center shrink-0 border border-purple-500/20">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Skema Tier Aktif</p>
            <p className="text-lg font-bold text-purple-300">{schemes.filter(s => s.is_active).length} <span className="text-xs font-normal text-slate-400">Tingkatan</span></p>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex space-x-2">
          {canSummary && (
            <button
              onClick={() => setActiveTab('summary')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'summary'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Rekapitulasi Insentif Sales
            </button>
          )}
          {canSchemes && (
            <button
              onClick={() => setActiveTab('schemes')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'schemes'
                  ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Master Aturan & Skema Tier ({schemes.length})
            </button>
          )}
        </div>

        {/* Month & Year Select */}
        {activeTab === 'summary' && (
          <div className="flex items-center space-x-2">
            <Calendar className="w-4 h-4 text-slate-400" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="bg-slate-900 border border-slate-800 text-xs text-white rounded-lg px-2 py-1 focus:outline-none focus:border-amber-500"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                <option key={m} value={m}>
                  Bulan {m}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-slate-900 border border-slate-800 text-xs text-white rounded-lg px-2 py-1 focus:outline-none focus:border-amber-500"
            >
              {[2026, 2027, 2028].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Tab 1: Rekapitulasi Insentif */}
      {activeTab === 'summary' && (
        <div className="space-y-4">
          <div className="p-3 bg-teal-500/10 border border-teal-500/30 rounded-xl flex items-center justify-between text-xs text-teal-300">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
              <span>
                Target dan Realisasi Omset disinkronkan langsung dari <b>Laporan Konsolidasi & Rekapitulasi Omset (FR-17)</b> berdasarkan cabang penempatan resmi masing-masing sales.
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="relative w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari sales..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>
            <p className="text-[11px] text-slate-400">
              Periode Evaluasi: <span className="text-amber-400 font-mono font-bold">{selectedMonth}/{selectedYear}</span>
            </p>
          </div>

          {isLoading ? (
            <div className="glass-panel p-12 text-center text-slate-400 rounded-2xl border border-slate-800 space-y-3">
              <Loader2 className="w-6 h-6 animate-spin text-amber-400 mx-auto" />
              <p className="text-xs font-mono">Menghitung proyeksi insentif sales...</p>
            </div>
          ) : filteredSalesRows.length === 0 ? (
            <div className="glass-panel p-12 text-center text-slate-400 rounded-2xl border border-slate-800 space-y-2">
              <Users className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-xs">Tidak ada data sales aktif atau target pada periode ini.</p>
            </div>
          ) : (
            <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400 font-mono text-[10px] uppercase tracking-wider">
                      <th className="py-3 px-4">Nama Sales & Penempatan Konsolidasi</th>
                      <th className="py-3 px-4 text-right">Target Omset</th>
                      <th className="py-3 px-4 text-right">Realisasi Omset</th>
                      <th className="py-3 px-4 text-center">% Pencapaian</th>
                      <th className="py-3 px-4">Kualifikasi Tier</th>
                      <th className="py-3 px-4 text-right">Estimasi Bonus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredSalesRows.map((row) => {
                      const isTargetMet = row.achievementPct >= 100;
                      return (
                        <tr key={row.userId} className="hover:bg-slate-800/40 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-white">{row.salesName}</div>
                            <div className="text-[10px] text-teal-300 font-mono mt-0.5">
                              📍 {row.storeNames}
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono">{row.email}</div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-slate-300">
                            {formatIDR(row.targetNominal)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-white">
                            {formatIDR(row.actualOmset)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold font-mono ${
                              row.achievementPct >= 120 
                                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                : isTargetMet
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : row.achievementPct >= 80
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-slate-800 text-slate-400 border border-slate-700'
                            }`}>
                              {row.achievementPct.toFixed(1)}%
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {row.eligibleTier ? (
                              <div className="flex items-center space-x-1.5">
                                <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                <span className="font-medium text-amber-300">{row.eligibleTier.tier_name}</span>
                              </div>
                            ) : (
                              <span className="text-slate-500 italic text-[11px]">Belum Capai Target Minimal</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span className={`font-mono font-bold text-sm ${
                              row.rewardAmount > 0 ? 'text-emerald-400' : 'text-slate-500'
                            }`}>
                              {formatIDR(row.rewardAmount)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Master Skema Tier */}
      {activeTab === 'schemes' && (
        <div className="space-y-4">
          <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400 font-mono text-[10px] uppercase tracking-wider">
                    <th className="py-3 px-4">Nama Tier Skema</th>
                    <th className="py-3 px-4">Rentang Pencapaian</th>
                    <th className="py-3 px-4 text-right">Reward Bonus (IDR)</th>
                    <th className="py-3 px-4">Deskripsi / Ketentuan</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {schemes.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white flex items-center space-x-2">
                          <Award className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>{s.tier_name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">
                        {s.min_achievement_pct}% {s.max_achievement_pct !== null ? `- ${s.max_achievement_pct}%` : 'ke atas (Unlimited)'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400 text-sm">
                        {formatIDR(s.reward_amount)}
                      </td>
                      <td className="py-3 px-4 text-slate-400 max-w-xs truncate">
                        {s.description || '-'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <button
                          onClick={() => handleToggleSchemeStatus(s)}
                          className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer border"
                          style={{
                            backgroundColor: s.is_active ? 'rgba(16, 185, 129, 0.15)' : 'rgba(100, 116, 139, 0.15)',
                            borderColor: s.is_active ? 'rgba(16, 185, 129, 0.4)' : 'rgba(100, 116, 139, 0.3)',
                            color: s.is_active ? '#34d399' : '#94a3b8'
                          }}
                        >
                          {s.is_active ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                              <span>Aktif</span>
                            </>
                          ) : (
                            <>
                              <X className="w-3 h-3 text-slate-400" />
                              <span>Non-Aktif</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1">
                          <button
                            onClick={() => handleOpenEditScheme(s)}
                            className="p-1.5 text-slate-400 hover:text-amber-300 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                            title="Edit Skema"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteScheme(s.id, s.tier_name)}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                            title="Hapus Skema"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Skema */}
      {isSchemeModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
                  <Award className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-bold text-white">
                  {editingScheme ? 'Edit Aturan Skema Insentif' : 'Tambah Tier Skema Insentif Baru'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsSchemeModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveScheme} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nama Tier / Skema <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Gold Tier (120% - 139%)"
                  value={schemeName}
                  onChange={(e) => setSchemeName(e.target.value)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Min Pencapaian (%) <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={schemeMinPct}
                    onChange={(e) => setSchemeMinPct(parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Maks Pencapaian (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Kosongkan jika unlimited"
                    value={schemeMaxPct}
                    onChange={(e) => setSchemeMaxPct(e.target.value)}
                    className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nominal Reward Bonus (IDR) <span className="text-rose-400">*</span>
                </label>
                <input
                  type="number"
                  required
                  value={schemeReward}
                  onChange={(e) => setSchemeReward(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-emerald-400 font-bold font-mono focus:outline-none focus:border-amber-500"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Setara: {formatIDR(schemeReward)}
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Deskripsi / Keterangan
                </label>
                <textarea
                  rows={2}
                  placeholder="Keterangan aturan bonus..."
                  value={schemeDescription}
                  onChange={(e) => setSchemeDescription(e.target.value)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-800/60 rounded-xl border border-slate-700/60">
                <span className="text-xs text-white">Status Keaktifan Skema</span>
                <button
                  type="button"
                  onClick={() => setSchemeIsActive(!schemeIsActive)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                    schemeIsActive
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {schemeIsActive ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                  <span>{schemeIsActive ? 'Aktif' : 'Non-Aktif'}</span>
                </button>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsSchemeModalOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-amber-600/20 transition-all flex items-center space-x-2 cursor-pointer disabled:opacity-50"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSaving ? 'Menyimpan...' : 'Simpan Skema'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

