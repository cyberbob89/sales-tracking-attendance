import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../services/supabase';
import { UserProfile } from '../types';

interface UserProfileDetailModalProps {
  visible: boolean;
  onClose: () => void;
  user: UserProfile;
}

export const UserProfileDetailModal: React.FC<UserProfileDetailModalProps> = ({
  visible,
  onClose,
  user,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'password'>('profile');
  const [showPhotoPreview, setShowPhotoPreview] = useState(false);
  const resolvedPhotoUri =
    user.base_face_photo_url ||
    user.avatar_url ||
    `https://api.dicebear.com/7.x/avataaars/png?seed=${user.id}`;

  // Change Password State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const handleChangePassword = async () => {
    const pwd = newPassword.trim();
    const conf = confirmPassword.trim();

    if (!pwd || pwd.length < 6) {
      Alert.alert('Perhatian', 'Kata sandi baru minimal 6 karakter.');
      return;
    }

    if (pwd !== conf) {
      Alert.alert('Perhatian', 'Konfirmasi kata sandi tidak cocok.');
      return;
    }

    try {
      setSavingPassword(true);

      // 1. Update password in Supabase Auth
      const { error: authErr } = await supabase.auth.updateUser({
        password: pwd,
      });

      if (authErr) {
        throw new Error(authErr.message || 'Gagal memperbarui kata sandi di sistem autentikasi.');
      }

      // 2. Update plain_password in public.profiles for reference
      if (user.id) {
        await supabase
          .from('profiles')
          .update({
            plain_password: pwd,
            updated_at: new Date().toISOString(),
          })
          .eq('id', user.id);
      }

      Alert.alert(
        'Berhasil Diperbarui',
        'Kata sandi akun Anda telah berhasil diubah. Gunakan kata sandi baru ini saat login di Mobile maupun Web Admin.',
        [
          {
            text: 'OK',
            onPress: () => {
              setNewPassword('');
              setConfirmPassword('');
              setActiveTab('profile');
            },
          },
        ]
      );
    } catch (err: any) {
      Alert.alert('Gagal Mengubah Kata Sandi', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setSavingPassword(false);
    }
  };

  const roleBadge = () => {
    switch (user.role) {
      case 'admin':
        return { label: 'Administrator', color: '#a855f7', bg: 'rgba(168, 85, 247, 0.15)' };
      case 'team_leader':
        return { label: 'Team Leader', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.15)' };
      default:
        return { label: 'Sales Staf', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' };
    }
  };

  const rBadge = roleBadge();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.modalBackdrop}
      >
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleBox}>
              <Ionicons name="person-circle" size={24} color="#10b981" />
              <Text style={styles.headerTitle}>Data Profil Saya</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#94a3b8" />
            </TouchableOpacity>
          </View>

          {/* User Card */}
          <View style={styles.userCard}>
            <TouchableOpacity onPress={() => setShowPhotoPreview(true)} activeOpacity={0.8}>
              <Image
                source={{ uri: resolvedPhotoUri }}
                style={styles.avatarImg}
              />
            </TouchableOpacity>
            <View style={styles.userMeta}>
              <Text style={styles.fullName}>{user.full_name}</Text>
              <Text style={styles.emailText}>{user.email}</Text>
              <View style={[styles.rolePill, { backgroundColor: rBadge.bg, borderColor: rBadge.color }]}>
                <Text style={[styles.roleText, { color: rBadge.color }]}>{rBadge.label}</Text>
              </View>
            </View>
          </View>

          {/* Navigation Tab Pills */}
          <View style={styles.tabBar}>
            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'profile' && styles.tabBtnActive]}
              onPress={() => setActiveTab('profile')}
            >
              <Ionicons
                name="information-circle-outline"
                size={16}
                color={activeTab === 'profile' ? '#10b981' : '#94a3b8'}
              />
              <Text style={[styles.tabText, activeTab === 'profile' && styles.tabTextActive]}>
                Informasi Karyawan
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, activeTab === 'password' && styles.tabBtnActive]}
              onPress={() => setActiveTab('password')}
            >
              <Ionicons
                name="key-outline"
                size={16}
                color={activeTab === 'password' ? '#10b981' : '#94a3b8'}
              />
              <Text style={[styles.tabText, activeTab === 'password' && styles.tabTextActive]}>
                Ubah Kata Sandi
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 24 }}>
            {activeTab === 'profile' ? (
              <View style={styles.profileSection}>
                {/* Info Card Items */}
                <View style={styles.infoCard}>
                  <Text style={styles.infoLabel}>Role Akun</Text>
                  <Text style={styles.infoValue}>{rBadge.label}</Text>
                </View>

                <View style={styles.infoCard}>
                  <Text style={styles.infoLabel}>Email Login Terdaftar</Text>
                  <Text style={[styles.infoValue, { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }]}>
                    {user.email}
                  </Text>
                </View>

                {user.phone ? (
                  <View style={styles.infoCard}>
                    <Text style={styles.infoLabel}>Nomor WhatsApp / Telepon</Text>
                    <Text style={styles.infoValue}>{user.phone}</Text>
                  </View>
                ) : null}

                <View style={styles.infoCard}>
                  <Text style={styles.infoLabel}>Sisa Kuota Cuti Tahunan</Text>
                  <Text style={[styles.infoValue, { color: '#10b981', fontWeight: 'bold' }]}>
                    {user.leave_balance ?? 12} Hari Kerja
                  </Text>
                </View>

                {user.nik ? (
                  <View style={styles.infoCard}>
                    <Text style={styles.infoLabel}>Nomor Induk Kependudukan (NIK)</Text>
                    <Text style={[styles.infoValue, { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }]}>
                      {user.nik}
                    </Text>
                  </View>
                ) : null}

                {/* Assigned Stores */}
                {user.assigned_stores && user.assigned_stores.length > 0 && (
                  <View style={styles.infoCard}>
                    <Text style={styles.infoLabel}>Toko Penempatan Aktif</Text>
                    <View style={styles.storeTagsContainer}>
                      {user.assigned_stores.map((st) => (
                        <View key={st.id} style={styles.storeTag}>
                          <Ionicons name="storefront" size={12} color="#10b981" />
                          <Text style={styles.storeTagText}>{st.store_name}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            ) : (
              <View style={styles.passwordSection}>
                <View style={styles.passwordNoticeBox}>
                  <Ionicons name="shield-checkmark" size={20} color="#10b981" />
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.noticeTitle}>Ubah Kata Sandi Mandiri</Text>
                    <Text style={styles.noticeSub}>
                      Ubah kata sandi akun login Anda. Kata sandi baru akan berlaku seketika untuk Mobile App dan Web Admin.
                    </Text>
                  </View>
                </View>

                {/* Input Kata Sandi Baru */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Kata Sandi Baru *</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="lock-closed-outline" size={18} color="#64748b" style={styles.inputIcon} />
                    <TextInput
                      style={styles.textInput}
                      value={newPassword}
                      onChangeText={setNewPassword}
                      placeholder="Minimal 6 karakter..."
                      placeholderTextColor="#64748b"
                      secureTextEntry={!showNewPassword}
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      onPress={() => setShowNewPassword(!showNewPassword)}
                      style={styles.eyeBtn}
                    >
                      <Ionicons
                        name={showNewPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#94a3b8"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Input Konfirmasi Kata Sandi */}
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Konfirmasi Kata Sandi Baru *</Text>
                  <View style={styles.inputWrapper}>
                    <Ionicons name="lock-closed-outline" size={18} color="#64748b" style={styles.inputIcon} />
                    <TextInput
                      style={styles.textInput}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                      placeholder="Ketik ulang kata sandi..."
                      placeholderTextColor="#64748b"
                      secureTextEntry={!showConfirmPassword}
                      autoCapitalize="none"
                    />
                    <TouchableOpacity
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                      style={styles.eyeBtn}
                    >
                      <Ionicons
                        name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#94a3b8"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Submit Change Password Button */}
                <TouchableOpacity
                  style={[styles.savePwdBtn, savingPassword && styles.btnDisabled]}
                  onPress={handleChangePassword}
                  disabled={savingPassword}
                  activeOpacity={0.8}
                >
                  {savingPassword ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <Ionicons name="key" size={16} color="#fff" />
                      <Text style={styles.savePwdBtnText}>PERBARUI KATA SANDI</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      {/* Full-Screen Photo Preview Modal */}
      <Modal
        visible={showPhotoPreview}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPhotoPreview(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.94)', justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <TouchableOpacity
            onPress={() => setShowPhotoPreview(false)}
            style={{ position: 'absolute', top: 48, right: 20, padding: 10, backgroundColor: '#1e293b', borderRadius: 20 }}
          >
            <Ionicons name="close" size={24} color="#ffffff" />
          </TouchableOpacity>
          <Image
            source={{ uri: resolvedPhotoUri }}
            style={{ width: '92%', height: '65%', borderRadius: 16 }}
            resizeMode="contain"
          />
          <Text style={{ color: '#e2e8f0', fontSize: 15, fontWeight: '700', marginTop: 16 }}>
            {user.full_name}
          </Text>
          <Text style={{ color: '#10b981', fontSize: 12, marginTop: 4 }}>
            {user.base_face_photo_url ? 'Foto Wajah Terdaftar (Absensi)' : 'Foto Profil'}
          </Text>
        </View>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.85)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    paddingHorizontal: 20,
    paddingTop: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  headerTitleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#090d16',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginTop: 14,
  },
  avatarImg: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  userMeta: {
    flex: 1,
    marginLeft: 14,
  },
  fullName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  emailText: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
  },
  rolePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    marginTop: 6,
  },
  roleText: {
    fontSize: 10,
    fontWeight: '700',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#090d16',
    borderRadius: 12,
    padding: 3,
    marginTop: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: '#1e293b',
  },
  tabText: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#10b981',
    fontWeight: '700',
  },
  body: {
    maxHeight: 400,
  },
  profileSection: {
    gap: 10,
  },
  infoCard: {
    backgroundColor: '#090d16',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  infoLabel: {
    fontSize: 11,
    color: '#64748b',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 13,
    color: '#e2e8f0',
    fontWeight: '500',
  },
  storeTagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  storeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  storeTagText: {
    fontSize: 11,
    color: '#a7f3d0',
    fontWeight: '500',
  },
  passwordSection: {
    gap: 14,
  },
  passwordNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    borderRadius: 14,
    padding: 12,
  },
  noticeTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#10b981',
    marginBottom: 2,
  },
  noticeSub: {
    fontSize: 10.5,
    color: '#94a3b8',
    lineHeight: 15,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 12,
    color: '#cbd5e1',
    fontWeight: '600',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#090d16',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  inputIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 13,
    color: '#fff',
  },
  eyeBtn: {
    padding: 6,
  },
  savePwdBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#059669',
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  savePwdBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
});

