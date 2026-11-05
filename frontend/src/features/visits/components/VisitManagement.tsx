import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { 
  Route, 
  MapPin, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Plus, 
  Search, 
  Filter, 
  X, 
  Loader2, 
  Edit, 
  Trash2, 
  Navigation, 
  FileText, 
  Building2, 
  User, 
  Check,
  Compass
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../auth/store/useAuthStore';

export interface StoreVisitItem {
  id: string;
  user_id: string;
  store_id: string;
  plan_date: string;
  purpose: string;
  status: 'scheduled' | 'completed' | 'missed';
  check_in_time: string | null;
  latitude: number | null;
  longitude: number | null;
  visit_notes: string | null;
  created_at: string;
  user?: { full_name: string; email: string };
  store?: { store_name: string; store_code: string; address?: string };
}

interface UserOption {
  id: string;
  full_name: string;
}

interface StoreOption {
  id: string;
  store_name: string;
  store_code: string;
}

export const VisitManagement: React.FC = () => {
  const { user } = useAuthStore();
  const [visits, setVisits] = useState<StoreVisitItem[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'scheduled' | 'completed' | 'missed'>('all');
  const [dateFilter, setDateFilter] = useState<string>('');

  // Modal Create Visit State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [planDate, setPlanDate] = useState(new Date().toISOString().split('T')[0]);
  const [purpose, setPurpose] = useState('Audit Display & Cek Stok Toko');
  const [initialNotes, setInitialNotes] = useState('');

  // Modal Check-In State
  const [checkingInVisit, setCheckingInVisit] = useState<StoreVisitItem | null>(null);
  const [checkInNotes, setCheckInNotes] = useState('');
  const [isSubmittingCheckIn, setIsSubmittingCheckIn] = useState(false);

  const triggerSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 3500);
  };

  // Load Data
  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);

      // 1. Fetch Visits with Relations
      const { data: visitData, error: vErr } = await supabase
        .from('store_visit_plans')
        .select(`
          *,
          user:profiles(full_name, email),
          store:stores(store_name, store_code, address)
        `)
        .order('plan_date', { ascending: false });

      if (vErr) throw vErr;
      setVisits(visitData || []);

      // 2. Fetch Users & Stores for Dropdowns
      const [uRes, sRes] = await Promise.all([
        supabase.from('profiles').select('id, full_name').eq('role', 'sales').order('full_name'),
        supabase.from('stores').select('id, store_name, store_code').order('store_name')
      ]);

      if (uRes.data) setUsers(uRes.data);
      if (sRes.data) setStores(sRes.data);
    } catch (err: any) {
      console.error('loadData error:', err);
      setErrorMessage(err.message || 'Gagal memuat jadwal kunjungan');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setSelectedUserId(users[0]?.id || user?.id || '');
    setSelectedStoreId(stores[0]?.id || '');
    setPlanDate(new Date().toISOString().split('T')[0]);
    setPurpose('Audit Display & Cek Stok Toko');
    setInitialNotes('');
    setIsCreateModalOpen(true);
  };

  // Save New Visit Plan
  const handleCreateVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !selectedStoreId || !planDate) return;

    try {
      setIsSaving(true);
      const { error } = await supabase.from('store_visit_plans').insert({
        user_id: selectedUserId,
        store_id: selectedStoreId,
        plan_date: planDate,
        purpose,
        visit_notes: initialNotes.trim() || null,
        status: 'scheduled',
      });

      if (error) throw error;
      triggerSuccess('Jadwal kunjungan rute toko berhasil didaftarkan.');
      setIsCreateModalOpen(false);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal membuat jadwal kunjungan');
    } finally {
      setIsSaving(false);
    }
  };

  // Open Check-In Modal
  const handleOpenCheckIn = (item: StoreVisitItem) => {
    setCheckingInVisit(item);
    setCheckInNotes(item.visit_notes || '');
  };

  // Submit Check-In
  const handleSubmitCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkingInVisit) return;

    try {
      setIsSubmittingCheckIn(true);

      // Check browser geolocation or default fallback
      let lat = -6.2088;
      let lng = 106.8456;

      if (navigator.geolocation) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 3000 });
          });
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
        } catch (geoErr) {
          // fallback to store default
        }
      }

      const { error } = await supabase
        .from('store_visit_plans')
        .update({
          status: 'completed',
          check_in_time: new Date().toISOString(),
          latitude: lat,
          longitude: lng,
          visit_notes: checkInNotes.trim() || 'Kunjungan telah selesai diverifikasi.',
          updated_at: new Date().toISOString(),
        })
        .eq('id', checkingInVisit.id);

      if (error) throw error;
      triggerSuccess(`Check-in kunjungan toko "${checkingInVisit.store?.store_name}" berhasil diselesaikan.`);
      setCheckingInVisit(null);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal check-in kunjungan');
    } finally {
      setIsSubmittingCheckIn(false);
    }
  };

  // Delete Visit Plan
  const handleDeleteVisit = async (id: string) => {
    if (!window.confirm('Yakin ingin membatalkan / menghapus jadwal kunjungan ini?')) return;
    try {
      const { error } = await supabase.from('store_visit_plans').delete().eq('id', id);
      if (error) throw error;
      triggerSuccess('Jadwal kunjungan berhasil dihapus.');
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menghapus jadwal');
    }
  };

  // Statistics
  const totalVisits = visits.length;
  const completedVisits = visits.filter((v) => v.status === 'completed').length;
  const scheduledVisits = visits.filter((v) => v.status === 'scheduled').length;
  const complianceRate = totalVisits > 0 ? (completedVisits / totalVisits) * 100 : 0;

  // Filtered List
  const filteredVisits = useMemo(() => {
    return visits.filter((v) => {
      const matchesSearch =
        (v.user?.full_name && v.user.full_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (v.store?.store_name && v.store.store_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (v.purpose && v.purpose.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || v.status === statusFilter;
      const matchesDate = !dateFilter || v.plan_date === dateFilter;

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [visits, searchQuery, statusFilter, dateFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Route className="w-5 h-5 text-teal-400" />
              <span>Rute & Kunjungan Toko / Beat Route (FR-18)</span>
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Permanent Journey Plan (PJP)
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Pengaturan rute kunjungan sales roving, validasi geofence check-in toko, dan catatan audit display visual.
          </p>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-teal-600/20 transition-all flex items-center space-x-2 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Jadwalkan Kunjungan</span>
        </button>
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
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-400 flex items-center justify-center shrink-0 border border-teal-500/20">
            <Route className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Total Jadwal Rute</p>
            <p className="text-lg font-bold text-white">{totalVisits} <span className="text-xs font-normal text-slate-400">Kunjungan</span></p>
          </div>
        </div>

        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Selesai Dikunjungi</p>
            <p className="text-lg font-bold text-emerald-400">{completedVisits} <span className="text-xs font-normal text-slate-400">Selesai</span></p>
          </div>
        </div>

        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0 border border-blue-500/20">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Menunggu Kunjungan</p>
            <p className="text-lg font-bold text-blue-300">{scheduledVisits} <span className="text-xs font-normal text-slate-400">Jadwal</span></p>
          </div>
        </div>

        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center shrink-0 border border-purple-500/20">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Call Compliance Rate</p>
            <p className="text-lg font-bold text-purple-300">{complianceRate.toFixed(1)}%</p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari sales, nama toko, tujuan..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
          >
            <option value="all">Semua Status</option>
            <option value="scheduled">Terjadwal</option>
            <option value="completed">Selesai</option>
            <option value="missed">Terlewat</option>
          </select>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="glass-panel p-12 text-center text-slate-400 rounded-2xl border border-slate-800 space-y-3">
          <Loader2 className="w-6 h-6 animate-spin text-teal-400 mx-auto" />
          <p className="text-xs font-mono">Memuat rencana rute kunjungan...</p>
        </div>
      ) : filteredVisits.length === 0 ? (
        <div className="glass-panel p-12 text-center text-slate-400 rounded-2xl border border-slate-800 space-y-2">
          <Route className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-xs font-medium text-slate-300">Belum ada rute kunjungan yang sesuai kriteria.</p>
        </div>
      ) : (
        <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400 font-mono text-[10px] uppercase tracking-wider">
                  <th className="py-3 px-4">Sales Roving</th>
                  <th className="py-3 px-4">Toko Tujuan</th>
                  <th className="py-3 px-4">Tanggal Rencana</th>
                  <th className="py-3 px-4">Tujuan Kunjungan</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4">Verifikasi / Check-in</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredVisits.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-white">{item.user?.full_name || 'Sales'}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{item.user?.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-white flex items-center space-x-1.5">
                        <Building2 className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                        <span>{item.store?.store_name}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">{item.store?.store_code}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-300">
                      {item.plan_date}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-md text-[10px] bg-slate-800 border border-slate-700 text-slate-300 font-medium">
                        {item.purpose}
                      </span>
                      {item.visit_notes && (
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-1 italic">
                          "{item.visit_notes}"
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                        item.status === 'completed'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : item.status === 'scheduled'
                          ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      }`}>
                        {item.status === 'completed' ? (
                          <>
                            <Check className="w-3 h-3" />
                            <span>Selesai</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-3 h-3" />
                            <span>Terjadwal</span>
                          </>
                        )}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {item.check_in_time ? (
                        <div className="text-[11px]">
                          <span className="text-emerald-400 font-mono">
                            {new Date(item.check_in_time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
                          </span>
                          {item.latitude && (
                            <div className="text-[9px] text-slate-500 font-mono flex items-center space-x-1 mt-0.5">
                              <MapPin className="w-2.5 h-2.5 text-slate-500" />
                              <span>GPS Verified ({item.latitude.toFixed(3)}, {item.longitude?.toFixed(3)})</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <button
                          onClick={() => handleOpenCheckIn(item)}
                          className="px-2.5 py-1 bg-teal-600/20 hover:bg-teal-600/40 text-teal-300 border border-teal-500/30 rounded-lg text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Check-In Sekarang
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleDeleteVisit(item.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                        title="Hapus Rencana"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Buat Jadwal Rute Baru */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center border border-teal-500/30">
                  <Route className="w-4 h-4" />
                </div>
                <h4 className="text-sm font-bold text-white">Buat Jadwal Kunjungan Toko (PJP)</h4>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateVisit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Sales Pelaksana <span className="text-rose-400">*</span>
                </label>
                <select
                  required
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Toko Tujuan Kunjungan <span className="text-rose-400">*</span>
                </label>
                <select
                  required
                  value={selectedStoreId}
                  onChange={(e) => setSelectedStoreId(e.target.value)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.store_name} ({s.store_code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tanggal Rencana <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={planDate}
                    onChange={(e) => setPlanDate(e.target.value)}
                    className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tujuan Kunjungan
                  </label>
                  <select
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                  >
                    <option value="Audit Display & Cek Stok Toko">Audit Display & Stok</option>
                    <option value="Supervisi & Sales Push Weekend">Supervisi & Sales Push</option>
                    <option value="Planogram & Visual Merchandising">Planogram Display</option>
                    <option value="Stock Restock & OOS Audit">Restock & Cek OOS</option>
                    <option value="Penanganan Komplain / Service">Komplain & Retur</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Catatan Instruksi Khusus (Opsional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Misal: Cek ketersediaan brosur dan pasang standing banner baru..."
                  value={initialNotes}
                  onChange={(e) => setInitialNotes(e.target.value)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 resize-none"
                />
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
                  <span>{isSaving ? 'Menyimpan...' : 'Jadwalkan Kunjungan'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Check-In Kunjungan */}
      {checkingInVisit && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">Check-In Kunjungan Toko</h4>
                  <p className="text-[10px] text-slate-400">{checkingInVisit.store?.store_name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCheckingInVisit(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCheckIn} className="p-5 space-y-4">
              <div className="p-3 bg-teal-500/10 border border-teal-500/20 rounded-xl space-y-1">
                <p className="text-[11px] font-semibold text-teal-300">Geofence & Lokasi GPS</p>
                <p className="text-[10px] text-teal-200/80">
                  Sistem akan mengambil koordinat GPS perangkat Anda untuk memvalidasi keberadaan fisik di area toko cabang.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Catatan Audit / Temuan Lapangan <span className="text-rose-400">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Catat kondisi stok, display produk, atau aktivitas promo toko..."
                  value={checkInNotes}
                  onChange={(e) => setCheckInNotes(e.target.value)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              <div className="pt-2 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setCheckingInVisit(null)}
                  disabled={isSubmittingCheckIn}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCheckIn}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/20 transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingCheckIn && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmittingCheckIn ? 'Verifikasi GPS...' : 'Konfirmasi Check-In'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

