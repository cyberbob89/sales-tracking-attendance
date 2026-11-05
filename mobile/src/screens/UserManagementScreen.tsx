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
import { supabase, createSalesOrAdminUser } from '../services/supabase';
import { UserProfile, MenuPermission } from '../types';

interface StoreOption {
  id: string;
  store_code: string;
  store_name: string;
  address?: string;
}

interface UserManagementScreenProps {
  currentUser: UserProfile;
  onNavigateHome?: () => void;
  permission?: MenuPermission;
}

export const UserManagementScreen: React.FC<UserManagementScreenProps> = ({
  currentUser,
  onNavigateHome,
  permission,
}) => {
  // Operational permissions: if RBAC menu is activated (can_view=true) or admin, enable operations
  const canView = currentUser.role === 'admin' || permission?.can_view === true;
  const canCreate = currentUser.role === 'admin' || permission?.can_create === true || permission?.can_view === true;
  const canEdit = currentUser.role === 'admin' || permission?.can_edit === true || permission?.can_view === true;
  const canDelete = currentUser.role === 'admin' || permission?.can_delete === true || permission?.can_view === true;

  const [users, setUsers] = useState<any[]>([]);
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [userAssignments, setUserAssignments] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Add User Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [addFullName, setAddFullName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addRole, setAddRole] = useState<'sales' | 'team_leader' | 'admin'>('sales');
  const [addPassword, setAddPassword] = useState('Sales12345!');
  const [addConfirmPassword, setAddConfirmPassword] = useState('Sales12345!');
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [addSelectedStoreIds, setAddSelectedStoreIds] = useState<string[]>([]);
  const [addStoreFilter, setAddStoreFilter] = useState('');
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Edit User Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'sales' | 'team_leader' | 'admin'>('sales');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editLeaveBalance, setEditLeaveBalance] = useState('12');
  const [editSelectedStoreIds, setEditSelectedStoreIds] = useState<string[]>([]);
  const [editStoreFilter, setEditStoreFilter] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [showEditNewPassword, setShowEditNewPassword] = useState(false);
  const [enableChangePassword, setEnableChangePassword] = useState(false);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // Created Credential Modal / Banner State
  const [createdCredential, setCreatedCredential] = useState<{
    fullName: string;
    email: string;
    password: string;
    role: string;
  } | null>(null);

  // Annual Leave Renewal State
  const [isRenewing, setIsRenewing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      // 1. Fetch profiles
      const { data: profs, error: profErr } = await supabase
        .from('profiles')
        .select('*')
        .order('full_name', { ascending: true });

      if (profErr) throw profErr;

      // 2. Fetch stores
      const { data: storeData, error: storeErr } = await supabase
        .from('stores')
        .select('id, store_code, store_name, address')
        .eq('is_active', true)
        .order('store_name', { ascending: true });

      if (storeErr) throw storeErr;
      setStores(storeData || []);

      // 3. Fetch user store assignments
      const { data: assigns, error: assignErr } = await supabase
        .from('user_store_assignments')
        .select('user_id, store_id, stores(store_name, store_code)')
        .eq('is_active', true);

      if (assignErr) throw assignErr;

      const mappingNames: Record<string, string[]> = {};
      const mappingIds: Record<string, string[]> = {};

      (assigns || []).forEach((a: any) => {
        if (!mappingNames[a.user_id]) mappingNames[a.user_id] = [];
        if (!mappingIds[a.user_id]) mappingIds[a.user_id] = [];

        if (a.stores?.store_name) {
          mappingNames[a.user_id].push(a.stores.store_name);
        }
        if (a.store_id) {
          mappingIds[a.user_id].push(a.store_id);
        }
      });

      setUserAssignments(mappingIds);

      const enriched = (profs || []).map((p: any) => ({
        ...p,
        assigned_store_names: mappingNames[p.id] || [],
        assigned_store_ids: mappingIds[p.id] || [],
      }));

      setUsers(enriched);
    } catch (err: any) {
      console.error('Error loading users:', err);
      Alert.alert('Gagal Memuat Data', err.message || 'Koneksi ke Supabase terputus.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Generate strong random password
  const handleGenerateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let rand = '';
    for (let i = 0; i < 6; i++) {
      rand += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const newPwd = `Sales#${rand}!`;
    setAddPassword(newPwd);
    setAddConfirmPassword(newPwd);
    setShowAddPassword(true);
  };

  // Toggle store in Add modal
  const toggleStoreAdd = (storeId: string) => {
    setAddSelectedStoreIds((prev) =>
      prev.includes(storeId) ? prev.filter((id) => id !== storeId) : [...prev, storeId]
    );
  };

  // Toggle store in Edit modal
  const toggleStoreEdit = (storeId: string) => {
    setEditSelectedStoreIds((prev) =>
      prev.includes(storeId) ? prev.filter((id) => id !== storeId) : [...prev, storeId]
    );
  };

  // Handle Create User
  const handleCreateUser = async () => {
    if (!addFullName.trim() || !addEmail.trim()) {
      Alert.alert('Peringatan', 'Nama lengkap dan email wajib diisi.');
      return;
    }
    if (!addPassword || addPassword.length < 6) {
      Alert.alert('Peringatan', 'Kata sandi minimal 6 karakter.');
      return;
    }
    if (addPassword !== addConfirmPassword) {
      Alert.alert('Peringatan', 'Konfirmasi kata sandi tidak cocok.');
      return;
    }

    try {
      setSubmittingAdd(true);
      const cleanEmail = addEmail.trim().toLowerCase();
      const cleanFullName = addFullName.trim();

      const existing = users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (existing) {
        Alert.alert('Gagal', 'Alamat email ini sudah terdaftar.');
        setSubmittingAdd(false);
        return;
      }

      const result = await createSalesOrAdminUser({
        email: cleanEmail,
        password: addPassword,
        fullName: cleanFullName,
        role: addRole,
      });

      // Save store assignments
      if (result.user?.id && addSelectedStoreIds.length > 0) {
        const assignmentsToInsert = addSelectedStoreIds.map((storeId) => ({
          user_id: result.user.id,
          store_id: storeId,
          is_active: true,
        }));
        await supabase.from('user_store_assignments').upsert(assignmentsToInsert);
      }

      setCreatedCredential({
        fullName: cleanFullName,
        email: cleanEmail,
        password: addPassword,
        role: addRole,
      });

      // Reset form
      setAddFullName('');
      setAddEmail('');
      setAddRole('sales');
      setAddPassword('Sales12345!');
      setAddConfirmPassword('Sales12345!');
      setAddSelectedStoreIds([]);
      setAddStoreFilter('');
      setShowAddModal(false);

      Alert.alert('Sukses', `Berhasil membuat akun ${cleanFullName} (${addRole.toUpperCase()}).`);
      await loadData();
    } catch (err: any) {
      console.error('Error creating user:', err);
      Alert.alert('Gagal Membuat Akun', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setSubmittingAdd(false);
    }
  };

  // Open Edit User Modal
  const handleOpenEdit = (user: any) => {
    setEditingUserId(user.id);
    setEditFullName(user.full_name || '');
    setEditEmail(user.email || '');
    setEditRole(user.role || 'sales');
    setEditIsActive(user.is_active ?? true);
    setEditLeaveBalance(String(user.leave_balance !== undefined && user.leave_balance !== null ? user.leave_balance : 12));
    setEditSelectedStoreIds(userAssignments[user.id] || []);
    setEditNewPassword('');
    setShowEditNewPassword(false);
    setEnableChangePassword(false);
    setEditStoreFilter('');
    setShowEditModal(true);
  };

  // Handle Save Update User
  const handleUpdateUser = async () => {
    if (!editingUserId || !editFullName.trim() || !editEmail.trim()) {
      Alert.alert('Peringatan', 'Nama lengkap dan email tidak boleh kosong.');
      return;
    }

    const leaveNum = parseInt(editLeaveBalance);
    if (isNaN(leaveNum) || leaveNum < 0) {
      Alert.alert('Peringatan', 'Sisa kuota cuti harus berupa angka positif.');
      return;
    }

    try {
      setSubmittingEdit(true);
      const cleanFullName = editFullName.trim();
      const cleanEmail = editEmail.trim().toLowerCase();

      // 1. Update profiles table
      const { error: profErr } = await supabase
        .from('profiles')
        .update({
          full_name: cleanFullName,
          email: cleanEmail,
          role: editRole,
          is_active: editIsActive,
          leave_balance: leaveNum,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingUserId);

      if (profErr) throw profErr;

      // 2. Sync user_store_assignments
      await supabase
        .from('user_store_assignments')
        .delete()
        .eq('user_id', editingUserId);

      if (editSelectedStoreIds.length > 0) {
        const assignmentsToInsert = editSelectedStoreIds.map((storeId) => ({
          user_id: editingUserId,
          store_id: storeId,
          is_active: true,
        }));
        await supabase
          .from('user_store_assignments')
          .insert(assignmentsToInsert);
      }

      setShowEditModal(false);
      setEditingUserId(null);
      Alert.alert('Sukses', `Data karyawan ${cleanFullName} berhasil diperbarui.`);
      await loadData();
    } catch (err: any) {
      console.error('Error updating user:', err);
      Alert.alert('Gagal Memperbarui', err.message || 'Terjadi kesalahan saat update.');
    } finally {
      setSubmittingEdit(false);
    }
  };

  // Toggle user status aktif/non-aktif
  const handleToggleUserStatus = async (user: any) => {
    try {
      const nextStatus = !user.is_active;
      const { error } = await supabase
        .from('profiles')
        .update({ is_active: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', user.id);

      if (error) throw error;

      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, is_active: nextStatus } : u))
      );
      Alert.alert('Status Diperbarui', `Akun ${user.full_name} kini ${nextStatus ? 'AKTIF' : 'NON-AKTIF'}.`);
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal mengubah status akun.');
      loadData();
    }
  };

  // Delete user
  const handleDeleteUser = (user: any) => {
    Alert.alert(
      'Konfirmasi Hapus Akun',
      `Apakah Anda yakin ingin menghapus akun "${user.full_name}" (${user.email}) secara permanen dari database?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus Permanen',
          style: 'destructive',
          onPress: async () => {
            try {
              // Delete store assignments
              await supabase.from('user_store_assignments').delete().eq('user_id', user.id);
              // Delete profile
              const { error } = await supabase.from('profiles').delete().eq('id', user.id);
              if (error) throw error;

              Alert.alert('Sukses', `Akun "${user.full_name}" berhasil dihapus.`);
              loadData();
            } catch (err: any) {
              Alert.alert('Gagal Menghapus', err.message || 'Terjadi kesalahan sistem.');
            }
          },
        },
      ]
    );
  };

  // Send Reset Password Email
  const handleSendResetPassword = (user: any) => {
    Alert.alert(
      'Reset Kata Sandi',
      `Kirimkan tautan reset kata sandi ke email "${user.email}" milik ${user.full_name}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Kirim Email',
          onPress: async () => {
            try {
              const { error } = await supabase.auth.resetPasswordForEmail(user.email);
              if (error) throw error;
              Alert.alert('Sukses', `Tautan reset kata sandi berhasil dikirim ke ${user.email}.`);
            } catch (err: any) {
              Alert.alert('Gagal Reset', err.message || 'Gagal mengirim email reset kata sandi.');
            }
          },
        },
      ]
    );
  };

  // Trigger Annual Leave Renewal
  const handleTriggerAnnualLeaveRenewal = () => {
    Alert.alert(
      'Pembaruan Kuota Cuti Tahunan',
      'Jalankan pembaruan kuota cuti tahunan sekarang? Sistem akan mereset kuota cuti menjadi 12 hari untuk seluruh karyawan yang telah bekerja minimal 1 tahun.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Terapkan Sekarang',
          onPress: async () => {
            try {
              setIsRenewing(true);
              const { data, error } = await supabase.rpc('renew_annual_leave_balance');
              if (error) throw error;
              const count = data && data[0] ? data[0].affected_count : 0;
              Alert.alert('Berhasil', `Pembaruan cuti tahunan berhasil diterapkan untuk ${count} karyawan.`);
              await loadData();
            } catch (err: any) {
              Alert.alert('Gagal', err.message || 'Gagal memperbarui kuota cuti tahunan.');
            } finally {
              setIsRenewing(false);
            }
          },
        },
      ]
    );
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return { label: 'ADMINISTRATOR', bg: 'rgba(239, 68, 68, 0.15)', text: '#f87171', border: 'rgba(239, 68, 68, 0.3)' };
      case 'team_leader':
        return { label: 'TEAM LEADER', bg: 'rgba(59, 130, 246, 0.15)', text: '#60a5fa', border: 'rgba(59, 130, 246, 0.3)' };
      default:
        return { label: 'SALES STAF', bg: 'rgba(16, 185, 129, 0.15)', text: '#34d399', border: 'rgba(16, 185, 129, 0.3)' };
    }
  };

  // Filter users by search term
  const filteredUsers = users.filter((u) => {
    const q = searchTerm.toLowerCase();
    return (
      (u.full_name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.role || '').toLowerCase().includes(q)
    );
  });

  // Filter stores for Add modal
  const filteredStoresForAdd = stores.filter((st) => {
    const q = addStoreFilter.toLowerCase();
    return (
      st.store_name.toLowerCase().includes(q) ||
      st.store_code.toLowerCase().includes(q) ||
      (st.address || '').toLowerCase().includes(q)
    );
  });

  // Filter stores for Edit modal
  const filteredStoresForEdit = stores.filter((st) => {
    const q = editStoreFilter.toLowerCase();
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
              loadData();
            }}
            tintColor="#10b981"
          />
        }
      >
        {/* Header Navigation */}
        <View style={styles.header}>
          {onNavigateHome && (
            <TouchableOpacity style={styles.backBtn} onPress={onNavigateHome}>
              <Ionicons name="arrow-back" size={14} color="#10b981" />
              <Text style={styles.backBtnText}>Kembali ke Beranda</Text>
            </TouchableOpacity>
          )}
          <View style={styles.headerTitleRow}>
            <View>
              <Text style={styles.title}>Manajemen Karyawan</Text>
              <Text style={styles.subtitle}>
                Sinkron RBAC Web Admin • Kelola profil, toko penempatan, dan kuota cuti
              </Text>
            </View>
          </View>

          {/* Action Button Strip: Tambah Karyawan & Perbarui Cuti */}
          <View style={styles.actionHeaderRow}>
            {canCreate && (
              <TouchableOpacity
                style={styles.addBtn}
                onPress={() => setShowAddModal(true)}
              >
                <Ionicons name="person-add" size={15} color="#fff" />
                <Text style={styles.addBtnText}>+ Tambah Karyawan</Text>
              </TouchableOpacity>
            )}

            {canEdit && (
              <TouchableOpacity
                style={[styles.renewBtn, isRenewing && { opacity: 0.6 }]}
                disabled={isRenewing}
                onPress={handleTriggerAnnualLeaveRenewal}
              >
                <Ionicons name="refresh-circle-outline" size={16} color="#38bdf8" />
                <Text style={styles.renewBtnText}>
                  {isRenewing ? 'Memproses...' : 'Reset Cuti (12 Hari)'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Credential Notification Banner */}
        {createdCredential && (
          <View style={styles.credentialBanner}>
            <View style={styles.credHeader}>
              <Ionicons name="shield-checkmark" size={18} color="#10b981" />
              <Text style={styles.credTitle}>Akun Berhasil Dibuat!</Text>
              <TouchableOpacity onPress={() => setCreatedCredential(null)}>
                <Ionicons name="close" size={18} color="#94a3b8" />
              </TouchableOpacity>
            </View>
            <Text style={styles.credDesc}>
              Silakan catat kredensial login berikut untuk staf terkait:
            </Text>
            <View style={styles.credBox}>
              <Text style={styles.credText}>Nama: {createdCredential.fullName}</Text>
              <Text style={styles.credText}>Email: {createdCredential.email}</Text>
              <Text style={styles.credText}>Kata Sandi: {createdCredential.password}</Text>
              <Text style={styles.credText}>Role: {createdCredential.role.toUpperCase()}</Text>
            </View>
          </View>
        )}

        {/* Search Input Bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color="#64748b" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari nama karyawan, email, atau role..."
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

        {/* User Count Indicator */}
        <View style={styles.countRow}>
          <Text style={styles.countText}>
            Menampilkan <Text style={{ color: '#10b981', fontWeight: 'bold' }}>{filteredUsers.length}</Text> karyawan
          </Text>
        </View>

        {/* User List */}
        {loading ? (
          <ActivityIndicator color="#10b981" style={{ marginTop: 40 }} />
        ) : filteredUsers.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={38} color="#64748b" />
            <Text style={styles.emptyTitle}>Karyawan Tidak Ditemukan</Text>
            <Text style={styles.emptySub}>
              Tidak ada data staf yang sesuai dengan kata kunci pencarian "{searchTerm}".
            </Text>
          </View>
        ) : (
          filteredUsers.map((u) => {
            const roleBadge = getRoleBadge(u.role);
            const isActive = u.is_active !== false;

            return (
              <View key={u.id} style={styles.userCard}>
                {/* User Card Top Row */}
                <View style={styles.userHeader}>
                  <View style={styles.avatarBox}>
                    <Text style={styles.avatarText}>
                      {(u.full_name || u.email || 'U').substring(0, 2).toUpperCase()}
                    </Text>
                  </View>

                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.userName}>{u.full_name || 'Tanpa Nama'}</Text>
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
                    <Text style={styles.userEmail}>{u.email}</Text>
                  </View>

                  <View
                    style={[
                      styles.roleBadge,
                      { backgroundColor: roleBadge.bg, borderColor: roleBadge.border },
                    ]}
                  >
                    <Text style={[styles.roleText, { color: roleBadge.text }]}>
                      {roleBadge.label}
                    </Text>
                  </View>
                </View>

                {/* Assigned Store Section */}
                <View style={styles.storeRow}>
                  <Ionicons name="storefront-outline" size={13} color="#64748b" />
                  <Text style={styles.storeText} numberOfLines={2}>
                    <Text style={{ fontWeight: '700', color: '#94a3b8' }}>Penempatan:</Text>{' '}
                    {u.assigned_store_names && u.assigned_store_names.length > 0
                      ? u.assigned_store_names.join(', ')
                      : 'Belum Ditempatkan ke Toko'}
                  </Text>
                </View>

                {/* Leave Balance Box */}
                <View style={styles.leaveBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="calendar-outline" size={14} color="#f59e0b" />
                    <Text style={styles.leaveLbl}>Sisa Kuota Cuti Tahunan:</Text>
                  </View>
                  <Text style={styles.leaveVal}>
                    {u.leave_balance !== undefined && u.leave_balance !== null ? u.leave_balance : 12} Hari
                  </Text>
                </View>

                {/* Action Buttons for this User (Edit, Toggle Status, Reset Password, Delete) */}
                <View style={styles.cardActions}>
                  {canEdit && (
                    <TouchableOpacity
                      style={styles.editActionBtn}
                      onPress={() => handleOpenEdit(u)}
                    >
                      <Ionicons name="pencil" size={13} color="#10b981" />
                      <Text style={styles.editActionText}>Edit Data</Text>
                    </TouchableOpacity>
                  )}

                  {canEdit && (
                    <TouchableOpacity
                      style={[
                        styles.toggleStatusBtn,
                        { borderColor: isActive ? '#f59e0b' : '#10b981' },
                      ]}
                      onPress={() => handleToggleUserStatus(u)}
                    >
                      <Ionicons
                        name={isActive ? 'pause-circle-outline' : 'play-circle-outline'}
                        size={13}
                        color={isActive ? '#f59e0b' : '#10b981'}
                      />
                      <Text
                        style={[
                          styles.toggleStatusText,
                          { color: isActive ? '#f59e0b' : '#10b981' },
                        ]}
                      >
                        {isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </Text>
                    </TouchableOpacity>
                  )}

                  {canEdit && (
                    <TouchableOpacity
                      style={styles.resetActionBtn}
                      onPress={() => handleSendResetPassword(u)}
                    >
                      <Ionicons name="key-outline" size={13} color="#38bdf8" />
                      <Text style={styles.resetActionText}>Reset Sandi</Text>
                    </TouchableOpacity>
                  )}

                  {canDelete && (
                    <TouchableOpacity
                      style={styles.deleteActionBtn}
                      onPress={() => handleDeleteUser(u)}
                    >
                      <Ionicons name="trash-outline" size={13} color="#f43f5e" />
                      <Text style={styles.deleteActionText}>Hapus</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ==================== MODAL TAMBAH KARYAWAN ==================== */}
      <Modal visible={showAddModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Tambah Karyawan Baru</Text>
                <Text style={styles.modalSub}>
                  Daftarkan staf baru ke sistem autentikasi dan penempatan toko
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close" size={22} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Nama Lengkap */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nama Lengkap *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Contoh: Budi Santoso"
                  placeholderTextColor="#64748b"
                  value={addFullName}
                  onChangeText={setAddFullName}
                />
              </View>

              {/* Email */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Alamat Email Akun *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Contoh: budi.sales@company.com"
                  placeholderTextColor="#64748b"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={addEmail}
                  onChangeText={setAddEmail}
                />
              </View>

              {/* Role Selection */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Hak Akses / Role *</Text>
                <View style={styles.rolePickerRow}>
                  {(['sales', 'team_leader', 'admin'] as const).map((r) => {
                    const isSelected = addRole === r;
                    const rLabels: Record<string, string> = {
                      sales: 'Sales Staf',
                      team_leader: 'Team Leader',
                      admin: 'Admin',
                    };
                    return (
                      <TouchableOpacity
                        key={r}
                        style={[styles.roleSelectBtn, isSelected && styles.roleSelectBtnActive]}
                        onPress={() => setAddRole(r)}
                      >
                        <Text style={[styles.roleSelectText, isSelected && styles.roleSelectTextActive]}>
                          {rLabels[r]}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Password & Auto Generate */}
              <View style={styles.formGroup}>
                <View style={styles.pwdLabelRow}>
                  <Text style={styles.formLabel}>Kata Sandi Awal *</Text>
                  <TouchableOpacity onPress={handleGenerateRandomPassword}>
                    <Text style={styles.generatePwdText}>+ Acak Sandi Kuat</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.passwordInputContainer}>
                  <TextInput
                    style={[styles.formInput, { flex: 1, borderWidth: 0 }]}
                    placeholder="Minimal 6 karakter"
                    placeholderTextColor="#64748b"
                    secureTextEntry={!showAddPassword}
                    value={addPassword}
                    onChangeText={setAddPassword}
                  />
                  <TouchableOpacity
                    style={{ padding: 10 }}
                    onPress={() => setShowAddPassword(!showAddPassword)}
                  >
                    <Ionicons
                      name={showAddPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color="#94a3b8"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Confirm Password */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Konfirmasi Kata Sandi *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Ulangi kata sandi"
                  placeholderTextColor="#64748b"
                  secureTextEntry={!showAddPassword}
                  value={addConfirmPassword}
                  onChangeText={setAddConfirmPassword}
                />
              </View>

              {/* Store Assignment Checklist with Search */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>
                  Penempatan Cabang Toko ({addSelectedStoreIds.length} dipilih)
                </Text>
                <TextInput
                  style={[styles.formInput, { marginBottom: 8, fontSize: 11, paddingVertical: 8 }]}
                  placeholder="Filter toko cabang..."
                  placeholderTextColor="#64748b"
                  value={addStoreFilter}
                  onChangeText={setAddStoreFilter}
                />
                <View style={styles.storeCheckboxList}>
                  {filteredStoresForAdd.map((st) => {
                    const isChecked = addSelectedStoreIds.includes(st.id);
                    return (
                      <TouchableOpacity
                        key={st.id}
                        style={[styles.storeCheckboxItem, isChecked && styles.storeCheckboxItemActive]}
                        onPress={() => toggleStoreAdd(st.id)}
                      >
                        <Ionicons
                          name={isChecked ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={isChecked ? '#10b981' : '#64748b'}
                        />
                        <View style={{ flex: 1, marginLeft: 8 }}>
                          <Text style={[styles.storeCheckName, isChecked && styles.storeCheckNameActive]}>
                            {st.store_name}
                          </Text>
                          <Text style={styles.storeCheckCode}>{st.store_code}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </ScrollView>

            {/* Modal Bottom Actions */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setShowAddModal(false)}
              >
                <Text style={styles.cancelModalText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitModalBtn, submittingAdd && { opacity: 0.6 }]}
                disabled={submittingAdd}
                onPress={handleCreateUser}
              >
                {submittingAdd ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={16} color="#fff" />
                    <Text style={styles.submitModalText}>Simpan Karyawan</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ==================== MODAL EDIT DATA KARYAWAN ==================== */}
      <Modal visible={showEditModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Edit Data Karyawan</Text>
                <Text style={styles.modalSub}>
                  Perbarui profil, hak akses role, toko penempatan, dan saldo cuti
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowEditModal(false)}>
                <Ionicons name="close" size={22} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Nama Lengkap */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nama Lengkap *</Text>
                <TextInput
                  style={styles.formInput}
                  value={editFullName}
                  onChangeText={setEditFullName}
                />
              </View>

              {/* Email */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Alamat Email *</Text>
                <TextInput
                  style={styles.formInput}
                  value={editEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  onChangeText={setEditEmail}
                />
              </View>

              {/* Role Selection */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Hak Akses / Role *</Text>
                <View style={styles.rolePickerRow}>
                  {(['sales', 'team_leader', 'admin'] as const).map((r) => {
                    const isSelected = editRole === r;
                    const rLabels: Record<string, string> = {
                      sales: 'Sales Staf',
                      team_leader: 'Team Leader',
                      admin: 'Admin',
                    };
                    return (
                      <TouchableOpacity
                        key={r}
                        style={[styles.roleSelectBtn, isSelected && styles.roleSelectBtnActive]}
                        onPress={() => setEditRole(r)}
                      >
                        <Text style={[styles.roleSelectText, isSelected && styles.roleSelectTextActive]}>
                          {rLabels[r]}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Status Aktif Toggle */}
              <View style={styles.formGroup}>
                <View style={styles.switchRow}>
                  <View>
                    <Text style={styles.formLabel}>Status Akun</Text>
                    <Text style={styles.switchSub}>
                      {editIsActive ? 'Akun aktif dan dapat login' : 'Akun dinonaktifkan (terkunci)'}
                    </Text>
                  </View>
                  <Switch
                    value={editIsActive}
                    onValueChange={setEditIsActive}
                    trackColor={{ false: '#334155', true: '#10b981' }}
                    thumbColor="#fff"
                  />
                </View>
              </View>

              {/* Sisa Saldo Cuti */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Sisa Kuota Cuti Tahunan (Hari) *</Text>
                <TextInput
                  style={styles.formInput}
                  keyboardType="numeric"
                  value={editLeaveBalance}
                  onChangeText={setEditLeaveBalance}
                />
              </View>

              {/* Store Assignment Checklist with Search */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>
                  Penempatan Cabang Toko ({editSelectedStoreIds.length} dipilih)
                </Text>
                <TextInput
                  style={[styles.formInput, { marginBottom: 8, fontSize: 11, paddingVertical: 8 }]}
                  placeholder="Filter toko cabang..."
                  placeholderTextColor="#64748b"
                  value={editStoreFilter}
                  onChangeText={setEditStoreFilter}
                />
                <View style={styles.storeCheckboxList}>
                  {filteredStoresForEdit.map((st) => {
                    const isChecked = editSelectedStoreIds.includes(st.id);
                    return (
                      <TouchableOpacity
                        key={st.id}
                        style={[styles.storeCheckboxItem, isChecked && styles.storeCheckboxItemActive]}
                        onPress={() => toggleStoreEdit(st.id)}
                      >
                        <Ionicons
                          name={isChecked ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={isChecked ? '#10b981' : '#64748b'}
                        />
                        <View style={{ flex: 1, marginLeft: 8 }}>
                          <Text style={[styles.storeCheckName, isChecked && styles.storeCheckNameActive]}>
                            {st.store_name}
                          </Text>
                          <Text style={styles.storeCheckCode}>{st.store_code}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </ScrollView>

            {/* Modal Bottom Actions */}
            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setShowEditModal(false)}
              >
                <Text style={styles.cancelModalText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitModalBtn, submittingEdit && { opacity: 0.6 }]}
                disabled={submittingEdit}
                onPress={handleUpdateUser}
              >
                {submittingEdit ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="save-outline" size={16} color="#fff" />
                    <Text style={styles.submitModalText}>Simpan Perubahan</Text>
                  </>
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
  header: { marginBottom: 14 },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  backBtnText: { color: '#10b981', fontSize: 11, fontWeight: '700' },
  headerTitleRow: { marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '800', color: '#fff' },
  subtitle: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  actionHeaderRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    shadowColor: '#059669',
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  addBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  renewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#0284c7',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  renewBtnText: { color: '#38bdf8', fontSize: 11, fontWeight: '700' },

  credentialBanner: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: '#10b981',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  credHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  credTitle: { color: '#34d399', fontSize: 13, fontWeight: '800' },
  credDesc: { color: '#a7f3d0', fontSize: 11, marginBottom: 8 },
  credBox: {
    backgroundColor: '#020617',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  credText: { color: '#e2e8f0', fontSize: 11, fontFamily: 'monospace', marginVertical: 1 },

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

  userCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 12,
  },
  userHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  avatarBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#10b981', fontWeight: '800', fontSize: 13 },
  userName: { color: '#fff', fontWeight: '700', fontSize: 13 },
  userEmail: { color: '#64748b', fontSize: 11, marginTop: 1 },
  statusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusText: { fontSize: 8, fontWeight: '800' },
  roleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  roleText: { fontSize: 9, fontWeight: '800' },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    padding: 8,
    borderRadius: 8,
    marginBottom: 8,
  },
  storeText: { color: '#cbd5e1', fontSize: 11, flex: 1 },
  leaveBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.2)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 10,
  },
  leaveLbl: { color: '#fbbf24', fontSize: 11, fontWeight: '600' },
  leaveVal: { color: '#fbbf24', fontSize: 12, fontWeight: '800' },

  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  editActionBtn: {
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
  editActionText: { color: '#10b981', fontSize: 10, fontWeight: '700' },
  toggleStatusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  toggleStatusText: { fontSize: 10, fontWeight: '700' },
  resetActionBtn: {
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
  resetActionText: { color: '#38bdf8', fontSize: 10, fontWeight: '700' },
  deleteActionBtn: {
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
  deleteActionText: { color: '#f43f5e', fontSize: 10, fontWeight: '700' },

  // Modal Common Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 16,
  },
  modalContainer: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1e293b',
    maxHeight: '90%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#fff' },
  modalSub: { fontSize: 10, color: '#94a3b8', marginTop: 2, maxWidth: 280 },
  modalBody: { padding: 16 },
  formGroup: { marginBottom: 14 },
  formLabel: { fontSize: 11, fontWeight: '700', color: '#cbd5e1', marginBottom: 6 },
  formInput: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 12,
  },
  rolePickerRow: { flexDirection: 'row', gap: 8 },
  roleSelectBtn: {
    flex: 1,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  roleSelectBtnActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: '#10b981',
  },
  roleSelectText: { color: '#94a3b8', fontSize: 10, fontWeight: '600' },
  roleSelectTextActive: { color: '#10b981', fontWeight: '800' },
  pwdLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  generatePwdText: { color: '#38bdf8', fontSize: 10, fontWeight: '700' },
  passwordInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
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
  storeCheckboxList: {
    maxHeight: 150,
    borderWidth: 1,
    borderColor: '#1e293b',
    borderRadius: 10,
    padding: 6,
    backgroundColor: '#020617',
  },
  storeCheckboxItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginBottom: 4,
  },
  storeCheckboxItemActive: { backgroundColor: 'rgba(16, 185, 129, 0.1)' },
  storeCheckName: { color: '#cbd5e1', fontSize: 11, fontWeight: '600' },
  storeCheckNameActive: { color: '#10b981', fontWeight: '700' },
  storeCheckCode: { color: '#64748b', fontSize: 9, fontFamily: 'monospace' },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    backgroundColor: '#0b1120',
  },
  cancelModalBtn: {
    flex: 1,
    backgroundColor: '#1e293b',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  cancelModalText: { color: '#94a3b8', fontSize: 12, fontWeight: '700' },
  submitModalBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingVertical: 12,
    borderRadius: 10,
  },
  submitModalText: { color: '#fff', fontSize: 12, fontWeight: '800' },
});
