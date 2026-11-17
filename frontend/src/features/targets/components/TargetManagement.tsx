import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Target, 
  Save, 
  Check, 
  User, 
  Store, 
  RefreshCw, 
  Loader2, 
  Calendar, 
  DollarSign, 
  TrendingUp, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  MapPin, 
  Pencil,
  Layers,
  ArrowRight
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { formatNominalInput, parseNominalInput } from '../../../lib/formatters';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import { getAchievementColor } from '../../reports/components/ReportView';

interface StoreInfo {
  id: string;
  store_code: string;
  store_name: string;
  address: string;
}

interface SalesStaffTargetItem {
  userId: string;
  fullName: string;
  email: string;
  role: string;
  avatarUrl?: string;
  assignedStores: {
    store: StoreInfo;
    targetNominal: number; // Single source of truth from sales_targets for this store!
    realizedOmset: number; // Realized sell-out from daily_transactions
    targetId?: string;
  }[];
}

interface StoreTargetItem {
  storeId: string;
  storeCode: string;
  storeName: string;
  address: string;
  targetNominal: number;
  realizedOmset: number;
  assignedStaffNames: string[];
  targetId?: string;
}

interface TargetManagementProps {
  activeView?: 'sales' | 'stores';
  onViewChange?: (view: 'sales' | 'stores') => void;
}

