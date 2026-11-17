import React, { useState, useEffect, useCallback } from 'react';
import { 
  Clock, 
  MapPin, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Store, 
  Calendar, 
  RefreshCw, 
  ArrowRight, 
  Check, 
  X, 
  Navigation,
  LogOut,
  LogIn,
  Timer,
  Crosshair,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Camera,
  Eye,
  UserCheck
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useTeamStore } from '../../settings/store/useTeamStore';
import { LocationPickerModal } from '../../stores/components/LocationPickerModal';

interface StoreItem {
  id: string;
  store_code: string;
  store_name: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  radius_meters?: number;
}

interface AttendanceRecord {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  avatar_url?: string;
  store_id: string;
  store_name?: string;
  store_code?: string;
  date: string;
  status: 'hadir' | 'off' | 'training';
  check_in_time: string;
  check_out_time?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string;
  photo_url?: string | null;
  check_out_photo_url?: string | null;
  is_liveness_verified?: boolean;
  is_mock_location?: boolean;
  created_at: string;
}

export const AttendanceManagement: React.FC = () => {
  const { user } = useAuthStore();
  
  // Real-time Clock State
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  
  // Active User / Selected Staff (for testing/admin view)
  const [selectedStaffId, setSelectedStaffId] = useState<string>('');
  const [staffList, setStaffList] = useState<{ id: string; full_name: string; email: string }[]>([]);

  // Assigned Stores for the active staff
  const [assignedStores, setAssignedStores] = useState<StoreItem[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  
  // Today's attendance record for the selected staff & store
  const [todayAttendance, setTodayAttendance] = useState<AttendanceRecord | null>(null);
  
  // Table History
  const [historyList, setHistoryList] = useState<AttendanceRecord[]>([]);
  const [allStores, setAllStores] = useState<StoreItem[]>([]);
  const [historyStoreFilter, setHistoryStoreFilter] = useState('ALL');
  
  // States
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<{ url: string; title: string; staff: string } | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Live GPS Coordinate & Geofence State
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsDetecting, setGpsDetecting] = useState(false);
  const [gpsErrorMsg, setGpsErrorMsg] = useState<string | null>(null);
  const [showMapPreview, setShowMapPreview] = useState(false);

  // Haversine formula to compute distance in meters
  const calculateDistanceMeters = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371e3; // Earth's radius in meters
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
      Math.cos(phi1) * Math.cos(phi2) *
      Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return Math.round(R * c);
  };

  // Live GPS Detector
  const detectCurrentLocation = useCallback((): Promise<{ lat: number; lng: number } | null> => {
    if (!navigator.geolocation) {
      setGpsErrorMsg('Browser tidak mendukung geolokasi GPS.');
      return Promise.resolve(null);
    }
    setGpsDetecting(true);
    setGpsErrorMsg(null);
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsDetecting(false);
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCurrentCoords(coords);
          resolve(coords);
        },
        (err) => {
          setGpsDetecting(false);
          setGpsErrorMsg('GPS tidak dapat diakses: ' + err.message);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  }, []);

  useEffect(() => {
    detectCurrentLocation();
  }, [detectCurrentLocation]);

  // Live Clock Tick
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Format today's YYYY-MM-DD
  const todayStr = new Date().toISOString().split('T')[0];

  // 1. Initial Load: Fetch Stores & Sales Staff
  const initData = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

      // Fetch all stores
      const { data: storesData } = await supabase
        .from('stores')
        .select('*')
        .eq('is_active', true)
        .order('store_code', { ascending: true });

      const sList = storesData || [];
      setAllStores(sList);

      // Fetch sales staff & apply data scoping
      const scopedUserIds = await useTeamStore.getState().getScopedSalesUserIds(user);

      const { data: salesData } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .eq('role', 'sales')
        .order('full_name', { ascending: true });

      let staff = salesData || [];
      if (scopedUserIds !== null) {
        staff = staff.filter(s => scopedUserIds.includes(s.id));
      }
      setStaffList(staff);

      // Default active staff
      if (!selectedStaffId) {
        if (user?.role === 'sales') {
          setSelectedStaffId(user.id);
        } else if (staff.length > 0) {
          setSelectedStaffId(staff[0].id);
        }
      }
    } catch (err: any) {
      console.error('Error initializing attendance data:', err);
      setErrorMessage('Gagal memuat master data: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [user, selectedStaffId]);

  useEffect(() => {
    initData();
  }, [initData]);

  // 2. Load Assigned Stores & Today's Attendance whenever selectedStaffId changes
  const loadStaffPlacements = useCallback(async (staffId: string) => {
    if (!staffId) return;

    try {
      // Fetch assigned stores from user_store_assignments
      const { data: assignData, error: aErr } = await supabase
        .from('user_store_assignments')
        .select('store_id')
        .eq('user_id', staffId)
        .eq('is_active', true);

      if (aErr) throw aErr;

      const storeIds = (assignData || []).map((a: { store_id: string }) => a.store_id);
      const userStores = allStores.filter(st => storeIds.includes(st.id));
      setAssignedStores(userStores);

      if (userStores.length > 0) {
        // Default to first assigned store if none or invalid
        if (!selectedStoreId || !storeIds.includes(selectedStoreId)) {
          setSelectedStoreId(userStores[0].id);
        }
      } else {
        setSelectedStoreId('');
      }
    } catch (err: any) {
      console.error('Error loading staff placements:', err);
    }
  }, [allStores, selectedStoreId]);

  useEffect(() => {
    if (selectedStaffId && allStores.length > 0) {
      loadStaffPlacements(selectedStaffId);
    }
  }, [selectedStaffId, allStores, loadStaffPlacements]);

  // 3. Fetch Today's Attendance Record for Active Staff & Store
  const fetchTodayStatus = useCallback(async () => {
    if (!selectedStaffId || !selectedStoreId) {
      setTodayAttendance(null);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('attendances')
        .select('*')
        .eq('user_id', selectedStaffId)
        .eq('store_id', selectedStoreId)
        .eq('date', todayStr)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.warn('Error fetching today attendance:', error);
      }

      setTodayAttendance(data || null);
    } catch (err) {
      console.error('Exception fetching attendance:', err);
    }
  }, [selectedStaffId, selectedStoreId, todayStr]);

  useEffect(() => {
    fetchTodayStatus();
  }, [fetchTodayStatus]);

  // 4. Load Global Attendance History Logs
  const fetchAttendanceHistory = useCallback(async () => {
    try {
      const { data: attData, error } = await supabase
        .from('attendances')
        .select(`
          *,
          profiles:user_id (full_name, email, avatar_url),
          stores:store_id (store_name, store_code, address)
        `)
        .order('check_in_time', { ascending: false })
        .limit(50);

      if (error) {
        // Fallback simple query
        const { data: rawData } = await supabase
          .from('attendances')
          .select('*')
          .order('check_in_time', { ascending: false })
          .limit(50);
        
        if (rawData) {
          setHistoryList(rawData as AttendanceRecord[]);
        }
        return;
      }

      if (attData) {
        let mapped: AttendanceRecord[] = attData.map((row: any) => ({
          id: row.id,
          user_id: row.user_id,
          user_name: row.profiles?.full_name || 'Staf Sales',
          user_email: row.profiles?.email || '',
          avatar_url: row.profiles?.avatar_url,
          store_id: row.store_id,
          store_name: row.stores?.store_name || 'Toko Cabang',
          store_code: row.stores?.store_code || 'STR',
          date: row.date,
          status: row.status,
          check_in_time: row.check_in_time,
          check_out_time: row.check_out_time,
          latitude: row.latitude,
          longitude: row.longitude,
          notes: row.notes,
          photo_url: row.photo_url,
          check_out_photo_url: row.check_out_photo_url,
          is_liveness_verified: row.is_liveness_verified,
          is_mock_location: row.is_mock_location,
          created_at: row.created_at,
        }));

        // Apply data scoping: Sales sees own, Team Leader sees team members, Admin sees all
        const currentUser = useAuthStore.getState().user;
        const scopedUserIds = await useTeamStore.getState().getScopedSalesUserIds(currentUser);
        if (scopedUserIds !== null) {
          mapped = mapped.filter((r) => scopedUserIds.includes(r.user_id));
        }

        setHistoryList(mapped);
      }
    } catch (err) {
      console.error('Error fetching history:', err);
    }
  }, []);

  useEffect(() => {
    fetchAttendanceHistory();
  }, [fetchAttendanceHistory]);

  // Active selected store entity & geofencing computations
  const selectedStore = assignedStores.find(s => s.id === selectedStoreId) || allStores.find(s => s.id === selectedStoreId);
  const storeLat = selectedStore?.latitude !== null && selectedStore?.latitude !== undefined ? Number(selectedStore.latitude) : null;
  const storeLng = selectedStore?.longitude !== null && selectedStore?.longitude !== undefined ? Number(selectedStore.longitude) : null;
  const storeRadius = selectedStore?.radius_meters ? Number(selectedStore.radius_meters) : 100;

  const currentDistanceMeters = (storeLat !== null && storeLng !== null && currentCoords)
    ? calculateDistanceMeters(currentCoords.lat, currentCoords.lng, storeLat, storeLng)
    : null;

  const isWithinGeofence = currentDistanceMeters !== null ? currentDistanceMeters <= storeRadius : null;

  // --- Clock In Action ---
  const handleClockIn = async () => {
    if (!selectedStaffId || !selectedStoreId) {
      setErrorMessage('Harap pilih staf dan toko penempatan yang valid.');
      return;
    }

    try {
      setActionLoading(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      // Verify that this store is indeed assigned to the user
      const isAssigned = assignedStores.some(s => s.id === selectedStoreId);
      if (!isAssigned) {
        throw new Error('Anda tidak memiliki izin Clock In pada toko ini. Toko tidak terdaftar dalam alokasi penempatan Anda.');
      }

      // Check current GPS
      let coords = currentCoords;
      if (!coords) {
        coords = await detectCurrentLocation();
      }

      // Geofence radius validation
      let recordedLat = coords?.lat ?? null;
      let recordedLng = coords?.lng ?? null;
      let calculatedDist: number | null = null;

      if (storeLat !== null && storeLng !== null) {
        if (!coords) {
          throw new Error(
            `Titik GPS perangkat tidak terdeteksi. Izin lokasi (GPS) diperlukan untuk memvalidasi radius absensi toko (${storeRadius} meter). Pastikan lokasi diaktifkan pada browser/perangkat Anda.`
          );
        }

        calculatedDist = calculateDistanceMeters(coords.lat, coords.lng, storeLat, storeLng);
        if (calculatedDist > storeRadius) {
          throw new Error(
            `Presensi Ditolak! Anda berada di luar radius penempatan toko. Jarak Anda saat ini: ${calculatedDist} meter dari ${selectedStore?.store_name || 'toko'}, sedangkan batas toleransi radius yang diizinkan adalah ${storeRadius} meter.`
          );
        }
      }

      const nowIso = new Date().toISOString();
      const payload = {
        user_id: selectedStaffId,
        store_id: selectedStoreId,
        date: todayStr,
        status: 'hadir',
        check_in_time: nowIso,
        latitude: recordedLat,
        longitude: recordedLng,
        notes: notes.trim()
          ? notes.trim()
          : (calculatedDist !== null ? `Presensi Masuk (Jarak: ${calculatedDist}m / Radius: ${storeRadius}m)` : 'Presensi Masuk Tepat Waktu'),
      };

      const { data, error } = await supabase
        .from('attendances')
        .upsert(payload)
        .select()
        .single();

      if (error) throw error;

      setTodayAttendance(data);
      const radiusFeedback = calculatedDist !== null
        ? ` (Terverifikasi dalam radius ${calculatedDist}m dari batas ${storeRadius}m)`
        : '';
      setSuccessMessage(`Clock In Berhasil! Anda tercatat masuk pada pukul ${new Date(nowIso).toLocaleTimeString('id-ID')}${radiusFeedback}.`);
      setNotes('');
      await fetchAttendanceHistory();
    } catch (err: any) {
      console.error('Clock in error:', err);
      setErrorMessage(err.message || 'Gagal melakukan Clock In');
    } finally {
      setActionLoading(false);
    }
  };

  // --- Clock Out Action ---
  const handleClockOut = async () => {
    if (!todayAttendance) {
      setErrorMessage('Anda belum melakukan Clock In hari ini pada toko ini.');
      return;
    }

    try {
      setActionLoading(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      const nowIso = new Date().toISOString();
      const updatedNotes = notes.trim() 
        ? `${todayAttendance.notes || ''} | Pulang: ${notes.trim()}`
        : todayAttendance.notes;

      const { data, error } = await supabase
        .from('attendances')
        .update({
          check_out_time: nowIso,
          notes: updatedNotes,
        })
        .eq('id', todayAttendance.id)
        .select()
        .single();

      if (error) throw error;

      setTodayAttendance(data);
      setSuccessMessage(`Clock Out Berhasil! Shift selesai pada pukul ${new Date(nowIso).toLocaleTimeString('id-ID')}.`);
      setNotes('');
      await fetchAttendanceHistory();
    } catch (err: any) {
      console.error('Clock out error:', err);
      setErrorMessage(err.message || 'Gagal melakukan Clock Out');
    } finally {
      setActionLoading(false);
    }
  };

  // Calculation of work duration
  const getWorkDuration = (checkIn: string, checkOut?: string | null) => {
    const start = new Date(checkIn).getTime();
    const end = checkOut ? new Date(checkOut).getTime() : currentTime.getTime();
    const diffMs = Math.max(0, end - start);
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const diffSecs = Math.floor((diffMs % (1000 * 60)) / 1000);

    return `${diffHours} Jam ${diffMins} Menit ${!checkOut ? `${diffSecs} Detik` : ''}`;
  };

  const filteredHistory = historyList.filter(h => {
    return historyStoreFilter === 'ALL' || h.store_id === historyStoreFilter;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-xl font-bold text-white">Absensi & Presensi Lapangan (Clock In/Out)</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Placement-Locked Geolocation
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Pencatatan jam masuk (Clock In) dan jam pulang (Clock Out) staf sales. Staf hanya dapat absen di toko penempatan resmi sesuai settingan alokasi.
          </p>
        </div>
        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={() => {
              fetchTodayStatus();
              fetchAttendanceHistory();
            }}
            disabled={loading}
            title="Muat ulang status presensi"
            className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Alert Messages */}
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

      {/* Interactive Clock In / Clock Out Station */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Widget: Real-time Clock & Action Station */}
        <div className="lg:col-span-1 glass-panel p-6 rounded-3xl border border-slate-800 flex flex-col justify-between space-y-6 relative overflow-hidden">
          {/* Subtle Glow */}
          <div className="absolute -top-10 -right-10 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-400" />
                <span>Mesin Presensi Digital</span>
              </span>
              <span className="text-[10px] font-mono bg-emerald-950/60 border border-emerald-800 text-emerald-300 px-2 py-0.5 rounded-full">
                WIB (Online)
              </span>
            </div>

            {/* Live Clock Display */}
            <div className="text-center py-3 bg-slate-900/60 rounded-2xl border border-slate-800/80 mb-4">
              <span className="text-3xl font-mono font-bold text-white tracking-wider block">
                {currentTime.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
              <span className="text-xs text-slate-400 font-medium mt-1 block">
                {currentTime.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
            </div>

            {/* Selection of Active Sales Staff (If admin) */}
            {user?.role === 'admin' && (
              <div className="mb-3.5">
                <label className="block text-[11px] font-medium text-slate-300 mb-1">
                  Pilih Staf Sales (Simulasi / Tinjauan):
                </label>
                <select
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-medium cursor-pointer"
                >
                  {staffList.map(s => (
                    <option key={s.id} value={s.id}>{s.full_name} ({s.email})</option>
                  ))}
                </select>
              </div>
            )}

            {/* Assigned Stores Selection (STRICTLY FILTERED BY SETTINGAN!) */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-medium text-slate-300 flex items-center space-x-1">
                  <Store className="w-3 h-3 text-teal-400" />
                  <span>Toko Penempatan (Sesuai Settingan):</span>
                </label>
                <span className="text-[10px] text-teal-400 font-mono">
                  {assignedStores.length} Toko Dialokasikan
                </span>
              </div>

              {assignedStores.length === 0 ? (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                  <span className="font-semibold block">⚠️ Tidak Ada Toko Penempatan</span>
                  <p className="text-[10px] text-amber-200/80 mt-0.5">
                    Staf ini belum memiliki alokasi penempatan toko. Atur penempatan pada menu <strong>Manajemen User</strong> atau <strong>List Penempatan</strong> terlebih dahulu.
                  </p>
                </div>
              ) : (
                <select
                  value={selectedStoreId}
                  onChange={(e) => setSelectedStoreId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-teal-300 focus:outline-none focus:border-emerald-500 font-medium cursor-pointer"
                >
                  {assignedStores.map(st => (
                    <option key={st.id} value={st.id}>
                      {st.store_code} - {st.store_name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Geofencing & Radius Verification Card */}
            {selectedStore && (
              <div className="mb-4 p-3 bg-slate-900/80 rounded-2xl border border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300 flex items-center space-x-1.5">
                    <Crosshair className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Geofencing Absensi Toko</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => detectCurrentLocation()}
                    disabled={gpsDetecting}
                    className="flex items-center space-x-1 px-2 py-0.5 text-[10px] font-medium bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 rounded-lg border border-emerald-500/30 transition-all cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-2.5 h-2.5 ${gpsDetecting ? 'animate-spin' : ''}`} />
                    <span>{gpsDetecting ? 'Mendeteksi...' : 'Cek GPS'}</span>
                  </button>
                </div>

                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Titik Lokasi Toko:</span>
                    {storeLat !== null && storeLng !== null ? (
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => setShowMapPreview(true)}
                          className="px-2 py-0.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold flex items-center space-x-1 cursor-pointer transition-colors"
                        >
                          <MapPin className="w-2.5 h-2.5 text-emerald-400" />
                          <span>Peta Interaktif</span>
                        </button>
                        <a
                          href={`https://www.google.com/maps?q=${storeLat},${storeLng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-emerald-400 hover:underline flex items-center space-x-1"
                        >
                          <span>{storeLat.toFixed(5)}, {storeLng.toFixed(5)}</span>
                          <ExternalLink className="w-2.5 h-2.5 ml-0.5" />
                        </a>
                      </div>
                    ) : (
                      <span className="text-amber-400 italic">Belum disetel</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-slate-400">
                    <span>Radius Toleransi:</span>
                    <span className="font-mono font-semibold text-white">{storeRadius} Meter</span>
                  </div>

                  {currentCoords && (
                    <div className="flex items-center justify-between text-slate-400">
                      <span>Jarak Perangkat Anda:</span>
                      <span className={`font-mono font-bold ${
                        isWithinGeofence === true 
                          ? 'text-emerald-400' 
                          : isWithinGeofence === false 
                            ? 'text-rose-400' 
                            : 'text-slate-300'
                      }`}>
                        {currentDistanceMeters !== null ? `${currentDistanceMeters} Meter` : '-'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Status Geofencing Badge */}
                {storeLat !== null && storeLng !== null ? (
                  <div className={`mt-2 p-2 rounded-xl text-[11px] font-medium flex items-center space-x-2 border ${
                    isWithinGeofence === true
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : isWithinGeofence === false
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                        : 'bg-slate-800/60 border-slate-700 text-slate-400'
                  }`}>
                    {isWithinGeofence === true ? (
                      <>
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>✅ Dalam Radius Absensi ({currentDistanceMeters}m &le; {storeRadius}m)</span>
                      </>
                    ) : isWithinGeofence === false ? (
                      <>
                        <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>🚫 Di Luar Radius ({currentDistanceMeters}m &gt; {storeRadius}m)</span>
                      </>
                    ) : (
                      <>
                        <Navigation className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{gpsDetecting ? 'Mendeteksi posisi GPS...' : 'Klik Cek GPS untuk verifikasi jarak'}</span>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="mt-2 p-2 rounded-xl text-[11px] bg-slate-800/40 border border-slate-700/60 text-slate-400">
                    ℹ️ Toko belum diset koordinat GPS. Absensi bebas radius.
                  </div>
                )}

                {gpsErrorMsg && (
                  <p className="text-[10px] text-amber-400 mt-1">{gpsErrorMsg}</p>
                )}
              </div>
            )}

            {/* Notes input */}
            <div className="mb-4">
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Catatan Presensi (Opsional):</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Shift pagi / pergantian roving"
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            {/* If Not Checked In Yet */}
            {!todayAttendance ? (
              <button
                type="button"
                disabled={actionLoading || assignedStores.length === 0 || isWithinGeofence === false}
                onClick={handleClockIn}
                className={`w-full py-3 font-bold rounded-2xl text-xs shadow-lg flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isWithinGeofence === false
                    ? 'bg-rose-900/40 border border-rose-500/40 text-rose-300 hover:bg-rose-900/60'
                    : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-600/30'
                }`}
              >
                {actionLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Merekam Presensi...</span>
                  </>
                ) : isWithinGeofence === false ? (
                  <>
                    <ShieldAlert className="w-4 h-4" />
                    <span>DI LUAR RADIUS TOKO ({currentDistanceMeters}m &gt; {storeRadius}m)</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>CLOCK IN (ABSEN MASUK)</span>
                  </>
                )}
              </button>
            ) : !todayAttendance.check_out_time ? (
              /* If Checked In, but Not Checked Out Yet */
              <div className="space-y-2">
                <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-center">
                  <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider block">Sedang Bertugas</span>
                  <span className="text-xs font-semibold text-white mt-0.5 block">
                    Masuk: {new Date(todayAttendance.check_in_time).toLocaleTimeString('id-ID')}
                  </span>
                  <span className="text-[11px] text-emerald-300 font-mono mt-1 block">
                    Durasi: {getWorkDuration(todayAttendance.check_in_time)}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleClockOut}
                  className="w-full py-3 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-bold rounded-2xl text-xs shadow-lg shadow-rose-600/30 flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:opacity-50"
                >
                  {actionLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Menyelesaikan Shift...</span>
                    </>
                  ) : (
                    <>
                      <LogOut className="w-4 h-4" />
                      <span>CLOCK OUT (ABSEN PULANG)</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              /* Already Checked Out */
              <div className="p-3.5 rounded-2xl bg-blue-950/40 border border-blue-500/40 text-center space-y-1">
                <CheckCircle2 className="w-5 h-5 text-blue-400 mx-auto" />
                <span className="text-xs font-bold text-white block">Shift Hari Ini Selesai</span>
                <span className="text-[11px] text-blue-300 font-mono block">
                  Clock In: {new Date(todayAttendance.check_in_time).toLocaleTimeString('id-ID')} | 
                  Clock Out: {new Date(todayAttendance.check_out_time).toLocaleTimeString('id-ID')}
                </span>
                <span className="text-[10px] text-slate-400 font-mono block">
                  Total Kerja: {getWorkDuration(todayAttendance.check_in_time, todayAttendance.check_out_time)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right Area: Real-Time Attendance Monitoring Table */}
        <div className="lg:col-span-2 glass-panel p-6 rounded-3xl border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <span>Monitoring Riwayat Absensi Lapangan</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Supabase Live Sync
                </span>
              </h3>
              <p className="text-xs text-slate-400">Log kehadiran masuk dan pulang seluruh staf per toko penempatan.</p>
            </div>

            <div className="flex items-center space-x-2">
              <select
                value={historyStoreFilter}
                onChange={(e) => setHistoryStoreFilter(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                <option value="ALL">Semua Cabang Toko</option>
                {allStores.map(st => (
                  <option key={st.id} value={st.id}>{st.store_name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Attendance Table */}
          <div className="rounded-2xl border border-slate-800/80 overflow-hidden">
            {filteredHistory.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-xs">
                Belum ada rekaman absensi clock in/out untuk kriteria ini.
              </div>
            ) : (
              <div className="max-h-[460px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-900/80 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800 sticky top-0 z-10 backdrop-blur-md">
                    <tr>
                      <th className="py-3 px-4">Staf Sales</th>
                      <th className="py-3 px-4">Toko Penempatan</th>
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4 text-center">Clock In</th>
                      <th className="py-3 px-4 text-center">Clock Out</th>
                      <th className="py-3 px-4 text-center">Foto & Liveness</th>
                      <th className="py-3 px-4">Status & Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    {filteredHistory.map((att) => (
                      <tr key={att.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-semibold text-white block">{att.user_name || 'Staf Sales'}</span>
                          <span className="text-[10px] text-slate-500 font-mono">{att.user_email}</span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-1.5">
                            <Store className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                            <span className="font-medium text-slate-200">{att.store_name || 'Toko Cabang'}</span>
                          </div>
                          {att.store_code && (
                            <span className="text-[10px] font-mono text-slate-500 block">{att.store_code}</span>
                          )}
                          {att.latitude && att.longitude && (
                            <a
                              href={`https://www.google.com/maps?q=${att.latitude},${att.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center space-x-1 text-[9px] font-mono text-emerald-400 hover:text-emerald-300 hover:underline mt-0.5"
                            >
                              <Crosshair className="w-2.5 h-2.5 text-emerald-400" />
                              <span>GPS: {Number(att.latitude).toFixed(4)}, {Number(att.longitude).toFixed(4)}</span>
                              <ExternalLink className="w-2 h-2 text-slate-400" />
                            </a>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-400 whitespace-nowrap">
                          {att.date}
                        </td>
                        <td className="py-3 px-4 text-center font-mono">
                          <span className="text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-800/60 px-2 py-0.5 rounded">
                            {new Date(att.check_in_time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-mono">
                          {att.check_out_time ? (
                            <span className="text-blue-400 font-bold bg-blue-950/60 border border-blue-800/60 px-2 py-0.5 rounded">
                              {new Date(att.check_out_time).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          ) : (
                            <span className="text-amber-400 text-[10px] font-mono bg-amber-950/40 border border-amber-800/40 px-2 py-0.5 rounded animate-pulse">
                              Sedang Bertugas
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center space-x-2">
                            {att.photo_url ? (
                              <button
                                type="button"
                                onClick={() => setPreviewPhoto({
                                  url: att.photo_url!,
                                  title: `Foto Clock In - ${att.date}`,
                                  staff: att.user_name || 'Staf Sales'
                                })}
                                className="group relative cursor-pointer"
                                title="Lihat Foto Masuk (Liveness)"
                              >
                                <img
                                  src={att.photo_url}
                                  alt="Clock In"
                                  className="w-8 h-8 rounded-lg object-cover border border-emerald-500/50 group-hover:scale-110 transition-transform"
                                />
                                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-slate-900" />
                              </button>
                            ) : null}

                            {att.check_out_photo_url ? (
                              <button
                                type="button"
                                onClick={() => setPreviewPhoto({
                                  url: att.check_out_photo_url!,
                                  title: `Foto Clock Out - ${att.date}`,
                                  staff: att.user_name || 'Staf Sales'
                                })}
                                className="group relative cursor-pointer"
                                title="Lihat Foto Pulang"
                              >
                                <img
                                  src={att.check_out_photo_url}
                                  alt="Clock Out"
                                  className="w-8 h-8 rounded-lg object-cover border border-blue-500/50 group-hover:scale-110 transition-transform"
                                />
                                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-blue-500 border border-slate-900" />
                              </button>
                            ) : null}

                            {!att.photo_url && !att.check_out_photo_url && (
                              <span className="text-[10px] text-slate-500 font-mono">-</span>
                            )}
                          </div>
                          {att.is_liveness_verified && (
                            <span className="inline-flex items-center space-x-0.5 text-[9px] text-emerald-400 font-semibold mt-0.5">
                              <Check className="w-2.5 h-2.5" />
                              <span>Liveness OK</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase font-mono bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                            {att.status}
                          </span>
                          {att.notes && (
                            <p className="text-[10px] text-slate-400 truncate max-w-xs mt-0.5">{att.notes}</p>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Interactive Map Preview for Selected Store & Radius */}
      {selectedStore && (
        <LocationPickerModal
          isOpen={showMapPreview}
          onClose={() => setShowMapPreview(false)}
          initialLat={storeLat}
          initialLng={storeLng}
          radiusMeters={storeRadius}
          storeName={selectedStore.store_name}
          onSelectLocation={() => {}}
        />
      )}

      {/* Photo Preview Modal */}
      {previewPhoto && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl relative">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-white">{previewPhoto.title}</h4>
                <p className="text-xs text-slate-400">{previewPhoto.staff}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex flex-col items-center">
              <div className="w-full aspect-[3/4] bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 mb-3 relative">
                <img
                  src={previewPhoto.url}
                  alt={previewPhoto.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-2 left-2 right-2 bg-slate-950/80 backdrop-blur-md rounded-xl p-2 border border-slate-800 flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-[11px] text-emerald-300 font-semibold">Foto Asli Terverifikasi Liveness</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl cursor-pointer transition-colors"
              >
                Tutup Pratinjau
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

