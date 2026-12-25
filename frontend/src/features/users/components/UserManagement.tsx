import React, { useState, useEffect, useCallback } from 'react';
import { 
  UserPlus, 
  Search, 
  Trash2, 
  Check, 
  X, 
  RefreshCw, 
  Loader2, 
  AlertCircle, 
  CheckCircle2,
  Mail,
  User,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  Copy,
  KeyRound,
  Pencil,
  Store,
  MapPin,
  Send,
  Shield,
  Key,
  Calendar,
  Phone,
  PhoneCall,
  FileText,
  CreditCard,
  GraduationCap,
  Home,
  HeartPulse,
  Building2,
  BadgeCheck,
  Info,
  Banknote
} from 'lucide-react';
import { supabase, createSalesOrAdminUser } from '../../../lib/supabase';
import { VoipCallModal, VoipCallTarget } from './VoipCallModal';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import { WhatsAppTemplateModal } from '../../whatsapp/components/WhatsAppTemplateModal';
import { 
  getWhatsAppTemplate, 
  sendWhatsAppWithTemplate, 
  formatWhatsAppNumber 
} from '../../whatsapp/services/whatsappTemplateService';

// Re-export for backward compatibility
export { formatWhatsAppNumber };

// WhatsApp Vector Icon
export const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = "w-4 h-4" }) => (
  <svg 
    viewBox="0 0 24 24" 
    width="16" 
    height="16" 
    stroke="currentColor" 
    fill="currentColor" 
    strokeWidth="0" 
    className={className}
  >
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
  </svg>
);

// Open WhatsApp chat directly from device
export const openWhatsAppChat = (phone?: string, name?: string) => {
  if (!phone || !phone.trim()) return;
  const formatted = formatWhatsAppNumber(phone);
  const text = encodeURIComponent(`Halo ${name || ''}, saya menghubungi Anda dari sistem Sales Tracking & Attendance.`);
  const url = `https://wa.me/${formatted}?text=${text}`;
  window.open(url, '_blank', 'noopener,noreferrer');
};

export interface UserItem {
  id: string;
  email: string;
  full_name: string;
  role: 'super_admin' | 'admin' | 'team_leader' | 'sales' | 'dc' | 'driver';
  is_active: boolean;
  phone?: string;
  leave_balance?: number;
  joined_at?: string;
  avatar_url?: string;
  created_at?: string;
  plain_password?: string;

  // Data Pribadi Lengkap Karyawan
  nik?: string;
  birth_place?: string;
  birth_date?: string;
  gender?: string;
  religion?: string;
  marital_status?: string;
  blood_type?: string;
  last_education?: string;
  major?: string;
  ktp_address?: string;
  domicile_address?: string;
  postal_code?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relation?: string;
  npwp?: string;
  bpjs_ketenagakerjaan?: string;
  bpjs_kesehatan?: string;
  bank_name?: string;
  bank_account_number?: string;
  bank_account_holder?: string;
  basic_salary?: number;
}

export interface StoreOption {
  id: string;
  store_code: string;
  store_name: string;
  address: string;
  channel_id?: string;
  retail_channels?: {
    channel_name: string;
  } | null;
}

interface CreatedCredentialInfo {
  fullName: string;
  email: string;
  password: string;
  role: string;
}

