import React, { useState, useEffect, useCallback } from 'react';
import { 
  Store, 
  Plus, 
  Check, 
  MapPin, 
  Loader2, 
  RefreshCw, 
  Target, 
  DollarSign, 
  Pencil, 
  Trash2, 
  Search, 
  AlertCircle, 
  CheckCircle2, 
  X,
  TrendingUp,
  Calendar,
  Navigation,
  Crosshair,
  ExternalLink
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { LocationPickerModal } from './LocationPickerModal';

interface StoreItem {
  id: string;
  store_code: string;
  store_name: string;
  address: string;
  is_active: boolean;
  latitude?: number | null;
  longitude?: number | null;
  radius_meters?: number;
  created_at?: string;
  current_target?: number;
}

export const StoreAssignment: React.FC = () => {
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Selected Month & Year for Target
  const [targetMonth, setTargetMonth] = useState<number>(new Date().getMonth() + 1);
  const [targetYear, setTargetYear] = useState<number>(2026);

  // Modal Tambah Toko State
  const [showAddStore, setShowAddStore] = useState(false);
  const [storeCode, setStoreCode] = useState('');
  const [storeName, setStoreName] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [storeLatitude, setStoreLatitude] = useState('');
  const [storeLongitude, setStoreLongitude] = useState('');
  const [storeRadiusMeters, setStoreRadiusMeters] = useState<number>(100);
  const [initialTarget, setInitialTarget] = useState<number>(50000000);
  const [detectingGps, setDetectingGps] = useState(false);

  // Modal Edit Toko State
  const [showEditStore, setShowEditStore] = useState(false);
  const [editingStoreId, setEditingStoreId] = useState<string | null>(null);
  const [editStoreCode, setEditStoreCode] = useState('');
  const [editStoreName, setEditStoreName] = useState('');
  const [editStoreAddress, setEditStoreAddress] = useState('');
  const [editStoreLatitude, setEditStoreLatitude] = useState('');
  const [editStoreLongitude, setEditStoreLongitude] = useState('');
  const [editStoreRadiusMeters, setEditStoreRadiusMeters] = useState<number>(100);
  const [editStoreIsActive, setEditStoreIsActive] = useState(true);

  // Modal Set Target Toko State
  const [showTargetModal, setShowTargetModal] = useState(false);
  const [targetStore, setTargetStore] = useState<StoreItem | null>(null);
  const [targetNominalInput, setTargetNominalInput] = useState<number>(0);

  // Map Location Picker Modal State
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [mapPickerTarget, setMapPickerTarget] = useState<'add' | 'edit'>('add');

  const handleLocationSelected = (lat: number, lng: number) => {
    const formattedLat = lat.toFixed(6);
    const formattedLng = lng.toFixed(6);
    if (mapPickerTarget === 'edit') {
      setEditStoreLatitude(formattedLat);
      setEditStoreLongitude(formattedLng);
    } else {
      setStoreLatitude(formattedLat);
      setStoreLongitude(formattedLng);
    }
  };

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

  // GPS Auto-detect handler
  const handleDetectGPS = (isEdit: boolean) => {
    if (!navigator.geolocation) {
      alert('Browser Anda tidak mendukung Geolocation API.');
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDetectingGps(false);
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        if (isEdit) {
          setEditStoreLatitude(lat);
          setEditStoreLongitude(lng);
        } else {
          setStoreLatitude(lat);
          setStoreLongitude(lng);
        }
      },
      (err) => {
        setDetectingGps(false);
        alert('Gagal mendeteksi lokasi GPS: ' + err.message);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Fetch Stores and their Targets from Supabase
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

      // 1. Fetch stores
      const { data: storesData, error: sErr } = await supabase
        .from('stores')
        .select('*')
        .order('store_code', { ascending: true });

      if (sErr) throw sErr;

      // 2. Fetch targets for selected month & year
      const { data: targetsData, error: tErr } = await supabase
        .from('sales_targets')
        .select('store_id, target_nominal')
        .eq('target_type', 'store')
        .eq('month', targetMonth)
        .eq('year', targetYear);

      if (tErr) throw tErr;

      const targetMap: Record<string, number> = {};
      (targetsData || []).forEach((t: { store_id: string; target_nominal: number }) => {
        if (t.store_id) {
          targetMap[t.store_id] = Number(t.target_nominal);
        }
      });

      const mergedStores: StoreItem[] = (storesData || []).map((st: StoreItem) => ({
        ...st,
        current_target: targetMap[st.id] || 0,
      }));

      setStores(mergedStores);
    } catch (err: any) {
      console.error('Error loading store master data:', err);
      setErrorMessage('Gagal memuat master toko: ' + (err.message || 'Koneksi terputus'));
    } finally {
      setLoading(false);
    }
  }, [targetMonth, targetYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle Create Store
  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeCode.trim() || !storeName.trim()) return;

    try {
      setSubmitting(true);
      setErrorMessage(null);

      const cleanCode = storeCode.trim().toUpperCase();
      const cleanName = storeName.trim();
      const cleanAddress = storeAddress.trim();
      const numLat = storeLatitude !== '' && !isNaN(Number(storeLatitude)) ? Number(storeLatitude) : null;
      const numLng = storeLongitude !== '' && !isNaN(Number(storeLongitude)) ? Number(storeLongitude) : null;
      const radius = Number(storeRadiusMeters) > 0 ? Number(storeRadiusMeters) : 100;

      // 1. Insert into stores
      const { data: newStore, error: storeErr } = await supabase
        .from('stores')
        .insert([
          {
            store_code: cleanCode,
            store_name: cleanName,
            address: cleanAddress,
            latitude: numLat,
            longitude: numLng,
            radius_meters: radius,
            is_active: true,
          }
        ])
        .select()
        .single();

      if (storeErr) throw storeErr;

      // 2. Set initial target if provided
      if (newStore && initialTarget > 0) {
        await supabase
          .from('sales_targets')
          .insert([
            {
              target_type: 'store',
              store_id: newStore.id,
              month: targetMonth,
              year: targetYear,
              target_nominal: initialTarget,
            }
          ]);
      }

      setSuccessMessage(`Toko cabang "${cleanName}" (${cleanCode}) berhasil ditambahkan dengan radius absensi ${radius} meter.`);
      setStoreCode('');
      setStoreName('');
      setStoreAddress('');
      setStoreLatitude('');
      setStoreLongitude('');
      setStoreRadiusMeters(100);
      setInitialTarget(50000000);
      setShowAddStore(false);

      await loadData();
    } catch (err: any) {
      console.error('Failed to create store:', err);
      setErrorMessage('Gagal membuat toko: ' + (err.message || 'Terjadi kesalahan'));
    } finally {
      setSubmitting(false);
    }
  };

  // Open Edit Store Modal
  const handleOpenEditStore = (st: StoreItem) => {
    setEditingStoreId(st.id);
    setEditStoreCode(st.store_code);
    setEditStoreName(st.store_name);
    setEditStoreAddress(st.address || '');
    setEditStoreLatitude(st.latitude !== null && st.latitude !== undefined ? String(st.latitude) : '');
    setEditStoreLongitude(st.longitude !== null && st.longitude !== undefined ? String(st.longitude) : '');
    setEditStoreRadiusMeters(st.radius_meters || 100);
    setEditStoreIsActive(st.is_active);
    setShowEditStore(true);
  };

  // Handle Save Edit Store
  const handleUpdateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStoreId || !editStoreCode.trim() || !editStoreName.trim()) return;

    try {
      setSubmitting(true);
      setErrorMessage(null);

      const numLat = editStoreLatitude !== '' && !isNaN(Number(editStoreLatitude)) ? Number(editStoreLatitude) : null;
      const numLng = editStoreLongitude !== '' && !isNaN(Number(editStoreLongitude)) ? Number(editStoreLongitude) : null;
      const radius = Number(editStoreRadiusMeters) > 0 ? Number(editStoreRadiusMeters) : 100;

      const { error } = await supabase
        .from('stores')
        .update({
          store_code: editStoreCode.trim().toUpperCase(),
          store_name: editStoreName.trim(),
          address: editStoreAddress.trim(),
          latitude: numLat,
          longitude: numLng,
          radius_meters: radius,
          is_active: editStoreIsActive,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingStoreId);

      if (error) throw error;

      setSuccessMessage(`Perubahan data toko "${editStoreName}" berhasil disimpan (Radius absensi: ${radius} meter).`);
      setShowEditStore(false);
      setEditingStoreId(null);

      await loadData();
    } catch (err: any) {
      console.error('Failed to update store:', err);
      setErrorMessage('Gagal memperbarui toko: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Toggle Store Status
  const handleToggleStoreStatus = async (st: StoreItem) => {
    try {
      const newStatus = !st.is_active;
      setStores(prev => prev.map(s => s.id === st.id ? { ...s, is_active: newStatus } : s));

      const { error } = await supabase
        .from('stores')
        .update({ is_active: newStatus, updated_at: new Date().toISOString() })
        .eq('id', st.id);

      if (error) throw error;
    } catch (err: any) {
      console.error('Toggle status error:', err);
      setErrorMessage('Gagal mengubah status toko: ' + err.message);
      loadData();
    }
  };

  // Delete Store
  const handleDeleteStore = async (st: StoreItem) => {
    if (!window.confirm(`Yakin ingin menghapus master toko "${st.store_name}" (${st.store_code})?`)) {
      return;
    }

    try {
      setStores(prev => prev.filter(s => s.id !== st.id));

      const { error } = await supabase
        .from('stores')
        .delete()
        .eq('id', st.id);

      if (error) throw error;
      setSuccessMessage(`Master toko "${st.store_name}" berhasil dihapus.`);
    } catch (err: any) {
      console.error('Delete store error:', err);
      setErrorMessage('Gagal menghapus toko: ' + err.message);
      loadData();
    }
  };

  // Open Set Target Modal
  const handleOpenSetTarget = (st: StoreItem) => {
    setTargetStore(st);
    setTargetNominalInput(st.current_target || 0);
    setShowTargetModal(true);
  };

  // Save Target Omset for Store
  const handleSaveStoreTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetStore) return;

    try {
      setSubmitting(true);
      setErrorMessage(null);

      // Check if target row already exists
      const { data: existingTarget } = await supabase
        .from('sales_targets')
        .select('id')
        .eq('target_type', 'store')
        .eq('store_id', targetStore.id)
        .eq('month', targetMonth)
        .eq('year', targetYear)
        .maybeSingle();

      if (existingTarget) {
        // Update
        const { error } = await supabase
          .from('sales_targets')
          .update({
            target_nominal: targetNominalInput,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingTarget.id);

        if (error) throw error;
      } else {
        // Insert
        const { error } = await supabase
          .from('sales_targets')
          .insert([
            {
              target_type: 'store',
              store_id: targetStore.id,
              month: targetMonth,
              year: targetYear,
              target_nominal: targetNominalInput,
            }
          ]);

        if (error) throw error;
      }

      setSuccessMessage(`Target omset toko "${targetStore.store_name}" periode ${targetMonth}/${targetYear} berhasil disimpan.`);
      setShowTargetModal(false);
      setTargetStore(null);

      await loadData();
    } catch (err: any) {
      console.error('Failed to save store target:', err);
      setErrorMessage('Gagal menyimpan target: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredStores = stores.filter(st => 
    st.store_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    st.store_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (st.address && st.address.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // Metrics
  const activeStoresCount = stores.filter(s => s.is_active).length;
  const totalOmsetTarget = stores.reduce((acc, s) => acc + (s.current_target || 0), 0);
  const maxTarget = stores.length > 0 ? Math.max(...stores.map(s => s.current_target || 0)) : 0;
  const avgTarget = stores.length > 0 ? Math.round(totalOmsetTarget / stores.length) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-xl font-bold text-white">Master Toko Cabang & Target Omset</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Master Cabang & Target
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Kelola master data cabang toko fisik serta penetapan target nominal omset penjualan per cabang toko.
          </p>
        </div>
        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={() => loadData()}
            disabled={loading}
            title="Muat ulang data dari database"
            className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
          <button 
            onClick={() => {
              setErrorMessage(null);
              setShowAddStore(true);
            }}
            className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/20 transition-all flex items-center space-x-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Toko Baru</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="glass-panel p-4 rounded-2xl border border-slate-800">
          <span className="text-[10px] font-mono uppercase text-slate-400 block">Total Toko Cabang</span>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-2xl font-bold text-white">{stores.length}</span>
            <span className="text-[11px] text-emerald-400 font-mono">({activeStoresCount} Aktif)</span>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-800">
          <span className="text-[10px] font-mono uppercase text-slate-400 block">Total Target Omset Cabang</span>
          <div className="mt-1">
            <span className="text-xl font-bold text-emerald-400 block truncate">{formatIDR(totalOmsetTarget)}</span>
            <span className="text-[10px] text-slate-400 font-mono">Bulan {targetMonth}/{targetYear}</span>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-800">
          <span className="text-[10px] font-mono uppercase text-slate-400 block">Target Tertinggi</span>
          <div className="mt-1">
            <span className="text-xl font-bold text-teal-300 block truncate">{formatIDR(maxTarget)}</span>
            <span className="text-[10px] text-teal-400 font-mono">Target Cabang Utama</span>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-800">
          <span className="text-[10px] font-mono uppercase text-slate-400 block">Rata-rata Target / Toko</span>
          <div className="mt-1">
            <span className="text-xl font-bold text-amber-300 block truncate">{formatIDR(avgTarget)}</span>
            <span className="text-[10px] text-slate-400 font-mono">Alokasi Per Cabang</span>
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

      {/* Control Bar: Search & Month/Year Target Filter */}
      <div className="glass-panel p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input 
            type="text" 
            placeholder="Cari kode, nama toko, atau alamat cabang..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <div className="flex items-center space-x-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5">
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
          <span className="text-slate-400 font-mono">Total: {filteredStores.length} Toko</span>
        </div>
      </div>

      {/* Master Store Table */}
      <div className="glass-panel rounded-2xl border border-slate-800/80 overflow-hidden">
        {loading && stores.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center space-y-3 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
            <p className="text-xs font-mono">Memuat master data toko dan target omset...</p>
          </div>
        ) : filteredStores.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            Tidak ada toko cabang yang cocok dengan kriteria pencarian.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/60 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
              <tr>
                <th className="py-3 px-5">Kode Toko</th>
                <th className="py-3 px-5">Nama Toko Cabang</th>
                <th className="py-3 px-5">Alamat Fisik</th>
                <th className="py-3 px-5">Titik Lokasi & Radius Absensi</th>
                <th className="py-3 px-5">Target Omset (Bulan {targetMonth}/{targetYear})</th>
                <th className="py-3 px-5 text-center">Status</th>
                <th className="py-3 px-5 text-right">Aksi & Setting Target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {filteredStores.map((st) => (
                <tr key={st.id} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3.5 px-5 font-mono text-emerald-400 font-semibold">
                    {st.store_code}
                  </td>
                  <td className="py-3.5 px-5">
                    <span className="font-bold text-white block">{st.store_name}</span>
                    <span className="text-[10px] text-slate-500 font-mono">ID: {st.id.substring(0, 8)}...</span>
                  </td>
                  <td className="py-3.5 px-5 text-slate-400">
                    <div className="flex items-start space-x-1.5 max-w-xs">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                      <span className="truncate">{st.address || '-'}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="space-y-1.5">
                      {st.latitude !== null && st.latitude !== undefined && st.longitude !== null && st.longitude !== undefined ? (
                        <div className="flex items-center space-x-1.5 text-xs text-slate-200 font-mono">
                          <Navigation className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>{Number(st.latitude).toFixed(5)}, {Number(st.longitude).toFixed(5)}</span>
                          <a 
                            href={`https://www.google.com/maps?q=${st.latitude},${st.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-slate-500 hover:text-emerald-400 p-0.5 transition-colors"
                            title="Buka titik koordinat di Google Maps"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      ) : (
                        <span className="text-[10px] text-amber-400/80 font-mono italic block">
                          Titik Belum Diset
                        </span>
                      )}
                      <div className="flex items-center space-x-2 pt-0.5">
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          <Crosshair className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span>Radius: <strong>{st.radius_meters || 100}m</strong></span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            handleOpenEditStore(st);
                            setMapPickerTarget('edit');
                            setShowMapPicker(true);
                          }}
                          className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-800 hover:bg-emerald-600/30 text-teal-300 hover:text-emerald-300 border border-slate-700 hover:border-emerald-500/40 transition-all cursor-pointer"
                          title="Buka titik koordinat pada peta interaktif"
                        >
                          <MapPin className="w-2.5 h-2.5 text-emerald-400" />
                          <span>Pilih di Peta</span>
                        </button>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-5">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold font-mono text-emerald-300">
                        {formatIDR(st.current_target || 0)}
                      </span>
                      <button
                        onClick={() => handleOpenSetTarget(st)}
                        className="p-1 text-slate-500 hover:text-emerald-400 rounded transition-colors"
                        title="Ubah Target Omset"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                  <td className="py-3.5 px-5 text-center">
                    <button
                      onClick={() => handleToggleStoreStatus(st)}
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border transition-colors cursor-pointer ${
                        st.is_active 
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20' 
                          : 'bg-rose-500/10 text-rose-400 border-rose-500/30 hover:bg-rose-500/20'
                      }`}
                    >
                      {st.is_active ? 'Aktif' : 'Non-Aktif'}
                    </button>
                  </td>
                  <td className="py-3.5 px-5 text-right space-x-1.5">
                    <button
                      onClick={() => handleOpenSetTarget(st)}
                      className="px-2.5 py-1.5 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-800/80 text-emerald-300 rounded-lg text-[11px] font-medium inline-flex items-center space-x-1 cursor-pointer transition-colors"
                    >
                      <Target className="w-3 h-3 text-emerald-400" />
                      <span>Set Target</span>
                    </button>
                    <button
                      onClick={() => handleOpenEditStore(st)}
                      className="p-1.5 text-slate-400 hover:text-teal-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Edit Data Master Toko & Titik Lokasi"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteStore(st)}
                      className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Hapus Toko"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Tambah Toko Baru */}
      {showAddStore && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-slate-700 shadow-2xl relative">
            <h3 className="text-base font-bold text-white mb-2">Tambah Master Toko Cabang Baru</h3>
            <p className="text-xs text-slate-400 mb-4">
              Masukkan informasi fisik cabang toko dan target nominal omset awal.
            </p>

            <form onSubmit={handleCreateStore} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Kode Toko (Unik)</label>
                <input 
                  type="text" 
                  required
                  value={storeCode}
                  onChange={(e) => setStoreCode(e.target.value)}
                  placeholder="Contoh: STR-SBY-01"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nama Toko Cabang</label>
                <input 
                  type="text" 
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Contoh: Tunjungan Plaza Branch"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Alamat Lengkap Cabang</label>
                <textarea 
                  required
                  rows={2}
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                  placeholder="Alamat fisik jalan, kota, dan lokasi cabang..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Titik Koordinat GPS & Radius Absensi */}
              <div className="p-3 bg-slate-900/80 rounded-2xl border border-slate-800/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5 text-xs font-semibold text-emerald-400">
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>Geolokasi & Radius Absensi</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMapPickerTarget('add');
                        setShowMapPicker(true);
                      }}
                      className="flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg shadow-sm transition-all cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>🗺️ Buka Peta</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDetectGPS(false)}
                      disabled={detectingGps}
                      className="flex items-center space-x-1 px-2 py-1 text-[11px] font-medium bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 rounded-lg border border-slate-700 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {detectingGps ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>Mendeteksi...</span>
                        </>
                      ) : (
                        <>
                          <Navigation className="w-3 h-3 text-teal-400" />
                          <span>GPS Saya</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">Latitude</label>
                    <input
                      type="text"
                      value={storeLatitude}
                      onChange={(e) => setStoreLatitude(e.target.value)}
                      placeholder="-6.175392"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">Longitude</label>
                    <input
                      type="text"
                      value={storeLongitude}
                      onChange={(e) => setStoreLongitude(e.target.value)}
                      placeholder="106.827153"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                </div>

                {/* Button Buka Peta Interaktif Langsung */}
                <button
                  type="button"
                  onClick={() => {
                    setMapPickerTarget('add');
                    setShowMapPicker(true);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-950/70 to-teal-950/70 hover:from-emerald-900/80 hover:to-teal-900/80 border border-emerald-500/40 text-emerald-300 hover:text-emerald-200 text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-sm group"
                >
                  <MapPin className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                  <span>🗺️ Tentukan Titik di Peta Interaktif (Klik / Geser Pin)</span>
                </button>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-medium text-slate-400">Radius Absensi (Meter)</label>
                    <span className="text-xs font-bold text-emerald-400 font-mono">{storeRadiusMeters || 100} m</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="number"
                      min="10"
                      max="10000"
                      step="10"
                      value={storeRadiusMeters}
                      onChange={(e) => setStoreRadiusMeters(Math.max(10, parseInt(e.target.value) || 100))}
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                    />
                    <div className="flex items-center space-x-1">
                      {[50, 100, 200, 500].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setStoreRadiusMeters(preset)}
                          className={`px-2 py-1 text-[10px] font-mono rounded-lg border transition-all cursor-pointer ${
                            storeRadiusMeters === preset
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                              : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800'
                          }`}
                        >
                          {preset}m
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Sales wajib berada dalam radius maksimal ini saat absensi check-in di toko ini.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Target Nominal Omset Awal (Bulan {targetMonth}/{targetYear})
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-mono text-emerald-400">Rp</span>
                  <input 
                    type="number"
                    min="0"
                    step="1000000"
                    value={initialTarget}
                    onChange={(e) => setInitialTarget(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-emerald-300 font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button 
                  type="button" 
                  disabled={submitting}
                  onClick={() => setShowAddStore(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Master Toko</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Master Toko */}
      {showEditStore && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-slate-700 shadow-2xl relative">
            <h3 className="text-base font-bold text-white mb-2">Edit Data Master Toko Cabang</h3>
            <p className="text-xs text-slate-400 mb-4">
              Perbarui rincian identitas toko cabang dan status keaktifannya.
            </p>

            <form onSubmit={handleUpdateStore} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Kode Toko</label>
                <input 
                  type="text" 
                  required
                  value={editStoreCode}
                  onChange={(e) => setEditStoreCode(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nama Toko Cabang</label>
                <input 
                  type="text" 
                  required
                  value={editStoreName}
                  onChange={(e) => setEditStoreName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Alamat Lengkap</label>
                <textarea 
                  required
                  rows={2}
                  value={editStoreAddress}
                  onChange={(e) => setEditStoreAddress(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Titik Koordinat GPS & Radius Absensi */}
              <div className="p-3 bg-slate-900/80 rounded-2xl border border-slate-800/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5 text-xs font-semibold text-emerald-400">
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>Geolokasi & Radius Absensi</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMapPickerTarget('edit');
                        setShowMapPicker(true);
                      }}
                      className="flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg shadow-sm transition-all cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>🗺️ Buka Peta</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDetectGPS(true)}
                      disabled={detectingGps}
                      className="flex items-center space-x-1 px-2 py-1 text-[11px] font-medium bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 rounded-lg border border-slate-700 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {detectingGps ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>Mendeteksi...</span>
                        </>
                      ) : (
                        <>
                          <Navigation className="w-3 h-3 text-teal-400" />
                          <span>GPS Saya</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">Latitude</label>
                    <input
                      type="text"
                      value={editStoreLatitude}
                      onChange={(e) => setEditStoreLatitude(e.target.value)}
                      placeholder="-6.175392"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">Longitude</label>
                    <input
                      type="text"
                      value={editStoreLongitude}
                      onChange={(e) => setEditStoreLongitude(e.target.value)}
                      placeholder="106.827153"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                </div>

                {/* Button Buka Peta Interaktif Langsung */}
                <button
                  type="button"
                  onClick={() => {
                    setMapPickerTarget('edit');
                    setShowMapPicker(true);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-emerald-950/70 to-teal-950/70 hover:from-emerald-900/80 hover:to-teal-900/80 border border-emerald-500/40 text-emerald-300 hover:text-emerald-200 text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer shadow-sm group"
                >
                  <MapPin className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
                  <span>🗺️ Tentukan Titik di Peta Interaktif (Klik / Geser Pin)</span>
                </button>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-medium text-slate-400">Radius Absensi (Meter)</label>
                    <span className="text-xs font-bold text-emerald-400 font-mono">{editStoreRadiusMeters || 100} m</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="number"
                      min="10"
                      max="10000"
                      step="10"
                      value={editStoreRadiusMeters}
                      onChange={(e) => setEditStoreRadiusMeters(Math.max(10, parseInt(e.target.value) || 100))}
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                    />
                    <div className="flex items-center space-x-1">
                      {[50, 100, 200, 500].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setEditStoreRadiusMeters(preset)}
                          className={`px-2 py-1 text-[10px] font-mono rounded-lg border transition-all cursor-pointer ${
                            editStoreRadiusMeters === preset
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                              : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800'
                          }`}
                        >
                          {preset}m
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Sales wajib berada dalam radius maksimal ini saat absensi di toko ini.
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input 
                  type="checkbox"
                  id="edit_store_active"
                  checked={editStoreIsActive}
                  onChange={(e) => setEditStoreIsActive(e.target.checked)}
                  className="w-4 h-4 text-emerald-600 rounded bg-slate-950 border-slate-700 focus:ring-emerald-500"
                />
                <label htmlFor="edit_store_active" className="text-xs text-slate-300 cursor-pointer">
                  Toko Berstatus Aktif (Dapat menerima absensi & transaksi)
                </label>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button 
                  type="button" 
                  disabled={submitting}
                  onClick={() => setShowEditStore(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Perubahan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Setting Target Omset Toko */}
      {showTargetModal && targetStore && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md p-6 rounded-3xl border border-slate-700 shadow-2xl relative">
            <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <Target className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">Setting Target Omset Toko</h3>
              </div>
              <button onClick={() => setShowTargetModal(false)} className="text-slate-400 hover:text-white p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Tentukan target omset penjualan resmi untuk cabang <strong>{targetStore.store_name}</strong> ({targetStore.store_code}) periode <strong>Bulan {targetMonth} Tahun {targetYear}</strong>.
            </p>

            <form onSubmit={handleSaveStoreTarget} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Target Nominal Omset (IDR)</label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-mono text-emerald-400 font-bold">Rp</span>
                  <input 
                    type="number"
                    required
                    min="0"
                    step="1000000"
                    value={targetNominalInput}
                    onChange={(e) => setTargetNominalInput(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-10 pr-3 py-2 text-sm text-emerald-300 font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <span className="text-[11px] text-slate-400 font-mono mt-1 block">
                  Terbilang: {formatIDR(targetNominalInput)}
                </span>
              </div>

              <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800 text-[11px] text-slate-400 space-y-1">
                <p>💡 Target omset toko ini akan ditampilkan pada Dashboard Monitoring dan dibandingkan dengan akumulasi transaksi harian sell-out staf yang bertugas di cabang ini.</p>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
                <button 
                  type="button" 
                  disabled={submitting}
                  onClick={() => setShowTargetModal(false)}
                  className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Terapkan Target Toko</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Interactive Map Picker Modal */}
      <LocationPickerModal
        isOpen={showMapPicker}
        onClose={() => setShowMapPicker(false)}
        initialLat={
          mapPickerTarget === 'edit'
            ? (editStoreLatitude ? parseFloat(editStoreLatitude) : null)
            : (storeLatitude ? parseFloat(storeLatitude) : null)
        }
        initialLng={
          mapPickerTarget === 'edit'
            ? (editStoreLongitude ? parseFloat(editStoreLongitude) : null)
            : (storeLongitude ? parseFloat(storeLongitude) : null)
        }
        radiusMeters={
          mapPickerTarget === 'edit'
            ? (Number(editStoreRadiusMeters) || 100)
            : (Number(storeRadiusMeters) || 100)
        }
        storeName={mapPickerTarget === 'edit' ? editStoreName : storeName}
        onSelectLocation={handleLocationSelected}
      />
    </div>
  );
};
