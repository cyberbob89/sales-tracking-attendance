import React, { useState, useEffect, useCallback } from 'react';
import { 
  Store, 
  Users, 
  MapPin, 
  Search, 
  Check, 
  X, 
  Pencil, 
  RefreshCw, 
  Loader2, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle,
  ArrowRightLeft,
  Filter,
  Plus,
  Building2
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useTeamStore } from '../../settings/store/useTeamStore';

interface StoreItem {
  id: string;
  store_code: string;
  store_name: string;
  address: string;
  is_active: boolean;
  channel_id?: string | null;
  mall_name?: string | null;
  retail_channels?: {
    id: string;
    channel_code: string;
    channel_name: string;
  } | null;
}

interface SalesStaffItem {
  id: string;
  full_name: string;
  email: string;
  role: 'admin' | 'team_leader' | 'sales';
  is_active: boolean;
  avatar_url?: string;
  assignedStores: StoreItem[];
}

export const PlacementList: React.FC = () => {
  const [salesList, setSalesList] = useState<SalesStaffItem[]>([]);
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [channels, setChannels] = useState<Array<{ id: string; channel_code: string; channel_name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStoreFilter, setSelectedStoreFilter] = useState('ALL');
  const [selectedChannelFilter, setSelectedChannelFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<'sales' | 'stores'>('sales');

  // Quick edit assignment modal
  const [editingStaff, setEditingStaff] = useState<SalesStaffItem | null>(null);
  const [modalStoreIds, setModalStoreIds] = useState<string[]>([]);
  const [savingAssignment, setSavingAssignment] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

      // 1. Fetch all active stores with channel
      const { data: storesData, error: sErr } = await supabase
        .from('stores')
        .select(`
          *,
          retail_channels:channel_id (id, channel_code, channel_name)
        `)
        .eq('is_active', true)
        .order('store_code', { ascending: true });

      if (sErr) throw sErr;
      const storeList: StoreItem[] = storesData || [];
      setStores(storeList);

      // 1b. Fetch active retail channels
      const { data: chData } = await supabase
        .from('retail_channels')
        .select('id, channel_code, channel_name')
        .eq('is_active', true)
        .order('channel_name', { ascending: true });
      if (chData) setChannels(chData);

      // 2. Fetch sales profiles & apply team/sales data scoping
      const currentUser = useAuthStore.getState().user;
      const scopedUserIds = await useTeamStore.getState().getScopedSalesUserIds(currentUser);

      const { data: profilesData, error: pErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'sales')
        .order('full_name', { ascending: true });

      if (pErr) throw pErr;

      let effectiveProfiles = profilesData || [];
      if (scopedUserIds !== null) {
        effectiveProfiles = effectiveProfiles.filter(p => scopedUserIds.includes(p.id));
      }

      // 3. Fetch user_store_assignments
      const { data: assignData, error: aErr } = await supabase
        .from('user_store_assignments')
        .select('user_id, store_id')
        .eq('is_active', true);

      if (aErr) throw aErr;

      const mapping: Record<string, string[]> = {};
      if (assignData) {
        assignData.forEach((row: { user_id: string; store_id: string }) => {
          if (!mapping[row.user_id]) mapping[row.user_id] = [];
          mapping[row.user_id].push(row.store_id);
        });
      }

      const formattedStaff: SalesStaffItem[] = effectiveProfiles.map((p: any) => {
        const storeIds = mapping[p.id] || [];
        const userStores = storeList.filter(s => storeIds.includes(s.id));
        return {
          id: p.id,
          full_name: p.full_name,
          email: p.email,
          role: p.role,
          is_active: p.is_active,
          avatar_url: p.avatar_url,
          assignedStores: userStores,
        };
      });

      setSalesList(formattedStaff);
    } catch (err: any) {
      console.error('Error loading placement data:', err);
      setErrorMessage('Gagal memuat data penempatan: ' + (err.message || 'Koneksi terputus'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Open modal to edit staff placements
  const handleOpenEdit = (staff: SalesStaffItem) => {
    setEditingStaff(staff);
    setModalStoreIds(staff.assignedStores.map(s => s.id));
    setShowModal(true);
  };

  const [showModal, setShowModal] = useState(false);

  const toggleStoreInModal = (storeId: string) => {
    setModalStoreIds(prev => 
      prev.includes(storeId) ? prev.filter(id => id !== storeId) : [...prev, storeId]
    );
  };

  // Save updated placements to Supabase
  const handleSavePlacements = async () => {
    if (!editingStaff) return;

    try {
      setSavingAssignment(true);
      setErrorMessage(null);

      // 1. Delete old assignments
      await supabase
        .from('user_store_assignments')
        .delete()
        .eq('user_id', editingStaff.id);

      // 2. Insert new assignments
      if (modalStoreIds.length > 0) {
        const payload = modalStoreIds.map(stId => ({
          user_id: editingStaff.id,
          store_id: stId,
          is_active: true,
        }));
        const { error } = await supabase.from('user_store_assignments').insert(payload);
        if (error) throw error;
      }

      setSuccessMessage(`Alokasi penempatan untuk ${editingStaff.full_name} berhasil diperbarui.`);
      setShowModal(false);
      setEditingStaff(null);
      await loadData();
    } catch (err: any) {
      console.error('Failed to save placements:', err);
      setErrorMessage('Gagal menyimpan penempatan: ' + (err.message || 'Terjadi kesalahan'));
    } finally {
      setSavingAssignment(false);
    }
  };

  // Filtered lists
  const filteredSales = salesList.filter(s => {
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      s.full_name.toLowerCase().includes(term) ||
      s.email.toLowerCase().includes(term) ||
      s.assignedStores.some(
        st =>
          st.store_name.toLowerCase().includes(term) ||
          st.store_code.toLowerCase().includes(term) ||
          (st.mall_name && st.mall_name.toLowerCase().includes(term)) ||
          (st.retail_channels?.channel_name && st.retail_channels.channel_name.toLowerCase().includes(term))
      );

    const hasStoreOrChannelFilter = selectedStoreFilter !== 'ALL' || selectedChannelFilter !== 'ALL';
    const matchesStoreAndChannel =
      !hasStoreOrChannelFilter ||
      s.assignedStores.some(
        st =>
          (selectedStoreFilter === 'ALL' || st.id === selectedStoreFilter) &&
          (selectedChannelFilter === 'ALL' || st.channel_id === selectedChannelFilter)
      );

    return matchesSearch && matchesStoreAndChannel;
  });

  const filteredStores = stores.filter(st => {
    const term = searchTerm.trim().toLowerCase();
    const assignedStaffHere = salesList.filter(s => s.assignedStores.some(as => as.id === st.id));
    const matchesSearch =
      !term ||
      st.store_name.toLowerCase().includes(term) ||
      st.store_code.toLowerCase().includes(term) ||
      (st.mall_name && st.mall_name.toLowerCase().includes(term)) ||
      (st.retail_channels?.channel_name && st.retail_channels.channel_name.toLowerCase().includes(term)) ||
      assignedStaffHere.some(s => s.full_name.toLowerCase().includes(term));
    const matchesStore = selectedStoreFilter === 'ALL' || st.id === selectedStoreFilter;
    const matchesChannel = selectedChannelFilter === 'ALL' || st.channel_id === selectedChannelFilter;
    return matchesSearch && matchesStore && matchesChannel;
  });

  const dropdownStores = selectedChannelFilter === 'ALL'
    ? stores
    : stores.filter(st => st.channel_id === selectedChannelFilter);

  // Calculate statistics
  const totalStores = stores.length;
  const totalSales = salesList.length;
  const rovingCount = salesList.filter(s => s.assignedStores.length > 1).length;
  const storesWithStaff = new Set(salesList.flatMap(s => s.assignedStores.map(st => st.id))).size;
  const storeCoveragePct = totalStores > 0 ? Math.round((storesWithStaff / totalStores) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-xl font-bold text-white">List Penempatan Staf & Toko (FR-14)</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-teal-500/20 text-teal-400 border border-teal-500/30">
              Multi-Store Assignment Directory
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Direktori penempatan resmi staf sales lapangan. Staf dapat ditempatkan di multiple toko (roving) dan absensi Clock In dibatasi sesuai toko alokasi.
          </p>
        </div>
        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={() => loadData()}
            disabled={loading}
            title="Muat ulang dari database"
            className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="glass-panel p-4 rounded-2xl border border-slate-800">
          <span className="text-[10px] font-mono uppercase text-slate-400 block">Total Toko Cabang</span>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-2xl font-bold text-white">{totalStores}</span>
            <span className="text-[11px] text-emerald-400 font-mono">Toko Aktif</span>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-800">
          <span className="text-[10px] font-mono uppercase text-slate-400 block">Total Staf Sales</span>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-2xl font-bold text-white">{totalSales}</span>
            <span className="text-[11px] text-blue-400 font-mono">Staf Lapangan</span>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-800">
          <span className="text-[10px] font-mono uppercase text-slate-400 block">Staf Multi-Store (Roving)</span>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-2xl font-bold text-teal-300">{rovingCount}</span>
            <span className="text-[11px] text-teal-400 font-mono">&gt;1 Toko</span>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-800">
          <span className="text-[10px] font-mono uppercase text-slate-400 block">Cakupan Toko</span>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-2xl font-bold text-amber-300">{storeCoveragePct}%</span>
            <span className="text-[11px] text-slate-400 font-mono">({storesWithStaff}/{totalStores} Toko)</span>
          </div>
        </div>
      </div>

      {/* Alert Messages */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-rose-300 text-xs">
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
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-emerald-300 text-xs">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="text-emerald-400 hover:text-emerald-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Control Bar: View Mode Switcher, Search & Filter */}
      <div className="glass-panel p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center space-x-2">
          <div className="flex items-center p-1 bg-slate-900 border border-slate-800 rounded-xl text-xs font-medium">
            <button
              onClick={() => setViewMode('sales')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center space-x-1.5 ${
                viewMode === 'sales' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Berdasarkan Staf Sales</span>
            </button>
            <button
              onClick={() => setViewMode('stores')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center space-x-1.5 ${
                viewMode === 'stores' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Berdasarkan Toko Cabang</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1 max-w-xl justify-end">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
            <input 
              type="text" 
              placeholder="Cari nama sales, toko, atau channel..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="relative">
            <select
              value={selectedChannelFilter}
              onChange={(e) => {
                setSelectedChannelFilter(e.target.value);
                setSelectedStoreFilter('ALL');
              }}
              className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="ALL">Semua Channel Retail</option>
              {channels.map(ch => (
                <option key={ch.id} value={ch.id}>{ch.channel_name}</option>
              ))}
            </select>
          </div>

          <div className="relative">
            <select
              value={selectedStoreFilter}
              onChange={(e) => setSelectedStoreFilter(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
            >
              <option value="ALL">Semua Toko Cabang</option>
              {dropdownStores.map(st => (
                <option key={st.id} value={st.id}>{st.store_code} - {st.store_name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Quick Filter Channel Pills */}
      {channels.length > 0 && (
        <div className="flex items-center space-x-2 overflow-x-auto pb-1 text-xs scrollbar-none">
          <span className="text-slate-400 font-medium text-[11px] shrink-0 mr-1">Filter Channel:</span>
          <button
            type="button"
            onClick={() => setSelectedChannelFilter('ALL')}
            className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center space-x-1.5 ${
              selectedChannelFilter === 'ALL'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800'
            }`}
          >
            <span>Semua Channel</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-950/40 text-slate-300 font-mono">
              {viewMode === 'sales' ? salesList.length : stores.length}
            </span>
          </button>
          {channels.map((ch) => {
            const count = viewMode === 'sales'
              ? salesList.filter(s => s.assignedStores.some(st => st.channel_id === ch.id)).length
              : stores.filter(st => st.channel_id === ch.id).length;
            const isSelected = selectedChannelFilter === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedChannelFilter(ch.id)}
                className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center space-x-1.5 ${
                  isSelected
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30'
                    : 'bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                <span>{ch.channel_name}</span>
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                  isSelected ? 'bg-teal-900 text-teal-200' : 'bg-slate-950/60 text-slate-400'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Content View */}
      {loading ? (
        <div className="glass-panel p-12 rounded-2xl flex flex-col items-center justify-center space-y-3 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
          <p className="text-xs font-mono">Memuat direktori penempatan multi-store...</p>
        </div>
      ) : viewMode === 'sales' ? (
        /* View 1: List Grouped by Sales Staff */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSales.length === 0 ? (
            <div className="col-span-full glass-panel p-8 text-center text-slate-500 text-xs">
              Tidak ada data penempatan staf yang cocok dengan pencarian.
            </div>
          ) : (
            filteredSales.map(staff => {
              const isRoving = staff.assignedStores.length > 1;
              return (
                <div 
                  key={staff.id} 
                  className="glass-panel p-5 rounded-2xl border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center space-x-3">
                        <img 
                          src={staff.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${staff.id}`} 
                          alt="Avatar" 
                          className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 object-cover" 
                        />
                        <div>
                          <h4 className="text-xs font-bold text-white">{staff.full_name}</h4>
                          <span className="text-[10px] text-slate-400 font-mono block">{staff.email}</span>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                        staff.is_active ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                      }`}>
                        {staff.is_active ? 'Aktif' : 'Non-Aktif'}
                      </span>
                    </div>

                    <div className="pt-2 border-t border-slate-800/80">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold text-slate-300">Toko Penempatan:</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                          isRoving 
                            ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30' 
                            : 'bg-slate-800 text-slate-400'
                        }`}>
                          {staff.assignedStores.length} Toko {isRoving ? '(Roving)' : ''}
                        </span>
                      </div>

                      {staff.assignedStores.length === 0 ? (
                        <div className="p-2.5 rounded-xl bg-slate-900/60 border border-dashed border-slate-800 text-center">
                          <span className="text-[11px] text-amber-400 block font-medium">⚠️ Belum Ada Penempatan</span>
                          <span className="text-[10px] text-slate-500">Staf tidak bisa clock in sebelum ditempatkan.</span>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {staff.assignedStores.map(st => (
                            <div 
                              key={st.id} 
                              className="store-assigned-card"
                            >
                              <Store className="w-3.5 h-3.5 text-teal-400 mt-0.5 shrink-0" />
                              <div className="truncate flex-1 min-w-0">
                                <span className="store-card-name truncate">{st.store_name}</span>
                                <span className="store-card-address">
                                  {st.retail_channels?.channel_name ? `[${st.retail_channels.channel_name}] ` : ''}
                                  {st.store_code} • {st.address}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500">Izin Absensi: Terhubung</span>
                    <button
                      onClick={() => handleOpenEdit(staff)}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-400 rounded-xl text-xs font-medium flex items-center space-x-1.5 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Ubah Alokasi Toko</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* View 2: List Grouped by Store Branch */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStores.length === 0 ? (
            <div className="col-span-full glass-panel p-8 text-center text-slate-500 text-xs">
              Tidak ada toko cabang yang sesuai dengan filter channel atau toko yang dipilih.
            </div>
          ) : (
            filteredStores.map(store => {
            const assignedStaff = salesList.filter(s => s.assignedStores.some(st => st.id === store.id));
            return (
              <div 
                key={store.id} 
                className="glass-panel p-5 rounded-2xl border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                        <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-800 text-teal-300 border border-teal-500/30">
                          {store.store_code}
                        </span>
                        {store.retail_channels?.channel_name && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                            {store.retail_channels.channel_name}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-white mt-1.5">{store.store_name}</h4>
                      {store.mall_name && (
                        <span className="text-[11px] text-teal-400 font-medium block mt-0.5">
                          Mall: {store.mall_name}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded-full">
                      {assignedStaff.length} Staf
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 flex items-start space-x-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{store.address}</span>
                  </p>

                  <div className="pt-2 border-t border-slate-800/80">
                    <span className="text-[11px] font-semibold text-slate-300 block mb-2">Daftar Staf Bertugas:</span>
                    {assignedStaff.length === 0 ? (
                      <p className="text-[11px] text-slate-500 italic py-1">Belum ada staf sales yang ditempatkan di toko ini.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {assignedStaff.map(st => (
                          <div key={st.id} className="p-2 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center justify-between">
                            <div className="flex items-center space-x-2 truncate">
                              <img src={st.avatar_url} alt="Avatar" className="w-6 h-6 rounded-full bg-slate-800" />
                              <span className="text-xs font-medium text-slate-200 truncate">{st.full_name}</span>
                            </div>
                            {st.assignedStores.length > 1 && (
                              <span className="text-[9px] font-mono text-teal-400 bg-teal-950 border border-teal-800 px-1.5 py-0.5 rounded">
                                Roving
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/80 text-[10px] text-slate-500 flex items-center justify-between">
                  <span>Status: Toko Aktif</span>
                  <span className="font-mono text-teal-400">Presensi Enabled</span>
                </div>
              </div>
            );
          })
        )}
        </div>
      )}

      {/* Modal Quick Edit Alokasi Penempatan Staf */}
      {showModal && editingStaff && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg p-6 rounded-3xl border border-slate-700 shadow-2xl relative">
            <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Alokasi Penempatan Toko</h3>
                <p className="text-xs text-emerald-400 font-medium mt-0.5">Staf: {editingStaff.full_name} ({editingStaff.email})</p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Tentukan toko cabang di mana staf ini ditugaskan. Staf akan dapat melakukan <strong>Clock In dan Clock Out</strong> pada seluruh toko yang dicentang.
            </p>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {stores.map(st => {
                const isSelected = modalStoreIds.includes(st.id);
                return (
                  <div
                    key={st.id}
                    onClick={() => toggleStoreInModal(st.id)}
                    className={`store-select-card ${isSelected ? 'is-selected' : ''}`}
                  >
                    <div className="store-card-checkbox">
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <div className="truncate flex-1 min-w-0">
                      <span className="store-card-code">{st.store_code}</span>
                      <span className="store-card-name truncate">{st.store_name}</span>
                      <span className="store-card-address truncate">{st.address}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-800">
              <span className="text-xs text-slate-400 font-mono">
                {modalStoreIds.length} Toko Dipilih {modalStoreIds.length > 1 ? '(Mode Roving)' : ''}
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={savingAssignment}
                  onClick={handleSavePlacements}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
                >
                  {savingAssignment ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Penempatan</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

