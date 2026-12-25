import { create } from 'zustand';
import { supabase } from '../../../lib/supabase';

export type UserRole = 'super_admin' | 'admin' | 'team_leader' | 'sales' | 'dc' | 'driver';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  avatar_url?: string;
  base_face_photo_url?: string;
  is_active?: boolean;
  phone?: string;
  leave_balance?: number;
  joined_at?: string;
  created_at?: string;
}

interface RegisterParams {
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
}

interface AuthState {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  inactivityNotice: string | null;
  checkSession: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (params: RegisterParams) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateUserProfile: (partial: Partial<UserProfile>) => void;
  clearError: () => void;
  setInactivityNotice: (msg: string | null) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: localStorage.getItem('auth_token') || null,
  isAuthenticated: false,
  isLoading: true,
  error: null,
  inactivityNotice: null,

  clearError: () => set({ error: null }),
  setInactivityNotice: (msg) => set({ inactivityNotice: msg }),
  updateUserProfile: (partial) => set((state) => ({
    user: state.user ? { ...state.user, ...partial } : null
  })),

  checkSession: async () => {
    try {
      set({ isLoading: true, error: null });
      const { data: { session }, error } = await supabase.auth.getSession();

      if (error || !session || !session.user) {
        localStorage.removeItem('auth_token');
        set({ user: null, token: null, isAuthenticated: false, isLoading: false });
        return;
      }

      // Fetch user profile from public.profiles
      const { data: profile, error: profError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      if (profError || !profile || profile.is_active === false || profile.deleted_at !== null) {
        await supabase.auth.signOut();
        localStorage.removeItem('auth_token');
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoading: false,
          error: 'Akun Anda telah dinonaktifkan atau dihapus oleh Administrator.',
        });
        return;
      }

      // Check RBAC Platform Permission: Web Login
      const checkRole = profile.role || 'sales';
      const { data: webPerm } = await supabase
        .from('role_menu_permissions')
        .select('can_view')
        .eq('role', checkRole)
        .eq('menu_id', 'login_web')
        .maybeSingle();

      if (webPerm && webPerm.can_view === false) {
        await supabase.auth.signOut();
        localStorage.removeItem('auth_token');
        const roleLabel = checkRole === 'sales' ? 'Sales Lapangan' : checkRole === 'team_leader' ? 'Team Leader' : checkRole;
        set({
          user: null,
          token: null,
          isAuthenticated: false,
          isLoading: false,
          error: `Akses ditolak: Akun role ${roleLabel} tidak diizinkan login ke Web Admin. Silakan gunakan Mobile App atau hubungi Administrator.`,
        });
        return;
      }

      localStorage.setItem('auth_token', session.access_token);
      set({
        user: {
          id: profile.id,
          email: profile.email,
          full_name: profile.full_name,
          role: profile.role,
          avatar_url: profile.base_face_photo_url || profile.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile.id}`,
          base_face_photo_url: profile.base_face_photo_url || undefined,
          is_active: profile.is_active,
        },
        token: session.access_token,
        isAuthenticated: true,
        isLoading: false,
      });
    } catch (err: any) {
      console.error('Check session exception:', err);
      set({ user: null, token: null, isAuthenticated: false, isLoading: false });
    }
  },

  login: async (email, password) => {
    try {
      set({ isLoading: true, error: null, inactivityNotice: null });

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) {
        let msg = 'Gagal masuk. Periksa kembali email dan kata sandi Anda.';
        if (error.message.includes('Invalid login credentials')) {
          msg = 'Email atau kata sandi tidak valid.';
        } else if (error.message.includes('Email not confirmed')) {
          msg = 'Email belum terkonfirmasi.';
        }
        set({ isLoading: false, error: msg });
        return { success: false, error: msg };
      }

      if (!data.user || !data.session) {
        const msg = 'Sesi login tidak berhasil dibuat.';
        set({ isLoading: false, error: msg });
        return { success: false, error: msg };
      }

      // Fetch profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();

      if (!profile || profile.is_active === false || profile.deleted_at !== null) {
        await supabase.auth.signOut();
        const msg = 'Akun Anda telah dinonaktifkan atau dihapus oleh Administrator.';
        set({ isLoading: false, error: msg });
        return { success: false, error: msg };
      }

      const userProfile: UserProfile = {
        id: data.user.id,
        email: data.user.email || email,
        full_name: profile.full_name,
        role: profile.role,
        avatar_url: profile.base_face_photo_url || profile.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${data.user.id}`,
        base_face_photo_url: profile.base_face_photo_url || undefined,
        is_active: profile.is_active,
      };

      // Check RBAC Platform Permission: Web Login
      const checkRole = userProfile.role || 'sales';
      const { data: webPerm } = await supabase
        .from('role_menu_permissions')
        .select('can_view')
        .eq('role', checkRole)
        .eq('menu_id', 'login_web')
        .maybeSingle();

      if (webPerm && webPerm.can_view === false) {
        await supabase.auth.signOut();
        const roleLabel = checkRole === 'sales' ? 'Sales Lapangan' : checkRole === 'team_leader' ? 'Team Leader' : checkRole;
        const msg = `Akses ditolak: Akun role ${roleLabel} tidak diizinkan login ke Web Admin. Silakan gunakan Mobile App atau hubungi Administrator.`;
        set({ isLoading: false, error: msg });
        return { success: false, error: msg };
      }

      localStorage.setItem('auth_token', data.session.access_token);
      set({
        user: userProfile,
        token: data.session.access_token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });

      return { success: true };
    } catch (err: any) {
      const msg = err?.message || 'Terjadi kesalahan sistem saat proses masuk.';
      set({ isLoading: false, error: msg });
      return { success: false, error: msg };
    }
  },

