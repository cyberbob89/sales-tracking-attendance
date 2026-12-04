import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  Image,
  TouchableWithoutFeedback,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { UserProfile } from '../types';

export type AvailabilityStatus = 'online' | 'field' | 'break' | 'away';

interface UserProfileMenuModalProps {
  visible: boolean;
  onClose: () => void;
  user: UserProfile;
  availabilityStatus: AvailabilityStatus;
  onStatusChange: (status: AvailabilityStatus) => void;
  onOpenProfile: () => void;
  onOpenSettings?: () => void;
  onLogout: () => void;
}

export const STATUS_CONFIG: Record<
  AvailabilityStatus,
  { label: string; sub: string; dotColor: string }
> = {
  online: {
    label: 'Online / Aktif',
    sub: 'Siaga di dashboard & kantor',
    dotColor: '#10b981',
  },
  field: {
    label: 'Di Lapangan / Toko',
    sub: 'Sedang bertugas visit toko',
    dotColor: '#3b82f6',
  },
  break: {
    label: 'Sedang Istirahat',
    sub: 'Jam istirahat kerja',
    dotColor: '#f59e0b',
  },
  away: {
    label: 'Away / Off Duty',
    sub: 'Sedang tidak aktif bertugas',
    dotColor: '#94a3b8',
  },
};

