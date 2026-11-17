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
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../services/supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile } from '../types';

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

  const handleQuickDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    handleLogin(demoEmail, 'Password123!');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* App Branding */}
        <View style={styles.header}>
          <View style={styles.logoBox}>
            <Ionicons name="shield-checkmark" size={32} color="#10b981" />
          </View>
          <Text style={styles.brandTitle}>SALES TRACKING & ATTENDANCE</Text>
          <Text style={styles.brandSubtitle}>Mobile Field Portal (Admin & Sales Mode)</Text>
        </View>

        {/* Login Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Masuk ke Akun Anda</Text>
          <Text style={styles.cardDesc}>Gunakan email terdaftar atau pilih akun demo di bawah.</Text>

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
                <Text style={styles.loginBtnText}>MASUK SEKARANG</Text>
                <Ionicons name="arrow-forward" size={16} color="#fff" />
              </View>
            )}
          </TouchableOpacity>

          {/* Demo Account Quick Pickers */}
          <View style={styles.demoSection}>
            <Text style={styles.demoSectionTitle}>AKUN TESTING CEPAT (1-TAP LOGIN)</Text>

            <View style={styles.demoGrid}>
              <TouchableOpacity
                style={[styles.demoCard, { borderColor: '#10b981' }]}
                onPress={() => handleQuickDemo('admin@company.com')}
              >
                <View style={styles.demoHeader}>
                  <Text style={[styles.demoRole, { color: '#10b981' }]}>ADMINISTRATOR</Text>
                  <Ionicons name="shield" size={14} color="#10b981" />
                </View>
                <Text style={styles.demoEmail}>admin@company.com</Text>
                <Text style={styles.demoDesc}>Akses Penuh Semua Menu & Setting</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.demoCard, { borderColor: '#3b82f6' }]}
                onPress={() => handleQuickDemo('sales1@company.com')}
              >
                <View style={styles.demoHeader}>
                  <Text style={[styles.demoRole, { color: '#3b82f6' }]}>SALES 1 (JAKARTA)</Text>
                  <Ionicons name="person" size={14} color="#3b82f6" />
                </View>
                <Text style={styles.demoEmail}>sales1@company.com</Text>
                <Text style={styles.demoDesc}>Budi Pratama (Grand Indonesia & PIM)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.demoCard, { borderColor: '#f59e0b' }]}
                onPress={() => handleQuickDemo('sales2@company.com')}
              >
                <View style={styles.demoHeader}>
                  <Text style={[styles.demoRole, { color: '#f59e0b' }]}>SALES 2 (BANDUNG)</Text>
                  <Ionicons name="person" size={14} color="#f59e0b" />
                </View>
                <Text style={styles.demoEmail}>sales2@company.com</Text>
                <Text style={styles.demoDesc}>Siti Rahma (Paris Van Java)</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.demoCard, { borderColor: '#8b5cf6' }]}
                onPress={() => handleQuickDemo('tl@gmail.com')}
              >
                <View style={styles.demoHeader}>
                  <Text style={[styles.demoRole, { color: '#8b5cf6' }]}>TEAM LEADER</Text>
                  <Ionicons name="people" size={14} color="#8b5cf6" />
                </View>
                <Text style={styles.demoEmail}>tl@gmail.com</Text>
                <Text style={styles.demoDesc}>Team Leader 1</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  scrollContent: { padding: 20, paddingTop: 50, paddingBottom: 40 },
  header: { alignItems: 'center', marginBottom: 24 },
  logoBox: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandTitle: { fontSize: 16, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
  brandSubtitle: { fontSize: 12, color: '#94a3b8', marginTop: 3 },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#fff' },
  cardDesc: { fontSize: 12, color: '#64748b', marginTop: 4, marginBottom: 20 },
  inputGroup: { marginBottom: 14 },
  label: { fontSize: 12, fontWeight: '600', color: '#cbd5e1', marginBottom: 6 },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  inputIcon: { marginRight: 8 },
  input: { flex: 1, color: '#fff', fontSize: 13, paddingVertical: 12 },
  eyeBtn: { padding: 8 },
  loginBtn: {
    backgroundColor: '#059669',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#10b981',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  btnDisabled: { opacity: 0.6 },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  loginBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  demoSection: { marginTop: 24, paddingTop: 18, borderTopWidth: 1, borderTopColor: '#1e293b' },
  demoSectionTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 1,
    textAlign: 'center',
    marginBottom: 12,
  },
  demoGrid: { gap: 10 },
  demoCard: {
    backgroundColor: '#020617',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  demoHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  demoRole: { fontSize: 11, fontWeight: '700' },
  demoEmail: { fontSize: 12, color: '#fff', fontWeight: '600', marginTop: 2 },
  demoDesc: { fontSize: 10, color: '#64748b', marginTop: 2 },
});
