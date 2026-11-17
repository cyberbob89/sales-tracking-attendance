import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  RefreshControl,
  Switch,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { supabase } from '../services/supabase';
import { StoreItem, UserProfile, MenuPermission } from '../types';
import { formatIDR } from '../services/api';

interface StoreManagementScreenProps {
  user: UserProfile;
  onNavigateHome?: () => void;
  permission?: MenuPermission;
}

export const StoreManagementScreen: React.FC<StoreManagementScreenProps> = ({
  user,
  onNavigateHome,
  permission,
}) => {
  // Operational permissions: if RBAC menu is activated (can_view=true) or admin, grant matching permissions
  const canView = user.role === 'admin' || permission?.can_view === true;
  const canCreate = user.role === 'admin' || permission?.can_create === true || permission?.can_view === true;
  const canEdit = user.role === 'admin' || permission?.can_edit === true || permission?.can_view === true;
  const canDelete = user.role === 'admin' || permission?.can_delete === true || permission?.can_view === true;

  const [stores, setStores] = useState<StoreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Current active month & year for targets
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = 2026;

  // Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showTargetModal, setShowTargetModal] = useState(false);
  const [editingStore, setEditingStore] = useState<StoreItem | null>(null);
  const [targetStore, setTargetStore] = useState<StoreItem | null>(null);

  // Form Fields
  const [storeCode, setStoreCode] = useState('');
  const [storeName, setStoreName] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [storeLat, setStoreLat] = useState('');
  const [storeLng, setStoreLng] = useState('');
  const [storeRadius, setStoreRadius] = useState('100');
  const [storeIsActive, setStoreIsActive] = useState(true);
  const [initialTarget, setInitialTarget] = useState('50000000');
  const [targetNominalInput, setTargetNominalInput] = useState('');
  const [detectingGps, setDetectingGps] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadStores = useCallback(async () => {
    try {
      setLoading(true);

      // 1. Fetch stores with retail channels & team leader
      const { data: storesData, error: sErr } = await supabase
        .from('stores')
        .select(`
          *,
          retail_channels:channel_id (id, channel_code, channel_name),
          team_leader:team_leader_id (id, full_name, email)
        `)
        .order('store_code', { ascending: true });

      if (sErr) throw sErr;

      // 2. Fetch targets for active month/year
      const { data: targetsData, error: tErr } = await supabase
        .from('sales_targets')
        .select('store_id, target_nominal')
        .eq('target_type', 'store')
        .eq('month', currentMonth)
        .eq('year', currentYear);

      if (tErr) throw tErr;

      const targetMap: Record<string, number> = {};
      (targetsData || []).forEach((t: any) => {
        if (t.store_id) {
          targetMap[t.store_id] = Number(t.target_nominal) || 0;
        }
      });

      const enriched: StoreItem[] = (storesData || []).map((st: any) => ({
        ...st,
        current_target: targetMap[st.id] || 0,
      }));

      setStores(enriched);
    } catch (err: any) {
      console.error('Error fetching stores:', err);
      Alert.alert('Gagal Memuat Data', err.message || 'Koneksi ke Supabase terputus.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentMonth, currentYear]);

  useEffect(() => {
    loadStores();
  }, [loadStores]);

  // Detect GPS from Phone
  const handleAutoGPS = async () => {
    try {
      setDetectingGps(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Perhatian', 'Izin lokasi GPS ditolak oleh perangkat.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setStoreLat(loc.coords.latitude.toFixed(6));
      setStoreLng(loc.coords.longitude.toFixed(6));
      Alert.alert(
        'GPS Terdeteksi! 📍',
        `Koordinat HP Anda berhasil diambil:\nLat: ${loc.coords.latitude.toFixed(6)}\nLng: ${loc.coords.longitude.toFixed(6)}`
      );
    } catch (err: any) {
      Alert.alert('Gagal GPS', err.message || 'GPS tidak terdeteksi.');
    } finally {
      setDetectingGps(false);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (st: StoreItem) => {
    setEditingStore(st);
    setStoreCode(st.store_code);
    setStoreName(st.store_name);
    setStoreAddress(st.address || '');
    setStoreLat(st.latitude ? String(st.latitude) : '');
    setStoreLng(st.longitude ? String(st.longitude) : '');
    setStoreRadius(String(st.radius_meters || 100));
    setStoreIsActive(st.is_active !== false);
    setShowEditModal(true);
  };

  // Open Set Target Modal
  const handleOpenSetTarget = (st: StoreItem) => {
    setTargetStore(st);
    setTargetNominalInput(String(st.current_target || 0));
    setShowTargetModal(true);
  };

  // Reset Form
  const resetForm = () => {
    setStoreCode('');
    setStoreName('');
    setStoreAddress('');
    setStoreLat('');
    setStoreLng('');
    setStoreRadius('100');
    setStoreIsActive(true);
    setInitialTarget('50000000');
    setEditingStore(null);
  };

  // Submit Add Store
  const handleSaveNewStore = async () => {
    if (!storeCode.trim() || !storeName.trim()) {
      Alert.alert('Perhatian', 'Kode dan Nama toko wajib diisi.');
      return;
    }

    try {
      setSaving(true);
      const cleanCode = storeCode.trim().toUpperCase();
      const cleanName = storeName.trim();
      const numLat = storeLat ? parseFloat(storeLat) : null;
      const numLng = storeLng ? parseFloat(storeLng) : null;
      const radius = parseInt(storeRadius) > 0 ? parseInt(storeRadius) : 100;
      const targetVal = parseFloat(initialTarget) > 0 ? parseFloat(initialTarget) : 0;

      // 1. Insert store
      const { data: newStore, error } = await supabase
        .from('stores')
        .insert([
          {
            store_code: cleanCode,
            store_name: cleanName,
            address: storeAddress.trim(),
            latitude: numLat,
            longitude: numLng,
            radius_meters: radius,
            is_active: true,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      // 2. Insert target if provided
      if (newStore && targetVal > 0) {
        await supabase.from('sales_targets').insert([
          {
            target_type: 'store',
            store_id: newStore.id,
            month: currentMonth,
            year: currentYear,
            target_nominal: targetVal,
          },
        ]);
      }

      Alert.alert('Sukses', `Toko cabang "${cleanName}" (${cleanCode}) berhasil ditambahkan.`);
      setShowAddModal(false);
      resetForm();
      loadStores();
    } catch (err: any) {
      Alert.alert('Gagal Menyimpan', err.message || 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  // Submit Update Store
  const handleSaveEditStore = async () => {
    if (!editingStore || !storeName.trim() || !storeCode.trim()) {
      Alert.alert('Peringatan', 'Kode toko dan nama toko tidak boleh kosong.');
      return;
    }

    try {
      setSaving(true);
      const cleanCode = storeCode.trim().toUpperCase();
      const cleanName = storeName.trim();
      const numLat = storeLat ? parseFloat(storeLat) : null;
      const numLng = storeLng ? parseFloat(storeLng) : null;
      const radius = parseInt(storeRadius) > 0 ? parseInt(storeRadius) : 100;

      const { error } = await supabase
        .from('stores')
        .update({
          store_code: cleanCode,
          store_name: cleanName,
          address: storeAddress.trim(),
          latitude: numLat,
          longitude: numLng,
          radius_meters: radius,
          is_active: storeIsActive,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingStore.id);

      if (error) throw error;

      Alert.alert('Sukses', `Data toko "${cleanName}" berhasil diperbarui.`);
      setShowEditModal(false);
      resetForm();
      loadStores();
    } catch (err: any) {
      Alert.alert('Gagal Mengubah', err.message || 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  // Save Target Omset Modal
  const handleSaveStoreTarget = async () => {
    if (!targetStore) return;
    const nominal = parseFloat(targetNominalInput);
    if (isNaN(nominal) || nominal < 0) {
      Alert.alert('Peringatan', 'Masukkan nominal target yang valid.');
      return;
    }

    try {
      setSaving(true);

      const { data: existingTarget } = await supabase
        .from('sales_targets')
        .select('id')
        .eq('target_type', 'store')
        .eq('store_id', targetStore.id)
        .eq('month', currentMonth)
        .eq('year', currentYear)
        .maybeSingle();

      if (existingTarget?.id) {
        const { error } = await supabase
          .from('sales_targets')
          .update({
            target_nominal: nominal,
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingTarget.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from('sales_targets').insert([
          {
            target_type: 'store',
            store_id: targetStore.id,
            month: currentMonth,
            year: currentYear,
            target_nominal: nominal,
          },
        ]);

        if (error) throw error;
      }

      Alert.alert(
        'Sukses',
        `Target omset toko "${targetStore.store_name}" bulan ${currentMonth}/${currentYear} berhasil diubah menjadi ${formatIDR(nominal)}.`
      );
      setShowTargetModal(false);
      setTargetStore(null);
      loadStores();
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal menyimpan target toko.');
    } finally {
      setSaving(false);
    }
  };

  // Toggle Store Status
  const handleToggleStoreStatus = async (st: StoreItem) => {
    try {
      const nextStatus = !st.is_active;
      const { error } = await supabase
        .from('stores')
        .update({ is_active: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', st.id);

      if (error) throw error;

      setStores((prev) =>
        prev.map((s) => (s.id === st.id ? { ...s, is_active: nextStatus } : s))
      );
      Alert.alert('Status Diperbarui', `Toko "${st.store_name}" kini ${nextStatus ? 'AKTIF' : 'NON-AKTIF'}.`);
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal mengubah status toko.');
      loadStores();
    }
  };

  // Delete Store
  const handleDeleteStore = (st: StoreItem) => {
    Alert.alert(
      'Konfirmasi Hapus Toko',
      `Apakah Anda yakin ingin menghapus master toko "${st.store_name}" (${st.store_code}) secara permanen?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus Permanen',
          style: 'destructive',
          onPress: async () => {
            try {
              // Delete dependencies first
              await supabase.from('sales_targets').delete().eq('store_id', st.id);
              await supabase.from('user_store_assignments').delete().eq('store_id', st.id);
              const { error } = await supabase.from('stores').delete().eq('id', st.id);
              if (error) throw error;

              Alert.alert('Sukses', `Toko "${st.store_name}" berhasil dihapus.`);
              loadStores();
            } catch (err: any) {
              Alert.alert('Gagal Menghapus', err.message || 'Terjadi kesalahan sistem.');
            }
          },
        },
      ]
    );
  };

  // Filter stores by search query
  const filteredStores = stores.filter((st) => {
    const q = searchTerm.toLowerCase();
    return (
      st.store_name.toLowerCase().includes(q) ||
      st.store_code.toLowerCase().includes(q) ||
      (st.address || '').toLowerCase().includes(q)
    );
  });

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadStores();
            }}
            tintColor="#10b981"
          />
        }
      >
        {/* Header Navigation */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            {onNavigateHome && (
              <TouchableOpacity style={styles.backBtn} onPress={onNavigateHome}>
                <Ionicons name="arrow-back" size={14} color="#10b981" />
                <Text style={styles.backBtnText}>Kembali ke Beranda</Text>
              </TouchableOpacity>
            )}
            <Text style={styles.title}>Master Toko Cabang & Radius</Text>
            <Text style={styles.subtitle}>
              Sinkron RBAC Web Admin • Titik GPS, perimeter meter absensi, & target omset
            </Text>
          </View>

          {canCreate && (
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => {
                resetForm();
                setShowAddModal(true);
              }}
            >
              <Ionicons name="add" size={18} color="#fff" />
              <Text style={styles.addBtnText}>+ Tambah Toko</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color="#64748b" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari nama toko cabang, kode, atau alamat..."
            placeholderTextColor="#64748b"
            value={searchTerm}
            onChangeText={setSearchTerm}
          />
          {searchTerm.length > 0 && (
            <TouchableOpacity onPress={() => setSearchTerm('')}>
              <Ionicons name="close-circle" size={16} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Count Row */}
        <View style={styles.countRow}>
          <Text style={styles.countText}>
            Menampilkan <Text style={{ color: '#10b981', fontWeight: 'bold' }}>{filteredStores.length}</Text> cabang toko
          </Text>
        </View>

        {/* Store List */}
        {loading ? (
          <ActivityIndicator color="#10b981" style={{ marginTop: 40 }} />
        ) : filteredStores.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="storefront-outline" size={38} color="#64748b" />
            <Text style={styles.emptyTitle}>Toko Tidak Ditemukan</Text>
            <Text style={styles.emptySub}>
              Tidak ada data toko cabang yang sesuai dengan kata kunci "{searchTerm}".
            </Text>
          </View>
        ) : (
          filteredStores.map((st) => {
            const isActive = st.is_active !== false;

            return (
              <View key={st.id} style={styles.storeCard}>
                {/* Store Top Row */}
                <View style={styles.storeCardTop}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.storeCode}>{st.store_code}</Text>
                      {/* Active Status Badge */}
                      <View
                        style={[
                          styles.statusBadge,
                          {
                            backgroundColor: isActive ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                            borderColor: isActive ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            { color: isActive ? '#34d399' : '#f87171' },
                          ]}
                        >
                          {isActive ? 'AKTIF' : 'NON-AKTIF'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.storeName}>{st.store_name}</Text>
                    {st.mall_name ? (
                      <Text style={{ fontSize: 11, color: '#2dd4bf', fontWeight: '600', marginTop: 2 }}>
                        🏢 Mall: {st.mall_name}
                      </Text>
                    ) : null}
                    {st.retail_channels?.channel_name || st.team_leader?.full_name ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                        {st.retail_channels?.channel_name ? (
                          <View style={{ backgroundColor: 'rgba(56, 189, 248, 0.15)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: 'rgba(56, 189, 248, 0.3)' }}>
                            <Text style={{ color: '#38bdf8', fontSize: 10, fontWeight: '700' }}>
                              {st.retail_channels.channel_name}
                            </Text>
                          </View>
                        ) : null}
                        {st.team_leader?.full_name ? (
                          <Text style={{ color: '#94a3b8', fontSize: 11 }}>
                            TL: <Text style={{ color: '#cbd5e1', fontWeight: '600' }}>{st.team_leader.full_name}</Text>
                          </Text>
                        ) : null}
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.radiusBadge}>
                    <Ionicons name="locate" size={14} color="#10b981" />
                    <Text style={styles.radiusBadgeText}>{st.radius_meters || 100}m Radius</Text>
                  </View>
                </View>

                {/* Address */}
                {st.address ? (
                  <View style={styles.addressRow}>
                    <Ionicons name="location-outline" size={14} color="#64748b" />
                    <Text style={styles.addressText} numberOfLines={2}>
                      {st.address}
                    </Text>
                  </View>
                ) : null}

                {/* GPS Coordinates Box */}
                <View style={styles.coordBox}>
                  <Text style={styles.coordBoxLbl}>Titik Koordinat Absensi:</Text>
                  <Text style={styles.coordBoxVal}>
                    {st.latitude !== null && st.latitude !== undefined && st.longitude !== null && st.longitude !== undefined
                      ? `${Number(st.latitude).toFixed(6)}, ${Number(st.longitude).toFixed(6)}`
                      : 'Belum ditentukan'}
                  </Text>
                </View>

                {/* Target Omset Box */}
                <View style={styles.targetBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="trending-up-outline" size={14} color="#38bdf8" />
                    <Text style={styles.targetLbl}>Target Bulanan Toko ({currentMonth}/{currentYear}):</Text>
                  </View>
                  <Text style={styles.targetVal}>{formatIDR(st.current_target || 0)}</Text>
                </View>

                {/* Action Buttons Row (Edit, Set Target, Toggle Status, Delete) */}
                <View style={styles.cardActions}>
                  {canEdit && (
                    <TouchableOpacity
                      style={styles.editBtn}
                      onPress={() => handleOpenEdit(st)}
                    >
                      <Ionicons name="pencil" size={13} color="#10b981" />
                      <Text style={styles.editBtnText}>Edit Data</Text>
                    </TouchableOpacity>
                  )}

                  {canEdit && (
                    <TouchableOpacity
                      style={styles.targetBtn}
                      onPress={() => handleOpenSetTarget(st)}
                    >
                      <Ionicons name="calculator-outline" size={13} color="#38bdf8" />
                      <Text style={styles.targetBtnText}>Set Target</Text>
                    </TouchableOpacity>
                  )}

                  {canEdit && (
                    <TouchableOpacity
                      style={[
                        styles.statusBtn,
                        { borderColor: isActive ? '#f59e0b' : '#10b981' },
                      ]}
                      onPress={() => handleToggleStoreStatus(st)}
                    >
                      <Ionicons
                        name={isActive ? 'pause-circle-outline' : 'play-circle-outline'}
                        size={13}
                        color={isActive ? '#f59e0b' : '#10b981'}
                      />
                      <Text
                        style={[
                          styles.statusBtnText,
                          { color: isActive ? '#f59e0b' : '#10b981' },
                        ]}
                      >
                        {isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {canDelete && (
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeleteStore(st)}
                    >
                      <Ionicons name="trash-outline" size={13} color="#f43f5e" />
                      <Text style={styles.deleteBtnText}>Hapus</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ==================== MODAL TAMBAH / EDIT TOKO ==================== */}
      <Modal visible={showAddModal || showEditModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {showAddModal ? 'Tambah Toko Cabang Baru' : 'Edit Toko Cabang'}
                </Text>
                <Text style={styles.modalSub}>
                  Pengaturan kode toko, lokasi GPS, perimeter geofence, dan status
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setShowAddModal(false);
                  setShowEditModal(false);
                }}
              >
                <Ionicons name="close" size={22} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 440 }} showsVerticalScrollIndicator={false}>
              {/* Kode Toko */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Kode Toko (Unik) *</Text>
                <TextInput
                  style={styles.input}
                  value={storeCode}
                  onChangeText={setStoreCode}
                  placeholder="Contoh: STR-SBY-01"
                  placeholderTextColor="#64748b"
                  autoCapitalize="characters"
                />
              </View>

              {/* Nama Toko */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Nama Toko Cabang *</Text>
                <TextInput
                  style={styles.input}
                  value={storeName}
                  onChangeText={setStoreName}
                  placeholder="Contoh: Tunjungan Plaza Branch"
                  placeholderTextColor="#64748b"
                />
              </View>

              {/* Alamat Lengkap */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Alamat Lengkap</Text>
                <TextInput
                  style={[styles.input, { height: 60 }]}
                  multiline
                  value={storeAddress}
                  onChangeText={setStoreAddress}
                  placeholder="Alamat fisik jalan dan kota..."
                  placeholderTextColor="#64748b"
                />
              </View>

              {/* Initial Target for Add Modal */}
              {showAddModal && (
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Target Omset Awal (Bulan {currentMonth}/{currentYear})</Text>
                  <TextInput
                    style={styles.input}
                    value={initialTarget}
                    onChangeText={setInitialTarget}
                    placeholder="50000000"
                    placeholderTextColor="#64748b"
                    keyboardType="numeric"
                  />
                </View>
              )}

              {/* Active Status Switch for Edit Modal */}
              {showEditModal && (
                <View style={styles.inputGroup}>
                  <View style={styles.switchRow}>
                    <View>
                      <Text style={styles.label}>Status Toko</Text>
                      <Text style={styles.switchSub}>
                        {storeIsActive ? 'Toko aktif untuk operasional & absensi' : 'Toko dinonaktifkan'}
                      </Text>
                    </View>
                    <Switch
                      value={storeIsActive}
                      onValueChange={setStoreIsActive}
                      trackColor={{ false: '#334155', true: '#10b981' }}
                      thumbColor="#fff"
                    />
                  </View>
                </View>
              )}

              {/* GPS Auto-detect Button */}
              <TouchableOpacity
                style={styles.autoGpsBtn}
                onPress={handleAutoGPS}
                disabled={detectingGps}
              >
                {detectingGps ? (
                  <ActivityIndicator size="small" color="#10b981" />
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="navigate" size={16} color="#10b981" />
                    <Text style={styles.autoGpsText}>📍 Ambil Koordinat GPS HP Saya Sekarang</Text>
                  </View>
                )}
              </TouchableOpacity>

              {/* Latitude & Longitude */}
              <View style={styles.grid2}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Latitude</Text>
                  <TextInput
                    style={[styles.input, styles.mono]}
                    value={storeLat}
                    onChangeText={setStoreLat}
                    placeholder="-6.175392"
                    placeholderTextColor="#64748b"
                    keyboardType="numeric"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Longitude</Text>
                  <TextInput
                    style={[styles.input, styles.mono]}
                    value={storeLng}
                    onChangeText={setStoreLng}
                    placeholder="106.827153"
                    placeholderTextColor="#64748b"
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* Radius Geofence */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Radius Absensi (Satuan: Meter)</Text>
                <TextInput
                  style={[styles.input, styles.mono]}
                  value={storeRadius}
                  onChangeText={setStoreRadius}
                  placeholder="100"
                  placeholderTextColor="#64748b"
                  keyboardType="numeric"
                />
                <View style={styles.presetRow}>
                  {['50', '100', '150', '200', '500'].map((p) => (
                    <TouchableOpacity
                      key={p}
                      style={[styles.presetBtn, storeRadius === p && styles.presetBtnActive]}
                      onPress={() => setStoreRadius(p)}
                    >
                      <Text style={[styles.presetText, storeRadius === p && styles.presetTextActive]}>
                        {p}m
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => {
                  setShowAddModal(false);
                  setShowEditModal(false);
                }}
              >
                <Text style={styles.cancelModalText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitBtn, saving && { opacity: 0.6 }]}
                disabled={saving}
                onPress={showAddModal ? handleSaveNewStore : handleSaveEditStore}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {showAddModal ? 'Simpan Master Toko' : 'Simpan Perubahan'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ==================== MODAL SET TARGET OMSET ==================== */}
      <Modal visible={showTargetModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { maxHeight: 320 }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Set Target Omset Toko</Text>
                <Text style={styles.modalSub}>
                  {targetStore?.store_name} ({targetStore?.store_code}) • Bulan {currentMonth}/{currentYear}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowTargetModal(false)}>
                <Ionicons name="close" size={22} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Target Omset Nominal (Rp) *</Text>
              <TextInput
                style={[styles.input, { fontSize: 16, fontWeight: '700' }]}
                value={targetNominalInput}
                onChangeText={setTargetNominalInput}
                placeholder="50000000"
                placeholderTextColor="#64748b"
                keyboardType="numeric"
              />
              <Text style={{ fontSize: 11, color: '#38bdf8', marginTop: 4 }}>
                Pratinjau: {formatIDR(parseFloat(targetNominalInput) || 0)}
              </Text>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setShowTargetModal(false)}
              >
                <Text style={styles.cancelModalText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitBtn, saving && { opacity: 0.6 }]}
                disabled={saving}
                onPress={handleSaveStoreTarget}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.submitBtnText}>Simpan Target</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 40 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  backBtnText: { fontSize: 11, fontWeight: '700', color: '#10b981' },
  title: { fontSize: 18, fontWeight: '800', color: '#fff' },
  subtitle: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  addBtn: {
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 8,
  },
  searchInput: { flex: 1, color: '#fff', fontSize: 12, paddingVertical: 10 },
  countRow: { marginBottom: 12, paddingHorizontal: 2 },
  countText: { color: '#64748b', fontSize: 11 },

  emptyCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1e293b',
    marginTop: 10,
  },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#fff', marginTop: 10 },
  emptySub: { fontSize: 11, color: '#94a3b8', textAlign: 'center', marginTop: 4 },

  storeCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 12,
  },
  storeCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  storeCode: { fontSize: 11, color: '#10b981', fontWeight: '800', fontFamily: 'monospace' },
  storeName: { fontSize: 15, fontWeight: '700', color: '#fff', marginTop: 2 },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusText: { fontSize: 8, fontWeight: '800' },
  radiusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  radiusBadgeText: { fontSize: 11, fontWeight: '700', color: '#10b981' },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  addressText: { fontSize: 11, color: '#94a3b8', flex: 1 },
  coordBox: {
    backgroundColor: '#020617',
    borderRadius: 10,
    padding: 8,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  coordBoxLbl: { fontSize: 10, color: '#64748b' },
  coordBoxVal: { fontSize: 11, color: '#34d399', fontFamily: 'monospace', fontWeight: '700', marginTop: 2 },
  targetBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 8,
  },
  targetLbl: { color: '#7dd3fc', fontSize: 10, fontWeight: '600' },
  targetVal: { color: '#38bdf8', fontSize: 12, fontWeight: '800' },

  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  editBtnText: { color: '#10b981', fontSize: 10, fontWeight: '700' },
  targetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  targetBtnText: { color: '#38bdf8', fontSize: 10, fontWeight: '700' },
  statusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  statusBtnText: { fontSize: 10, fontWeight: '700' },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  deleteBtnText: { color: '#f43f5e', fontSize: 10, fontWeight: '700' },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#334155',
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#fff' },
  modalSub: { fontSize: 10, color: '#94a3b8', marginTop: 2, maxWidth: 280 },
  inputGroup: { marginBottom: 12 },
  label: { fontSize: 11, color: '#cbd5e1', fontWeight: '600', marginBottom: 4 },
  input: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#fff',
    fontSize: 12,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#020617',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  switchSub: { color: '#64748b', fontSize: 10, marginTop: 2 },
  mono: { fontFamily: 'monospace' },
  grid2: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  autoGpsBtn: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  autoGpsText: { color: '#10b981', fontSize: 11, fontWeight: '700' },
  presetRow: { flexDirection: 'row', gap: 6, marginTop: 8 },
  presetBtn: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  presetBtnActive: { borderColor: '#10b981', backgroundColor: 'rgba(16, 185, 129, 0.2)' },
  presetText: { fontSize: 11, color: '#94a3b8' },
  presetTextActive: { color: '#10b981', fontWeight: '700' },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  cancelModalBtn: {
    flex: 1,
    backgroundColor: '#1e293b',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelModalText: { color: '#94a3b8', fontSize: 12, fontWeight: '700' },
  submitBtn: {
    flex: 2,
    backgroundColor: '#059669',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
});
