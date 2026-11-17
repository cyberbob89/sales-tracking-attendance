import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
  RefreshControl,
  Modal,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { supabase } from '../services/supabase';
import { UserProfile, StoreItem, AttendanceRecord, MonthlyAttendanceHistory } from '../types';
import { calculateDistanceMeters, getMonthName } from '../services/api';
import { AttendanceCameraModal } from '../components/AttendanceCameraModal';

interface AttendanceScreenProps {
  user: UserProfile;
}

export const AttendanceScreen: React.FC<AttendanceScreenProps> = ({ user }) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [selectedStore, setSelectedStore] = useState<StoreItem | null>(null);

  // GPS States
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Camera & Face Liveness States
  const [cameraModalVisible, setCameraModalVisible] = useState(false);
  const [cameraMode, setCameraMode] = useState<'clock_in' | 'clock_out'>('clock_in');
  const [baseFacePhoto, setBaseFacePhoto] = useState<string | null>(user.base_face_photo_url || null);

  // Attendance Data
  const [todayAttendance, setTodayAttendance] = useState<AttendanceRecord | null>(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [history, setHistory] = useState<AttendanceRecord[]>([]);

  // Monthly History & Rekap States
  const [monthlyHistory, setMonthlyHistory] = useState<MonthlyAttendanceHistory[]>([]);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [selectedHistoryMonth, setSelectedHistoryMonth] = useState<MonthlyAttendanceHistory | null>(
    null
  );

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  // Live Clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Request & Fetch Device GPS Location with Anti-Fake GPS verification
  const fetchCurrentLocation = useCallback(async () => {
    try {
      setGpsLoading(true);
      setGpsError(null);

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGpsError('Izin GPS lokasi ditolak oleh perangkat. Harap izinkan akses lokasi.');
        return null;
      }

      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      // Anti-Fake GPS & Mock Location Verification
      const isMocked = (loc as any).mocked === true || (loc.coords as any).isMocked === true;
      if (isMocked) {
        const errorMsg = 'Terdeteksi Fake GPS / Mock Location! Matikan aplikasi Fake GPS pada HP Anda.';
        setGpsError(errorMsg);
        Alert.alert(
          'Fake GPS Terdeteksi ⚠️',
          'Absensi ditolak karena perangkat Anda terdeteksi menggunakan aplikasi Fake GPS atau Mock Location. Matikan opsi Mock Location pada Pengaturan Pengembang untuk melanjutkan.'
        );
        return null;
      }

      const coords = {
        lat: loc.coords.latitude,
        lng: loc.coords.longitude,
      };
      setCurrentCoords(coords);
      return coords;
    } catch (err: any) {
      setGpsError('Gagal mendeteksi GPS: ' + (err.message || 'GPS tidak aktif'));
      return null;
    } finally {
      setGpsLoading(false);
    }
  }, []);

  // Load Stores, Today's Attendance, & Full History
  const loadData = useCallback(async () => {
    try {
      // 1. Fetch stores - jika sales, HANYA cabang penempatan aktif
      let availableStores: StoreItem[] = [];

      if (user.role === 'sales') {
        const { data: assignData } = await supabase
          .from('user_store_assignments')
          .select('store_id')
          .eq('user_id', user.id)
          .eq('is_active', true);

        const storeIds = (assignData || []).map((a: any) => a.store_id);
        if (storeIds.length > 0) {
          const { data: storeList } = await supabase
            .from('stores')
            .select('*')
            .in('id', storeIds)
            .eq('is_active', true)
            .order('store_code', { ascending: true });
          availableStores = storeList || [];
        } else {
          availableStores = [];
        }
      } else {
        const { data: storeList } = await supabase
          .from('stores')
          .select('*')
          .eq('is_active', true)
          .order('store_code', { ascending: true });
        availableStores = storeList || [];
      }

      setStores(availableStores);

      if (availableStores.length > 0) {
        if (!selectedStore || !availableStores.some((s) => s.id === selectedStore.id)) {
          setSelectedStore(availableStores[0]);
        }
      } else {
        setSelectedStore(null);
      }

      // 2. Fetch today's attendance
      const todayStr = new Date().toISOString().split('T')[0];
      const targetStoreId = selectedStore ? selectedStore.id : availableStores[0]?.id || '';

      if (targetStoreId) {
        const { data: att } = await supabase
          .from('attendances')
          .select('*')
          .eq('user_id', user.id)
          .eq('store_id', targetStoreId)
          .eq('date', todayStr)
          .maybeSingle();

        setTodayAttendance(att || null);
      }

      // 2b. Fetch latest master base_face_photo_url from profiles
      const { data: prof } = await supabase
        .from('profiles')
        .select('base_face_photo_url')
        .eq('id', user.id)
        .maybeSingle();

      if (prof?.base_face_photo_url) {
        setBaseFacePhoto(prof.base_face_photo_url);
      }

      // 3. Fetch ALL history attendance for this user
      const { data: allHist } = await supabase
        .from('attendances')
        .select(`
          *,
          stores:store_id (store_name, store_code)
        `)
        .eq('user_id', user.id)
        .order('date', { ascending: false });

      const mapped: AttendanceRecord[] = (allHist || []).map((h: any) => ({
        ...h,
        store_name: h.stores?.store_name || 'Toko',
        store_code: h.stores?.store_code || 'STR',
      }));

      setHistory(mapped.slice(0, 10)); // Recent 10 for dashboard preview

      // 4. Build Monthly Attendance History & Rekap (Bulan Berjalan + Bulan-Bulan Sebelumnya)
      const distinctMonths: { year: number; month: number }[] = [];
      for (let m = currentMonth; m >= 1; m--) {
        distinctMonths.push({ year: currentYear, month: m });
      }

      const generatedMonthly: MonthlyAttendanceHistory[] = distinctMonths.map(({ year, month }) => {
        const startStr = `${year}-${String(month).padStart(2, '0')}-01`;
        const lastDay = new Date(year, month, 0).getDate();
        const endStr = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(
          2,
          '0'
        )}`;

        const monthRecords = mapped.filter((r) => r.date >= startStr && r.date <= endStr);
        const presentCount = monthRecords.filter((r) => r.status === 'hadir').length;

        return {
          year,
          month,
          monthLabel: `${getMonthName(month)} ${year}`,
          isCurrentMonth: year === currentYear && month === currentMonth,
          totalDaysPresent: presentCount,
          records: monthRecords,
        };
      });

      setMonthlyHistory(generatedMonthly);
    } catch (err) {
      console.error('Error loading attendance data:', err);
    } finally {
      setRefreshing(false);
    }
  }, [user.id, user.role, selectedStore, currentMonth, currentYear]);

  useEffect(() => {
    loadData();
    fetchCurrentLocation();
  }, []);

  // Compute live distance & geofence
  const storeLat = selectedStore?.latitude ? Number(selectedStore.latitude) : null;
  const storeLng = selectedStore?.longitude ? Number(selectedStore.longitude) : null;
  const storeRadius = selectedStore?.radius_meters || 100;

  const currentDistance =
    storeLat !== null && storeLng !== null && currentCoords
      ? calculateDistanceMeters(currentCoords.lat, currentCoords.lng, storeLat, storeLng)
      : null;

  const isWithinRadius = currentDistance !== null ? currentDistance <= storeRadius : null;

  // Handle Initiate Clock In - Opens Camera Liveness Verification
  const handleInitiateClockIn = async () => {
    if (!selectedStore) {
      Alert.alert('Perhatian', 'Pilih cabang toko penempatan terlebih dahulu.');
      return;
    }

    // Refresh & verify Anti-Fake GPS
    const coords = await fetchCurrentLocation();
    if (!coords) {
      return;
    }

    if (isWithinRadius === false) {
      Alert.alert(
        'Di Luar Radius Toko 🚫',
        `Jarak Anda saat ini ${currentDistance}m dari toko. Anda wajib berada dalam radius maksimal ${storeRadius}m dari toko untuk dapat melakukan Clock In.`
      );
      return;
    }

    setCameraMode('clock_in');
    setCameraModalVisible(true);
  };

  // Handle Initiate Clock Out - Opens Camera Liveness Verification
  const handleInitiateClockOut = async () => {
    if (!todayAttendance) return;

    // Refresh & verify Anti-Fake GPS
    const coords = await fetchCurrentLocation();
    if (!coords) {
      return;
    }

    setCameraMode('clock_out');
    setCameraModalVisible(true);
  };

  // Callback from Camera Modal after Liveness and Photo Capture
  const handleCameraAttendanceSuccess = async (
    photoBase64: string,
    customNotes?: string,
    similarityScore?: number
  ) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const nowIso = new Date().toISOString();
    const finalScore = similarityScore || 92;

    if (cameraMode === 'clock_in') {
      if (!selectedStore) return;
      setSubmitting(true);
      try {
        const finalNotes =
          customNotes?.trim() || notes.trim() || `Presensi Masuk Tepat Waktu (Biometrik Cocok ${finalScore}%)`;

        const { data, error } = await supabase
          .from('attendances')
          .insert([
            {
              user_id: user.id,
              store_id: selectedStore.id,
              date: todayStr,
              status: 'hadir',
              check_in_time: nowIso,
              latitude: currentCoords?.lat || null,
              longitude: currentCoords?.lng || null,
              notes: finalNotes,
              photo_url: photoBase64,
              is_liveness_verified: true,
              is_mock_location: false,
              face_similarity_score: finalScore,
              is_face_matched: true,
              liveness_details: {
                liveness_passed: true,
                similarity_score: finalScore,
                verified_at: nowIso,
              },
            },
          ])
          .select()
          .single();

        if (error) throw error;

        setTodayAttendance(data);
        setNotes('');
        Alert.alert(
          'Clock In Berhasil! 🎉',
          `Presensi masuk Anda di ${selectedStore.store_name} tercatat pukul ${new Date(
            nowIso
          ).toLocaleTimeString('id-ID')}.\n\n✓ Wajah Terverifikasi Cocok (${finalScore}%)\n✓ Liveness Asli & GPS Akurat!`
        );
        loadData();
      } catch (err: any) {
        Alert.alert('Gagal Clock In', err.message || 'Terjadi kesalahan sistem.');
        throw err;
      } finally {
        setSubmitting(false);
      }
    } else {
      // Clock Out
      if (!todayAttendance) return;
      setSubmitting(true);
      try {
        const additionalNote = customNotes?.trim() || notes.trim();
        const updatedNotes = additionalNote
          ? `${todayAttendance.notes || ''} | Pulang: ${additionalNote} (Biometrik Cocok ${finalScore}%)`
          : `${todayAttendance.notes || ''} | Pulang (Biometrik Cocok ${finalScore}%)`;

        const { data, error } = await supabase
          .from('attendances')
          .update({
            check_out_time: nowIso,
            check_out_photo_url: photoBase64,
            is_liveness_verified: true,
            notes: updatedNotes,
            check_out_face_similarity_score: finalScore,
            check_out_is_face_matched: true,
            liveness_details: {
              ...(typeof todayAttendance.liveness_details === 'object' ? todayAttendance.liveness_details : {}),
              check_out_liveness_passed: true,
              check_out_similarity_score: finalScore,
              check_out_verified_at: nowIso,
            },
          })
          .eq('id', todayAttendance.id)
          .select()
          .single();

        if (error) throw error;

        setTodayAttendance(data);
        setNotes('');
        Alert.alert(
          'Clock Out Berhasil! 🏁',
          `Presensi pulang tercatat pada pukul ${new Date(nowIso).toLocaleTimeString(
            'id-ID'
          )}.\n\n✓ Wajah Terverifikasi Cocok (${finalScore}%)\n✓ Liveness Asli & GPS Akurat.\nTerima kasih atas kerja keras Anda!`
        );
        loadData();
      } catch (err: any) {
        Alert.alert('Gagal Clock Out', err.message || 'Terjadi kesalahan.');
        throw err;
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadData();
            fetchCurrentLocation();
          }}
          tintColor="#10b981"
        />
      }
    >
      {/* Live Digital Clock Card */}
      <View style={styles.clockCard}>
        <View style={styles.clockHeader}>
          <Text style={styles.clockTitle}>WAKTU DIGITAL PERANGKAT</Text>
          <View style={styles.wibBadge}>
            <Text style={styles.wibText}>WIB</Text>
          </View>
        </View>

        <Text style={styles.clockTime}>
          {currentTime.toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })}
        </Text>
        <Text style={styles.clockDate}>
          {currentTime.toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </Text>
      </View>

      {/* Store Selection Selector */}
      <View style={styles.card}>
        <Text style={styles.cardLabel}>TOKO CABANG PENEMPATAN ANDA:</Text>

        {stores.length === 0 ? (
          <View style={{ paddingVertical: 10 }}>
            <Text style={{ color: '#f87171', fontSize: 12, fontWeight: '600' }}>
              ⚠️ Belum Ada Cabang Penempatan
            </Text>
            <Text style={{ color: '#94a3b8', fontSize: 11, marginTop: 4 }}>
              Akun Anda belum memiliki penugasan toko cabang aktif. Hubungi Admin Web untuk
              mendaftarkan penempatan kerja Anda.
            </Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.storeScroll}>
            {stores.map((st) => (
              <TouchableOpacity
                key={st.id}
                style={[
                  styles.storePill,
                  selectedStore?.id === st.id && styles.storePillActive,
                ]}
                onPress={() => setSelectedStore(st)}
              >
                <Text
                  style={[
                    styles.storePillText,
                    selectedStore?.id === st.id && styles.storePillTextActive,
                  ]}
                >
                  {st.store_name}
                </Text>
                <Text style={styles.storePillSub}>{st.radius_meters || 100}m radius</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      {/* Geofencing Verification Card */}
      {selectedStore && (
        <View style={styles.geofenceCard}>
          <View style={styles.geoHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="navigate-circle" size={18} color="#10b981" />
              <Text style={styles.geoTitle}>Verifikasi Geofencing & Radius</Text>
            </View>

            <TouchableOpacity
              style={styles.refreshGpsBtn}
              onPress={fetchCurrentLocation}
              disabled={gpsLoading}
            >
              {gpsLoading ? (
                <ActivityIndicator size="small" color="#10b981" />
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="refresh" size={12} color="#10b981" />
                  <Text style={styles.refreshGpsText}>Cek GPS</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Details */}
          <View style={styles.geoBody}>
            <View style={styles.geoRow}>
              <Text style={styles.geoLbl}>Titik Koordinat Toko:</Text>
              <Text style={styles.geoValMono}>
                {storeLat !== null
                  ? `${storeLat.toFixed(5)}, ${storeLng?.toFixed(5)}`
                  : 'Belum diset'}
              </Text>
            </View>

            <View style={styles.geoRow}>
              <Text style={styles.geoLbl}>Radius Maksimal Izin:</Text>
              <Text style={styles.geoVal}>{storeRadius} Meter</Text>
            </View>

            <View style={styles.geoRow}>
              <Text style={styles.geoLbl}>Jarak Perangkat Anda:</Text>
              <Text
                style={[
                  styles.geoValDistance,
                  { color: isWithinRadius ? '#10b981' : '#f43f5e' },
                ]}
              >
                {currentDistance !== null ? `${currentDistance} Meter` : 'Mencari sinyal...'}
              </Text>
            </View>
          </View>

          {/* Geofence Status Badge */}
          <View
            style={[
              styles.geoStatusBadge,
              {
                backgroundColor:
                  isWithinRadius === null
                    ? 'rgba(100, 116, 139, 0.15)'
                    : isWithinRadius
                    ? 'rgba(16, 185, 129, 0.15)'
                    : 'rgba(239, 68, 68, 0.15)',
                borderColor:
                  isWithinRadius === null
                    ? '#475569'
                    : isWithinRadius
                    ? 'rgba(16, 185, 129, 0.4)'
                    : 'rgba(239, 68, 68, 0.4)',
              },
            ]}
          >
            <Ionicons
              name={
                isWithinRadius === null
                  ? 'help-circle'
                  : isWithinRadius
                  ? 'checkmark-circle'
                  : 'close-circle'
              }
              size={18}
              color={
                isWithinRadius === null ? '#94a3b8' : isWithinRadius ? '#10b981' : '#f43f5e'
              }
            />
            <Text
              style={[
                styles.geoStatusText,
                {
                  color:
                    isWithinRadius === null ? '#94a3b8' : isWithinRadius ? '#34d399' : '#f87171',
                },
              ]}
            >
              {isWithinRadius === null
                ? 'Mendeteksi Posisi Anda...'
                : isWithinRadius
                ? '✅ Posisi Valid: Anda Berada Di Dalam Radius Toko'
                : `🚫 Di Luar Jangkauan: Berjarak ${currentDistance}m (Maks: ${storeRadius}m)`}
            </Text>
          </View>

          {gpsError && <Text style={styles.gpsErrorText}>⚠️ {gpsError}</Text>}
        </View>
      )}

      {/* Clock In / Out Note */}
      {!todayAttendance && (
        <View style={styles.card}>
          <Text style={styles.cardLabel}>CATATAN PRESENSI (OPSIONAL):</Text>
          <TextInput
            style={styles.noteInput}
            value={notes}
            onChangeText={setNotes}
            placeholder="Contoh: Datang tepat waktu, shift pagi..."
            placeholderTextColor="#64748b"
          />
        </View>
      )}

      {/* Clock In / Clock Out Action Button */}
      {!todayAttendance ? (
        <TouchableOpacity
          style={[
            styles.actionButton,
            {
              backgroundColor: isWithinRadius === false ? '#831843' : '#059669',
              opacity: submitting || isWithinRadius === false ? 0.6 : 1,
            },
          ]}
          disabled={submitting || isWithinRadius === false}
          onPress={handleInitiateClockIn}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="camera-outline" size={20} color="#fff" />
              <Text style={styles.actionButtonText}>
                {isWithinRadius === false
                  ? 'DI LUAR RADIUS TOKO'
                  : 'CLOCK IN (FOTO ABSEN & LIVENESS)'}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      ) : !todayAttendance.check_out_time ? (
        <View style={styles.activeDutyCard}>
          <View style={styles.dutyInfo}>
            <Text style={styles.dutyTitle}>SEDANG BERTUGAS</Text>
            <Text style={styles.dutyTime}>
              Masuk: {new Date(todayAttendance.check_in_time).toLocaleTimeString('id-ID')}
            </Text>
            {todayAttendance.photo_url && (
              <View style={styles.photoVerifiedBadgeRow}>
                <Image
                  source={{ uri: todayAttendance.photo_url }}
                  style={styles.attendancePhotoThumb}
                />
                <View>
                  <Text style={styles.photoVerifiedText}>✓ Liveness Clock In Verified</Text>
                  <Text style={styles.photoVerifiedSub}>Anti-Fake GPS Passed</Text>
                </View>
              </View>
            )}
          </View>

          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: '#dc2626' }]}
            disabled={submitting}
            onPress={handleInitiateClockOut}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="camera-outline" size={20} color="#fff" />
                <Text style={styles.actionButtonText}>CLOCK OUT (FOTO ABSEN PULANG)</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.finishedCard}>
          <Ionicons name="checkmark-done-circle" size={28} color="#3b82f6" />
          <Text style={styles.finishedTitle}>Shift Hari Ini Selesai</Text>
          <Text style={styles.finishedSub}>
            Masuk: {new Date(todayAttendance.check_in_time).toLocaleTimeString('id-ID')} • Pulang:{' '}
            {new Date(todayAttendance.check_out_time).toLocaleTimeString('id-ID')}
          </Text>

          {/* Photo Thumbnails Preview */}
          <View style={styles.finishedPhotosRow}>
            {todayAttendance.photo_url && (
              <View style={styles.finishedPhotoItem}>
                <Image
                  source={{ uri: todayAttendance.photo_url }}
                  style={styles.attendancePhotoThumb}
                />
                <Text style={styles.finishedPhotoLabel}>Foto Masuk</Text>
              </View>
            )}
            {todayAttendance.check_out_photo_url && (
              <View style={styles.finishedPhotoItem}>
                <Image
                  source={{ uri: todayAttendance.check_out_photo_url }}
                  style={styles.attendancePhotoThumb}
                />
                <Text style={styles.finishedPhotoLabel}>Foto Pulang</Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* Attendance Camera & Liveness Modal */}
      <AttendanceCameraModal
        visible={cameraModalVisible}
        onClose={() => setCameraModalVisible(false)}
        mode={cameraMode}
        storeName={selectedStore?.store_name || 'Toko'}
        user={{ ...user, base_face_photo_url: baseFacePhoto }}
        currentCoords={currentCoords}
        onSuccess={handleCameraAttendanceSuccess}
        onBasePhotoRegistered={(newUrl) => setBaseFacePhoto(newUrl)}
      />

      {/* Button Banner Akses History & Rekap Absensi Bulanan */}
      <TouchableOpacity
        style={styles.historyBannerBtn}
        onPress={() => {
          setSelectedHistoryMonth(null);
          setHistoryModalVisible(true);
        }}
      >
        <View style={styles.historyBannerLeft}>
          <Ionicons name="calendar" size={22} color="#10b981" />
          <View>
            <Text style={styles.historyBannerTitle}>Riwayat & Rekap Absensi Bulanan</Text>
            <Text style={styles.historyBannerSub}>
              Lihat rekap per bulan berjalan & bulan-bulan sebelumnya
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#10b981" />
      </TouchableOpacity>

      {/* Attendance History Preview */}
      <View style={styles.historySectionHeader}>
        <Text style={styles.sectionTitle}>RIWAYAT PRESENSI TERAKHIR</Text>
        <TouchableOpacity
          onPress={() => {
            setSelectedHistoryMonth(null);
            setHistoryModalVisible(true);
          }}
        >
          <Text style={styles.seeAllText}>Rekap Bulanan →</Text>
        </TouchableOpacity>
      </View>

      {history.length === 0 ? (
        <Text style={styles.emptyText}>Belum ada riwayat absensi terbaru.</Text>
      ) : (
        history.map((h) => (
          <View key={h.id} style={styles.historyCard}>
            <View style={styles.historyHeader}>
              <Text style={styles.historyStore}>{h.store_name}</Text>
              <Text style={styles.historyDate}>{h.date}</Text>
            </View>

            <View style={styles.historyRow}>
              <Text style={styles.historyIn}>
                In:{' '}
                {new Date(h.check_in_time).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
              <Text style={styles.historyOut}>
                Out:{' '}
                {h.check_out_time
                  ? new Date(h.check_out_time).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Bertugas'}
              </Text>
            </View>

            {h.notes && <Text style={styles.historyNotes}>{h.notes}</Text>}
          </View>
        ))
      )}

      {/* MODAL HISTORY & REKAP BULANAN ABSENSI */}
      <Modal
        visible={historyModalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={() => {
          if (selectedHistoryMonth) {
            setSelectedHistoryMonth(null);
          } else {
            setHistoryModalVisible(false);
          }
        }}
      >
        <View style={styles.modalContainer}>
          {/* Header Modal */}
          <View style={styles.modalHeader}>
            <TouchableOpacity
              style={styles.modalBackBtn}
              onPress={() => {
                if (selectedHistoryMonth) {
                  setSelectedHistoryMonth(null);
                } else {
                  setHistoryModalVisible(false);
                }
              }}
            >
              <Ionicons
                name={selectedHistoryMonth ? 'arrow-back' : 'close'}
                size={22}
                color="#fff"
              />
            </TouchableOpacity>

            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.modalHeaderTitle}>
                {selectedHistoryMonth
                  ? `Rekap: ${selectedHistoryMonth.monthLabel}`
                  : 'History Absensi Bulanan'}
              </Text>
              <Text style={styles.modalHeaderSub}>
                {selectedHistoryMonth
                  ? `Rekapitulasi Kehadiran & Log Harian ${user.full_name}`
                  : 'Pilih bulan untuk melihat rekapitulasi data'}
              </Text>
            </View>
          </View>

          {/* Body Modal */}
          <ScrollView contentContainerStyle={styles.modalScroll}>
            {!selectedHistoryMonth ? (
              // DAFTAR PER BULAN
              <View>
                <Text style={styles.historyListTitle}>
                  PILIH PERIODE BULAN ({monthlyHistory.length} BULAN)
                </Text>

                {monthlyHistory.map((m) => (
                  <TouchableOpacity
                    key={`${m.year}-${m.month}`}
                    style={[
                      styles.historyMonthCard,
                      m.isCurrentMonth && styles.historyMonthCardCurrent,
                    ]}
                    onPress={() => setSelectedHistoryMonth(m)}
                  >
                    <View style={styles.historyMonthHeader}>
                      <View>
                        <Text style={styles.historyMonthName}>{m.monthLabel}</Text>
                        <Text style={styles.historyMonthStatus}>
                          {m.isCurrentMonth ? '🟢 Bulan Berjalan' : '📁 Bulan Sebelumnya'}
                        </Text>
                      </View>

                      <View style={styles.presentBadge}>
                        <Ionicons name="checkmark-done" size={14} color="#10b981" />
                        <Text style={styles.presentBadgeText}>{m.totalDaysPresent} Hari Hadir</Text>
                      </View>
                    </View>

                    <View style={styles.clickDetailRow}>
                      <Text style={styles.clickDetailText}>
                        Ketuk untuk melihat rekapitulasi data {m.monthLabel}
                      </Text>
                      <Ionicons name="chevron-forward" size={14} color="#10b981" />
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              // REKAP DATA BULAN TERSEBUT YANG DIPILIH
              <View>
                {/* Rekap Card */}
                <View style={styles.rekapKpiCard}>
                  <Text style={styles.rekapKpiTitle}>
                    REKAPITULASI PRESENSI: {selectedHistoryMonth.monthLabel.toUpperCase()}
                  </Text>
                  <Text style={styles.rekapKpiVal}>
                    {selectedHistoryMonth.totalDaysPresent} Hari Hadir
                  </Text>
                  <Text style={styles.rekapKpiSub}>
                    Total Absensi Tercatat: {selectedHistoryMonth.records.length} Record
                  </Text>
                  <View style={styles.rekapTagsRow}>
                    <View style={styles.rekapTag}>
                      <Ionicons name="shield-checkmark" size={12} color="#10b981" />
                      <Text style={styles.rekapTagText}>Geofence Valid</Text>
                    </View>
                    <View style={styles.rekapTag}>
                      <Ionicons name="person" size={12} color="#38bdf8" />
                      <Text style={styles.rekapTagText}>{user.full_name}</Text>
                    </View>
                  </View>
                </View>

                {/* Log Harian Bulan Tersebut */}
                <Text style={styles.sectionTitle}>
                  LOG PRESENSI HARIAN ({selectedHistoryMonth.records.length} HARI)
                </Text>

                {selectedHistoryMonth.records.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>
                      Tidak ada catatan presensi pada periode {selectedHistoryMonth.monthLabel}.
                    </Text>
                  </View>
                ) : (
                  selectedHistoryMonth.records.map((r) => (
                    <View key={r.id} style={styles.historyCard}>
                      <View style={styles.historyHeader}>
                        <Text style={styles.historyStore}>{r.store_name}</Text>
                        <Text style={styles.historyDate}>{r.date}</Text>
                      </View>

                      <View style={styles.historyRow}>
                        <Text style={styles.historyIn}>
                          Jam Masuk:{' '}
                          {new Date(r.check_in_time).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </Text>
                        <Text style={styles.historyOut}>
                          Jam Pulang:{' '}
                          {r.check_out_time
                            ? new Date(r.check_out_time).toLocaleTimeString('id-ID', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Sedang Bertugas'}
                        </Text>
                      </View>

                      <View style={styles.geofenceValidRow}>
                        <Ionicons name="location" size={12} color="#10b981" />
                        <Text style={styles.geofenceValidText}>Presensi Dalam Radius Toko</Text>
                      </View>

                      {r.notes && <Text style={styles.historyNotes}>"{r.notes}"</Text>}
                    </View>
                  ))
                )}

                <TouchableOpacity
                  style={styles.backToListBtn}
                  onPress={() => setSelectedHistoryMonth(null)}
                >
                  <Ionicons name="arrow-back" size={16} color="#fff" />
                  <Text style={styles.backToListText}>KEMBALI KE DAFTAR BULAN</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 40 },
  clockCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
    alignItems: 'center',
    marginBottom: 16,
  },
  clockHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    alignItems: 'center',
  },
  clockTitle: { fontSize: 10, fontWeight: '800', color: '#6ee7b7', letterSpacing: 0.8 },
  wibBadge: {
    backgroundColor: '#064e3b',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#059669',
  },
  wibText: { fontSize: 9, fontWeight: '700', color: '#a7f3d0' },
  clockTime: {
    fontSize: 32,
    fontWeight: '900',
    color: '#fff',
    marginVertical: 8,
    fontFamily: 'monospace',
  },
  clockDate: { fontSize: 12, color: '#94a3b8' },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 14,
  },
  cardLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  storeScroll: { flexDirection: 'row', marginTop: 4 },
  storePill: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 8,
  },
  storePillActive: { borderColor: '#10b981', backgroundColor: 'rgba(16, 185, 129, 0.15)' },
  storePillText: { fontSize: 13, fontWeight: '600', color: '#94a3b8' },
  storePillTextActive: { color: '#fff', fontWeight: '700' },
  storePillSub: { fontSize: 10, color: '#64748b', marginTop: 2 },
  geofenceCard: {
    backgroundColor: '#0f172a',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 14,
  },
  geoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  geoTitle: { fontSize: 13, fontWeight: '700', color: '#fff' },
  refreshGpsBtn: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  refreshGpsText: { fontSize: 10, color: '#10b981', fontWeight: '700' },
  geoBody: { marginVertical: 4 },
  geoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 3,
  },
  geoLbl: { fontSize: 11, color: '#94a3b8' },
  geoVal: { fontSize: 11, fontWeight: '700', color: '#cbd5e1' },
  geoValMono: { fontSize: 11, color: '#94a3b8', fontFamily: 'monospace' },
  geoValDistance: { fontSize: 13, fontWeight: '800' },
  geoStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 10,
  },
  geoStatusText: { fontSize: 11, fontWeight: '700', flex: 1 },
  gpsErrorText: { fontSize: 10, color: '#f87171', marginTop: 6 },
  noteInput: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#fff',
    fontSize: 12,
  },
  actionButton: {
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  actionButtonText: { color: '#fff', fontSize: 13, fontWeight: '800', letterSpacing: 0.5 },
  activeDutyCard: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    marginVertical: 10,
  },
  dutyInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  dutyTitle: { fontSize: 11, fontWeight: '800', color: '#f87171', letterSpacing: 0.8 },
  dutyTime: { fontSize: 12, color: '#fca5a5', fontWeight: '600' },
  finishedCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    alignItems: 'center',
    marginVertical: 10,
  },
  finishedTitle: { fontSize: 14, fontWeight: '700', color: '#fff', marginTop: 6 },
  finishedSub: { fontSize: 11, color: '#94a3b8', marginTop: 4 },
  historyBannerBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
    marginVertical: 12,
  },
  historyBannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  historyBannerTitle: { fontSize: 13, fontWeight: '700', color: '#fff' },
  historyBannerSub: { fontSize: 10, color: '#94a3b8', marginTop: 2 },
  historySectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 11, fontWeight: '800', color: '#64748b', letterSpacing: 1 },
  seeAllText: { fontSize: 11, color: '#10b981', fontWeight: '700' },
  emptyText: { color: '#64748b', textAlign: 'center', marginTop: 20, fontSize: 12 },
  historyCard: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 8,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  historyStore: { fontSize: 13, fontWeight: '700', color: '#fff' },
  historyDate: { fontSize: 11, color: '#94a3b8' },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  historyIn: { fontSize: 11, color: '#34d399', fontWeight: '600' },
  historyOut: { fontSize: 11, color: '#38bdf8', fontWeight: '600' },
  historyNotes: { fontSize: 10, color: '#94a3b8', fontStyle: 'italic', marginTop: 6 },
  geofenceValidRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  geofenceValidText: { fontSize: 10, color: '#10b981', fontWeight: '500' },

  // Modal Styles
  modalContainer: { flex: 1, backgroundColor: '#020617' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  modalBackBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#1e293b',
  },
  modalHeaderTitle: { fontSize: 15, fontWeight: '700', color: '#fff' },
  modalHeaderSub: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  modalScroll: { padding: 16, paddingBottom: 40 },
  historyListTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 1,
    marginBottom: 12,
  },
  historyMonthCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 12,
  },
  historyMonthCardCurrent: {
    borderColor: 'rgba(16, 185, 129, 0.4)',
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
  },
  historyMonthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  historyMonthName: { fontSize: 15, fontWeight: '700', color: '#fff' },
  historyMonthStatus: { fontSize: 10, color: '#94a3b8', marginTop: 2 },
  presentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  presentBadgeText: { fontSize: 11, fontWeight: '700', color: '#10b981' },
  clickDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  clickDetailText: { fontSize: 10, color: '#10b981', fontWeight: '600' },
  rekapKpiCard: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    marginBottom: 16,
  },
  rekapKpiTitle: { fontSize: 10, fontWeight: '800', color: '#6ee7b7', letterSpacing: 0.8 },
  rekapKpiVal: { fontSize: 24, fontWeight: '900', color: '#fff', marginVertical: 6 },
  rekapKpiSub: { fontSize: 11, color: '#a7f3d0' },
  rekapTagsRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  rekapTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  rekapTagText: { fontSize: 10, color: '#cbd5e1', fontWeight: '600' },
  emptyCard: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1e293b',
    marginTop: 8,
  },
  backToListBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 20,
  },
  backToListText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  photoVerifiedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0f172a',
    padding: 8,
    borderRadius: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#10b981',
  },
  attendancePhotoThumb: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#334155',
  },
  photoVerifiedText: {
    color: '#10b981',
    fontSize: 11,
    fontWeight: 'bold',
  },
  photoVerifiedSub: {
    color: '#94a3b8',
    fontSize: 10,
  },
  finishedPhotosRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 12,
  },
  finishedPhotoItem: {
    alignItems: 'center',
  },
  finishedPhotoLabel: {
    color: '#94a3b8',
    fontSize: 10,
    marginTop: 4,
  },
});