export const UserManagement: React.FC = () => {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [channels, setChannels] = useState<Array<{ id: string; channel_code: string; channel_name: string }>>([]);
  const [selectedChannelFilter, setSelectedChannelFilter] = useState('ALL');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState('ALL');
  const [userAssignments, setUserAssignments] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Search within store lists in modals
  const [storeFilterAdd, setStoreFilterAdd] = useState('');
  const [storeFilterEdit, setStoreFilterEdit] = useState('');

  // Modal Tambah State
  const [showModal, setShowModal] = useState(false);
  const [addModalTab, setAddModalTab] = useState<'account' | 'identity' | 'address' | 'payroll'>('account');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'super_admin' | 'admin' | 'team_leader' | 'sales' | 'dc' | 'driver'>('sales');
  const [password, setPassword] = useState('Sales12345!');
  const [confirmPassword, setConfirmPassword] = useState('Sales12345!');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedStoreIds, setSelectedStoreIds] = useState<string[]>([]);
  
  // Data Pribadi Tambah
  const [nik, setNik] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<string>('laki_laki');
  const [religion, setReligion] = useState<string>('islam');
  const [maritalStatus, setMaritalStatus] = useState<string>('belum_menikah');
  const [bloodType, setBloodType] = useState<string>('');
  const [lastEducation, setLastEducation] = useState<string>('SMA/SMK');
  const [major, setMajor] = useState('');
  const [ktpAddress, setKtpAddress] = useState('');
  const [domicileSameAsKtp, setDomicileSameAsKtp] = useState(true);
  const [domicileAddress, setDomicileAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [emergencyContactRelation, setEmergencyContactRelation] = useState('Orang Tua');
  const [npwp, setNpwp] = useState('');
  const [bpjsKetenagakerjaan, setBpjsKetenagakerjaan] = useState('');
  const [bpjsKesehatan, setBpjsKesehatan] = useState('');
  const [bankName, setBankName] = useState('BCA');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankAccountHolder, setBankAccountHolder] = useState('');
  const [basicSalary, setBasicSalary] = useState<number | string>('');

  // Modal Edit State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editModalTab, setEditModalTab] = useState<'account' | 'identity' | 'address' | 'payroll'>('account');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<'super_admin' | 'admin' | 'team_leader' | 'sales' | 'dc' | 'driver'>('sales');
  const [editIsActive, setEditIsActive] = useState<boolean>(true);
  const [editLeaveBalance, setEditLeaveBalance] = useState<number>(12);
  const [editJoinedAt, setEditJoinedAt] = useState<string>('');
  const [editSelectedStoreIds, setEditSelectedStoreIds] = useState<string[]>([]);
  const [editPlainPassword, setEditPlainPassword] = useState('');
  const [showPlainPassword, setShowPlainPassword] = useState(false);
  const [editNewPassword, setEditNewPassword] = useState('');
  const [showEditNewPassword, setShowEditNewPassword] = useState(false);
  const [enableChangePassword, setEnableChangePassword] = useState(false);

  // Data Pribadi Edit
  const [editNik, setEditNik] = useState('');
  const [editBirthPlace, setEditBirthPlace] = useState('');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editGender, setEditGender] = useState<string>('laki_laki');
  const [editReligion, setEditReligion] = useState<string>('islam');
  const [editMaritalStatus, setEditMaritalStatus] = useState<string>('belum_menikah');
  const [editBloodType, setEditBloodType] = useState<string>('');
  const [editLastEducation, setEditLastEducation] = useState<string>('SMA/SMK');
  const [editMajor, setEditMajor] = useState('');
  const [editKtpAddress, setEditKtpAddress] = useState('');
  const [editDomicileSameAsKtp, setEditDomicileSameAsKtp] = useState(true);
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
  const [editBasicSalary, setEditBasicSalary] = useState<number | string>('');

  // Modal Detail Karyawan State
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailUser, setDetailUser] = useState<UserItem | null>(null);
  const [detailActiveTab, setDetailActiveTab] = useState<'summary' | 'identity' | 'address' | 'payroll'>('summary');

  // Leave Renewal State
  const [isRenewingLeave, setIsRenewingLeave] = useState<boolean>(false);

  // Reset Password State
  const [resettingEmail, setResettingEmail] = useState<string | null>(null);

  // Feedback & Copy State
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [createdCredential, setCreatedCredential] = useState<CreatedCredentialInfo | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  // Current Authenticated User & WhatsApp Template State
  const { user: currentUser } = useAuthStore();
  const { hasOperationAccess } = useRbacStore();
  const canEditWaTemplate = currentUser?.role === 'super_admin' || currentUser?.role === 'admin' || hasOperationAccess(currentUser?.role, 'wa_templates', 'edit');

  const [showWaTemplateModal, setShowWaTemplateModal] = useState(false);
  const [userWaTemplate, setUserWaTemplate] = useState('');

  // VoIP Calling State (Server: monicall.tpfx.co.id)
  const [voipModalOpen, setVoipModalOpen] = useState(false);
  const [voipTarget, setVoipTarget] = useState<VoipCallTarget | null>(null);
  const VOIP_SERVER_IP = 'monicall.tpfx.co.id';

  const handleInitiateVoipCall = (user: UserItem) => {
    if (!user.phone) {
      setErrorMessage(`Pengguna "${user.full_name}" belum memiliki nomor telepon/ekstensi untuk panggilan VoIP. Silakan klik tombol Edit untuk menambahkan nomor.`);
      return;
    }
    setVoipTarget({
      id: user.id,
      fullName: user.full_name,
      phone: user.phone,
      role: user.role,
      avatarUrl: user.avatar_url,
      email: user.email,
    });
    setVoipModalOpen(true);
  };

  // Fetch users, stores, and assignments from Supabase
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

      // 1. Fetch profiles
      const { data: profilesData, error: profError } = await supabase
        .from('profiles')
        .select('*')
        .is('deleted_at', null)
        .order('created_at', { ascending: false });

      if (profError) throw profError;
      if (profilesData) setUsers(profilesData as UserItem[]);

      // 2. Fetch active retail channels
      const { data: channelData } = await supabase
        .from('retail_channels')
        .select('id, channel_code, channel_name')
        .eq('is_active', true)
        .order('channel_name');
      if (channelData) setChannels(channelData);

      // 3. Fetch active stores with retail channel
      const { data: storesData, error: storeError } = await supabase
        .from('stores')
        .select('id, store_code, store_name, address, channel_id, retail_channels(channel_name)')
        .eq('is_active', true)
        .order('store_code', { ascending: true });

      if (storeError) throw storeError;
      if (storesData) setStores(storesData as unknown as StoreOption[]);

      // 4. Fetch user_store_assignments
      const { data: assignData, error: assignError } = await supabase
        .from('user_store_assignments')
        .select('user_id, store_id')
        .eq('is_active', true);

      if (assignError) throw assignError;

      const mapping: Record<string, string[]> = {};
      if (assignData) {
        assignData.forEach((row: { user_id: string; store_id: string }) => {
          if (!mapping[row.user_id]) {
            mapping[row.user_id] = [];
          }
          mapping[row.user_id].push(row.store_id);
        });
      }
      setUserAssignments(mapping);
    } catch (err: any) {
      console.error('Error fetching data from Supabase:', err);
      setErrorMessage('Gagal memuat data dari database Supabase: ' + (err.message || 'Koneksi terputus'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    getWhatsAppTemplate('wa_template_user').then(setUserWaTemplate);
  }, [fetchData]);

  // Open Direct WhatsApp Chat to User with Dynamic Custom Template
  const handleOpenUserWhatsApp = (targetUser: UserItem) => {
    if (!targetUser.phone) {
      setErrorMessage(`Staf "${targetUser.full_name}" belum memiliki nomor WhatsApp terdaftar.`);
      return;
    }
    sendWhatsAppWithTemplate(targetUser.phone, userWaTemplate, {
      user_name: targetUser.full_name,
      nama_user: targetUser.full_name,
      sender_name: currentUser?.full_name || 'Admin',
      nama_pengirim: currentUser?.full_name || 'Admin',
      sender_role: currentUser?.role === 'super_admin' ? 'Super Admin' : currentUser?.role === 'admin' ? 'Administrator' : currentUser?.role === 'team_leader' ? 'Team Leader' : 'Staf Sales',
      role: targetUser.role === 'super_admin' ? 'Super Admin' : targetUser.role === 'admin' ? 'Administrator' : targetUser.role === 'team_leader' ? 'Team Leader' : 'Staf Sales',
      email: targetUser.email || '',
      phone: targetUser.phone || '',
      no_telp: targetUser.phone || '',
    });
  };

  // Generate a random strong password for convenience
  const handleGenerateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let rand = '';
    for (let i = 0; i < 6; i++) {
      rand += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const newPwd = `Sales#${rand}!`;
    setPassword(newPwd);
    setConfirmPassword(newPwd);
    setShowPassword(true);
  };

  // Toggle store selection in Add Modal
  const toggleStoreSelection = (storeId: string) => {
    setSelectedStoreIds(prev => 
      prev.includes(storeId) ? prev.filter(id => id !== storeId) : [...prev, storeId]
    );
  };

  // Toggle store selection in Edit Modal
  const toggleEditStoreSelection = (storeId: string) => {
    setEditSelectedStoreIds(prev => 
      prev.includes(storeId) ? prev.filter(id => id !== storeId) : [...prev, storeId]
    );
  };

  // Create new user in Supabase Auth, profiles & user_store_assignments
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;

    if (!password || password.length < 6) {
      setErrorMessage('Kata sandi minimal harus 6 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      const cleanEmail = email.trim().toLowerCase();
      const cleanFullName = fullName.trim();

      const existing = users.find(u => u.email.toLowerCase() === cleanEmail);
      if (existing) {
        setErrorMessage('Alamat email ini sudah terdaftar.');
        setSubmitting(false);
        return;
      }

      // 1. Create user in Supabase Auth & public.profiles
      const result = await createSalesOrAdminUser({
        email: cleanEmail,
        password: password,
        fullName: cleanFullName,
        role: role,
      });

      // 1b. Update phone/WhatsApp & comprehensive personal information
      if (result.user?.id) {
        const finalDomicile = domicileSameAsKtp ? ktpAddress.trim() : domicileAddress.trim();
        await supabase
          .from('profiles')
          .update({
            phone: phone.trim() || null,
            nik: nik.trim() || null,
            birth_place: birthPlace.trim() || null,
            birth_date: birthDate || null,
            gender: gender || null,
            religion: religion || null,
            marital_status: maritalStatus || null,
            blood_type: bloodType || null,
            last_education: lastEducation || null,
            major: major.trim() || null,
            ktp_address: ktpAddress.trim() || null,
            domicile_address: finalDomicile || null,
            postal_code: postalCode.trim() || null,
            emergency_contact_name: emergencyContactName.trim() || null,
            emergency_contact_phone: emergencyContactPhone.trim() || null,
            emergency_contact_relation: emergencyContactRelation.trim() || null,
            npwp: npwp.trim() || null,
            bpjs_ketenagakerjaan: bpjsKetenagakerjaan.trim() || null,
            bpjs_kesehatan: bpjsKesehatan.trim() || null,
            bank_name: bankName.trim() || null,
            bank_account_number: bankAccountNumber.trim() || null,
            bank_account_holder: bankAccountHolder.trim() || null,
            basic_salary: Number(basicSalary) || 0,
            plain_password: password.trim(),
          })
          .eq('id', result.user.id);
      }

      // 2. Save store assignments if any (Multiple sales can be assigned to the same store!)
      if (result.user?.id && selectedStoreIds.length > 0) {
        const assignmentsToInsert = selectedStoreIds.map(storeId => ({
          user_id: result.user.id,
          store_id: storeId,
          is_active: true,
        }));
        await supabase.from('user_store_assignments').upsert(assignmentsToInsert);
      }

      // 3. Save credential info to display to admin
      setCreatedCredential({
        fullName: cleanFullName,
        email: cleanEmail,
        password: password,
        role: role,
      });

      setSuccessMessage(`Berhasil mendaftarkan akun ${role === 'admin' ? 'Administrator' : 'Sales'}: ${cleanFullName}`);
      
      // Reset form fields
      setFullName('');
      setEmail('');
      setPhone('');
      setRole('sales');
      setPassword('Sales12345!');
      setConfirmPassword('Sales12345!');
      setSelectedStoreIds([]);
      setStoreFilterAdd('');
      setAddModalTab('account');
      setNik('');
      setBirthPlace('');
      setBirthDate('');
      setGender('laki_laki');
      setReligion('islam');
      setMaritalStatus('belum_menikah');
      setBloodType('');
      setLastEducation('SMA/SMK');
      setMajor('');
      setKtpAddress('');
      setDomicileSameAsKtp(true);
      setDomicileAddress('');
      setPostalCode('');
      setEmergencyContactName('');
      setEmergencyContactPhone('');
      setEmergencyContactRelation('Orang Tua');
      setNpwp('');
      setBpjsKetenagakerjaan('');
      setBpjsKesehatan('');
      setBankName('BCA');
      setBankAccountNumber('');
      setBankAccountHolder('');
      setShowModal(false);

      await fetchData();
    } catch (err: any) {
      console.error('Error creating user in Supabase:', err);
      setErrorMessage(err.message || 'Gagal menyimpan akun ke Supabase');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Edit Modal with user data
  const handleOpenEditModal = (user: UserItem) => {
    setEditingUserId(user.id);
    setEditFullName(user.full_name);
    setEditEmail(user.email);
    setEditPhone(user.phone || '');
    setEditRole(user.role);
    setEditIsActive(user.is_active);
    setEditLeaveBalance(user.leave_balance ?? 12);
    setEditJoinedAt(user.joined_at ? user.joined_at.split('T')[0] : '');
    setEditSelectedStoreIds(userAssignments[user.id] || []);
    setEditPlainPassword(user.plain_password || 'Sales12345!');
    setShowPlainPassword(false);
    setEditNewPassword('');
    setEnableChangePassword(false);
    setStoreFilterEdit('');
    setEditModalTab('account');

    // Data Pribadi Edit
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
    setEditDomicileSameAsKtp(user.ktp_address === user.domicile_address && !!user.ktp_address);
    setEditDomicileAddress(user.domicile_address || '');
    setEditPostalCode(user.postal_code || '');
    setEditEmergencyContactName(user.emergency_contact_name || '');
    setEditEmergencyContactPhone(user.emergency_contact_phone || '');
    setEditEmergencyContactRelation(user.emergency_contact_relation || 'Orang Tua');
    setEditNpwp(user.npwp || '');
    setEditBpjsKetenagakerjaan(user.bpjs_ketenagakerjaan || '');
    setEditBpjsKesehatan(user.bpjs_kesehatan || '');
    setEditBankName(user.bank_name || 'BCA');
    setEditBankAccountNumber(user.bank_account_number || '');
    setEditBankAccountHolder(user.bank_account_holder || user.full_name);
    setEditBasicSalary(user.basic_salary ?? '');

    setErrorMessage(null);
    setShowEditModal(true);
  };

  // Open Detail Dossier Modal
  const handleOpenDetailModal = (user: UserItem) => {
    setDetailUser(user);
    setDetailActiveTab('summary');
    setShowDetailModal(true);
  };

  // Save changes from Edit Modal
  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUserId || !editFullName.trim() || !editEmail.trim()) return;

    try {
      setSubmitting(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      const cleanEmail = editEmail.trim().toLowerCase();
      const cleanFullName = editFullName.trim();
      const finalEditDomicile = editDomicileSameAsKtp ? editKtpAddress.trim() : editDomicileAddress.trim();

      // 1. Update public.profiles
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          full_name: cleanFullName,
          email: cleanEmail,
          phone: editPhone.trim() || null,
          role: editRole,
          is_active: editIsActive,
          leave_balance: editLeaveBalance,
          joined_at: editJoinedAt || null,
          updated_at: new Date().toISOString(),
          nik: editNik.trim() || null,
          birth_place: editBirthPlace.trim() || null,
          birth_date: editBirthDate || null,
          gender: editGender || null,
          religion: editReligion || null,
          marital_status: editMaritalStatus || null,
          blood_type: editBloodType || null,
          last_education: editLastEducation || null,
          major: editMajor.trim() || null,
          ktp_address: editKtpAddress.trim() || null,
          domicile_address: finalEditDomicile || null,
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
          basic_salary: Number(editBasicSalary) || 0,
          ...((currentUser?.role === 'super_admin' || (currentUser?.role === 'admin' && editRole !== 'super_admin')) && editPlainPassword.trim() ? { plain_password: editPlainPassword.trim() } : {}),
        })
        .eq('id', editingUserId);

      if (profileError) throw profileError;

      // 2. Sync user_store_assignments (Delete old then insert new)
      await supabase
        .from('user_store_assignments')
        .delete()
        .eq('user_id', editingUserId);

      if (editSelectedStoreIds.length > 0) {
        const assignmentsToInsert = editSelectedStoreIds.map(storeId => ({
          user_id: editingUserId,
          store_id: storeId,
          is_active: true,
        }));
        const { error: assignError } = await supabase
          .from('user_store_assignments')
          .insert(assignmentsToInsert);

        if (assignError) {
          console.warn('Error updating store assignments:', assignError);
        }
      }

      setSuccessMessage(`Data staf ${cleanFullName} berhasil diperbarui.`);
      setShowEditModal(false);
      setEditingUserId(null);

      await fetchData();
    } catch (err: any) {
      console.error('Error updating user:', err);
      setErrorMessage(err.message || 'Gagal memperbarui data pengguna');
    } finally {
      setSubmitting(false);
    }
  };

  // Trigger Annual Leave Renewal manually
  const handleTriggerAnnualLeaveRenewal = async () => {
    if (!window.confirm('Jalankan pembaruan kuota cuti tahunan sekarang? Sistem akan mereset kuota cuti menjadi 12 hari untuk seluruh karyawan yang telah bekerja minimal 1 tahun (Scheduler otomatis berjalan tiap 31 Des jam 23:59:59).')) {
      return;
    }
    try {
      setIsRenewingLeave(true);
      const { data, error } = await supabase.rpc('renew_annual_leave_balance');
      if (error) throw error;
      const count = data && data[0] ? data[0].affected_count : 0;
      setSuccessMessage(`Pembaruan kuota cuti tahunan berhasil diterapkan untuk ${count} karyawan dengan masa kerja ≥ 1 tahun.`);
      await fetchData();
    } catch (err: any) {
      console.error('Renew error:', err);
      setErrorMessage('Gagal memperbarui kuota cuti: ' + (err.message || ''));
    } finally {
      setIsRenewingLeave(false);
    }
  };

  // Send Password Reset Email via Supabase Auth
  const handleSendResetPassword = async (targetEmail: string, targetName: string) => {
    if (!window.confirm(`Kirimkan tautan reset kata sandi ke alamat email "${targetEmail}" milik ${targetName}?`)) {
      return;
    }

    try {
      setResettingEmail(targetEmail);
      setErrorMessage(null);
      setSuccessMessage(null);

      const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) throw error;

      setSuccessMessage(`Tautan reset kata sandi berhasil dikirim ke email: ${targetEmail}. Staf dapat membuka email tersebut untuk mengatur ulang kata sandinya.`);
    } catch (err: any) {
      console.error('Reset password error:', err);
      setErrorMessage('Gagal mengirim email reset kata sandi: ' + (err.message || 'Terjadi kesalahan'));
    } finally {
      setResettingEmail(null);
    }
  };

  const handleCopyCredentials = () => {
    if (!createdCredential) return;
    const textToCopy = `Kredensial Login Sales Tracking System:\nNama: ${createdCredential.fullName}\nEmail: ${createdCredential.email}\nKata Sandi: ${createdCredential.password}\nHak Akses: ${createdCredential.role.toUpperCase()}`;
    navigator.clipboard.writeText(textToCopy);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2500);
  };

  // Toggle user active status in Supabase profiles
  const toggleUserStatus = async (user: UserItem) => {
    try {
      const updatedStatus = !user.is_active;
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, is_active: updatedStatus } : u));

      const { error } = await supabase
        .from('profiles')
        .update({ is_active: updatedStatus, updated_at: new Date().toISOString() })
        .eq('id', user.id);

      if (error) throw error;
    } catch (err: any) {
      console.error('Failed to update user status:', err);
      setErrorMessage('Gagal mengubah status akun: ' + (err.message || 'Terjadi kesalahan'));
      fetchData();
    }
  };

  // Delete user from Supabase profiles and block auth login
  const handleDeleteUser = async (id: string, name: string) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus akun "${name}" secara permanen? Akun ini akan dinonaktifkan dan diblokir dari login.`)) {
      return;
    }

    try {
      setUsers(prev => prev.filter(u => u.id !== id));

      // Call security definer RPC to deactivate profile, ban in auth.users, and wipe tokens
      const { error: rpcErr } = await supabase.rpc('admin_delete_user', { target_user_id: id });
      if (rpcErr) {
        // Fallback update
        await supabase
          .from('profiles')
          .update({ is_active: false, deleted_at: new Date().toISOString() })
          .eq('id', id);
      }

      setSuccessMessage(`Akun "${name}" berhasil dihapus dan diblokir dari login.`);
    } catch (err: any) {
      console.error('Failed to delete profile:', err);
      setErrorMessage('Gagal menghapus akun: ' + (err.message || 'Terjadi kesalahan'));
      fetchData();
    }
  };

  const getUserChannels = (userId: string): string[] => {
    const assignedStoreIds = userAssignments[userId] || [];
    const chIds = new Set<string>();
    assignedStoreIds.forEach(stId => {
      const store = stores.find(s => s.id === stId);
      if (store?.channel_id) chIds.add(store.channel_id);
    });
    return Array.from(chIds);
  };

  const filteredUsers = users.filter(u => {
    const matchesSearch = 
      u.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.role.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (!matchesSearch) return false;
    if (selectedRoleFilter !== 'ALL' && u.role !== selectedRoleFilter) return false;
    if (selectedChannelFilter === 'ALL') return true;
    const userChs = getUserChannels(u.id);
    return userChs.includes(selectedChannelFilter);
  });

  // Store filtering for modals
  const filteredStoresForAdd = stores.filter(st =>
    st.store_name.toLowerCase().includes(storeFilterAdd.toLowerCase()) ||
    st.store_code.toLowerCase().includes(storeFilterAdd.toLowerCase()) ||
    st.address.toLowerCase().includes(storeFilterAdd.toLowerCase())
  );

  const filteredStoresForEdit = stores.filter(st =>
    st.store_name.toLowerCase().includes(storeFilterEdit.toLowerCase()) ||
    st.store_code.toLowerCase().includes(storeFilterEdit.toLowerCase()) ||
    st.address.toLowerCase().includes(storeFilterEdit.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Manajemen User</h2>
          <p className="text-xs text-slate-400 mt-1">
            Kelola hak akses pengguna, penetapan password awal, plotting toko penempatan aktif (bisa multi-sales per toko), dan fitur kirim link reset password.
          </p>
        </div>
        <div className="flex items-center space-x-2 shrink-0">
          <button
            onClick={handleTriggerAnnualLeaveRenewal}
            disabled={isRenewingLeave}
            className="px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer disabled:opacity-50"
            title="Pembaruan kuota cuti tahunan (Reset 12 hari untuk karyawan dengan masa kerja ≥ 1 tahun). Scheduler otomatis berjalan tiap 31 Des 23:59:59."
          >
            <RefreshCw className={`w-3.5 h-3.5 text-teal-400 ${isRenewingLeave ? 'animate-spin' : ''}`} />
            <span>{isRenewingLeave ? 'Memperbarui...' : 'Pembaruan Cuti Tahunan'}</span>
          </button>
          <button
            onClick={() => fetchData()}
            disabled={loading}
            title="Muat ulang data dari database"
            className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setShowWaTemplateModal(true)}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-emerald-500/50 text-emerald-400 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer shadow-xs"
            title="Kustomisasi template pesan WhatsApp staf dan pengguna"
          >
            <WhatsAppIcon className="w-3.5 h-3.5" />
            <span>Template WhatsApp</span>
          </button>
          <button 
            onClick={() => {
              setErrorMessage(null);
              setSelectedStoreIds([]);
              setStoreFilterAdd('');
              setShowModal(true);
            }}
            className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/20 transition-all flex items-center space-x-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Tambah User Baru</span>
          </button>
        </div>
      </div>

      {/* Alert Banners */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-rose-300 text-xs animate-fade-in">
          <div className="flex items-center space-x-2.5">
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
          <div className="flex items-center space-x-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="text-emerald-400 hover:text-emerald-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pop-up Card of Newly Created Credentials */}
      {createdCredential && (
        <div className="p-4 rounded-2xl bg-emerald-950/40 border border-emerald-500/50 shadow-xl space-y-3 animate-fade-in">
          <div className="flex items-center justify-between border-b border-emerald-800/40 pb-2.5">
            <div className="flex items-center space-x-2">
              <KeyRound className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Kredensial Akun Berhasil Dibuat
              </h3>
            </div>
            <button 
              onClick={() => setCreatedCredential(null)}
              className="text-slate-400 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-[11px] text-slate-300">
            Akun telah berhasil didaftarkan di Supabase Auth & Database. Berikan kredensial login berikut kepada staf yang bersangkutan:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-slate-900/80 p-3 rounded-xl border border-slate-800 font-mono text-xs">
            <div>
              <span className="text-[10px] text-slate-500 block uppercase">Nama Staf</span>
              <span className="text-slate-200 font-semibold">{createdCredential.fullName}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block uppercase">Alamat Email</span>
              <span className="text-emerald-400">{createdCredential.email}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block uppercase">Kata Sandi Login</span>
              <span className="text-amber-300 font-bold bg-slate-800 px-1.5 py-0.5 rounded">
                {createdCredential.password}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-end space-x-2 pt-1">
            <button
              onClick={handleCopyCredentials}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-medium flex items-center space-x-1.5 transition-all cursor-pointer shadow-md"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{isCopied ? 'Tersalin ke Clipboard!' : 'Salin Kredensial Lengkap'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="glass-panel p-4 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input 
            type="text" 
            placeholder="Cari berdasarkan nama, email, atau role..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedRoleFilter}
            onChange={(e) => setSelectedRoleFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="ALL">Semua Role</option>
            <option value="super_admin">Super Admin</option>
            <option value="admin">Administrator</option>
            <option value="team_leader">Team Leader</option>
            <option value="sales">Sales</option>
            <option value="dc">DC (Gudang)</option>
            <option value="driver">Driver</option>
          </select>

          <select
            value={selectedChannelFilter}
            onChange={(e) => setSelectedChannelFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            <option value="ALL">Semua Channel Retail</option>
            {channels.map(ch => (
              <option key={ch.id} value={ch.id}>{ch.channel_name}</option>
            ))}
          </select>

          <div className="flex items-center space-x-1.5 text-xs text-slate-400 font-mono shrink-0">
            <span>Total: <strong className="text-emerald-400">{filteredUsers.length}</strong> / {users.length}</span>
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
              {users.length}
            </span>
          </button>
          {channels.map((ch) => {
            const count = users.filter(u => getUserChannels(u.id).includes(ch.id)).length;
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

      {/* Users Table with Reset Password Button */}
      <div className="glass-panel rounded-2xl border border-slate-800/80 overflow-hidden">
        {loading && users.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center space-y-3 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
            <p className="text-xs font-mono">Mengambil data pengguna dan penempatan dari database Supabase...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            Tidak ada akun pengguna yang cocok dengan kriteria pencarian.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900/60 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
              <tr>
                <th className="py-3 px-5">Pengguna</th>
                <th className="py-3 px-5">Email & Kontak WA</th>
                <th className="py-3 px-5">Role</th>
                <th className="py-3 px-4 text-center">Sisa Cuti</th>
                <th className="py-3 px-5">Penempatan Toko (Assignee)</th>
                <th className="py-3 px-5 text-center">Status Akun</th>
                <th className="py-3 px-5 text-right">Aksi & Kontak WA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {filteredUsers.map((u) => {
                const assignedStoreIds = userAssignments[u.id] || [];
                const assignedStoresList = stores.filter(s => assignedStoreIds.includes(s.id));
                const isResettingThis = resettingEmail === u.email;

                return (
                  <tr key={u.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-5 flex items-center space-x-3">
                      <img 
                        src={u.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.id}`} 
                        alt="Avatar" 
                        className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 object-cover cursor-pointer hover:ring-2 hover:ring-emerald-500/50 transition-all" 
                        onClick={() => handleOpenDetailModal(u)}
                        title="Klik untuk melihat berkas & profil lengkap"
                      />
                      <div className="cursor-pointer" onClick={() => handleOpenDetailModal(u)} title="Klik untuk melihat berkas & profil lengkap">
                        <span className="font-medium text-white block hover:text-emerald-400 transition-colors">{u.full_name}</span>
                        <div className="flex items-center space-x-2">
                          <span className="text-[10px] text-slate-500 font-mono">UID: {u.id.substring(0, 8)}...</span>
                          {u.nik && (
                            <span className="text-[10px] text-emerald-400/80 font-mono">NIK: {u.nik}</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="text-slate-400 font-mono text-[11px] block">{u.email}</span>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        {u.phone ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenUserWhatsApp(u)}
                              className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 hover:text-emerald-300 font-mono text-[10px] transition-all cursor-pointer shadow-xs group"
                              title={`Buka chat WhatsApp ke ${u.full_name} (${u.phone})`}
                            >
                              <WhatsAppIcon className="w-3 h-3 text-emerald-400 group-hover:scale-110 transition-transform" />
                              <span>{u.phone}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleInitiateVoipCall(u)}
                              className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-400 hover:text-sky-300 font-mono text-[10px] transition-all cursor-pointer shadow-xs group"
                              title={`Panggil Telepon VoIP via Server ${VOIP_SERVER_IP} (${u.phone})`}
                            >
                              <PhoneCall className="w-3 h-3 text-sky-400 group-hover:scale-110 transition-transform" />
                              <span>VoIP</span>
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(u)}
                            className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded text-[10px] text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
                            title="Nomor WhatsApp/VoIP belum terdaftar. Klik untuk menambahkan"
                          >
                            <Phone className="w-3 h-3 opacity-40 text-slate-500" />
                            <span className="italic">+ Kontak</span>
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase font-mono tracking-wider ${
                        u.role === 'super_admin'
                          ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/40'
                          : u.role === 'admin' 
                          ? 'bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/40' 
                          : u.role === 'team_leader'
                          ? 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/40'
                          : u.role === 'dc'
                          ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40'
                          : u.role === 'driver'
                          ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/40'
                          : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                      }`}>
                        {u.role === 'super_admin' ? 'SUPER ADMIN' : u.role === 'team_leader' ? 'TEAM LEADER' : u.role === 'dc' ? 'DC' : u.role === 'driver' ? 'DRIVER' : u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold font-mono bg-teal-500/15 text-teal-300 border border-teal-500/30">
                        <Calendar className="w-3 h-3 text-teal-400" />
                        <span>{u.leave_balance ?? 12} Hari</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      {assignedStoresList.length === 0 ? (
                        <span className="store-unassigned-badge inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-medium italic">
                          Belum Ditempatkan
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5 max-w-xs">
                          {assignedStoresList.map(st => (
                            <span 
                              key={st.id}
                              className="store-placement-badge px-2 py-0.5 rounded-lg text-[10.5px] font-semibold flex items-center space-x-1.5 shadow-xs transition-colors"
                              title={`${st.store_name} (${st.address})`}
                            >
                              <Store className="w-3 h-3 shrink-0 store-icon" />
                              <span className="truncate max-w-[150px] store-name">
                                {st.retail_channels?.channel_name && (
                                  <span className="text-[9px] font-bold text-teal-300 mr-1 uppercase">
                                    [{st.retail_channels.channel_name}]
                                  </span>
                                )}
                                {st.store_name}
                              </span>
                            </span>
                          ))}
                          {assignedStoresList.length > 1 && (
                            <span className="store-roving-badge px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold tracking-tight">
                              {assignedStoresList.length} Toko (Roving)
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-center">
                      <button 
                        onClick={() => toggleUserStatus(u)}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium border transition-colors cursor-pointer ${
                          u.is_active 
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20' 
                            : 'bg-rose-500/10 text-rose-400 border-rose-500/30 hover:bg-rose-500/20'
                        }`}
                      >
                        {u.is_active ? 'Aktif' : 'Non-Aktif'}
                      </button>
                    </td>
                    <td className="py-3.5 px-5 text-right space-x-1.5">
                      {/* Quick VoIP Call (Server 147.139.176.214) */}
                      {u.phone ? (
                        <button
                          type="button"
                          onClick={() => handleInitiateVoipCall(u)}
                          className="p-1.5 text-sky-400 hover:text-sky-300 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 rounded-lg transition-colors cursor-pointer inline-flex items-center shadow-xs"
                          title={`Panggil Telepon VoIP via Server ${VOIP_SERVER_IP}: ${u.full_name} (${u.phone})`}
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(u)}
                          className="p-1.5 text-slate-600 hover:text-slate-400 bg-slate-900 border border-slate-800 rounded-lg transition-colors cursor-pointer inline-flex items-center"
                          title="Nomor telepon/ekstensi VoIP belum diisi. Klik untuk menambahkan"
                        >
                          <PhoneCall className="w-3.5 h-3.5 opacity-40" />
                        </button>
                      )}

                      {/* Quick WhatsApp Direct Chat */}
                      {u.phone ? (
                        <button
                          type="button"
                          onClick={() => handleOpenUserWhatsApp(u)}
                          className="p-1.5 text-emerald-400 hover:text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 rounded-lg transition-colors cursor-pointer inline-flex items-center shadow-xs"
                          title={`Chat WhatsApp langsung: ${u.full_name} (${u.phone})`}
                        >
                          <WhatsAppIcon className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(u)}
                          className="p-1.5 text-slate-600 hover:text-slate-400 bg-slate-900 border border-slate-800 rounded-lg transition-colors cursor-pointer inline-flex items-center"
                          title="Nomor WhatsApp belum terdaftar. Klik untuk menambahkan"
                        >
                          <WhatsAppIcon className="w-3.5 h-3.5 opacity-40" />
                        </button>
                      )}

                      {/* Button Kirim Reset Password */}
                      <button
                        onClick={() => handleSendResetPassword(u.email, u.full_name)}
                        disabled={isResettingThis}
                        className="btn-reset-pwd px-2.5 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-800 dark:text-amber-300 rounded-lg text-[11px] font-semibold inline-flex items-center space-x-1 cursor-pointer transition-colors disabled:opacity-50 shadow-sm"
                        title="Kirimkan link reset password ke email user ini"
                      >
                        {isResettingThis ? (
                          <Loader2 className="w-3 h-3 animate-spin text-amber-700 dark:text-amber-400" />
                        ) : (
                          <Send className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                        )}
                        <span>Reset Pwd</span>
                      </button>

                      {/* Button Lihat Detail Dossier */}
                      <button 
                        type="button"
                        onClick={() => handleOpenDetailModal(u)}
                        className="p-1.5 text-slate-400 hover:text-sky-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                        title="Lihat Profil & Berkas Pribadi Lengkap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      {/* Button Edit Sales */}
                      <button 
                        onClick={() => handleOpenEditModal(u)}
                        className="p-1.5 text-slate-400 hover:text-emerald-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                        title="Edit Data Sales & Penempatan Toko"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={() => toggleUserStatus(u)}
                        className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                        title={u.is_active ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                      >
                        {u.is_active ? <X className="w-3.5 h-3.5 text-rose-400" /> : <Check className="w-3.5 h-3.5 text-emerald-400" />}
                      </button>
                      <button 
                        onClick={() => handleDeleteUser(u.id, u.full_name)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                        title="Hapus Akun dari Database"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Tambah User / Karyawan dengan Data Pribadi Lengkap */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-3xl p-6 rounded-3xl border border-slate-700 shadow-2xl relative max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Tambah Karyawan & Data Pribadi Lengkap</h3>
                  <p className="text-xs text-slate-400">Isi formulir data akun, identitas KTP, alamat, kontak darurat, serta payroll</p>
                </div>
              </div>
              <button 
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab Navigation Modal Tambah */}
            <div className="flex border-b border-slate-800 mt-3 pb-2 space-x-2 overflow-x-auto shrink-0">
              <button
                type="button"
                onClick={() => setAddModalTab('account')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all shrink-0 cursor-pointer ${
                  addModalTab === 'account'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>1. Akun & Penempatan</span>
              </button>
              <button
                type="button"
                onClick={() => setAddModalTab('identity')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all shrink-0 cursor-pointer ${
                  addModalTab === 'identity'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>2. Identitas Diri (KTP)</span>
              </button>
              <button
                type="button"
                onClick={() => setAddModalTab('address')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all shrink-0 cursor-pointer ${
                  addModalTab === 'address'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>3. Alamat & Kontak Darurat</span>
              </button>
              <button
                type="button"
                onClick={() => setAddModalTab('payroll')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all shrink-0 cursor-pointer ${
                  addModalTab === 'payroll'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>4. Payroll & BPJS</span>
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="flex-1 overflow-y-auto mt-4 pr-1 space-y-4">
              {/* TAB 1: AKUN & PENEMPATAN */}
              {addModalTab === 'account' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Nama Lengkap Karyawan <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                      <input 
                        type="text" 
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Contoh: Rian Anggara"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Alamat Email Login <span className="text-rose-400">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                        <input 
                          type="email" 
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="rian@company.com"
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Nomor WhatsApp / Telepon</label>
                      <div className="relative">
                        <Phone className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                        <input 
                          type="tel" 
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder="Contoh: 081234567890"
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Hak Akses (Role)</label>
                    <div className="relative">
                      <ShieldCheck className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                      <select 
                        value={role}
                        onChange={(e) => setRole(e.target.value as 'super_admin' | 'admin' | 'team_leader' | 'sales' | 'dc' | 'driver')}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="sales">Sales (Staf Lapangan / Mobile)</option>
                        <option value="team_leader">Team Leader (Pimpinan Tim Sales)</option>
                        <option value="dc">DC (Distribution Center / Gudang)</option>
                        <option value="driver">Driver (Pengiriman Barang)</option>
                        <option value="admin">Administrator (Admin Operasional)</option>
                        {currentUser?.role === 'super_admin' && (
                          <option value="super_admin">Super Admin (Master Core Aplikasi)</option>
                        )}
                      </select>
                    </div>
                  </div>

                  {/* Multi-Store Placement */}
                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1.5">
                        <Store className="w-3.5 h-3.5 text-emerald-400" />
                        <label className="text-xs font-semibold text-slate-200">
                          Penempatan Toko / Assignee (Multi-Select)
                        </label>
                      </div>
                      <span className="text-[11px] font-mono text-emerald-400">
                        {selectedStoreIds.length} Toko Dipilih
                      </span>
                    </div>
                    
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-2 text-slate-500" />
                      <input
                        type="text"
                        value={storeFilterAdd}
                        onChange={(e) => setStoreFilterAdd(e.target.value)}
                        placeholder="Cari toko berdasarkan nama, kode, atau alamat cabang..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-h-40 overflow-y-auto pr-1">
                      {filteredStoresForAdd.length === 0 ? (
                        <p className="text-[11px] text-slate-500 col-span-2 py-2 text-center">
                          Tidak ada toko cabang yang cocok dengan pencarian.
                        </p>
                      ) : (
                        filteredStoresForAdd.map(st => {
                          const isChecked = selectedStoreIds.includes(st.id);
                          return (
                            <div 
                              key={st.id}
                              onClick={() => toggleStoreSelection(st.id)}
                              className={`store-select-card ${isChecked ? 'is-selected' : ''}`}
                            >
                              <div className="store-card-checkbox">
                                {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                              <div className="truncate flex-1 min-w-0">
                                <span className="store-card-code">{st.store_code}</span>
                                <span className="store-card-name truncate">{st.store_name}</span>
                                <span className="store-card-address truncate">{st.address}</span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Password Section */}
                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                        <label className="text-xs font-semibold text-slate-200">Kata Sandi Login Awal</label>
                      </div>
                      <button
                        type="button"
                        onClick={handleGenerateRandomPassword}
                        className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium flex items-center space-x-1 cursor-pointer transition-colors"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Buat Password Acak</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Kata Sandi</label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                          <input 
                            type={showPassword ? 'text' : 'password'}
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimal 6 karakter"
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                          />
                          <button 
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-300 transition-colors"
                          >
                            {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Ulangi Kata Sandi</label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
                          <input 
                            type={showPassword ? 'text' : 'password'}
                            required
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Ulangi kata sandi"
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: IDENTITAS DIRI (KTP) */}
              {addModalTab === 'identity' && (
                <div className="space-y-4">
                  <div className="p-3 bg-slate-900/40 rounded-xl border border-slate-800/80 text-[11px] text-slate-400 flex items-start space-x-2">
                    <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Data identitas resmi digunakan untuk arsip kepegawaian, verifikasi legalitas kontrak kerja, dan pendaftaran benefit karyawan.</span>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Nomor Induk Kependudukan (NIK / e-KTP)
                    </label>
                    <div className="relative">
                      <FileText className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                      <input 
                        type="text" 
                        maxLength={16}
                        value={nik}
                        onChange={(e) => setNik(e.target.value.replace(/\D/g, ''))}
                        placeholder="Contoh: 3201234567890001 (16 digit)"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono tracking-wider"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Tempat Lahir</label>
                      <input 
                        type="text" 
                        value={birthPlace}
                        onChange={(e) => setBirthPlace(e.target.value)}
                        placeholder="Kota / Kabupaten Kelahiran"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Tanggal Lahir</label>
                      <input 
                        type="date" 
                        value={birthDate}
                        onChange={(e) => setBirthDate(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Jenis Kelamin</label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="laki_laki">Laki-laki</option>
                        <option value="perempuan">Perempuan</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Agama</label>
                      <select
                        value={religion}
                        onChange={(e) => setReligion(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="islam">Islam</option>
                        <option value="kristen_protestan">Kristen Protestan</option>
                        <option value="katolik">Katolik</option>
                        <option value="hindu">Hindu</option>
                        <option value="buddha">Buddha</option>
                        <option value="konghucu">Konghucu</option>
                        <option value="lainnya">Lainnya</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Status Pernikahan</label>
                      <select
                        value={maritalStatus}
                        onChange={(e) => setMaritalStatus(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="belum_menikah">Belum Menikah (Lajang)</option>
                        <option value="menikah">Menikah</option>
                        <option value="cerai_hidup">Cerai Hidup</option>
                        <option value="cerai_mati">Cerai Mati</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Golongan Darah</label>
                      <select
                        value={bloodType}
                        onChange={(e) => setBloodType(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="">Pilih Gol. Darah</option>
                        <option value="A">A</option>
                        <option value="B">B</option>
                        <option value="AB">AB</option>
                        <option value="O">O</option>
                        <option value="-">Tidak Tahu</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Pendidikan Terakhir</label>
                      <select
                        value={lastEducation}
                        onChange={(e) => setLastEducation(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="SMA/SMK">SMA / SMK Sederajat</option>
                        <option value="D3">Diploma 3 (D3)</option>
                        <option value="S1">Sarjana (S1 / D4)</option>
                        <option value="S2">Magister (S2)</option>
                        <option value="S3">Doktor (S3)</option>
                        <option value="SMP">SMP Sederajat</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Jurusan / Program Studi</label>
                      <input 
                        type="text" 
                        value={major}
                        onChange={(e) => setMajor(e.target.value)}
                        placeholder="Contoh: Manajemen Bisnis"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: ALAMAT & KONTAK DARURAT */}
              {addModalTab === 'address' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Alamat Sesuai e-KTP
                    </label>
                    <textarea
                      rows={2}
                      value={ktpAddress}
                      onChange={(e) => {
                        setKtpAddress(e.target.value);
                        if (domicileSameAsKtp) setDomicileAddress(e.target.value);
                      }}
                      placeholder="Jalan, No. Rumah, RT/RW, Kelurahan/Desa, Kecamatan, Kota/Kabupaten, Provinsi"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 leading-relaxed"
                    />
                  </div>

                  <div className="flex items-center space-x-2 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                    <input 
                      type="checkbox"
                      id="add_domicile_same"
                      checked={domicileSameAsKtp}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setDomicileSameAsKtp(checked);
                        if (checked) setDomicileAddress(ktpAddress);
                      }}
                      className="w-4 h-4 text-emerald-600 rounded bg-slate-950 border-slate-700 focus:ring-emerald-500 cursor-pointer"
                    />
                    <label htmlFor="add_domicile_same" className="text-xs text-slate-300 cursor-pointer select-none">
                      Alamat domisili saat ini sama dengan alamat e-KTP
                    </label>
                  </div>

                  {!domicileSameAsKtp && (
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Alamat Domisili Tempat Tinggal Sekarang
                      </label>
                      <textarea
                        rows={2}
                        value={domicileAddress}
                        onChange={(e) => setDomicileAddress(e.target.value)}
                        placeholder="Alamat tempat tinggal / kost / rumah saat ini..."
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 leading-relaxed"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Kode Pos</label>
                    <input 
                      type="text" 
                      maxLength={10}
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="Contoh: 12340"
                      className="w-40 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Sub-card Kontak Darurat */}
                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-3">
                    <div className="flex items-center space-x-2">
                      <HeartPulse className="w-4 h-4 text-rose-400" />
                      <h4 className="text-xs font-semibold text-slate-200">Kontak Darurat (Emergency Contact)</h4>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Pihak keluarga atau kerabat yang dapat segera dihubungi saat terjadi insiden darurat di lapangan atau kantor.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nama Kontak Darurat</label>
                        <input 
                          type="text" 
                          value={emergencyContactName}
                          onChange={(e) => setEmergencyContactName(e.target.value)}
                          placeholder="Nama Lengkap Kontak"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nomor Telepon Kontak</label>
                        <input 
                          type="tel" 
                          value={emergencyContactPhone}
                          onChange={(e) => setEmergencyContactPhone(e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder="Contoh: 081298765432"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Hubungan Keluarga</label>
                        <select
                          value={emergencyContactRelation}
                          onChange={(e) => setEmergencyContactRelation(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                        >
                          <option value="Orang Tua">Orang Tua (Ayah / Ibu)</option>
                          <option value="Pasangan">Pasangan (Suami / Istri)</option>
                          <option value="Saudara Kandung">Saudara Kandung</option>
                          <option value="Anak">Anak</option>
                          <option value="Kerabat">Kerabat / Keluarga Dekat</option>
                          <option value="Teman">Teman Dekat</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: PAYROLL & BPJS */}
              {addModalTab === 'payroll' && (
                <div className="space-y-4">
                  {/* Basic Salary Section */}
                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-2.5">
                    <div className="flex items-center space-x-2">
                      <Banknote className="w-4 h-4 text-emerald-400" />
                      <h4 className="text-xs font-semibold text-slate-200">Gaji Pokok Karyawan (Basic Salary)</h4>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Besaran Gaji Pokok Bulanan</label>
                      <div className="relative max-w-sm">
                        <span className="absolute left-3 top-2 text-xs font-bold text-emerald-400">Rp</span>
                        <input 
                          type="number"
                          min="0"
                          step="1000"
                          value={basicSalary}
                          onChange={(e) => setBasicSalary(e.target.value)}
                          placeholder="Contoh: 5000000"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-3 py-2 text-xs text-white font-mono font-bold focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        Dasar perhitungan upah lembur per jam, tunjangan kerja, serta kalkulasi potongan BPJS dan PPh 21 pada modul Payroll.
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-3">
                    <div className="flex items-center space-x-2">
                      <CreditCard className="w-4 h-4 text-emerald-400" />
                      <h4 className="text-xs font-semibold text-slate-200">Rekening Bank untuk Penggajian (Payroll)</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nama Bank</label>
                        <select
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                        >
                          <option value="BCA">Bank BCA</option>
                          <option value="Mandiri">Bank Mandiri</option>
                          <option value="BRI">Bank BRI</option>
                          <option value="BNI">Bank BNI</option>
                          <option value="BSI">Bank Syariah Indonesia (BSI)</option>
                          <option value="CIMB Niaga">CIMB Niaga</option>
                          <option value="Permata">Bank Permata</option>
                          <option value="Danamon">Bank Danamon</option>
                          <option value="BTPN">Bank BTPN / Jenius</option>
                          <option value="Lainnya">Bank Lainnya</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nomor Rekening</label>
                        <input 
                          type="text" 
                          value={bankAccountNumber}
                          onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, ''))}
                          placeholder="Nomor Rekening Bank"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nama Pemilik Rekening</label>
                        <input 
                          type="text" 
                          value={bankAccountHolder}
                          onChange={(e) => setBankAccountHolder(e.target.value)}
                          placeholder="Sesuai buku tabungan"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-3">
                    <div className="flex items-center space-x-2">
                      <BadgeCheck className="w-4 h-4 text-teal-400" />
                      <h4 className="text-xs font-semibold text-slate-200">Administrasi Pajak & BPJS</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nomor NPWP</label>
                        <input 
                          type="text" 
                          value={npwp}
                          onChange={(e) => setNpwp(e.target.value)}
                          placeholder="Contoh: 01.234.567.8-901.000"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">BPJS Ketenagakerjaan</label>
                        <input 
                          type="text" 
                          value={bpjsKetenagakerjaan}
                          onChange={(e) => setBpjsKetenagakerjaan(e.target.value)}
                          placeholder="Nomor KPJ / BPJS TK"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">BPJS Kesehatan</label>
                        <input 
                          type="text" 
                          value={bpjsKesehatan}
                          onChange={(e) => setBpjsKesehatan(e.target.value)}
                          placeholder="Nomor Kartu BPJS Kesehatan"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Modal Footer */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-800 shrink-0">
                <div className="flex space-x-2">
                  {addModalTab !== 'account' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (addModalTab === 'identity') setAddModalTab('account');
                        if (addModalTab === 'address') setAddModalTab('identity');
                        if (addModalTab === 'payroll') setAddModalTab('address');
                      }}
                      className="px-3 py-2 rounded-xl text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      ← Sebelumnya
                    </button>
                  )}
                  {addModalTab !== 'payroll' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (addModalTab === 'account') setAddModalTab('identity');
                        if (addModalTab === 'identity') setAddModalTab('address');
                        if (addModalTab === 'address') setAddModalTab('payroll');
                      }}
                      className="px-3 py-2 rounded-xl text-xs text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 hover:bg-emerald-900/60 transition-colors cursor-pointer"
                    >
                      Selanjutnya →
                    </button>
                  )}
                </div>

                <div className="flex items-center space-x-2">
                  <button 
                    type="button" 
                    disabled={submitting}
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  <button 
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Mendaftarkan ke Supabase...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Simpan & Daftarkan Karyawan</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Karyawan & Berkas Pribadi Lengkap */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-3xl p-6 rounded-3xl border border-slate-700 shadow-2xl relative max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-600/30 border border-teal-500/40 flex items-center justify-center text-teal-400">
                  <Pencil className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Edit Data Karyawan & Berkas Pribadi</h3>
                  <p className="text-xs text-slate-400">Perbarui profil, data KTP, kontak darurat, penempatan toko, dan payroll</p>
                </div>
              </div>
              <button 
                onClick={() => setShowEditModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tab Navigation Modal Edit */}
            <div className="flex border-b border-slate-800 mt-3 pb-2 space-x-2 overflow-x-auto shrink-0">
              <button
                type="button"
                onClick={() => setEditModalTab('account')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all shrink-0 cursor-pointer ${
                  editModalTab === 'account'
                    ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>1. Akun & Penempatan</span>
              </button>
              <button
                type="button"
                onClick={() => setEditModalTab('identity')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all shrink-0 cursor-pointer ${
                  editModalTab === 'identity'
                    ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>2. Identitas Diri (KTP)</span>
              </button>
              <button
                type="button"
                onClick={() => setEditModalTab('address')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all shrink-0 cursor-pointer ${
                  editModalTab === 'address'
                    ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>3. Alamat & Kontak Darurat</span>
              </button>
              <button
                type="button"
                onClick={() => setEditModalTab('payroll')}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all shrink-0 cursor-pointer ${
                  editModalTab === 'payroll'
                    ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>4. Payroll & BPJS</span>
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="flex-1 overflow-y-auto mt-4 pr-1 space-y-4">
              {/* TAB 1: AKUN & PENEMPATAN EDIT */}
              {editModalTab === 'account' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Nama Lengkap Staf <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                      <input 
                        type="text" 
                        required
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Alamat Email <span className="text-rose-400">*</span>
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                        <input 
                          type="email" 
                          required
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Nomor WhatsApp / Telepon</label>
                      <div className="relative">
                        <Phone className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                        <input 
                          type="tel" 
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder="Contoh: 081234567890"
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Hak Akses (Role)</label>
                      <div className="relative">
                        <ShieldCheck className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                        <select 
                          value={editRole}
                          onChange={(e) => setEditRole(e.target.value as 'super_admin' | 'admin' | 'team_leader' | 'sales' | 'dc' | 'driver')}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                        >
                          <option value="sales">Sales (Staf Lapangan / Mobile)</option>
                          <option value="team_leader">Team Leader (Pimpinan Tim Sales)</option>
                          <option value="dc">DC (Distribution Center / Gudang)</option>
                          <option value="driver">Driver (Pengiriman Barang)</option>
                          <option value="admin">Administrator (Admin Operasional)</option>
                          {currentUser?.role === 'super_admin' && (
                            <option value="super_admin">Super Admin (Master Core Aplikasi)</option>
                          )}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Sisa Kuota Cuti Tahunan (Hari)
                      </label>
                      <div className="relative">
                        <Calendar className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                        <input 
                          type="number"
                          min="0"
                          max="365"
                          value={editLeaveBalance}
                          onChange={(e) => setEditLeaveBalance(parseInt(e.target.value) || 0)}
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white font-mono font-bold focus:outline-none focus:border-teal-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Tanggal Mulai Bekerja (joined_at)
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                      <input 
                        type="date"
                        value={editJoinedAt}
                        onChange={(e) => setEditJoinedAt(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                      />
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Digunakan untuk perhitungan masa kerja dan kriteria eligibilitas Benefit Khusus (misal: Benefit Umroh masa kerja 7 tahun).
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Status Keaktifan Akun</label>
                    <div className="flex items-center space-x-3 bg-slate-900 p-3 rounded-xl border border-slate-800">
                      <input 
                        type="checkbox"
                        id="edit_is_active_checkbox"
                        checked={editIsActive}
                        onChange={(e) => setEditIsActive(e.target.checked)}
                        className="w-4 h-4 text-emerald-600 rounded bg-slate-950 border-slate-700 focus:ring-emerald-500 cursor-pointer"
                      />
                      <label htmlFor="edit_is_active_checkbox" className="text-xs text-slate-200 cursor-pointer">
                        Akun Aktif (Dapat login dan melakukan absensi serta pencatatan penjualan)
                      </label>
                    </div>
                  </div>

                  {/* Multi-Store Placement for Edit */}
                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1.5">
                        <Store className="w-3.5 h-3.5 text-teal-400" />
                        <label className="text-xs font-semibold text-slate-200">
                          Penempatan Toko / Assignee (Multi-Select)
                        </label>
                      </div>
                      <span className="text-[11px] font-mono text-teal-400">
                        {editSelectedStoreIds.length} Toko Terpilih
                      </span>
                    </div>
                    
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-3 top-2 text-slate-500" />
                      <input
                        type="text"
                        value={storeFilterEdit}
                        onChange={(e) => setStoreFilterEdit(e.target.value)}
                        placeholder="Cari toko cabang untuk penempatan..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-h-40 overflow-y-auto pr-1">
                      {filteredStoresForEdit.length === 0 ? (
                        <p className="text-[11px] text-slate-500 col-span-2 py-2 text-center">
                          Tidak ada toko cabang yang cocok dengan pencarian.
                        </p>
                      ) : (
                        filteredStoresForEdit.map(st => {
                          const isChecked = editSelectedStoreIds.includes(st.id);
                          return (
                            <div 
                              key={st.id}
                              onClick={() => toggleEditStoreSelection(st.id)}
                              className={`store-select-card ${isChecked ? 'is-selected' : ''}`}
                            >
                              <div className="store-card-checkbox">
                                {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                              </div>
                              <div className="truncate flex-1 min-w-0">
                                <span className="store-card-code">{st.store_code}</span>
                                <span className="store-card-name truncate">{st.store_name}</span>
                                <span className="store-card-address truncate">{st.address}</span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Password Section */}
                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                        <label className="text-xs font-semibold text-slate-200">Kata Sandi Akun</label>
                      </div>
                      {(currentUser?.role === 'super_admin' || (currentUser?.role === 'admin' && editRole !== 'super_admin')) ? (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1">
                          <ShieldCheck className="w-3 h-3 text-emerald-400" />
                          <span>Admin View Access</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center space-x-1">
                          <Lock className="w-3 h-3" />
                          <span>Terenkripsi (Admin Only)</span>
                        </span>
                      )}
                    </div>

                    <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 font-mono text-xs">
                      <div className="flex-1">
                        {(currentUser?.role === 'super_admin' || (currentUser?.role === 'admin' && editRole !== 'super_admin')) ? (
                          <div className="relative flex items-center">
                            <input
                              type={showPlainPassword ? 'text' : 'password'}
                              value={editPlainPassword}
                              onChange={(e) => setEditPlainPassword(e.target.value)}
                              placeholder="Kata sandi akun..."
                              className="w-full bg-slate-900 border border-slate-700/80 rounded-lg pl-3 pr-10 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPlainPassword(!showPlainPassword)}
                              className="absolute right-2 p-1 text-slate-400 hover:text-amber-400 transition-colors cursor-pointer"
                              title={showPlainPassword ? 'Sembunyikan Kata Sandi' : 'Lihat Kata Sandi (Khusus Admin)'}
                            >
                              {showPlainPassword ? (
                                <EyeOff className="w-4 h-4 text-amber-400" />
                              ) : (
                                <Eye className="w-4 h-4 text-slate-400" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-0.5 py-1">
                            <span className="text-slate-400 tracking-widest block font-bold">••••••••••••••••••••</span>
                            <span className="text-[10px] text-slate-500 font-mono block">
                              Hanya role Administrator yang memiliki hak akses melihat kata sandi pengguna.
                            </span>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSendResetPassword(editEmail, editFullName)}
                        className="px-2.5 py-1.5 bg-amber-950/70 hover:bg-amber-900/70 border border-amber-800/80 text-amber-300 rounded-lg text-[10px] font-medium flex items-center justify-center space-x-1 transition-colors cursor-pointer shrink-0"
                        title="Kirim email link reset password ke user ini"
                      >
                        <Send className="w-3 h-3 text-amber-400" />
                        <span>Kirim Reset Link</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: IDENTITAS DIRI EDIT */}
              {editModalTab === 'identity' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Nomor Induk Kependudukan (NIK / e-KTP)
                    </label>
                    <div className="relative">
                      <FileText className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                      <input 
                        type="text" 
                        maxLength={16}
                        value={editNik}
                        onChange={(e) => setEditNik(e.target.value.replace(/\D/g, ''))}
                        placeholder="Contoh: 3201234567890001 (16 digit)"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 font-mono tracking-wider"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Tempat Lahir</label>
                      <input 
                        type="text" 
                        value={editBirthPlace}
                        onChange={(e) => setEditBirthPlace(e.target.value)}
                        placeholder="Kota / Kabupaten Kelahiran"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Tanggal Lahir</label>
                      <input 
                        type="date" 
                        value={editBirthDate}
                        onChange={(e) => setEditBirthDate(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Jenis Kelamin</label>
                      <select
                        value={editGender}
                        onChange={(e) => setEditGender(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                      >
                        <option value="laki_laki">Laki-laki</option>
                        <option value="perempuan">Perempuan</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Agama</label>
                      <select
                        value={editReligion}
                        onChange={(e) => setEditReligion(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                      >
                        <option value="islam">Islam</option>
                        <option value="kristen_protestan">Kristen Protestan</option>
                        <option value="katolik">Katolik</option>
                        <option value="hindu">Hindu</option>
                        <option value="buddha">Buddha</option>
                        <option value="konghucu">Konghucu</option>
                        <option value="lainnya">Lainnya</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Status Pernikahan</label>
                      <select
                        value={editMaritalStatus}
                        onChange={(e) => setEditMaritalStatus(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                      >
                        <option value="belum_menikah">Belum Menikah (Lajang)</option>
                        <option value="menikah">Menikah</option>
                        <option value="cerai_hidup">Cerai Hidup</option>
                        <option value="cerai_mati">Cerai Mati</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Golongan Darah</label>
                      <select
                        value={editBloodType}
                        onChange={(e) => setEditBloodType(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                      >
                        <option value="">Pilih Gol. Darah</option>
                        <option value="A">A</option>
                        <option value="B">B</option>
                        <option value="AB">AB</option>
                        <option value="O">O</option>
                        <option value="-">Tidak Tahu</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Pendidikan Terakhir</label>
                      <select
                        value={editLastEducation}
                        onChange={(e) => setEditLastEducation(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                      >
                        <option value="SMA/SMK">SMA / SMK Sederajat</option>
                        <option value="D3">Diploma 3 (D3)</option>
                        <option value="S1">Sarjana (S1 / D4)</option>
                        <option value="S2">Magister (S2)</option>
                        <option value="S3">Doktor (S3)</option>
                        <option value="SMP">SMP Sederajat</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Jurusan / Program Studi</label>
                      <input 
                        type="text" 
                        value={editMajor}
                        onChange={(e) => setEditMajor(e.target.value)}
                        placeholder="Contoh: Manajemen Bisnis"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: ALAMAT & KONTAK DARURAT EDIT */}
              {editModalTab === 'address' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Alamat Sesuai e-KTP
                    </label>
                    <textarea
                      rows={2}
                      value={editKtpAddress}
                      onChange={(e) => {
                        setEditKtpAddress(e.target.value);
                        if (editDomicileSameAsKtp) setEditDomicileAddress(e.target.value);
                      }}
                      placeholder="Jalan, No. Rumah, RT/RW, Kelurahan/Desa, Kecamatan, Kota/Kabupaten, Provinsi"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 leading-relaxed"
                    />
                  </div>

                  <div className="flex items-center space-x-2 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                    <input 
                      type="checkbox"
                      id="edit_domicile_same"
                      checked={editDomicileSameAsKtp}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setEditDomicileSameAsKtp(checked);
                        if (checked) setEditDomicileAddress(editKtpAddress);
                      }}
                      className="w-4 h-4 text-emerald-600 rounded bg-slate-950 border-slate-700 focus:ring-emerald-500 cursor-pointer"
                    />
                    <label htmlFor="edit_domicile_same" className="text-xs text-slate-300 cursor-pointer select-none">
                      Alamat domisili saat ini sama dengan alamat e-KTP
                    </label>
                  </div>

                  {!editDomicileSameAsKtp && (
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Alamat Domisili Tempat Tinggal Sekarang
                      </label>
                      <textarea
                        rows={2}
                        value={editDomicileAddress}
                        onChange={(e) => setEditDomicileAddress(e.target.value)}
                        placeholder="Alamat tempat tinggal / kost / rumah saat ini..."
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 leading-relaxed"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Kode Pos</label>
                    <input 
                      type="text" 
                      maxLength={10}
                      value={editPostalCode}
                      onChange={(e) => setEditPostalCode(e.target.value)}
                      placeholder="Contoh: 12340"
                      className="w-40 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                    />
                  </div>

                  {/* Sub-card Kontak Darurat Edit */}
                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-3">
                    <div className="flex items-center space-x-2">
                      <HeartPulse className="w-4 h-4 text-rose-400" />
                      <h4 className="text-xs font-semibold text-slate-200">Kontak Darurat (Emergency Contact)</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nama Kontak Darurat</label>
                        <input 
                          type="text" 
                          value={editEmergencyContactName}
                          onChange={(e) => setEditEmergencyContactName(e.target.value)}
                          placeholder="Nama Lengkap Kontak"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nomor Telepon Kontak</label>
                        <input 
                          type="tel" 
                          value={editEmergencyContactPhone}
                          onChange={(e) => setEditEmergencyContactPhone(e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder="Contoh: 081298765432"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Hubungan Keluarga</label>
                        <select
                          value={editEmergencyContactRelation}
                          onChange={(e) => setEditEmergencyContactRelation(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                        >
                          <option value="Orang Tua">Orang Tua (Ayah / Ibu)</option>
                          <option value="Pasangan">Pasangan (Suami / Istri)</option>
                          <option value="Saudara Kandung">Saudara Kandung</option>
                          <option value="Anak">Anak</option>
                          <option value="Kerabat">Kerabat / Keluarga Dekat</option>
                          <option value="Teman">Teman Dekat</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: PAYROLL & BPJS EDIT */}
              {editModalTab === 'payroll' && (
                <div className="space-y-4">
                  {/* Basic Salary Section Edit */}
                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-2.5">
                    <div className="flex items-center space-x-2">
                      <Banknote className="w-4 h-4 text-emerald-400" />
                      <h4 className="text-xs font-semibold text-slate-200">Gaji Pokok Karyawan (Basic Salary)</h4>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Besaran Gaji Pokok Bulanan</label>
                      <div className="relative max-w-sm">
                        <span className="absolute left-3 top-2 text-xs font-bold text-emerald-400">Rp</span>
                        <input 
                          type="number"
                          min="0"
                          step="1000"
                          value={editBasicSalary}
                          onChange={(e) => setEditBasicSalary(e.target.value)}
                          placeholder="Contoh: 5000000"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-3 py-2 text-xs text-white font-mono font-bold focus:outline-none focus:border-teal-500"
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        Dasar perhitungan upah lembur per jam, tunjangan kerja, serta kalkulasi potongan BPJS dan PPh 21 pada modul Payroll.
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-3">
                    <div className="flex items-center space-x-2">
                      <CreditCard className="w-4 h-4 text-emerald-400" />
                      <h4 className="text-xs font-semibold text-slate-200">Rekening Bank untuk Penggajian (Payroll)</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nama Bank</label>
                        <select
                          value={editBankName}
                          onChange={(e) => setEditBankName(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                        >
                          <option value="BCA">Bank BCA</option>
                          <option value="Mandiri">Bank Mandiri</option>
                          <option value="BRI">Bank BRI</option>
                          <option value="BNI">Bank BNI</option>
                          <option value="BSI">Bank Syariah Indonesia (BSI)</option>
                          <option value="CIMB Niaga">CIMB Niaga</option>
                          <option value="Permata">Bank Permata</option>
                          <option value="Danamon">Bank Danamon</option>
                          <option value="BTPN">Bank BTPN / Jenius</option>
                          <option value="Lainnya">Bank Lainnya</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nomor Rekening</label>
                        <input 
                          type="text" 
                          value={editBankAccountNumber}
                          onChange={(e) => setEditBankAccountNumber(e.target.value.replace(/\D/g, ''))}
                          placeholder="Nomor Rekening Bank"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nama Pemilik Rekening</label>
                        <input 
                          type="text" 
                          value={editBankAccountHolder}
                          onChange={(e) => setEditBankAccountHolder(e.target.value)}
                          placeholder="Sesuai buku tabungan"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-3">
                    <div className="flex items-center space-x-2">
                      <BadgeCheck className="w-4 h-4 text-teal-400" />
                      <h4 className="text-xs font-semibold text-slate-200">Administrasi Pajak & BPJS</h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nomor NPWP</label>
                        <input 
                          type="text" 
                          value={editNpwp}
                          onChange={(e) => setEditNpwp(e.target.value)}
                          placeholder="Contoh: 01.234.567.8-901.000"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">BPJS Ketenagakerjaan</label>
                        <input 
                          type="text" 
                          value={editBpjsKetenagakerjaan}
                          onChange={(e) => setEditBpjsKetenagakerjaan(e.target.value)}
                          placeholder="Nomor KPJ / BPJS TK"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">BPJS Kesehatan</label>
                        <input 
                          type="text" 
                          value={editBpjsKesehatan}
                          onChange={(e) => setEditBpjsKesehatan(e.target.value)}
                          placeholder="Nomor Kartu BPJS Kesehatan"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Modal Edit Footer */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-800 shrink-0">
                <div className="flex space-x-2">
                  {editModalTab !== 'account' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (editModalTab === 'identity') setEditModalTab('account');
                        if (editModalTab === 'address') setEditModalTab('identity');
                        if (editModalTab === 'payroll') setEditModalTab('address');
                      }}
                      className="px-3 py-2 rounded-xl text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      ← Sebelumnya
                    </button>
                  )}
                  {editModalTab !== 'payroll' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (editModalTab === 'account') setEditModalTab('identity');
                        if (editModalTab === 'identity') setEditModalTab('address');
                        if (editModalTab === 'address') setEditModalTab('payroll');
                      }}
                      className="px-3 py-2 rounded-xl text-xs text-teal-300 bg-teal-950/60 border border-teal-500/30 hover:bg-teal-900/60 transition-colors cursor-pointer"
                    >
                      Selanjutnya →
                    </button>
                  )}
                </div>

                <div className="flex items-center space-x-2">
                  <button 
                    type="button" 
                    disabled={submitting}
                    onClick={() => setShowEditModal(false)}
                    className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  <button 
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center space-x-2 disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Menyimpan Perubahan...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Simpan Perubahan</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Dossier Karyawan (View Only) */}
      {showDetailModal && detailUser && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-2xl p-6 rounded-3xl border border-slate-700 shadow-2xl relative max-h-[92vh] flex flex-col">
            <div className="flex items-start justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-3">
                <img 
                  src={detailUser.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${detailUser.id}`} 
                  alt="Avatar" 
                  className="w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700 object-cover shadow-md" 
                />
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-base font-bold text-white">{detailUser.full_name}</h3>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase font-mono tracking-wider ${
                      detailUser.role === 'super_admin'
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : detailUser.role === 'admin' 
                        ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40' 
                        : detailUser.role === 'team_leader'
                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                        : detailUser.role === 'dc'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : detailUser.role === 'driver'
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    }`}>
                      {detailUser.role === 'super_admin' ? 'SUPER ADMIN' : detailUser.role === 'team_leader' ? 'TEAM LEADER' : detailUser.role === 'dc' ? 'DC' : detailUser.role === 'driver' ? 'DRIVER' : detailUser.role}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                      detailUser.is_active 
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' 
                        : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                    }`}>
                      {detailUser.is_active ? 'Aktif' : 'Non-Aktif'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">{detailUser.email}</p>
                </div>
              </div>
              <button 
                onClick={() => setShowDetailModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Contact & Action Bar */}
            <div className="flex flex-wrap items-center gap-2 mt-3 p-2.5 bg-slate-900/60 rounded-2xl border border-slate-800">
              {detailUser.phone ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleOpenUserWhatsApp(detailUser)}
                    className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-xs font-medium transition-all cursor-pointer"
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5" />
                    <span>WhatsApp: {detailUser.phone}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleInitiateVoipCall(detailUser)}
                    className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-400 text-xs font-medium transition-all cursor-pointer"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>Panggil VoIP ({VOIP_SERVER_IP})</span>
                  </button>
                </>
              ) : (
                <span className="text-xs text-slate-500 italic">Nomor telepon belum diisi</span>
              )}

              <div className="ml-auto flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowDetailModal(false);
                    handleOpenEditModal(detailUser);
                  }}
                  className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium flex items-center space-x-1 transition-colors cursor-pointer border border-slate-700"
                >
                  <Pencil className="w-3.5 h-3.5 text-teal-400" />
                  <span>Edit Data Karyawan</span>
                </button>
              </div>
            </div>

            {/* Tab Navigation Detail */}
            <div className="flex border-b border-slate-800 mt-3 pb-2 space-x-2 overflow-x-auto shrink-0">
              <button
                type="button"
                onClick={() => setDetailActiveTab('summary')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  detailActiveTab === 'summary'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Ringkasan & Toko</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailActiveTab('identity')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  detailActiveTab === 'identity'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Identitas KTP</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailActiveTab('address')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  detailActiveTab === 'address'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>Alamat & Kontak Darurat</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailActiveTab('payroll')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  detailActiveTab === 'payroll'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Payroll & BPJS</span>
              </button>
            </div>

            {/* Tab Contents Detail */}
            <div className="flex-1 overflow-y-auto mt-3 pr-1 space-y-3">
              {detailActiveTab === 'summary' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                      <span className="text-[11px] text-slate-400 block mb-0.5">Sisa Kuota Cuti Tahunan</span>
                      <span className="text-sm font-bold text-teal-400 font-mono">{detailUser.leave_balance ?? 12} Hari</span>
                    </div>

                    <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                      <span className="text-[11px] text-slate-400 block mb-0.5">Tanggal Mulai Bekerja (Joined At)</span>
                      <span className="text-sm font-bold text-white font-mono">
                        {detailUser.joined_at ? new Date(detailUser.joined_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Belum diatur'}
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-900/60 rounded-xl border border-slate-800">
                    <span className="text-xs font-semibold text-slate-200 block mb-2">Penempatan Toko Cabang:</span>
                    {(() => {
                      const assignedIds = userAssignments[detailUser.id] || [];
                      const assignedStores = stores.filter(s => assignedIds.includes(s.id));
                      if (assignedStores.length === 0) {
                        return <span className="text-xs text-slate-500 italic">Belum ada toko yang dialokasikan</span>;
                      }
                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {assignedStores.map(st => (
                            <div key={st.id} className="store-assigned-card">
                              <Store className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                              <div className="truncate flex-1 min-w-0">
                                <span className="store-card-code">{st.store_code}</span>
                                <span className="store-card-name truncate">{st.store_name}</span>
                                <span className="store-card-address truncate">{st.address}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {detailActiveTab === 'identity' && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                      <span className="text-[11px] text-slate-400 block">NIK (Nomor Induk Kependudukan)</span>
                      <span className="text-xs font-mono font-bold text-white mt-0.5 block">{detailUser.nik || '-'}</span>
                    </div>

                    <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                      <span className="text-[11px] text-slate-400 block">Tempat & Tanggal Lahir</span>
                      <span className="text-xs font-medium text-white mt-0.5 block">
                        {(detailUser.birth_place || '-') + (detailUser.birth_date ? `, ${new Date(detailUser.birth_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}` : '')}
                      </span>
                    </div>

                    <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                      <span className="text-[11px] text-slate-400 block">Jenis Kelamin</span>
                      <span className="text-xs font-medium text-white mt-0.5 block">
                        {detailUser.gender === 'perempuan' ? 'Perempuan' : detailUser.gender === 'laki_laki' ? 'Laki-laki' : detailUser.gender || '-'}
                      </span>
                    </div>

                    <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                      <span className="text-[11px] text-slate-400 block">Agama</span>
                      <span className="text-xs font-medium text-white mt-0.5 block capitalize">
                        {detailUser.religion ? detailUser.religion.replace(/_/g, ' ') : '-'}
                      </span>
                    </div>

                    <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                      <span className="text-[11px] text-slate-400 block">Status Pernikahan</span>
                      <span className="text-xs font-medium text-white mt-0.5 block capitalize">
                        {detailUser.marital_status ? detailUser.marital_status.replace(/_/g, ' ') : '-'}
                      </span>
                    </div>

                    <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                      <span className="text-[11px] text-slate-400 block">Golongan Darah</span>
                      <span className="text-xs font-medium text-white mt-0.5 block">{detailUser.blood_type || '-'}</span>
                    </div>

                    <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                      <span className="text-[11px] text-slate-400 block">Pendidikan Terakhir</span>
                      <span className="text-xs font-medium text-white mt-0.5 block">{detailUser.last_education || '-'}</span>
                    </div>

                    <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                      <span className="text-[11px] text-slate-400 block">Jurusan / Program Studi</span>
                      <span className="text-xs font-medium text-white mt-0.5 block">{detailUser.major || '-'}</span>
                    </div>
                  </div>
                </div>
              )}

              {detailActiveTab === 'address' && (
                <div className="space-y-3">
                  <div className="p-3.5 bg-slate-900/60 rounded-xl border border-slate-800">
                    <span className="text-[11px] text-slate-400 block mb-1">Alamat Sesuai e-KTP</span>
                    <p className="text-xs text-white leading-relaxed">{detailUser.ktp_address || 'Belum diisi'}</p>
                    {detailUser.postal_code && (
                      <span className="text-[11px] text-emerald-400 font-mono mt-1 block">Kode Pos: {detailUser.postal_code}</span>
                    )}
                  </div>

                  <div className="p-3.5 bg-slate-900/60 rounded-xl border border-slate-800">
                    <span className="text-[11px] text-slate-400 block mb-1">Alamat Domisili Saat Ini</span>
                    <p className="text-xs text-white leading-relaxed">{detailUser.domicile_address || 'Sama dengan e-KTP / Belum diisi'}</p>
                  </div>

                  <div className="p-3.5 bg-slate-900/60 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center space-x-2">
                      <HeartPulse className="w-4 h-4 text-rose-400" />
                      <span className="text-xs font-semibold text-slate-200">Kontak Darurat</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                      <div>
                        <span className="text-[11px] text-slate-400 block">Nama:</span>
                        <span className="text-white font-medium">{detailUser.emergency_contact_name || '-'}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">No. Telepon:</span>
                        <span className="text-white font-mono">{detailUser.emergency_contact_phone || '-'}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">Hubungan:</span>
                        <span className="text-white">{detailUser.emergency_contact_relation || '-'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {detailActiveTab === 'payroll' && (
                <div className="space-y-3">
                  <div className="p-3.5 bg-slate-900/60 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center space-x-2">
                      <Banknote className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-semibold text-slate-200">Gaji Pokok Karyawan</span>
                    </div>
                    <div className="pt-1">
                      <span className="text-base font-bold text-emerald-400 font-mono">
                        {detailUser.basic_salary ? new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(detailUser.basic_salary) : 'Rp 0 (Belum diatur)'}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Dasar perhitungan upah lembur per jam, tunjangan kerja, serta kalkulasi potongan BPJS dan PPh 21 pada modul Payroll.
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-900/60 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center space-x-2">
                      <CreditCard className="w-4 h-4 text-emerald-400" />
                      <h4 className="text-xs font-semibold text-slate-200">Rekening Bank Payroll</h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                      <div>
                        <span className="text-[11px] text-slate-400 block">Nama Bank:</span>
                        <span className="text-white font-bold">{detailUser.bank_name || '-'}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">Nomor Rekening:</span>
                        <span className="text-white font-mono font-bold">{detailUser.bank_account_number || '-'}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">Atas Nama:</span>
                        <span className="text-white font-medium">{detailUser.bank_account_holder || '-'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-900/60 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center space-x-2">
                      <BadgeCheck className="w-4 h-4 text-teal-400" />
                      <span className="text-xs font-semibold text-slate-200">Pajak & Jaminan Sosial</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                      <div>
                        <span className="text-[11px] text-slate-400 block">NPWP:</span>
                        <span className="text-white font-mono">{detailUser.npwp || '-'}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">BPJS Ketenagakerjaan:</span>
                        <span className="text-white font-mono">{detailUser.bpjs_ketenagakerjaan || '-'}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">BPJS Kesehatan:</span>
                        <span className="text-white font-mono">{detailUser.bpjs_kesehatan || '-'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-800 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setShowDetailModal(false)}
                className="px-4 py-2 rounded-xl text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VoIP Calling Modal (Server: 147.139.176.214) */}
      <VoipCallModal
        isOpen={voipModalOpen}
        targetUser={voipTarget}
        voipServerHost={VOIP_SERVER_IP}
        onClose={() => setVoipModalOpen(false)}
      />

      {/* WhatsApp Template Customization Modal */}
      <WhatsAppTemplateModal
        isOpen={showWaTemplateModal}
        onClose={() => setShowWaTemplateModal(false)}
        templateKey="wa_template_user"
        title={canEditWaTemplate ? 'Kustomisasi Template WhatsApp Staf & User' : 'Pratinjau Template WhatsApp Staf & User'}
        readOnly={!canEditWaTemplate}
        onTemplateSaved={setUserWaTemplate}
      />
    </div>
  );
};
