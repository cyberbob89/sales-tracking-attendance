import React, { useState, useEffect } from 'react';
import { 
  User, 
  Mail, 
  Shield, 
  Phone, 
  Calendar, 
  Store, 
  Users, 
  CheckCircle2, 
  X, 
  Save, 
  Loader2, 
  RefreshCw, 
  Lock,
  CalendarCheck,
  Eye,
  EyeOff,
  KeyRound
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { supabase } from '../../../lib/supabase';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({ isOpen, onClose }) => {
  const { user, updateUserProfile } = useAuthStore();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '');
  const [baseFacePhotoUrl, setBaseFacePhotoUrl] = useState(user?.base_face_photo_url || '');
  const [showPhotoPreview, setShowPhotoPreview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Extra Profile Metadata
  const [assignedStores, setAssignedStores] = useState<string[]>([]);
  const [teamName, setTeamName] = useState<string | null>(null);
  const [leaveBalance, setLeaveBalance] = useState<number>(user?.leave_balance || 12);
  const [joinedAt, setJoinedAt] = useState<string>('-');

  // Change Password State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setPhone(user.phone || '');
      setAvatarUrl(user.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.id}`);
      setBaseFacePhotoUrl(user.base_face_photo_url || '');
      
      const fetchDetails = async () => {
        try {
          // 1. Fetch full profile row
          const { data: prof } = await supabase
            .from('profiles')
            .select('leave_balance, joined_at, created_at, phone, base_face_photo_url, avatar_url')
            .eq('id', user.id)
            .single();

          if (prof) {
            setLeaveBalance(prof.leave_balance ?? 12);
            if (prof.phone) setPhone(prof.phone);
            if (prof.base_face_photo_url) {
              setBaseFacePhotoUrl(prof.base_face_photo_url);
              setAvatarUrl(prof.base_face_photo_url);
            } else if (prof.avatar_url) {
              setAvatarUrl(prof.avatar_url);
            }
            const dateStr = prof.joined_at || prof.created_at;
            if (dateStr) {
              setJoinedAt(new Date(dateStr).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              }));
            }
          }

          // 2. Fetch Assigned Stores
          const { data: storeAssigns } = await supabase
            .from('user_store_assignments')
            .select('stores(store_name, store_code)')
            .eq('user_id', user.id)
            .eq('is_active', true);

          if (storeAssigns) {
            const names = storeAssigns
              .map((s: any) => s.stores?.store_name)
              .filter(Boolean);
            setAssignedStores(names);
          }

          // 3. Fetch Team
          if (user.role === 'team_leader') {
            const { data: teamLead } = await supabase
              .from('teams')
              .select('name')
              .eq('leader_id', user.id)
              .maybeSingle();
            if (teamLead) setTeamName(teamLead.name);
          } else {
            const { data: memberTeam } = await supabase
              .from('team_members')
              .select('teams(name)')
              .eq('user_id', user.id)
              .maybeSingle();
            if (memberTeam && (memberTeam as any).teams) {
              setTeamName((memberTeam as any).teams.name);
            }
          }
        } catch (err) {
          console.warn('Error fetching detailed profile:', err);
        }
      };

      fetchDetails();
    }
  }, [user, isOpen]);

  if (!isOpen || !user) return null;

  const handleRandomizeAvatar = () => {
    const seed = Math.random().toString(36).substring(7);
    const newUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}`;
    setAvatarUrl(newUrl);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setErrorMsg('Nama lengkap tidak boleh kosong.');
      return;
    }

    try {
      setIsSaving(true);
      setErrorMsg(null);

      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (error) throw error;

      updateUserProfile({
        full_name: fullName.trim(),
        phone: phone.trim() || undefined,
        avatar_url: avatarUrl,
      });

      setSuccessMsg('Data profil berhasil diperbarui.');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menyimpan data profil');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPwd = newPassword.trim();
    if (!cleanPwd || cleanPwd.length < 6) {
      setPasswordNotice({ type: 'error', msg: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }
    if (cleanPwd !== confirmPassword.trim()) {
      setPasswordNotice({ type: 'error', msg: 'Konfirmasi kata sandi tidak cocok.' });
      return;
    }

    try {
      setIsUpdatingPassword(true);
      setPasswordNotice(null);

      // 1. Update in Supabase Auth
      const { error: authErr } = await supabase.auth.updateUser({
        password: cleanPwd,
      });
      if (authErr) throw authErr;

      // 2. Update plain_password in public.profiles
      await supabase
        .from('profiles')
        .update({
          plain_password: cleanPwd,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      setPasswordNotice({ type: 'success', msg: 'Kata sandi akun Anda berhasil diperbarui!' });
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordNotice(null), 4000);
    } catch (err: any) {
      setPasswordNotice({ type: 'error', msg: err.message || 'Gagal mengubah kata sandi.' });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin':
        return { label: 'Administrator', color: 'bg-purple-500/15 text-purple-300 border-purple-500/30' };
      case 'team_leader':
        return { label: 'Team Leader', color: 'bg-blue-500/15 text-blue-300 border-blue-500/30' };
      default:
        return { label: 'Sales Staf Lapangan', color: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' };
    }
  };

  const roleInfo = getRoleBadge(user.role);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in font-sans">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-scale-up">
        {/* Modal Header with Avatar Hero */}
        <div className="relative bg-gradient-to-r from-teal-900/60 via-slate-900 to-slate-900 p-6 border-b border-slate-800">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-white rounded-full hover:bg-slate-800/80 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center space-x-4">
            <div className="relative group">
              <button
                type="button"
                onClick={() => setShowPhotoPreview(true)}
                className="block rounded-2xl focus:outline-none cursor-pointer"
                title="Klik untuk memperbesar foto profil"
              >
                <img
                  src={baseFacePhotoUrl || avatarUrl}
                  alt="Profile Avatar"
                  className="w-16 h-16 rounded-2xl border-2 border-teal-500/40 bg-slate-800 object-cover shadow-lg group-hover:brightness-110 transition"
                />
              </button>
              <button
                type="button"
                onClick={handleRandomizeAvatar}
                className="absolute -bottom-1 -right-1 p-1 bg-teal-600 hover:bg-teal-500 text-white rounded-lg shadow-md transition-all cursor-pointer"
                title="Ganti Karakter Avatar"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-white truncate">{user.full_name}</h3>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="Online" />
              </div>
              <p className="text-xs text-slate-400 font-mono truncate">{user.email}</p>
              <div className="mt-2 flex items-center space-x-2">
                <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold border ${roleInfo.color}`}>
                  {roleInfo.label}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-md font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center space-x-1">
                  <CheckCircle2 className="w-3 h-3 inline" />
                  <span>Akun Aktif</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Notices */}
        {successMsg && (
          <div className="mx-6 mt-4 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center space-x-2 text-emerald-300 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="mx-6 mt-4 p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center space-x-2 text-rose-300 text-xs">
            <X className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
          {/* Editable Fields */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Nama Lengkap Karyawan
            </label>
            <div className="relative">
              <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-slate-800/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Alamat Email (Login)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="w-full bg-slate-850 border border-slate-750 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-400 font-mono cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Nomor Telepon / WhatsApp
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="tel"
                  placeholder="0812xxxxxxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Readonly Info Cards */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3 bg-slate-850 rounded-xl border border-slate-800">
              <div className="flex items-center space-x-1.5 text-slate-400 text-[11px] mb-1">
                <CalendarCheck className="w-3.5 h-3.5 text-teal-400" />
                <span>Saldo Kuota Cuti</span>
              </div>
              <span className="text-sm font-bold text-white font-mono">
                {leaveBalance} Hari Kerja
              </span>
            </div>

            <div className="p-3 bg-slate-850 rounded-xl border border-slate-800">
              <div className="flex items-center space-x-1.5 text-slate-400 text-[11px] mb-1">
                <Calendar className="w-3.5 h-3.5 text-teal-400" />
                <span>Terdaftar Sejak</span>
              </div>
              <span className="text-xs font-semibold text-white">
                {joinedAt}
              </span>
            </div>
          </div>

          {/* Team Info */}
          <div className="p-3 bg-slate-850 rounded-xl border border-slate-800">
            <div className="flex items-center space-x-1.5 text-slate-400 text-[11px] mb-1">
              <Users className="w-3.5 h-3.5 text-blue-400" />
              <span>Struktur Tim Kerja</span>
            </div>
            <span className="text-xs font-semibold text-white">
              {teamName ? teamName : 'Belum Terdaftar Dalam Tim Khusus'}
            </span>
          </div>

          {/* Assigned Stores */}
          {user.role === 'sales' && (
            <div className="p-3 bg-slate-850 rounded-xl border border-slate-800">
              <div className="flex items-center space-x-1.5 text-slate-400 text-[11px] mb-1">
                <Store className="w-3.5 h-3.5 text-emerald-400" />
                <span>Toko Penempatan Anda</span>
              </div>
              {assignedStores.length === 0 ? (
                <span className="text-xs text-slate-400 italic">Belum ada toko penempatan aktif</span>
              ) : (
                <div className="flex flex-wrap gap-1 mt-1">
                  {assignedStores.map((store, i) => (
                    <span
                      key={i}
                      className="text-[10.5px] px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-medium"
                    >
                      {store}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Ubah Kata Sandi Akun Section */}
          <div className="p-3.5 bg-slate-850/80 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex items-center space-x-2">
              <KeyRound className="w-4 h-4 text-amber-400" />
              <div>
                <h4 className="text-xs font-bold text-white">Ubah Kata Sandi Akun</h4>
                <p className="text-[10px] text-slate-400">Perbarui kata sandi login untuk akun Anda sendiri.</p>
              </div>
            </div>

            {passwordNotice && (
              <div className={`p-2.5 rounded-xl border text-xs flex items-center space-x-1.5 ${
                passwordNotice.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}>
                {passwordNotice.type === 'success' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <X className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                )}
                <span>{passwordNotice.msg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Kata Sandi Baru</label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-3 pr-8 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-2 top-2 text-slate-400 hover:text-amber-400"
                  >
                    {showNewPassword ? <EyeOff className="w-3.5 h-3.5 text-amber-400" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-300 mb-1">Konfirmasi Kata Sandi</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-3 pr-8 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-2 top-2 text-slate-400 hover:text-amber-400"
                  >
                    {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5 text-amber-400" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleUpdatePassword}
                disabled={isUpdatingPassword || !newPassword}
                className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow-md shadow-amber-600/20 disabled:opacity-50 transition-all flex items-center space-x-1.5 cursor-pointer"
              >
                {isUpdatingPassword ? <Loader2 className="w-3 h-3 animate-spin" /> : <KeyRound className="w-3 h-3" />}
                <span>Perbarui Kata Sandi</span>
              </button>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="pt-3 border-t border-slate-800 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-md shadow-teal-600/20 disabled:opacity-50 transition-all cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>Simpan Perubahan</span>
            </button>
          </div>
        </form>
      </div>

      {/* Full-Size Photo Preview Modal */}
      {showPhotoPreview && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
          onClick={() => setShowPhotoPreview(false)}
        >
          <div
            className="relative max-w-md w-full bg-slate-900 border border-slate-700 rounded-2xl p-4 shadow-2xl text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowPhotoPreview(false)}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={baseFacePhotoUrl || avatarUrl}
              alt="Foto Profil"
              className="w-full max-h-[65vh] object-contain rounded-xl bg-slate-950"
            />
            <p className="text-sm font-bold text-white mt-3">{user.full_name}</p>
            <p className="text-xs text-emerald-400 mt-0.5">
              {baseFacePhotoUrl ? 'Foto Wajah Terdaftar (Absensi)' : 'Foto Profil'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

