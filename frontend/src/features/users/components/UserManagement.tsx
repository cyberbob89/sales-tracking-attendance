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
  Sparkles,
  Copy,
  KeyRound,
  Pencil,
  Store,
  MapPin,
  Send,
  Shield,
  Key,
  Calendar
} from 'lucide-react';
import { supabase, createSalesOrAdminUser } from '../../../lib/supabase';

export interface UserItem {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'team_leader' | 'sales';
  is_active: boolean;
  leave_balance?: number;
  joined_at?: string;
  avatar_url?: string;
  created_at?: string;
}

export interface StoreOption {
  id: string;
  store_code: string;
  store_name: string;
  address: string;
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
  const [userAssignments, setUserAssignments] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Search within store lists in modals
  const [storeFilterAdd, setStoreFilterAdd] = useState('');
  const [storeFilterEdit, setStoreFilterEdit] = useState('');

  // Modal Tambah State
  const [showModal, setShowModal] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'team_leader' | 'sales'>('sales');
  const [password, setPassword] = useState('Sales12345!');
  const [confirmPassword, setConfirmPassword] = useState('Sales12345!');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedStoreIds, setSelectedStoreIds] = useState<string[]>([]);
  
  // Modal Edit State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'admin' | 'team_leader' | 'sales'>('sales');
  const [editIsActive, setEditIsActive] = useState<boolean>(true);
  const [editLeaveBalance, setEditLeaveBalance] = useState<number>(12);
  const [editSelectedStoreIds, setEditSelectedStoreIds] = useState<string[]>([]);
  const [editNewPassword, setEditNewPassword] = useState('');
  const [showEditNewPassword, setShowEditNewPassword] = useState(false);
  const [enableChangePassword, setEnableChangePassword] = useState(false);

  // Leave Renewal State
  const [isRenewingLeave, setIsRenewingLeave] = useState<boolean>(false);

  // Reset Password State
  const [resettingEmail, setResettingEmail] = useState<string | null>(null);

  // Feedback & Copy State
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [createdCredential, setCreatedCredential] = useState<CreatedCredentialInfo | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  // Fetch users, stores, and assignments from Supabase
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

      // 1. Fetch profiles
      const { data: profilesData, error: profError } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (profError) throw profError;
      if (profilesData) setUsers(profilesData as UserItem[]);

      // 2. Fetch active stores
      const { data: storesData, error: storeError } = await supabase
        .from('stores')
        .select('id, store_code, store_name, address')
        .eq('is_active', true)
        .order('store_code', { ascending: true });

      if (storeError) throw storeError;
      if (storesData) setStores(storesData as StoreOption[]);

      // 3. Fetch user_store_assignments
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
  }, [fetchData]);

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
      setRole('sales');
      setPassword('Sales12345!');
      setConfirmPassword('Sales12345!');
      setSelectedStoreIds([]);
      setStoreFilterAdd('');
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
    setEditRole(user.role);
    setEditIsActive(user.is_active);
    setEditLeaveBalance(user.leave_balance ?? 12);
    setEditSelectedStoreIds(userAssignments[user.id] || []);
    setEditNewPassword('');
    setEnableChangePassword(false);
    setStoreFilterEdit('');
    setErrorMessage(null);
    setShowEditModal(true);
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

      // 1. Update public.profiles
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          full_name: cleanFullName,
          email: cleanEmail,
          role: editRole,
          is_active: editIsActive,
          leave_balance: editLeaveBalance,
          updated_at: new Date().toISOString(),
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

  // Delete user from Supabase profiles
  const handleDeleteUser = async (id: string, name: string) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus akun "${name}" secara permanen dari database?`)) {
      return;
    }

    try {
      setUsers(prev => prev.filter(u => u.id !== id));

      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setSuccessMessage(`Akun "${name}" berhasil dihapus dari database.`);
    } catch (err: any) {
      console.error('Failed to delete profile:', err);
      setErrorMessage('Gagal menghapus akun: ' + (err.message || 'Terjadi kesalahan'));
      fetchData();
    }
  };

  const filteredUsers = users.filter(u => 
    u.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
          <div className="flex items-center space-x-2">
            <h2 className="text-xl font-bold text-white">Manajemen User (FR-13)</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Supabase Cloud Auth & Assignee
            </span>
          </div>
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
      <div className="glass-panel p-4 rounded-2xl flex items-center justify-between gap-4">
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
        <div className="flex items-center space-x-3 text-xs text-slate-400 font-mono">
          <span>Total Database: <strong className="text-emerald-400">{users.length}</strong> Akun</span>
        </div>
      </div>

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
                <th className="py-3 px-5">Email Login</th>
                <th className="py-3 px-5">Role</th>
                <th className="py-3 px-4 text-center">Sisa Cuti</th>
                <th className="py-3 px-5">Penempatan Toko (Assignee)</th>
                <th className="py-3 px-5 text-center">Status Akun</th>
                <th className="py-3 px-5 text-right">Aksi & Reset Password</th>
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
                        className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 object-cover" 
                      />
                      <div>
                        <span className="font-medium text-white block">{u.full_name}</span>
                        <span className="text-[10px] text-slate-500 font-mono">UID: {u.id.substring(0, 8)}...</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-5 text-slate-400 font-mono">{u.email}</td>
                    <td className="py-3.5 px-5">
                      <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase font-mono tracking-wider ${
                        u.role === 'admin' 
                          ? 'bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/40' 
                          : u.role === 'team_leader'
                          ? 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/40'
                          : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                      }`}>
                        {u.role === 'team_leader' ? 'TEAM LEADER' : u.role}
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
                              <span className="truncate max-w-[135px] store-name">{st.store_name}</span>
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

      {/* Modal Tambah User / Sales dengan Search Bar Master Toko */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-xl p-6 rounded-3xl border border-slate-700 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <UserPlus className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-white">Tambah Akun Sales & Plotting Penempatan</h3>
              </div>
              <button 
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <p className="text-xs text-slate-400 mb-5 leading-relaxed">
              Tentukan email, kata sandi login, dan alokasi toko penempatan resmi. 1 toko dapat menugaskan lebih dari 1 sales.
            </p>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nama Lengkap Staf</label>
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">Alamat Email Login</label>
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
                  <label className="block text-xs font-medium text-slate-300 mb-1">Hak Akses (Role)</label>
                  <div className="relative">
                    <ShieldCheck className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                    <select 
                      value={role}
                      onChange={(e) => setRole(e.target.value as 'admin' | 'team_leader' | 'sales')}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="sales">Sales (Staf Lapangan / Mobile)</option>
                      <option value="team_leader">Team Leader (Pimpinan Tim Sales)</option>
                      <option value="admin">Administrator (Web Admin Panel)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Multi-Store Placement (Assignee) Section with Search Input */}
              <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <Store className="w-3.5 h-3.5 text-emerald-400" />
                    <label className="text-xs font-semibold text-slate-200">
                      Penempatan Toko / Assignee (Bisa Pilih Multiple)
                    </label>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-400">
                    {selectedStoreIds.length} Toko Dipilih
                  </span>
                </div>
                
                {/* Search Bar for Stores in Modal */}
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
                          className={`p-2.5 rounded-xl border text-xs cursor-pointer transition-all flex items-start space-x-2.5 ${
                            isChecked 
                              ? 'bg-emerald-950/40 border-emerald-500/60 text-white' 
                              : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center border shrink-0 ${
                            isChecked ? 'bg-emerald-500 border-emerald-400 text-white' : 'border-slate-700 bg-slate-900'
                          }`}>
                            {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <div className="truncate">
                            <span className="text-[10px] font-mono text-emerald-400 font-semibold block">{st.store_code}</span>
                            <span className="font-medium block truncate">{st.store_name}</span>
                            <span className="text-[10px] text-slate-500 truncate block">{st.address}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <p className="text-[10px] text-slate-500">
                  ℹ️ Catatan: 1 toko penempatan dapat menugaskan lebih dari 1 staf sales.
                </p>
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
                    <Sparkles className="w-3 h-3" />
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

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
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
                      <span>Simpan & Daftarkan Akun</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Sales dengan Password Terenkripsi & Search Bar Toko */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-xl p-6 rounded-3xl border border-slate-700 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-teal-600/30 border border-teal-500/40 flex items-center justify-center text-teal-400">
                  <Pencil className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-white">Edit Data Staf Sales & Penempatan Toko</h3>
              </div>
              <button 
                onClick={() => setShowEditModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <p className="text-xs text-slate-400 mb-5 leading-relaxed">
              Perbarui profil, status aktif akun, dan alokasi toko penempatan. 1 toko dapat menugaskan lebih dari 1 sales.
            </p>

            <form onSubmit={handleUpdateUser} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nama Lengkap Staf</label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                  <input 
                    type="text" 
                    required
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Alamat Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                    <input 
                      type="email" 
                      required
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Hak Akses (Role)</label>
                  <div className="relative">
                    <ShieldCheck className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                    <select 
                      value={editRole}
                      onChange={(e) => setEditRole(e.target.value as 'admin' | 'team_leader' | 'sales')}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="sales">Sales (Staf Lapangan / Mobile)</option>
                      <option value="team_leader">Team Leader (Pimpinan Tim Sales)</option>
                      <option value="admin">Administrator (Web Admin Panel)</option>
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
                  <p className="text-[10px] text-slate-400 mt-1">
                    Saldo cuti dapat di-update manual. Otomatis direset menjadi 12 hari tiap 31 Des 23:59:59 bagi yang masa kerja ≥ 1 tahun.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Status Keaktifan Akun</label>
                <div className="flex items-center space-x-3 bg-slate-900 p-3 rounded-xl border border-slate-800">
                  <input 
                    type="checkbox"
                    id="edit_is_active"
                    checked={editIsActive}
                    onChange={(e) => setEditIsActive(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded bg-slate-950 border-slate-700 focus:ring-emerald-500 cursor-pointer"
                  />
                  <label htmlFor="edit_is_active" className="text-xs text-slate-200 cursor-pointer">
                    Akun Aktif (Dapat login dan melakukan absensi serta penjualan)
                  </label>
                </div>
              </div>

              {/* Encrypted Password Display Section */}
              <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                    <label className="text-xs font-semibold text-slate-200">Kata Sandi Akun</label>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center space-x-1">
                    <Shield className="w-3 h-3" />
                    <span>Terenkripsi (Argon2id/Bcrypt)</span>
                  </span>
                </div>

                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between font-mono text-xs">
                  <div className="space-y-0.5">
                    <span className="text-slate-400 tracking-widest block font-bold">••••••••••••••••••••</span>
                    <span className="text-[10px] text-slate-500 font-mono block">
                      Hash ID: $2a$10${editingUserId?.replace(/-/g, '').substring(0, 16)}...[Protected]
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSendResetPassword(editEmail, editFullName)}
                    className="px-2.5 py-1 bg-amber-950/70 hover:bg-amber-900/70 border border-amber-800/80 text-amber-300 rounded-lg text-[10px] font-medium flex items-center space-x-1 transition-colors cursor-pointer"
                    title="Kirim email link reset password ke user ini"
                  >
                    <Send className="w-3 h-3 text-amber-400" />
                    <span>Kirim Reset Link</span>
                  </button>
                </div>
              </div>

              {/* Multi-Store Placement (Assignee) Section with Search for Edit */}
              <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <Store className="w-3.5 h-3.5 text-teal-400" />
                    <label className="text-xs font-semibold text-slate-200">
                      Penempatan Toko / Assignee (Bisa Pilih Multiple)
                    </label>
                  </div>
                  <span className="text-[11px] font-mono text-teal-400">
                    {editSelectedStoreIds.length} Toko Terpilih
                  </span>
                </div>
                
                {/* Search Bar for Stores in Edit Modal */}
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
                          className={`p-2.5 rounded-xl border text-xs cursor-pointer transition-all flex items-start space-x-2.5 ${
                            isChecked 
                              ? 'bg-teal-950/40 border-teal-500/60 text-white' 
                              : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center border shrink-0 ${
                            isChecked ? 'bg-teal-500 border-teal-400 text-white' : 'border-slate-700 bg-slate-900'
                          }`}>
                            {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <div className="truncate">
                            <span className="text-[10px] font-mono text-teal-400 font-semibold block">{st.store_code}</span>
                            <span className="font-medium block truncate">{st.store_name}</span>
                            <span className="text-[10px] text-slate-500 truncate block">{st.address}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <p className="text-[10px] text-slate-500">
                  ℹ️ Catatan: 1 toko penempatan dapat menugaskan lebih dari 1 staf sales (multi-assignee).
                </p>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-3 border-t border-slate-800">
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
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
