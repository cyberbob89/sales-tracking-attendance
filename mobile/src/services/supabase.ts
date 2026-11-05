import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = 'https://iemeuivdnjntqfjhsnaj.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_2_OnoDLG4U4IXuDxxZWFUA_wtH7CH8_';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/**
 * Creates a new user in Supabase Auth & public.profiles using an isolated client
 * without disrupting or overriding the logged-in user's active session.
 */
export const createSalesOrAdminUser = async (params: {
  email: string;
  password: string;
  fullName: string;
  role: 'admin' | 'team_leader' | 'sales';
}) => {
  const isolatedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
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

  const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${data.user.id}`;
  const { error: profileError } = await supabase.from('profiles').upsert({
    id: data.user.id,
    email: cleanEmail,
    full_name: cleanFullName,
    role: params.role,
    avatar_url: avatarUrl,
    is_active: true,
    leave_balance: 12,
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
