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
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase, createSalesOrAdminUser } from '../services/supabase';
import { UserProfile, MenuPermission } from '../types';
import { WhatsAppTemplateModal } from '../components/WhatsAppTemplateModal';
import {
  getWhatsAppTemplate,
  sendWhatsAppWithTemplate,
  formatWhatsAppNumber,
} from '../services/whatsappTemplateService';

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
  const [addPhone, setAddPhone] = useState('');
  const [addRole, setAddRole] = useState<'sales' | 'team_leader' | 'admin'>('sales');
  const [addPassword, setAddPassword] = useState('Sales12345!');
  const [addConfirmPassword, setAddConfirmPassword] = useState('Sales12345!');
  const [showAddPassword, setShowAddPassword] = useState(false);
  const [addSelectedStoreIds, setAddSelectedStoreIds] = useState<string[]>([]);
  const [addStoreFilter, setAddStoreFilter] = useState('');
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Data Pribadi Add
  const [addNik, setAddNik] = useState('');
  const [addBirthPlace, setAddBirthPlace] = useState('');
  const [addBirthDate, setAddBirthDate] = useState('');
  const [addGender, setAddGender] = useState('laki_laki');
  const [addReligion, setAddReligion] = useState('islam');
  const [addMaritalStatus, setAddMaritalStatus] = useState('belum_menikah');
  const [addBloodType, setAddBloodType] = useState('');
  const [addLastEducation, setAddLastEducation] = useState('SMA/SMK');
  const [addMajor, setAddMajor] = useState('');
  const [addKtpAddress, setAddKtpAddress] = useState('');
  const [addDomicileAddress, setAddDomicileAddress] = useState('');
  const [addPostalCode, setAddPostalCode] = useState('');
  const [addEmergencyContactName, setAddEmergencyContactName] = useState('');
  const [addEmergencyContactPhone, setAddEmergencyContactPhone] = useState('');
  const [addEmergencyContactRelation, setAddEmergencyContactRelation] = useState('Orang Tua');
  const [addNpwp, setAddNpwp] = useState('');
  const [addBpjsKetenagakerjaan, setAddBpjsKetenagakerjaan] = useState('');
  const [addBpjsKesehatan, setAddBpjsKesehatan] = useState('');
  const [addBankName, setAddBankName] = useState('BCA');
  const [addBankAccountNumber, setAddBankAccountNumber] = useState('');
  const [addBankAccountHolder, setAddBankAccountHolder] = useState('');

  // Edit User Modal State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<'sales' | 'team_leader' | 'admin'>('sales');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editLeaveBalance, setEditLeaveBalance] = useState('12');
  const [editJoinedAt, setEditJoinedAt] = useState('');
  const [editSelectedStoreIds, setEditSelectedStoreIds] = useState<string[]>([]);
  const [editStoreFilter, setEditStoreFilter] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [showEditNewPassword, setShowEditNewPassword] = useState(false);
  const [enableChangePassword, setEnableChangePassword] = useState(false);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // Data Pribadi Edit
  const [editNik, setEditNik] = useState('');
  const [editBirthPlace, setEditBirthPlace] = useState('');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editGender, setEditGender] = useState('laki_laki');
  const [editReligion, setEditReligion] = useState('islam');
  const [editMaritalStatus, setEditMaritalStatus] = useState('belum_menikah');
  const [editBloodType, setEditBloodType] = useState('');
  const [editLastEducation, setEditLastEducation] = useState('SMA/SMK');
  const [editMajor, setEditMajor] = useState('');
  const [editKtpAddress, setEditKtpAddress] = useState('');
  const [editDomicileAddress, setEditDomicileAddress] = useState('');
  const [editPostalCode, setEditPostalCode] = useState('');
  const [editEmergencyContactName, setEditEmergencyContactName] = useState('');
  const [editEmergencyContactPhone, setEditEmergencyContactPhone] = useState('');
  const [editEmergencyContactRelation, setEditEmergencyContactRelation] = useState('Orang Tua');
  const [editNpwp, setEditNpwp] = useState('');
  const [editBpjsKetenagakerjaan, setEditBpjsKetenagakerjaan] = useState('');
  const [editBpjsKesehatan, setEditBpjsKesehatan] = useState('');
  const [editBankName, setEditBankName] = useState('BCA');
  const [editBankAccountNumber, setEditBankAccountNumber] = useState('');
  const [editBankAccountHolder, setEditBankAccountHolder] = useState('');

  // Detail Modal State
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailUser, setDetailUser] = useState<any | null>(null);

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
        .is('deleted_at', null)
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

      // Save complete personal information
      if (result.user?.id) {
        await supabase
          .from('profiles')
          .update({
            phone: addPhone.trim() || null,
            nik: addNik.trim() || null,
            birth_place: addBirthPlace.trim() || null,
            birth_date: addBirthDate.trim() || null,
            gender: addGender || null,
            religion: addReligion || null,
            marital_status: addMaritalStatus || null,
            blood_type: addBloodType || null,
            last_education: addLastEducation || null,
            major: addMajor.trim() || null,
            ktp_address: addKtpAddress.trim() || null,
            domicile_address: addDomicileAddress.trim() || null,
            postal_code: addPostalCode.trim() || null,
            emergency_contact_name: addEmergencyContactName.trim() || null,
            emergency_contact_phone: addEmergencyContactPhone.trim() || null,
            emergency_contact_relation: addEmergencyContactRelation.trim() || null,
            npwp: addNpwp.trim() || null,
            bpjs_ketenagakerjaan: addBpjsKetenagakerjaan.trim() || null,
            bpjs_kesehatan: addBpjsKesehatan.trim() || null,
            bank_name: addBankName.trim() || null,
            bank_account_number: addBankAccountNumber.trim() || null,
            bank_account_holder: addBankAccountHolder.trim() || null,
          })
          .eq('id', result.user.id);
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
      setAddPhone('');
      setAddRole('sales');
      setAddPassword('Sales12345!');
      setAddConfirmPassword('Sales12345!');
      setAddSelectedStoreIds([]);
      setAddStoreFilter('');
      setAddNik('');
      setAddBirthPlace('');
      setAddBirthDate('');
      setAddGender('laki_laki');
      setAddReligion('islam');
      setAddMaritalStatus('belum_menikah');
      setAddBloodType('');
      setAddLastEducation('SMA/SMK');
      setAddMajor('');
      setAddKtpAddress('');
      setAddDomicileAddress('');
      setAddPostalCode('');
      setAddEmergencyContactName('');
      setAddEmergencyContactPhone('');
      setAddEmergencyContactRelation('Orang Tua');
      setAddNpwp('');
      setAddBpjsKetenagakerjaan('');
      setAddBpjsKesehatan('');
      setAddBankName('BCA');
      setAddBankAccountNumber('');
      setAddBankAccountHolder('');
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

  // WhatsApp Custom Template State
  const [userWaTemplate, setUserWaTemplate] = useState('');
  const [showWaTemplateModal, setShowWaTemplateModal] = useState(false);

  useEffect(() => {
    getWhatsAppTemplate('wa_template_user').then(setUserWaTemplate);
  }, []);

  // Direct WhatsApp Launcher with Dynamic Template
  const handleOpenWhatsApp = (phone?: string, name?: string, targetRole?: string, targetEmail?: string) => {
    if (!phone || !phone.trim()) {
      Alert.alert(
        'WhatsApp Belum Terdaftar',
        `Karyawan ${name || ''} belum memiliki nomor WhatsApp terdaftar. Silakan edit data karyawan untuk menambahkan nomor telepon.`
      );
      return;
    }
    sendWhatsAppWithTemplate(phone, userWaTemplate, {
      user_name: name || '',
      nama_user: name || '',
      sender_name: currentUser.full_name || 'Admin',
      nama_pengirim: currentUser.full_name || 'Admin',
      sender_role: currentUser.role === 'admin' ? 'Administrator' : currentUser.role === 'team_leader' ? 'Team Leader' : 'Staf Sales',
      role: targetRole === 'admin' ? 'Administrator' : targetRole === 'team_leader' ? 'Team Leader' : 'Staf Sales',
      email: targetEmail || '',
      phone: phone || '',
      no_telp: phone || '',
    });
  };

  const VOIP_SERVER_IP = '147.139.176.214';

  // VoIP Phone Calling Function (Server: 147.139.176.214)
  const handleInitiateVoipCall = (phone?: string, name?: string) => {
    if (!phone || !phone.trim()) {
      Alert.alert(
        'Nomor Belum Terdaftar',
        `Karyawan ${name || ''} belum memiliki nomor telepon/ekstensi untuk panggilan VoIP. Silakan edit profil untuk menambahkan nomor telepon.`
      );
      return;
    }

    const cleanDigits = phone.replace(/\D/g, '');
    const sipUri = `sip:${cleanDigits}@${VOIP_SERVER_IP}`;
    const telUri = `tel:${cleanDigits}`;

    Alert.alert(
      `Panggil ${name || 'Karyawan'}`,
      `Hubungi ${phone} via Server VoIP (${VOIP_SERVER_IP}) atau telepon seluler:`,
      [
        {
          text: 'Panggil via VoIP SIP',
          onPress: () => {
            Linking.canOpenURL(sipUri)
              .then((supported) => {
                if (supported) {
                  return Linking.openURL(sipUri);
                } else {
                  return Linking.openURL(telUri);
                }
              })
              .catch(() => {
                Linking.openURL(telUri);
              });
          },
        },
        {
          text: 'Panggil Seluler Biasa',
          onPress: () => Linking.openURL(telUri),
        },
        {
          text: 'Batal',
          style: 'cancel',
        },
      ]
    );
  };

  // Open Edit User Modal
  const handleOpenEdit = (user: any) => {
    setEditingUserId(user.id);
    setEditFullName(user.full_name || '');
    setEditEmail(user.email || '');
    setEditPhone(user.phone || '');
    setEditRole(user.role || 'sales');
    setEditIsActive(user.is_active ?? true);
    setEditLeaveBalance(String(user.leave_balance !== undefined && user.leave_balance !== null ? user.leave_balance : 12));
    setEditJoinedAt(user.joined_at ? user.joined_at.split('T')[0] : '');
    setEditSelectedStoreIds(userAssignments[user.id] || []);
    setEditNewPassword('');
    setShowEditNewPassword(false);
    setEnableChangePassword(false);
    setEditStoreFilter('');

    // Personal info
    setEditNik(user.nik || '');
    setEditBirthPlace(user.birth_place || '');
    setEditBirthDate(user.birth_date ? user.birth_date.split('T')[0] : '');
    setEditGender(user.gender || 'laki_laki');
    setEditReligion(user.religion || 'islam');
    setEditMaritalStatus(user.marital_status || 'belum_menikah');
    setEditBloodType(user.blood_type || '');
    setEditLastEducation(user.last_education || 'SMA/SMK');
    setEditMajor(user.major || '');
    setEditKtpAddress(user.ktp_address || '');
    setEditDomicileAddress(user.domicile_address || user.ktp_address || '');
    setEditPostalCode(user.postal_code || '');
    setEditEmergencyContactName(user.emergency_contact_name || '');
    setEditEmergencyContactPhone(user.emergency_contact_phone || '');
    setEditEmergencyContactRelation(user.emergency_contact_relation || 'Orang Tua');
    setEditNpwp(user.npwp || '');
    setEditBpjsKetenagakerjaan(user.bpjs_ketenagakerjaan || '');
    setEditBpjsKesehatan(user.bpjs_kesehatan || '');
    setEditBankName(user.bank_name || 'BCA');
    setEditBankAccountNumber(user.bank_account_number || '');
    setEditBankAccountHolder(user.bank_account_holder || user.full_name || '');

    setShowEditModal(true);
  };

  // Open Detail Dossier Modal
  const handleOpenDetail = (user: any) => {
    setDetailUser(user);
    setShowDetailModal(true);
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
          phone: editPhone.trim() || null,
          role: editRole,
          is_active: editIsActive,
          leave_balance: leaveNum,
          joined_at: editJoinedAt || null,
          updated_at: new Date().toISOString(),
          nik: editNik.trim() || null,
          birth_place: editBirthPlace.trim() || null,
          birth_date: editBirthDate.trim() || null,
          gender: editGender || null,
          religion: editReligion || null,
          marital_status: editMaritalStatus || null,
          blood_type: editBloodType || null,
          last_education: editLastEducation || null,
          major: editMajor.trim() || null,
          ktp_address: editKtpAddress.trim() || null,
          domicile_address: editDomicileAddress.trim() || null,
          postal_code: editPostalCode.trim() || null,
          emergency_contact_name: editEmergencyContactName.trim() || null,
          emergency_contact_phone: editEmergencyContactPhone.trim() || null,
          emergency_contact_relation: editEmergencyContactRelation.trim() || null,
          npwp: editNpwp.trim() || null,
          bpjs_ketenagakerjaan: editBpjsKetenagakerjaan.trim() || null,
          bpjs_kesehatan: editBpjsKesehatan.trim() || null,
          bank_name: editBankName.trim() || null,
          bank_account_number: editBankAccountNumber.trim() || null,
          bank_account_holder: editBankAccountHolder.trim() || null,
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
              // Call admin_delete_user RPC
              const { error: rpcErr } = await supabase.rpc('admin_delete_user', { target_user_id: user.id });
              if (rpcErr) {
                await supabase.from('user_store_assignments').delete().eq('user_id', user.id);
                await supabase.from('profiles').update({ is_active: false, deleted_at: new Date().toISOString() }).eq('id', user.id);
              }

              Alert.alert('Sukses', `Akun "${user.full_name}" berhasil dihapus dan diblokir dari login.`);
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

          {/* Action Button Strip: Tambah Karyawan, Template WA & Perbarui Cuti */}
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

            <TouchableOpacity
              style={styles.waTemplateBtn}
              onPress={() => setShowWaTemplateModal(true)}
            >
              <Ionicons name="logo-whatsapp" size={14} color="#25D366" />
              <Text style={styles.waTemplateBtnText}>Template WA</Text>
            </TouchableOpacity>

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
                <TouchableOpacity 
                  style={styles.userHeader}
                  activeOpacity={0.8}
                  onPress={() => handleOpenDetail(u)}
                >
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
                    {u.nik && (
                      <Text style={{ color: '#38bdf8', fontSize: 10, fontFamily: 'monospace', marginTop: 2 }}>
                        NIK: {u.nik}
                      </Text>
                    )}
                    {u.phone ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                        <TouchableOpacity 
                          style={styles.phoneChip}
                          onPress={() => handleOpenWhatsApp(u.phone, u.full_name, u.role, u.email)}
                          activeOpacity={0.7}
                        >
                          <Ionicons name="logo-whatsapp" size={12} color="#25D366" />
                          <Text style={styles.phoneChipText}>{u.phone}</Text>
                        </TouchableOpacity>

                        <TouchableOpacity 
                          style={styles.voipChip}
                          onPress={() => handleInitiateVoipCall(u.phone, u.full_name)}
                          activeOpacity={0.7}
                        >
                          <Ionicons name="call" size={11} color="#38bdf8" />
                          <Text style={styles.voipChipText}>VoIP</Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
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
                </TouchableOpacity>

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

                {/* Action Buttons for this User (Detail, VoIP Call, WhatsApp, Edit, Toggle Status, Reset Password, Delete) */}
                <View style={styles.cardActions}>
                  {/* Detail Dossier Button */}
                  <TouchableOpacity
                    style={styles.detailActionBtn}
                    onPress={() => handleOpenDetail(u)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="eye-outline" size={13} color="#38bdf8" />
                    <Text style={styles.detailActionText}>Detail</Text>
                  </TouchableOpacity>

                  {/* VoIP Call Button */}
                  <TouchableOpacity
                    style={[
                      styles.voipActionBtn,
                      { borderColor: u.phone ? 'rgba(56, 189, 248, 0.4)' : '#334155' },
                    ]}
                    onPress={() => handleInitiateVoipCall(u.phone, u.full_name)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name="call"
                      size={13}
                      color={u.phone ? '#38bdf8' : '#64748b'}
                    />
                    <Text
                      style={[
                        styles.voipActionText,
                        { color: u.phone ? '#38bdf8' : '#64748b' },
                      ]}
                    >
                      {u.phone ? 'VoIP Call' : 'No Phone'}
                    </Text>
                  </TouchableOpacity>

                  {/* WhatsApp Action Button */}
                  <TouchableOpacity
                    style={[
                      styles.whatsappActionBtn,
                      { borderColor: u.phone ? 'rgba(37, 211, 102, 0.4)' : 'rgba(100, 116, 139, 0.3)' },
                    ]}
                    onPress={() => handleOpenWhatsApp(u.phone, u.full_name, u.role, u.email)}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name="logo-whatsapp"
                      size={13}
                      color={u.phone ? '#25D366' : '#64748b'}
                    />
                    <Text
                      style={[
                        styles.whatsappActionText,
                        { color: u.phone ? '#25D366' : '#64748b' },
                      ]}
                    >
                      {u.phone ? 'WhatsApp' : 'No WA'}
                    </Text>
                  </TouchableOpacity>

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
                  Lengkapi data akun, identitas KTP, alamat, kontak darurat, dan payroll
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close" size={22} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* SECTION 1: AKUN & PENEMPATAN */}
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="person-circle-outline" size={16} color="#10b981" />
                <Text style={styles.sectionHeaderText}>1. AKUN & PENEMPATAN TOKO</Text>
              </View>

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

              {/* Nomor WhatsApp / Telepon */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nomor WhatsApp / Telepon</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Contoh: 081234567890"
                  placeholderTextColor="#64748b"
                  keyboardType="phone-pad"
                  value={addPhone}
                  onChangeText={setAddPhone}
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

              {/* SECTION 2: IDENTITAS DIRI (KTP) */}
              <View style={[styles.sectionHeaderRow, { marginTop: 12 }]}>
                <Ionicons name="card-outline" size={16} color="#38bdf8" />
                <Text style={[styles.sectionHeaderText, { color: '#38bdf8' }]}>2. IDENTITAS DIRI (KTP)</Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nomor Induk Kependudukan (NIK - 16 digit)</Text>
                <TextInput
                  style={[styles.formInput, { fontFamily: 'monospace' }]}
                  placeholder="Contoh: 3201234567890001"
                  placeholderTextColor="#64748b"
                  keyboardType="numeric"
                  maxLength={16}
                  value={addNik}
                  onChangeText={(val) => setAddNik(val.replace(/\D/g, ''))}
                />
              </View>

              <View style={styles.formRowTwo}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Tempat Lahir</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Kota Kelahiran"
                    placeholderTextColor="#64748b"
                    value={addBirthPlace}
                    onChangeText={setAddBirthPlace}
                  />
                </View>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Tanggal Lahir (YYYY-MM-DD)</Text>
                  <TextInput
                    style={[styles.formInput, { fontFamily: 'monospace' }]}
                    placeholder="Contoh: 1995-08-17"
                    placeholderTextColor="#64748b"
                    value={addBirthDate}
                    onChangeText={setAddBirthDate}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Jenis Kelamin</Text>
                <View style={styles.rolePickerRow}>
                  {[
                    { key: 'laki_laki', label: 'Laki-laki' },
                    { key: 'perempuan', label: 'Perempuan' },
                  ].map((g) => (
                    <TouchableOpacity
                      key={g.key}
                      style={[styles.roleSelectBtn, addGender === g.key && styles.roleSelectBtnActive]}
                      onPress={() => setAddGender(g.key)}
                    >
                      <Text style={[styles.roleSelectText, addGender === g.key && styles.roleSelectTextActive]}>
                        {g.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Agama</Text>
                <View style={styles.chipRow}>
                  {['islam', 'kristen_protestan', 'katolik', 'hindu', 'buddha', 'lainnya'].map((rel) => (
                    <TouchableOpacity
                      key={rel}
                      style={[styles.smallChip, addReligion === rel && styles.smallChipActive]}
                      onPress={() => setAddReligion(rel)}
                    >
                      <Text style={[styles.smallChipText, addReligion === rel && styles.smallChipTextActive]}>
                        {rel.replace(/_/g, ' ').toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Status Pernikahan</Text>
                <View style={styles.chipRow}>
                  {[
                    { key: 'belum_menikah', label: 'Belum Menikah' },
                    { key: 'menikah', label: 'Menikah' },
                    { key: 'cerai_hidup', label: 'Cerai' },
                  ].map((m) => (
                    <TouchableOpacity
                      key={m.key}
                      style={[styles.smallChip, addMaritalStatus === m.key && styles.smallChipActive]}
                      onPress={() => setAddMaritalStatus(m.key)}
                    >
                      <Text style={[styles.smallChipText, addMaritalStatus === m.key && styles.smallChipTextActive]}>
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formRowTwo}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Golongan Darah</Text>
                  <View style={styles.chipRow}>
                    {['A', 'B', 'AB', 'O'].map((b) => (
                      <TouchableOpacity
                        key={b}
                        style={[styles.smallChip, addBloodType === b && styles.smallChipActive]}
                        onPress={() => setAddBloodType(b)}
                      >
                        <Text style={[styles.smallChipText, addBloodType === b && styles.smallChipTextActive]}>
                          {b}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Pendidikan Terakhir</Text>
                  <View style={styles.chipRow}>
                    {['SMA/SMK', 'D3', 'S1', 'S2'].map((ed) => (
                      <TouchableOpacity
                        key={ed}
                        style={[styles.smallChip, addLastEducation === ed && styles.smallChipActive]}
                        onPress={() => setAddLastEducation(ed)}
                      >
                        <Text style={[styles.smallChipText, addLastEducation === ed && styles.smallChipTextActive]}>
                          {ed}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Jurusan / Program Studi</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Contoh: Manajemen Bisnis"
                  placeholderTextColor="#64748b"
                  value={addMajor}
                  onChangeText={setAddMajor}
                />
              </View>

              {/* SECTION 3: ALAMAT & KONTAK DARURAT */}
              <View style={[styles.sectionHeaderRow, { marginTop: 12 }]}>
                <Ionicons name="home-outline" size={16} color="#f59e0b" />
                <Text style={[styles.sectionHeaderText, { color: '#f59e0b' }]}>3. ALAMAT & KONTAK DARURAT</Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Alamat Lengkap Sesuai e-KTP</Text>
                <TextInput
                  style={[styles.formInput, { minHeight: 60, textAlignVertical: 'top' }]}
                  multiline
                  placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota/Kab"
                  placeholderTextColor="#64748b"
                  value={addKtpAddress}
                  onChangeText={(val) => {
                    setAddKtpAddress(val);
                    if (!addDomicileAddress) setAddDomicileAddress(val);
                  }}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Alamat Domisili Tempat Tinggal Sekarang</Text>
                <TextInput
                  style={[styles.formInput, { minHeight: 60, textAlignVertical: 'top' }]}
                  multiline
                  placeholder="Alamat kost / rumah tinggal saat ini"
                  placeholderTextColor="#64748b"
                  value={addDomicileAddress}
                  onChangeText={setAddDomicileAddress}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Kode Pos</Text>
                <TextInput
                  style={[styles.formInput, { fontFamily: 'monospace', width: 140 }]}
                  placeholder="Contoh: 12340"
                  placeholderTextColor="#64748b"
                  maxLength={10}
                  value={addPostalCode}
                  onChangeText={setAddPostalCode}
                />
              </View>

              {/* Emergency Contact Sub-card */}
              <View style={styles.subCardBox}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <Ionicons name="medical-outline" size={14} color="#f43f5e" />
                  <Text style={{ color: '#f43f5e', fontSize: 11, fontWeight: '700' }}>
                    Kontak Darurat (Emergency Contact)
                  </Text>
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Nama Kontak Darurat</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Nama Orang Tua / Pasangan"
                    placeholderTextColor="#64748b"
                    value={addEmergencyContactName}
                    onChangeText={setAddEmergencyContactName}
                  />
                </View>

                <View style={styles.formRowTwo}>
                  <View style={[styles.formGroup, { flex: 1 }]}>
                    <Text style={styles.formLabel}>No. Telp Darurat</Text>
                    <TextInput
                      style={[styles.formInput, { fontFamily: 'monospace' }]}
                      placeholder="08xxxxxxxxxx"
                      placeholderTextColor="#64748b"
                      keyboardType="phone-pad"
                      value={addEmergencyContactPhone}
                      onChangeText={setAddEmergencyContactPhone}
                    />
                  </View>
                  <View style={[styles.formGroup, { flex: 1 }]}>
                    <Text style={styles.formLabel}>Hubungan</Text>
                    <TextInput
                      style={styles.formInput}
                      placeholder="Orang Tua / Pasangan"
                      placeholderTextColor="#64748b"
                      value={addEmergencyContactRelation}
                      onChangeText={setAddEmergencyContactRelation}
                    />
                  </View>
                </View>
              </View>

              {/* SECTION 4: PAYROLL & BPJS */}
              <View style={[styles.sectionHeaderRow, { marginTop: 12 }]}>
                <Ionicons name="wallet-outline" size={16} color="#a855f7" />
                <Text style={[styles.sectionHeaderText, { color: '#a855f7' }]}>4. PAYROLL, BANK & BPJS</Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nama Bank</Text>
                <View style={styles.chipRow}>
                  {['BCA', 'Mandiri', 'BRI', 'BNI', 'BSI', 'CIMB'].map((bnk) => (
                    <TouchableOpacity
                      key={bnk}
                      style={[styles.smallChip, addBankName === bnk && styles.smallChipActive]}
                      onPress={() => setAddBankName(bnk)}
                    >
                      <Text style={[styles.smallChipText, addBankName === bnk && styles.smallChipTextActive]}>
                        {bnk}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formRowTwo}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Nomor Rekening</Text>
                  <TextInput
                    style={[styles.formInput, { fontFamily: 'monospace' }]}
                    placeholder="Nomor Rekening Bank"
                    placeholderTextColor="#64748b"
                    keyboardType="numeric"
                    value={addBankAccountNumber}
                    onChangeText={setAddBankAccountNumber}
                  />
                </View>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Atas Nama Rekening</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Sesuai buku tabungan"
                    placeholderTextColor="#64748b"
                    value={addBankAccountHolder}
                    onChangeText={setAddBankAccountHolder}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nomor NPWP</Text>
                <TextInput
                  style={[styles.formInput, { fontFamily: 'monospace' }]}
                  placeholder="Contoh: 01.234.567.8-901.000"
                  placeholderTextColor="#64748b"
                  value={addNpwp}
                  onChangeText={setAddNpwp}
                />
              </View>

              <View style={styles.formRowTwo}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>BPJS Ketenagakerjaan</Text>
                  <TextInput
                    style={[styles.formInput, { fontFamily: 'monospace' }]}
                    placeholder="No. KPJ"
                    placeholderTextColor="#64748b"
                    value={addBpjsKetenagakerjaan}
                    onChangeText={setAddBpjsKetenagakerjaan}
                  />
                </View>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>BPJS Kesehatan</Text>
                  <TextInput
                    style={[styles.formInput, { fontFamily: 'monospace' }]}
                    placeholder="No. Kartu BPJS"
                    placeholderTextColor="#64748b"
                    value={addBpjsKesehatan}
                    onChangeText={setAddBpjsKesehatan}
                  />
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
                  Perbarui profil, berkas KTP, alamat, kontak darurat, dan payroll
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowEditModal(false)}>
                <Ionicons name="close" size={22} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* SECTION 1: AKUN & PENEMPATAN */}
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="person-circle-outline" size={16} color="#10b981" />
                <Text style={styles.sectionHeaderText}>1. AKUN & PENEMPATAN TOKO</Text>
              </View>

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

              {/* Nomor WhatsApp / Telepon */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nomor WhatsApp / Telepon</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Contoh: 081234567890"
                  placeholderTextColor="#64748b"
                  keyboardType="phone-pad"
                  value={editPhone}
                  onChangeText={setEditPhone}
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

              {/* Tanggal Mulai Bekerja (joined_at) */}
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Tanggal Mulai Bekerja (YYYY-MM-DD)</Text>
                <TextInput
                  style={[styles.formInput, { fontFamily: 'monospace' }]}
                  placeholder="Contoh: 2018-05-15"
                  placeholderTextColor="#64748b"
                  value={editJoinedAt}
                  onChangeText={setEditJoinedAt}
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

              {/* SECTION 2: IDENTITAS DIRI EDIT */}
              <View style={[styles.sectionHeaderRow, { marginTop: 12 }]}>
                <Ionicons name="card-outline" size={16} color="#38bdf8" />
                <Text style={[styles.sectionHeaderText, { color: '#38bdf8' }]}>2. IDENTITAS DIRI (KTP)</Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nomor Induk Kependudukan (NIK - 16 digit)</Text>
                <TextInput
                  style={[styles.formInput, { fontFamily: 'monospace' }]}
                  placeholder="Contoh: 3201234567890001"
                  placeholderTextColor="#64748b"
                  keyboardType="numeric"
                  maxLength={16}
                  value={editNik}
                  onChangeText={(val) => setEditNik(val.replace(/\D/g, ''))}
                />
              </View>

              <View style={styles.formRowTwo}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Tempat Lahir</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Kota Kelahiran"
                    placeholderTextColor="#64748b"
                    value={editBirthPlace}
                    onChangeText={setEditBirthPlace}
                  />
                </View>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Tanggal Lahir (YYYY-MM-DD)</Text>
                  <TextInput
                    style={[styles.formInput, { fontFamily: 'monospace' }]}
                    placeholder="Contoh: 1995-08-17"
                    placeholderTextColor="#64748b"
                    value={editBirthDate}
                    onChangeText={setEditBirthDate}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Jenis Kelamin</Text>
                <View style={styles.rolePickerRow}>
                  {[
                    { key: 'laki_laki', label: 'Laki-laki' },
                    { key: 'perempuan', label: 'Perempuan' },
                  ].map((g) => (
                    <TouchableOpacity
                      key={g.key}
                      style={[styles.roleSelectBtn, editGender === g.key && styles.roleSelectBtnActive]}
                      onPress={() => setEditGender(g.key)}
                    >
                      <Text style={[styles.roleSelectText, editGender === g.key && styles.roleSelectTextActive]}>
                        {g.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Agama</Text>
                <View style={styles.chipRow}>
                  {['islam', 'kristen_protestan', 'katolik', 'hindu', 'buddha', 'lainnya'].map((rel) => (
                    <TouchableOpacity
                      key={rel}
                      style={[styles.smallChip, editReligion === rel && styles.smallChipActive]}
                      onPress={() => setEditReligion(rel)}
                    >
                      <Text style={[styles.smallChipText, editReligion === rel && styles.smallChipTextActive]}>
                        {rel.replace(/_/g, ' ').toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Status Pernikahan</Text>
                <View style={styles.chipRow}>
                  {[
                    { key: 'belum_menikah', label: 'Belum Menikah' },
                    { key: 'menikah', label: 'Menikah' },
                    { key: 'cerai_hidup', label: 'Cerai' },
                  ].map((m) => (
                    <TouchableOpacity
                      key={m.key}
                      style={[styles.smallChip, editMaritalStatus === m.key && styles.smallChipActive]}
                      onPress={() => setEditMaritalStatus(m.key)}
                    >
                      <Text style={[styles.smallChipText, editMaritalStatus === m.key && styles.smallChipTextActive]}>
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formRowTwo}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Golongan Darah</Text>
                  <View style={styles.chipRow}>
                    {['A', 'B', 'AB', 'O'].map((b) => (
                      <TouchableOpacity
                        key={b}
                        style={[styles.smallChip, editBloodType === b && styles.smallChipActive]}
                        onPress={() => setEditBloodType(b)}
                      >
                        <Text style={[styles.smallChipText, editBloodType === b && styles.smallChipTextActive]}>
                          {b}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Pendidikan Terakhir</Text>
                  <View style={styles.chipRow}>
                    {['SMA/SMK', 'D3', 'S1', 'S2'].map((ed) => (
                      <TouchableOpacity
                        key={ed}
                        style={[styles.smallChip, editLastEducation === ed && styles.smallChipActive]}
                        onPress={() => setEditLastEducation(ed)}
                      >
                        <Text style={[styles.smallChipText, editLastEducation === ed && styles.smallChipTextActive]}>
                          {ed}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Jurusan / Program Studi</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Contoh: Manajemen Bisnis"
                  placeholderTextColor="#64748b"
                  value={editMajor}
                  onChangeText={setEditMajor}
                />
              </View>

              {/* SECTION 3: ALAMAT & KONTAK DARURAT EDIT */}
              <View style={[styles.sectionHeaderRow, { marginTop: 12 }]}>
                <Ionicons name="home-outline" size={16} color="#f59e0b" />
                <Text style={[styles.sectionHeaderText, { color: '#f59e0b' }]}>3. ALAMAT & KONTAK DARURAT</Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Alamat Lengkap Sesuai e-KTP</Text>
                <TextInput
                  style={[styles.formInput, { minHeight: 60, textAlignVertical: 'top' }]}
                  multiline
                  placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota/Kab"
                  placeholderTextColor="#64748b"
                  value={editKtpAddress}
                  onChangeText={(val) => {
                    setEditKtpAddress(val);
                    if (!editDomicileAddress) setEditDomicileAddress(val);
                  }}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Alamat Domisili Tempat Tinggal Sekarang</Text>
                <TextInput
                  style={[styles.formInput, { minHeight: 60, textAlignVertical: 'top' }]}
                  multiline
                  placeholder="Alamat kost / rumah tinggal saat ini"
                  placeholderTextColor="#64748b"
                  value={editDomicileAddress}
                  onChangeText={setEditDomicileAddress}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Kode Pos</Text>
                <TextInput
                  style={[styles.formInput, { fontFamily: 'monospace', width: 140 }]}
                  placeholder="Contoh: 12340"
                  placeholderTextColor="#64748b"
                  maxLength={10}
                  value={editPostalCode}
                  onChangeText={setEditPostalCode}
                />
              </View>

              {/* Emergency Contact Sub-card */}
              <View style={styles.subCardBox}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <Ionicons name="medical-outline" size={14} color="#f43f5e" />
                  <Text style={{ color: '#f43f5e', fontSize: 11, fontWeight: '700' }}>
                    Kontak Darurat (Emergency Contact)
                  </Text>
                </View>

                <View style={styles.formGroup}>
                  <Text style={styles.formLabel}>Nama Kontak Darurat</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Nama Orang Tua / Pasangan"
                    placeholderTextColor="#64748b"
                    value={editEmergencyContactName}
                    onChangeText={setEditEmergencyContactName}
                  />
                </View>

                <View style={styles.formRowTwo}>
                  <View style={[styles.formGroup, { flex: 1 }]}>
                    <Text style={styles.formLabel}>No. Telp Darurat</Text>
                    <TextInput
                      style={[styles.formInput, { fontFamily: 'monospace' }]}
                      placeholder="08xxxxxxxxxx"
                      placeholderTextColor="#64748b"
                      keyboardType="phone-pad"
                      value={editEmergencyContactPhone}
                      onChangeText={setEditEmergencyContactPhone}
                    />
                  </View>
                  <View style={[styles.formGroup, { flex: 1 }]}>
                    <Text style={styles.formLabel}>Hubungan</Text>
                    <TextInput
                      style={styles.formInput}
                      placeholder="Orang Tua / Pasangan"
                      placeholderTextColor="#64748b"
                      value={editEmergencyContactRelation}
                      onChangeText={setEditEmergencyContactRelation}
                    />
                  </View>
                </View>
              </View>

              {/* SECTION 4: PAYROLL & BPJS */}
              <View style={[styles.sectionHeaderRow, { marginTop: 12 }]}>
                <Ionicons name="wallet-outline" size={16} color="#a855f7" />
                <Text style={[styles.sectionHeaderText, { color: '#a855f7' }]}>4. PAYROLL, BANK & BPJS</Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nama Bank</Text>
                <View style={styles.chipRow}>
                  {['BCA', 'Mandiri', 'BRI', 'BNI', 'BSI', 'CIMB'].map((bnk) => (
                    <TouchableOpacity
                      key={bnk}
                      style={[styles.smallChip, editBankName === bnk && styles.smallChipActive]}
                      onPress={() => setEditBankName(bnk)}
                    >
                      <Text style={[styles.smallChipText, editBankName === bnk && styles.smallChipTextActive]}>
                        {bnk}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.formRowTwo}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Nomor Rekening</Text>
                  <TextInput
                    style={[styles.formInput, { fontFamily: 'monospace' }]}
                    placeholder="Nomor Rekening Bank"
                    placeholderTextColor="#64748b"
                    keyboardType="numeric"
                    value={editBankAccountNumber}
                    onChangeText={setEditBankAccountNumber}
                  />
                </View>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>Atas Nama Rekening</Text>
                  <TextInput
                    style={styles.formInput}
                    placeholder="Sesuai buku tabungan"
                    placeholderTextColor="#64748b"
                    value={editBankAccountHolder}
                    onChangeText={setEditBankAccountHolder}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>Nomor NPWP</Text>
                <TextInput
                  style={[styles.formInput, { fontFamily: 'monospace' }]}
                  placeholder="Contoh: 01.234.567.8-901.000"
                  placeholderTextColor="#64748b"
                  value={editNpwp}
                  onChangeText={setEditNpwp}
                />
              </View>

              <View style={styles.formRowTwo}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>BPJS Ketenagakerjaan</Text>
                  <TextInput
                    style={[styles.formInput, { fontFamily: 'monospace' }]}
                    placeholder="No. KPJ"
                    placeholderTextColor="#64748b"
                    value={editBpjsKetenagakerjaan}
                    onChangeText={setEditBpjsKetenagakerjaan}
                  />
                </View>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.formLabel}>BPJS Kesehatan</Text>
                  <TextInput
                    style={[styles.formInput, { fontFamily: 'monospace' }]}
                    placeholder="No. Kartu BPJS"
                    placeholderTextColor="#64748b"
                    value={editBpjsKesehatan}
                    onChangeText={setEditBpjsKesehatan}
                  />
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

      {/* ==================== MODAL DETAIL DOSSIER KARYAWAN ==================== */}
      <Modal visible={showDetailModal && !!detailUser} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: '92%' }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={styles.avatarBox}>
                  <Text style={styles.avatarText}>
                    {(detailUser?.full_name || detailUser?.email || 'U').substring(0, 2).toUpperCase()}
                  </Text>
                </View>
                <View>
                  <Text style={styles.modalTitle}>{detailUser?.full_name || 'Detail Karyawan'}</Text>
                  <Text style={styles.modalSub}>{detailUser?.email}</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShowDetailModal(false)}>
                <Ionicons name="close" size={22} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Quick Communication Bar */}
              {detailUser?.phone ? (
                <View style={styles.detailActionBar}>
                  <TouchableOpacity
                    style={styles.detailWaBtn}
                    onPress={() => handleOpenWhatsApp(detailUser.phone, detailUser.full_name, detailUser.role, detailUser.email)}
                  >
                    <Ionicons name="logo-whatsapp" size={14} color="#25D366" />
                    <Text style={{ color: '#25D366', fontSize: 11, fontWeight: '700' }}>WhatsApp</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.detailVoipBtn}
                    onPress={() => handleInitiateVoipCall(detailUser.phone, detailUser.full_name)}
                  >
                    <Ionicons name="call" size={13} color="#38bdf8" />
                    <Text style={{ color: '#38bdf8', fontSize: 11, fontWeight: '700' }}>VoIP</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {/* Section 1: Identitas KTP */}
              <View style={styles.dossierSectionCard}>
                <View style={styles.dossierSectionTitleRow}>
                  <Ionicons name="card-outline" size={14} color="#38bdf8" />
                  <Text style={styles.dossierSectionTitle}>Identitas KTP & Profil</Text>
                </View>
                <View style={styles.dossierGrid}>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>NIK</Text>
                    <Text style={styles.dossierValue}>{detailUser?.nik || '-'}</Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>Tempat, Tgl Lahir</Text>
                    <Text style={styles.dossierValue}>
                      {(detailUser?.birth_place || '-') + (detailUser?.birth_date ? `, ${detailUser.birth_date}` : '')}
                    </Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>Jenis Kelamin</Text>
                    <Text style={styles.dossierValue}>
                      {detailUser?.gender === 'perempuan' ? 'Perempuan' : detailUser?.gender === 'laki_laki' ? 'Laki-laki' : '-'}
                    </Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>Agama</Text>
                    <Text style={styles.dossierValue}>{detailUser?.religion?.replace(/_/g, ' ') || '-'}</Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>Status Pernikahan</Text>
                    <Text style={styles.dossierValue}>{detailUser?.marital_status?.replace(/_/g, ' ') || '-'}</Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>Gol. Darah</Text>
                    <Text style={styles.dossierValue}>{detailUser?.blood_type || '-'}</Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>Pendidikan</Text>
                    <Text style={styles.dossierValue}>{detailUser?.last_education || '-'}</Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>Jurusan</Text>
                    <Text style={styles.dossierValue}>{detailUser?.major || '-'}</Text>
                  </View>
                </View>
              </View>

              {/* Section 2: Alamat & Kontak Darurat */}
              <View style={styles.dossierSectionCard}>
                <View style={styles.dossierSectionTitleRow}>
                  <Ionicons name="home-outline" size={14} color="#f59e0b" />
                  <Text style={styles.dossierSectionTitle}>Alamat & Kontak Darurat</Text>
                </View>
                <View style={{ marginBottom: 6 }}>
                  <Text style={styles.dossierLabel}>Alamat e-KTP</Text>
                  <Text style={styles.dossierValue}>{detailUser?.ktp_address || '-'}</Text>
                </View>
                <View style={{ marginBottom: 6 }}>
                  <Text style={styles.dossierLabel}>Alamat Domisili</Text>
                  <Text style={styles.dossierValue}>{detailUser?.domicile_address || 'Sama dengan KTP'}</Text>
                </View>
                {detailUser?.postal_code ? (
                  <View style={{ marginBottom: 6 }}>
                    <Text style={styles.dossierLabel}>Kode Pos</Text>
                    <Text style={styles.dossierValue}>{detailUser.postal_code}</Text>
                  </View>
                ) : null}
                <View style={styles.dossierGrid}>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>Kontak Darurat</Text>
                    <Text style={styles.dossierValue}>{detailUser?.emergency_contact_name || '-'}</Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>No. Darurat</Text>
                    <Text style={styles.dossierValue}>{detailUser?.emergency_contact_phone || '-'}</Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>Hubungan</Text>
                    <Text style={styles.dossierValue}>{detailUser?.emergency_contact_relation || '-'}</Text>
                  </View>
                </View>
              </View>

              {/* Section 3: Payroll, Bank & BPJS */}
              <View style={styles.dossierSectionCard}>
                <View style={styles.dossierSectionTitleRow}>
                  <Ionicons name="wallet-outline" size={14} color="#a855f7" />
                  <Text style={styles.dossierSectionTitle}>Payroll & Jaminan Sosial</Text>
                </View>
                <View style={styles.dossierGrid}>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>Bank</Text>
                    <Text style={styles.dossierValue}>{detailUser?.bank_name || '-'}</Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>No. Rekening</Text>
                    <Text style={styles.dossierValue}>{detailUser?.bank_account_number || '-'}</Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>Atas Nama</Text>
                    <Text style={styles.dossierValue}>{detailUser?.bank_account_holder || '-'}</Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>NPWP</Text>
                    <Text style={styles.dossierValue}>{detailUser?.npwp || '-'}</Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>BPJS Ketenagakerjaan</Text>
                    <Text style={styles.dossierValue}>{detailUser?.bpjs_ketenagakerjaan || '-'}</Text>
                  </View>
                  <View style={styles.dossierItem}>
                    <Text style={styles.dossierLabel}>BPJS Kesehatan</Text>
                    <Text style={styles.dossierValue}>{detailUser?.bpjs_kesehatan || '-'}</Text>
                  </View>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setShowDetailModal(false)}
              >
                <Text style={styles.cancelModalText}>Tutup</Text>
              </TouchableOpacity>
              {canEdit && (
                <TouchableOpacity
                  style={[styles.submitModalBtn, { backgroundColor: '#0284c7' }]}
                  onPress={() => {
                    setShowDetailModal(false);
                    handleOpenEdit(detailUser);
                  }}
                >
                  <Ionicons name="pencil" size={15} color="#fff" />
                  <Text style={styles.submitModalText}>Edit Karyawan</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* WhatsApp Template Editor Modal */}
      <WhatsAppTemplateModal
        visible={showWaTemplateModal}
        onClose={() => setShowWaTemplateModal(false)}
        templateKey="wa_template_user"
        title={currentUser.role === 'admin' ? 'Template WhatsApp Staf & Tim' : 'Pratinjau Template WhatsApp Staf & Tim'}
        readOnly={currentUser.role !== 'admin'}
        onTemplateSaved={setUserWaTemplate}
      />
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
  waTemplateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.4)',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  waTemplateBtnText: { color: '#25D366', fontSize: 11, fontWeight: '700' },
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

  phoneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(37, 211, 102, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.3)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  phoneChipText: {
    color: '#25D366',
    fontSize: 10,
    fontFamily: 'monospace',
    fontWeight: '600',
  },
  voipChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  voipChipText: {
    color: '#38bdf8',
    fontSize: 10,
    fontFamily: 'monospace',
    fontWeight: '600',
  },

  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  voipActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  voipActionText: { color: '#38bdf8', fontSize: 10, fontWeight: '700' },
  whatsappActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(37, 211, 102, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.3)',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  whatsappActionText: { color: '#25D366', fontSize: 10, fontWeight: '700' },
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
  detailActionBtn: {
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
  detailActionText: { color: '#38bdf8', fontSize: 10, fontWeight: '700' },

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
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  storeCheckboxItemActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
    borderColor: 'rgba(16, 185, 129, 0.45)',
  },
  storeCheckName: { color: '#f8fafc', fontSize: 11, fontWeight: '700' },
  storeCheckNameActive: { color: '#34d399', fontWeight: '800' },
  storeCheckCode: { color: '#38bdf8', fontSize: 9, fontFamily: 'monospace', fontWeight: '700' },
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

  // Form Section & Dossier Detail Styles
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
    marginTop: 6,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  sectionHeaderText: {
    color: '#10b981',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  formRowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  smallChip: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
  },
  smallChipActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: '#10b981',
  },
  smallChipText: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '600',
  },
  smallChipTextActive: {
    color: '#10b981',
    fontWeight: '800',
  },
  subCardBox: {
    backgroundColor: 'rgba(2, 6, 23, 0.6)',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 10,
  },
  detailActionBar: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  detailWaBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.4)',
    paddingVertical: 8,
    borderRadius: 8,
  },
  detailVoipBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    paddingVertical: 8,
    borderRadius: 8,
  },
  dossierSectionCard: {
    backgroundColor: 'rgba(2, 6, 23, 0.7)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 12,
    marginBottom: 12,
  },
  dossierSectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  dossierSectionTitle: {
    color: '#f1f5f9',
    fontSize: 12,
    fontWeight: '800',
  },
  dossierGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  dossierItem: {
    width: '47%',
    marginBottom: 8,
  },
  dossierLabel: {
    color: '#64748b',
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  dossierValue: {
    color: '#f8fafc',
    fontSize: 11,
    fontWeight: '600',
  },
});