export const UserProfileMenuModal: React.FC<UserProfileMenuModalProps> = ({
  visible,
  onClose,
  user,
  availabilityStatus,
  onStatusChange,
  onOpenProfile,
  onOpenSettings,
  onLogout,
}) => {
  const [showPhotoPreview, setShowPhotoPreview] = useState(false);
  const currentStatusInfo = STATUS_CONFIG[availabilityStatus] || STATUS_CONFIG.online;
  const resolvedPhotoUri =
    user.base_face_photo_url ||
    user.avatar_url ||
    `https://api.dicebear.com/7.x/avataaars/png?seed=${user.id}`;

  const roleBadgeStyle = () => {
    switch (user.role) {
      case 'admin':
        return {
          bg: '#581c87',
          border: '#a855f7',
          text: '#e9d5ff',
          label: 'Administrator',
        };
      case 'team_leader':
        return {
          bg: '#1e3a8a',
          border: '#3b82f6',
          text: '#bfdbfe',
          label: 'Team Leader',
        };
      default:
        return {
          bg: '#064e3b',
          border: '#10b981',
          text: '#a7f3d0',
          label: 'Sales Staf',
        };
    }
  };

  const roleInfo = roleBadgeStyle();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.menuCard}>
              {/* Top User Info Card */}
              <View style={styles.userCard}>
                <TouchableOpacity
                  style={styles.avatarWrapper}
                  onPress={() => setShowPhotoPreview(true)}
                  activeOpacity={0.8}
                >
                  <Image
                    source={{ uri: resolvedPhotoUri }}
                    style={styles.avatarImg}
                  />
                  <View
                    style={[
                      styles.avatarDot,
                      { backgroundColor: currentStatusInfo.dotColor },
                    ]}
                  />
                </TouchableOpacity>

                <View style={styles.userInfo}>
                  <Text style={styles.userName} numberOfLines={1}>
                    {user.full_name}
                  </Text>
                  <Text style={styles.userEmail} numberOfLines={1}>
                    {user.email}
                  </Text>
                  <View
                    style={[
                      styles.rolePill,
                      {
                        backgroundColor: roleInfo.bg,
                        borderColor: roleInfo.border,
                      },
                    ]}
                  >
                    <Text style={[styles.roleText, { color: roleInfo.text }]}>
                      {roleInfo.label}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Status Ketersediaan Section */}
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>STATUS KETERSEDIAAN</Text>
                <Text
                  style={[
                    styles.currentStatusLabel,
                    { color: currentStatusInfo.dotColor },
                  ]}
                >
                  {currentStatusInfo.label}
                </Text>
              </View>

              <View style={styles.statusList}>
                {(
                  ['online', 'field', 'break', 'away'] as AvailabilityStatus[]
                ).map((key) => {
                  const item = STATUS_CONFIG[key];
                  const isSelected = availabilityStatus === key;

                  return (
                    <TouchableOpacity
                      key={key}
                      style={[
                        styles.statusRow,
                        isSelected && styles.statusRowActive,
                      ]}
                      onPress={() => onStatusChange(key)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.statusRowLeft}>
                        <View
                          style={[
                            styles.statusDot,
                            { backgroundColor: item.dotColor },
                          ]}
                        />
                        <View>
                          <Text
                            style={[
                              styles.statusName,
                              isSelected && { color: '#fff', fontWeight: 'bold' },
                            ]}
                          >
                            {item.label}
                          </Text>
                          <Text style={styles.statusSub}>{item.sub}</Text>
                        </View>
                      </View>
                      {isSelected && (
                        <Ionicons
                          name="checkmark"
                          size={18}
                          color="#10b981"
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Navigation Actions Divider */}
              <View style={styles.divider} />

              {/* Action Menus */}
              <View style={styles.actionList}>
                {/* 1. Data Profil Saya (Opens Profile & Password Change) */}
                <TouchableOpacity
                  style={styles.actionRow}
                  onPress={() => {
                    onClose();
                    onOpenProfile();
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.actionIconBox, { backgroundColor: '#134e4a' }]}>
                    <Ionicons name="person-outline" size={18} color="#2dd4bf" />
                  </View>
                  <View style={styles.actionTextBox}>
                    <Text style={styles.actionTitle}>Data Profil Saya</Text>
                    <Text style={styles.actionSubtitle}>
                      Lihat profil, tim, toko & ubah password
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#64748b" />
                </TouchableOpacity>

                {/* 2. Pengaturan Sistem (if handler supplied) */}
                {onOpenSettings && (
                  <TouchableOpacity
                    style={styles.actionRow}
                    onPress={() => {
                      onClose();
                      onOpenSettings();
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.actionIconBox, { backgroundColor: '#1e3a8a' }]}>
                      <Ionicons name="settings-outline" size={18} color="#60a5fa" />
                    </View>
                    <View style={styles.actionTextBox}>
                      <Text style={styles.actionTitle}>Pengaturan Sistem</Text>
                      <Text style={styles.actionSubtitle}>
                        RBAC, Benefit & Konfigurasi
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#64748b" />
                  </TouchableOpacity>
                )}

                {/* 3. Gaya Tampilan Tema */}
                <View style={styles.actionRow}>
                  <View style={[styles.actionIconBox, { backgroundColor: '#581c87' }]}>
                    <Ionicons name="sparkles-outline" size={18} color="#c084fc" />
                  </View>
                  <View style={styles.actionTextBox}>
                    <Text style={styles.actionTitle}>Gaya Tampilan Tema</Text>
                    <Text style={styles.actionSubtitle}>
                      Pilih palet warna dashboard
                    </Text>
                  </View>
                  <Text style={styles.themeBadge}>Dark Slate</Text>
                </View>

                {/* 4. Keluar Akun (Logout) */}
                <TouchableOpacity
                  style={[styles.actionRow, styles.logoutRow]}
                  onPress={() => {
                    onClose();
                    onLogout();
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.actionIconBox, { backgroundColor: '#4c0519' }]}>
                    <Ionicons name="log-out-outline" size={18} color="#f43f5e" />
                  </View>
                  <View style={styles.actionTextBox}>
                    <Text style={[styles.actionTitle, { color: '#f43f5e' }]}>
                      Keluar Akun (Logout)
                    </Text>
                    <Text style={[styles.actionSubtitle, { color: '#fca5a5' }]}>
                      Akhiri sesi login saat ini
                    </Text>
                  </View>
                  <Ionicons name="arrow-forward" size={16} color="#f43f5e" />
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>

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
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.75)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: Platform.OS === 'ios' ? 54 : 45,
    paddingRight: 16,
  },
  menuCard: {
    width: 320,
    backgroundColor: '#0f172a',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 20,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#090d16',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 14,
  },
  avatarWrapper: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#334155',
  },
  avatarImg: {
    width: 42,
    height: 42,
    borderRadius: 12,
  },
  avatarDot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#0f172a',
  },
  userInfo: {
    flex: 1,
    marginLeft: 12,
  },
  userName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
  userEmail: {
    fontSize: 11,
    color: '#94a3b8',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    marginTop: 1,
  },
  rolePill: {
    alignSelf: 'flex-start',
    marginTop: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  roleText: {
    fontSize: 10,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.5,
  },
  currentStatusLabel: {
    fontSize: 10,
    fontWeight: '700',
  },
  statusList: {
    gap: 6,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#090d16',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  statusRowActive: {
    borderColor: '#059669',
    backgroundColor: 'rgba(6, 78, 59, 0.25)',
  },
  statusRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 10,
  },
  statusName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#e2e8f0',
  },
  statusSub: {
    fontSize: 9,
    color: '#64748b',
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#1e293b',
    marginVertical: 12,
  },
  actionList: {
    gap: 8,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 12,
  },
  logoutRow: {
    marginTop: 4,
    backgroundColor: 'rgba(244, 63, 94, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  actionIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionTextBox: {
    flex: 1,
    marginLeft: 10,
  },
  actionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#f1f5f9',
  },
  actionSubtitle: {
    fontSize: 9.5,
    color: '#64748b',
    marginTop: 1,
  },
  themeBadge: {
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    color: '#c084fc',
    backgroundColor: 'rgba(192, 132, 252, 0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(192, 132, 252, 0.3)',
  },
});