  register: async ({ email, password, fullName, role }) => {
    try {
      set({ isLoading: true, error: null });

      const cleanEmail = email.trim().toLowerCase();
      const cleanFullName = fullName.trim();

      // 1. Register to Supabase Auth
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: password,
        options: {
          data: {
            full_name: cleanFullName,
            role: role,
          },
        },
      });

      if (error) {
        let msg = error.message;
        if (error.message.includes('User already registered')) {
          msg = 'Email ini sudah terdaftar. Silakan langsung masuk.';
        } else if (error.message.includes('Password should be at least')) {
          msg = 'Kata sandi minimal harus 6 karakter.';
        }
        set({ isLoading: false, error: msg });
        return { success: false, error: msg };
      }

      if (!data.user) {
        const msg = 'Pendaftaran gagal: Data pengguna tidak ditemukan.';
        set({ isLoading: false, error: msg });
        return { success: false, error: msg };
      }

      // 2. Ensure profile exists in public.profiles
      const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${data.user.id}`;
      await supabase.from('profiles').upsert({
        id: data.user.id,
        email: cleanEmail,
        full_name: cleanFullName,
        role: role,
        avatar_url: avatarUrl,
        is_active: true,
      });

      // 3. If session not directly established, sign in automatically
      let activeSession = data.session;
      if (!activeSession) {
        const loginRes = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: password,
        });
        if (loginRes.data?.session) {
          activeSession = loginRes.data.session;
        }
      }

      const userProfile: UserProfile = {
        id: data.user.id,
        email: cleanEmail,
        full_name: cleanFullName,
        role: role,
        avatar_url: avatarUrl,
        is_active: true,
      };

      if (activeSession) {
        localStorage.setItem('auth_token', activeSession.access_token);
        set({
          user: userProfile,
          token: activeSession.access_token,
          isAuthenticated: true,
          isLoading: false,
          error: null,
        });
      } else {
        set({ isLoading: false });
      }

      return { success: true };
    } catch (err: any) {
      const msg = err?.message || 'Terjadi kesalahan sistem saat registrasi.';
      set({ isLoading: false, error: msg });
      return { success: false, error: msg };
    }
  },

  logout: async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn('Logout signOut warning:', err);
    } finally {
      localStorage.removeItem('auth_token');
      set({ user: null, token: null, isAuthenticated: false, isLoading: false, error: null });
    }
  },
}));
