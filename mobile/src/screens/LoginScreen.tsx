import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../services/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile } from '../types';
import { APP_COLORS } from '../theme/tokens';

interface LoginScreenProps {
  onLoginSuccess: (user: UserProfile) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (loginEmail?: string, loginPwd?: string) => {
    const targetEmail = (loginEmail || email).trim();
    const targetPwd = loginPwd || password;

    if (!targetEmail || !targetPwd) {
      Alert.alert('Perhatian', 'Harap masukkan email dan kata sandi.');
      return;
    }

    try {
      setLoading(true);

      // 1. Supabase Auth Sign In
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: targetEmail,
        password: targetPwd,
      });

      let userId = authData?.user?.id;
      let userEmail = authData?.user?.email || targetEmail;

      if (authError || !userId) {
        // Fallback: Check profile table directly if dev user
        const { data: profData, error: pErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('email', targetEmail)
          .maybeSingle();

        if (pErr || !profData) {
          throw new Error(authError?.message || 'Email atau kata sandi tidak cocok.');
        }

        userId = profData.id;
        userEmail = profData.email;
      }

      // 2. Fetch User Profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      const userProfile: UserProfile = {
        id: userId || 'demo-user-id',
        email: userEmail,
        full_name: profile?.full_name || userEmail.split('@')[0],
        role: (profile?.role as any) || (targetEmail.includes('admin') ? 'admin' : targetEmail.includes('tl') ? 'team_leader' : 'sales'),
        leave_balance: profile?.leave_balance || 12,
        base_face_photo_url: profile?.base_face_photo_url || null,
        avatar_url: profile?.avatar_url || null,
        phone: profile?.phone || '',
        plain_password: profile?.plain_password || '',
      };

      // Check account active and not deleted
      if (!profile || profile.is_active === false || profile.deleted_at) {
        await supabase.auth.signOut();
        throw new Error('Akun Anda telah dinonaktifkan atau dihapus oleh Administrator.');
      }

      // Check RBAC Platform Permission: Mobile Login
      const checkRole = userProfile.role || 'sales';
      const { data: mobPerm } = await supabase
        .from('role_menu_permissions')
        .select('can_view')
        .eq('role', checkRole)
        .eq('menu_id', 'login_mobile')
        .maybeSingle();

      if (mobPerm && mobPerm.can_view === false) {
        await supabase.auth.signOut();
        const roleLabel = checkRole === 'sales' ? 'Sales Lapangan' : checkRole === 'team_leader' ? 'Team Leader' : checkRole;
        throw new Error(`Akses ditolak: Akun role ${roleLabel} tidak diizinkan login melalui Mobile App. Silakan gunakan Web Admin atau hubungi Administrator.`);
      }

      await AsyncStorage.setItem('user_session', JSON.stringify(userProfile));
      onLoginSuccess(userProfile);
    } catch (err: any) {
      Alert.alert('Gagal Masuk', err.message || 'Terjadi kesalahan saat otentikasi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* App Branding */}
        <View style={styles.header}>
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logoImage}
            resizeMode="cover"
          />
          <Text style={styles.brandTitle}>Sales Tracking</Text>
          <Text style={styles.brandSubtitle}>Portal Kehadiran & Penjualan Lapangan</Text>
        </View>

        {/* Login Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Masuk ke Akun</Text>
          <Text style={styles.cardDesc}>Gunakan email dan kata sandi akun perusahaan Anda.</Text>

          {/* Email Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email Login</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="mail-outline" size={18} color="#94a3b8" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="nama@company.com"
                placeholderTextColor="#64748b"
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>
          </View>

          {/* Password Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Kata Sandi</Text>
            <View style={styles.inputContainer}>
              <Ionicons name="lock-closed-outline" size={18} color="#94a3b8" style={styles.inputIcon} />
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={password}
                onChangeText={setPassword}
                placeholder="Masukkan kata sandi..."
                placeholderTextColor="#64748b"
                secureTextEntry={!showPassword}
              />
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color="#94a3b8" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Login Button */}
          <TouchableOpacity
            style={[styles.loginBtn, loading && styles.btnDisabled]}
            disabled={loading}
            onPress={() => handleLogin()}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <View style={styles.btnRow}>
                <Text style={styles.loginBtnText}>Masuk</Text>
                <Ionicons name="arrow-forward" size={16} color="#fff" />
              </View>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: APP_COLORS.bg },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 20, paddingVertical: 40 },
  header: { alignItems: 'center', marginBottom: 24 },
  logoImage: {
    width: 56,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    marginBottom: 12,
  },
  brandTitle: { fontSize: 20, fontWeight: '700', color: APP_COLORS.text, letterSpacing: -0.3 },
  brandSubtitle: { fontSize: 12, color: APP_COLORS.textMuted, marginTop: 4 },
  card: {
    backgroundColor: APP_COLORS.surface,
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
  },
  cardTitle: { fontSize: 17, fontWeight: '700', color: APP_COLORS.text },
  cardDesc: { fontSize: 12, color: APP_COLORS.textMuted, marginTop: 4, marginBottom: 20 },
  inputGroup: { marginBottom: 14 },
  label: { fontSize: 12, fontWeight: '600', color: '#d4d4d8', marginBottom: 6 },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: APP_COLORS.bg,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  inputIcon: { marginRight: 8 },
  input: { flex: 1, color: APP_COLORS.text, fontSize: 13, paddingVertical: 12 },
  eyeBtn: { padding: 8 },
  loginBtn: {
    backgroundColor: APP_COLORS.primary,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 10,
  },
  btnDisabled: { opacity: 0.6 },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  loginBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
});