export const TargetManagement: React.FC<TargetManagementProps> = ({
  activeView: propView,
  onViewChange
}) => {
  const { user } = useAuthStore();
  const { hasMenuAccess } = useRbacStore();

  const canSales = hasMenuAccess(user?.role, 'target_sales');
  const canStores = hasMenuAccess(user?.role, 'target_stores');
  const defaultView: 'sales' | 'stores' = canSales ? 'sales' : 'stores';

  const [salesStaffTargets, setSalesStaffTargets] = useState<SalesStaffTargetItem[]>([]);
  const [storeTargets, setStoreTargets] = useState<StoreTargetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [internalView, setInternalView] = useState<'sales' | 'stores'>(defaultView);

  const activeView = useMemo(() => {
    const candidate = propView || internalView;
    if (candidate === 'sales' && canSales) return 'sales';
    if (candidate === 'stores' && canStores) return 'stores';
    return defaultView;
  }, [propView, internalView, canSales, canStores, defaultView]);

  const setActiveView = (v: 'sales' | 'stores') => {
    setInternalView(v);
    if (onViewChange) onViewChange(v);
  };

  // Month & Year Selector (Synchronized with Master Toko!)
  const [targetMonth, setTargetMonth] = useState<number>(new Date().getMonth() + 1);
  const [targetYear, setTargetYear] = useState<number>(2026);

  // Quick Edit Target Modal
  const [showEditTargetModal, setShowEditTargetModal] = useState(false);
  const [editStoreId, setEditStoreId] = useState<string>('');
  const [editStoreName, setEditStoreName] = useState<string>('');
  const [editTargetNominal, setEditTargetNominal] = useState<number>(0);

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

  // Fetch unified data from Supabase
  const loadTargetData = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

      // 1. Fetch active stores
      const { data: storesData, error: sErr } = await supabase
        .from('stores')
        .select('*')
        .eq('is_active', true)
        .order('store_code', { ascending: true });

      if (sErr) throw sErr;
      const allStores: StoreInfo[] = storesData || [];

      // 2. Fetch sales profiles
      const { data: profilesData, error: pErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'sales')
        .order('full_name', { ascending: true });

      if (pErr) throw pErr;

      // 3. Fetch user_store_assignments
      const { data: assignData, error: aErr } = await supabase
        .from('user_store_assignments')
        .select('user_id, store_id')
        .eq('is_active', true);

      if (aErr) throw aErr;

      // 4. Fetch store targets from sales_targets for current month/year (SINGLE SOURCE OF TRUTH!)
      const { data: targetsData, error: tErr } = await supabase
        .from('sales_targets')
        .select('id, store_id, target_nominal, updated_at')
        .eq('target_type', 'store')
        .eq('month', targetMonth)
        .eq('year', targetYear);

      if (tErr) throw tErr;

      // Store ID -> Target Nominal & Target ID mapping
      const storeTargetMap: Record<string, { nominal: number; id: string }> = {};
      (targetsData || []).forEach((t: any) => {
        if (t.store_id) {
          storeTargetMap[t.store_id] = {
            nominal: Number(t.target_nominal),
            id: t.id,
          };
        }
      });

      // 5. Fetch transactions to compute realized omset
      const startOfMonth = `${targetYear}-${String(targetMonth).padStart(2, '0')}-01`;
      const lastDay = new Date(targetYear, targetMonth, 0).getDate();
      const endOfMonth = `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      const { data: txData } = await supabase
        .from('daily_transactions')
        .select('user_id, store_id, total_omset')
        .gte('transaction_date', startOfMonth)
        .lte('transaction_date', endOfMonth);

      // Compute realized omset mapping per user & per store
      const userStoreRealized: Record<string, Record<string, number>> = {};
      const storeTotalRealized: Record<string, number> = {};

      (txData || []).forEach((tx: any) => {
        const uId = tx.user_id;
        const sId = tx.store_id;
        const val = Number(tx.total_omset) || 0;

        if (!userStoreRealized[uId]) userStoreRealized[uId] = {};
        userStoreRealized[uId][sId] = (userStoreRealized[uId][sId] || 0) + val;

        storeTotalRealized[sId] = (storeTotalRealized[sId] || 0) + val;
      });

      // Mapping user assignments
      const userStoresMap: Record<string, string[]> = {};
      const storeUsersMap: Record<string, string[]> = {};

      (assignData || []).forEach((a: any) => {
        if (!userStoresMap[a.user_id]) userStoresMap[a.user_id] = [];
        userStoresMap[a.user_id].push(a.store_id);

        if (!storeUsersMap[a.store_id]) storeUsersMap[a.store_id] = [];
        storeUsersMap[a.store_id].push(a.user_id);
      });

      // Format Sales-centric Target Structure (Grouped per user, with multiple stores)
      const formattedSales: SalesStaffTargetItem[] = (profilesData || []).map((p: any) => {
        const sIds = userStoresMap[p.id] || [];
        const assigned = sIds.map((sId: string) => {
          const store = allStores.find(st => st.id === sId) || {
            id: sId,
            store_code: 'STR',
            store_name: 'Cabang Toko',
            address: '',
          };
          const targetObj = storeTargetMap[sId] || { nominal: 0, id: '' };
          // Realisasi omset diambil dari sum total penjualan per cabang di Laporan Konsolidasi & Rekapitulasi Omset
          const branchSumRealized = storeTotalRealized[sId] || 0;

          return {
            store,
            targetNominal: targetObj.nominal,
            realizedOmset: branchSumRealized,
            targetId: targetObj.id,
          };
        });

        return {
          userId: p.id,
          fullName: p.full_name,
          email: p.email,
          role: p.role,
          avatarUrl: p.avatar_url,
          assignedStores: assigned,
        };
      });

      // Format Store-centric Target Structure
      const formattedStores: StoreTargetItem[] = allStores.map(st => {
        const targetObj = storeTargetMap[st.id] || { nominal: 0, id: '' };
        const staffIds = storeUsersMap[st.id] || [];
        const staffNames = (profilesData || [])
          .filter((p: any) => staffIds.includes(p.id))
          .map((p: any) => p.full_name);

        return {
          storeId: st.id,
          storeCode: st.store_code,
          storeName: st.store_name,
          address: st.address,
          targetNominal: targetObj.nominal,
          realizedOmset: storeTotalRealized[st.id] || 0,
          assignedStaffNames: staffNames,
          targetId: targetObj.id,
        };
      });

      setSalesStaffTargets(formattedSales);
      setStoreTargets(formattedStores);
    } catch (err: any) {
      console.error('Error loading target data:', err);
      setErrorMessage('Gagal memuat target penjualan: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [targetMonth, targetYear]);

  useEffect(() => {
    loadTargetData();
  }, [loadTargetData]);

  // Open Edit Target Modal for a store
  const handleOpenEditTarget = (storeId: string, storeName: string, currentTarget: number) => {
    setEditStoreId(storeId);
    setEditStoreName(storeName);
    setEditTargetNominal(currentTarget);
    setShowEditTargetModal(true);
  };

  // Save Target Nominal to Supabase sales_targets (SHARED WITH MASTER TOKO!)
  const handleSaveTargetNominal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStoreId) return;

    try {
      setSaving(true);
      setErrorMessage(null);

      // Check if row exists in sales_targets
      const { data: existingTarget } = await supabase
        .from('sales_targets')
        .select('id')
        .eq('target_type', 'store')
        .eq('store_id', editStoreId)
        .eq('month', targetMonth)
        .eq('year', targetYear)
        .maybeSingle();

      if (existingTarget) {
        // Update existing row
        const { error: updErr } = await supabase
          .from('sales_targets')
          .update({
            target_nominal: editTargetNominal,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingTarget.id);

        if (updErr) throw updErr;
      } else {
        // Insert new row
        const { error: insErr } = await supabase
          .from('sales_targets')
          .insert([
            {
              target_type: 'store',
              store_id: editStoreId,
              month: targetMonth,
              year: targetYear,
              target_nominal: editTargetNominal,
            }
          ]);

        if (insErr) throw insErr;
      }

      setSuccessMessage(`Target omset untuk "${editStoreName}" periode ${targetMonth}/${targetYear} berhasil disimpan.`);
      setShowEditTargetModal(false);
      await loadTargetData();
    } catch (err: any) {
      console.error('Save target nominal error:', err);
      setErrorMessage('Gagal menyimpan target: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Aggregated Stats
  const grandTotalStoreTarget = storeTargets.reduce((acc, s) => acc + s.targetNominal, 0);
  const grandTotalRealized = storeTargets.reduce((acc, s) => acc + s.realizedOmset, 0);
  const overallPct = grandTotalStoreTarget > 0 ? (grandTotalRealized / grandTotalStoreTarget) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-white">Penetapan Target Penjualan Bulanan (FR-16)</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Target Synced (Master Toko)
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Realisasi Synced (Laporan Konsolidasi)
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Target omset tersinkronisasi dari Master Toko, dan Realisasi Omset dihitung otomatis dari sum total penjualan per cabang di Laporan Konsolidasi & Rekapitulasi Omset.
          </p>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={() => loadTargetData()}
            disabled={loading}
            title="Muat ulang dari database"
            className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Metrics Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel p-4 rounded-2xl border border-slate-800">
          <span className="text-[10px] font-mono uppercase text-slate-400 block">Total Target Omset (Toko Cabang)</span>
          <div className="mt-1">
            <span className="text-2xl font-bold text-white block">{formatIDR(grandTotalStoreTarget)}</span>
            <span className="text-[10px] text-emerald-400 font-mono">Bulan {targetMonth}/{targetYear} (Database Synced)</span>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-800">
          <span className="text-[10px] font-mono uppercase text-slate-400 block">Akumulasi Realisasi Omset</span>
          <div className="mt-1">
            <span className="text-2xl font-bold text-emerald-400 block">{formatIDR(grandTotalRealized)}</span>
            <span className="text-[10px] text-slate-400 font-mono">Sell-Out Tercatat</span>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-800">
          <span className="text-[10px] font-mono uppercase text-slate-400 block">Persentase Pencapaian</span>
          <div className="mt-1 flex items-baseline space-x-2">
            <span className="text-2xl font-bold text-teal-300">{overallPct.toFixed(1)}%</span>
            <div className="flex-1 max-w-[120px] bg-slate-800 h-2 rounded-full overflow-hidden">
              <div 
                className="bg-teal-500 h-full rounded-full transition-all"
                style={{ width: `${Math.min(100, overallPct)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Alert Banners */}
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

      {/* Control Bar: View Switcher & Month/Year Picker */}
      <div className="glass-panel p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center p-1 bg-slate-900 border border-slate-800 rounded-xl text-xs font-medium">
          {canSales && (
            <button
              onClick={() => setActiveView('sales')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center space-x-1.5 ${
                activeView === 'sales' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Target Staf Sales (Multi-Toko Grouping)</span>
            </button>
          )}
          {canStores && (
            <button
              onClick={() => setActiveView('stores')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center space-x-1.5 ${
                activeView === 'stores' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Target Cabang Toko (Master Cabang)</span>
            </button>
          )}
        </div>

        <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs">
          <Calendar className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="text-slate-400">Periode Target:</span>
          <select
            value={targetMonth}
            onChange={(e) => setTargetMonth(Number(e.target.value))}
            className="bg-transparent text-emerald-400 font-bold focus:outline-none cursor-pointer"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => (
              <option key={m} value={m} className="bg-slate-900 text-white">Bulan {m}</option>
            ))}
          </select>
          <select
            value={targetYear}
            onChange={(e) => setTargetYear(Number(e.target.value))}
            className="bg-transparent text-emerald-400 font-bold focus:outline-none cursor-pointer"
          >
            {[2026, 2027, 2028].map(y => (
              <option key={y} value={y} className="bg-slate-900 text-white">{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main View Area */}
      {loading ? (
        <div className="glass-panel p-12 rounded-2xl flex flex-col items-center justify-center space-y-3 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
          <p className="text-xs font-mono">Menyelaraskan data target omset dari database Supabase...</p>
        </div>
      ) : activeView === 'sales' ? (
        /* View 1: Staf Sales with Multi-Store Grouped in 1 Card & Visual Separators */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {salesStaffTargets.length === 0 ? (
            <div className="col-span-full glass-panel p-12 text-center text-slate-500 text-xs rounded-2xl">
              Belum ada staf sales terdaftar.
            </div>
          ) : (
            salesStaffTargets.map((staff) => {
              const isRoving = staff.assignedStores.length > 1;
              const totalTargetStaffStores = staff.assignedStores.reduce((acc, s) => acc + s.targetNominal, 0);
              const totalRealizedStaff = staff.assignedStores.reduce((acc, s) => acc + s.realizedOmset, 0);
              const totalStaffPct = totalTargetStaffStores > 0 ? (totalRealizedStaff / totalTargetStaffStores) * 100 : 0;

              return (
                <div 
                  key={staff.userId} 
                  className="glass-panel p-6 rounded-3xl border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-4">
                    {/* User Card Header */}
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                      <div className="flex items-center space-x-3">
                        <img 
                          src={staff.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${staff.userId}`} 
                          alt="Avatar" 
                          className="w-11 h-11 rounded-full bg-slate-800 border border-slate-700 object-cover" 
                        />
                        <div>
                          <h3 className="text-sm font-bold text-white">{staff.fullName}</h3>
                          <span className="text-[10px] text-slate-400 font-mono block">{staff.email}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold block ${
                          isRoving 
                            ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30' 
                            : staff.assignedStores.length === 1 
                              ? 'bg-blue-500/10 text-blue-300 border border-blue-500/20' 
                              : 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                        }`}>
                          {staff.assignedStores.length} Cabang {isRoving ? '(Roving)' : ''}
                        </span>
                      </div>
                    </div>

                    {/* Stores Sections (Grouped in 1 Card with Clear Separators) */}
                    {staff.assignedStores.length === 0 ? (
                      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-center">
                        <span className="text-xs font-semibold text-amber-300 block">⚠️ Belum Memiliki Alokasi Toko</span>
                        <p className="text-[11px] text-amber-200/80 mt-1">
                          Staf ini belum ditugaskan ke cabang toko manapun. Atur alokasi toko pada menu Manajemen User atau List Penempatan.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
                          <Store className="w-3.5 h-3.5 text-teal-400" />
                          <span>Rincian Target per Cabang Penempatan:</span>
                        </span>

                        {staff.assignedStores.map((item, idx) => {
                          const pct = item.targetNominal > 0 ? (item.realizedOmset / item.targetNominal) * 100 : 0;
                          const isLast = idx === staff.assignedStores.length - 1;

                          return (
                            <React.Fragment key={item.store.id}>
                              {/* Inner Card per Store Branch */}
                              <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-800/90 space-y-2.5 relative">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center space-x-2">
                                    <span className="w-5 h-5 rounded-lg bg-teal-600/30 border border-teal-500/40 text-teal-300 font-mono text-[11px] flex items-center justify-center font-bold">
                                      {idx + 1}
                                    </span>
                                    <div>
                                      <h4 className="text-xs font-bold text-white">{item.store.store_name}</h4>
                                      <span className="text-[10px] font-mono text-slate-400">{item.store.store_code} • {item.store.address}</span>
                                    </div>
                                  </div>

                                  <button
                                    onClick={() => handleOpenEditTarget(item.store.id, item.store.store_name, item.targetNominal)}
                                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-emerald-400 rounded-lg text-[10px] font-medium flex items-center space-x-1 transition-colors cursor-pointer"
                                    title="Ubah Target Omset Toko Ini"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>Edit Target</span>
                                  </button>
                                </div>

                                {/* Target Omset from Database & Realized */}
                                <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-xs">
                                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800/60">
                                    <span className="text-[10px] text-slate-500 block uppercase">Target Omset Cabang</span>
                                    <span className="font-bold text-emerald-400">{formatIDR(item.targetNominal)}</span>
                                  </div>
                                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800/60">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[10px] text-slate-500 uppercase">Realisasi Omset Cabang</span>
                                      <span className="text-[9px] text-teal-400 font-sans font-medium">Laporan Konsolidasi</span>
                                    </div>
                                    <span className="font-bold text-teal-300 text-sm">{formatIDR(item.realizedOmset)}</span>
                                  </div>
                                </div>

                                {/* Progress Bar */}
                                <div>
                                  <div className="flex justify-between text-[10px] font-mono mb-1">
                                    <span className="text-slate-400">Pencapaian Cabang #{idx + 1}</span>
                                    <span className={`font-bold ${getAchievementColor(pct).badgeText}`}>{pct.toFixed(1)}% ({getAchievementColor(pct).label})</span>
                                  </div>
                                  <div className="w-full bg-slate-950 rounded-full h-1.5 overflow-hidden border border-slate-800">
                                    <div 
                                      className={`h-full rounded-full transition-all bg-gradient-to-r ${getAchievementColor(pct).progressGradient}`}
                                      style={{ width: `${Math.min(100, pct)}%` }}
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Explicit Visual Divider between branches if multi-store */}
                              {!isLast && (
                                <div className="relative my-3">
                                  <div className="absolute inset-0 flex items-center">
                                    <div className="w-full border-t border-dashed border-teal-500/30"></div>
                                  </div>
                                  <div className="relative flex justify-center text-[10px] uppercase font-mono">
                                    <span className="bg-slate-950 px-2.5 py-0.5 rounded-full text-teal-400 border border-teal-500/30">
                                      Pemisah Cabang ({item.store.store_code} ➔ Berikutnya)
                                    </span>
                                  </div>
                                </div>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Card Summary Footer */}
                  {staff.assignedStores.length > 0 && (
                    <div className="p-3 bg-slate-900/90 rounded-2xl border border-slate-800 flex items-center justify-between text-xs font-mono">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase block">Total Target Akumulasi</span>
                        <span className="font-bold text-white">{formatIDR(totalTargetStaffStores)}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase block">Akumulasi Realisasi Cabang (Konsolidasi)</span>
                        <span className="font-bold text-emerald-400">{formatIDR(totalRealizedStaff)} ({totalStaffPct.toFixed(1)}%)</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* View 2: Direct Store List View (Master Cabang Targets) */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {storeTargets.map((st) => {
            const pct = st.targetNominal > 0 ? (st.realizedOmset / st.targetNominal) * 100 : 0;
            return (
              <div 
                key={st.storeId} 
                className="glass-panel p-5 rounded-2xl border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-teal-300 border border-teal-500/30">
                      {st.storeCode}
                    </span>
                    <button
                      onClick={() => handleOpenEditTarget(st.storeId, st.storeName, st.targetNominal)}
                      className="px-2 py-1 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-800/80 text-emerald-300 rounded-lg text-[10px] font-medium flex items-center space-x-1 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Ubah Target</span>
                    </button>
                  </div>

                  <h3 className="text-sm font-bold text-white mt-2.5 truncate">{st.storeName}</h3>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">{st.address}</p>

                  <div className="mt-4 space-y-2">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-slate-400">Target Omset Toko:</span>
                      <span className="font-bold text-emerald-400">{formatIDR(st.targetNominal)}</span>
                    </div>
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-slate-400">Realisasi Cabang:</span>
                      <span className="text-slate-200">{formatIDR(st.realizedOmset)}</span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3">
                    <div className="flex justify-between text-[10px] font-mono mb-1">
                      <span className="text-slate-400">Pencapaian Cabang</span>
                      <span className={`font-bold ${getAchievementColor(pct).badgeText}`}>{pct.toFixed(1)}% ({getAchievementColor(pct).label})</span>
                    </div>
                    <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all bg-gradient-to-r ${getAchievementColor(pct).progressGradient}`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400 font-mono">
                  <span>Staf Bertugas ({st.assignedStaffNames.length}): </span>
                  <span className="text-slate-200 font-medium truncate">
                    {st.assignedStaffNames.length > 0 ? st.assignedStaffNames.join(', ') : 'Belum ada staf'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Edit Target Omset Toko (SHARED REALTIME WITH MASTER TOKO!) */}
      {showEditTargetModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-slate-700 shadow-2xl relative">
            <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Target className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">Ubah Target Omset Toko</h3>
              </div>
              <button onClick={() => setShowEditTargetModal(false)} className="text-slate-400 hover:text-white p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Target ini tersimpan pada kolom <code>target_nominal</code> tabel <code>sales_targets</code> di Supabase dan langsung sinkron dengan menu Master Toko Cabang.
            </p>

            <form onSubmit={handleSaveTargetNominal} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nama Toko Cabang</label>
                <input 
                  type="text" 
                  disabled
                  value={editStoreName}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-400 font-semibold cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Target Nominal Omset (Bulan {targetMonth}/{targetYear})
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-mono text-emerald-400 font-bold">Rp</span>
                  <input 
                    type="text"
                    inputMode="numeric"
                    required
                    value={editTargetNominal ? formatNominalInput(editTargetNominal) : ''}
                    onChange={(e) => setEditTargetNominal(parseNominalInput(e.target.value))}
                    placeholder="Contoh: 50.000.000"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-3 py-2 text-sm text-emerald-300 font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <span className="text-[11px] text-slate-400 font-mono mt-1 block">
                  Terbilang: {formatIDR(editTargetNominal)}
                </span>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button 
                  type="button" 
                  disabled={saving}
                  onClick={() => setShowEditTargetModal(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan & Selaraskan Target</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
