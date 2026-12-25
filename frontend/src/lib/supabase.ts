import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://iemeuivdnjntqfjhsnaj.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_2_OnoDLG4U4IXuDxxZWFUA_wtH7CH8_';

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase URL or Anon Key is missing from environment variables.');
}

// Primary client for the active session (persisted in localStorage)
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: window.localStorage,
  },
});

// Helper function to create a new user account with credentials (password)
// Uses an isolated Supabase client without session persistence so the active admin session is preserved.
export const createSalesOrAdminUser = async (params: {
  email: string;
  password: string;
  fullName: string;
  role: 'super_admin' | 'admin' | 'team_leader' | 'sales' | 'dc' | 'driver';
}) => {
  const isolatedClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const cleanEmail = params.email.trim().toLowerCase();
  const cleanFullName = params.fullName.trim();

  const { data, error } = await isolatedClient.auth.signUp({
    email: cleanEmail,
    password: params.password,
    options: {
      data: {
        full_name: cleanFullName,
        role: params.role,
      },
    },
  });

  if (error) {
    let msg = error.message;
    if (error.message.includes('User already registered')) {
      msg = 'Alamat email ini sudah terdaftar di sistem otentikasi.';
    } else if (error.message.includes('Password should be at least')) {
      msg = 'Kata sandi minimal harus 6 karakter.';
    }
    throw new Error(msg);
  }

  if (!data.user) {
    throw new Error('Gagal membuat identitas pengguna di Supabase Auth.');
  }

  // Ensure record is saved/updated in public.profiles table
  const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${data.user.id}`;
  const { error: profileError } = await supabase.from('profiles').upsert({
    id: data.user.id,
    email: cleanEmail,
    full_name: cleanFullName,
    role: params.role,
    avatar_url: avatarUrl,
    is_active: true,
    updated_at: new Date().toISOString(),
  });

  if (profileError) {
    console.warn('Warning updating profile mirror:', profileError);
  }

  return {
    user: data.user,
    email: cleanEmail,
    password: params.password,
    fullName: cleanFullName,
    role: params.role,
  };
};
