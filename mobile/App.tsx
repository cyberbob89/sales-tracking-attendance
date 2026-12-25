import React, { useState, useEffect, useCallback } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  Image,
  StatusBar as RNStatusBar,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile } from './src/types';
import { LoginScreen } from './src/screens/LoginScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { AttendanceScreen } from './src/screens/AttendanceScreen';
import { LeaveScreen } from './src/screens/LeaveScreen';
import { BenefitScreen } from './src/screens/BenefitScreen';
import { CustomerScreen } from './src/screens/CustomerScreen';
import { SalesConsolidationScreen } from './src/screens/SalesConsolidationScreen';
import { UserManagementScreen } from './src/screens/UserManagementScreen';
import { StoreManagementScreen } from './src/screens/StoreManagementScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { MPPScreen } from './src/screens/MPPScreen';
import { NotificationModal } from './src/components/NotificationModal';
import {
  UserProfileMenuModal,
  AvailabilityStatus,
  STATUS_CONFIG,
} from './src/components/UserProfileMenuModal';
import { UserProfileDetailModal } from './src/components/UserProfileDetailModal';
import { VirtualAssistantModal } from './src/components/VirtualAssistantModal';
import { APP_COLORS } from './src/theme/tokens';
import { supabase } from './src/services/supabase';
import { fetchRolePermissions, canAccessMenu, RolePermissionsMap } from './src/services/rbac';
import { fetchUserNotifications } from './src/services/approval';

type TabType = 'dashboard' | 'sales' | 'attendance' | 'leaves' | 'benefits' | 'customers' | 'users' | 'stores' | 'mpp' | 'settings';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: any) {
    console.error('App Crash Caught by ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={{ flex: 1, backgroundColor: '#020617', padding: 24, justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#0f172a', padding: 20, borderRadius: 20, borderWidth: 1, borderColor: '#f43f5e' }}>
            <Ionicons name="alert-circle" size={40} color="#f43f5e" style={{ alignSelf: 'center', marginBottom: 10 }} />
            <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#fff', textAlign: 'center', marginBottom: 8 }}>
              Terjadi Kesalahan di Aplikasi Mobile
            </Text>
            <Text style={{ fontSize: 12, color: '#fca5a5', textAlign: 'center', marginBottom: 16 }}>
              {this.state.error?.message || 'Silakan muat ulang aplikasi.'}
            </Text>
            <TouchableOpacity
              style={{ backgroundColor: '#059669', padding: 12, borderRadius: 12, alignItems: 'center' }}
              onPress={() => this.setState({ hasError: false, error: null })}
            >
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>Muat Ulang Aplikasi</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      );
    }
    return this.props.children;
  }
}

function MainApp() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [initializing, setInitializing] = useState(true);
  const [userPermissions, setUserPermissions] = useState<RolePermissionsMap>({});
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [showProfileMenuModal, setShowProfileMenuModal] = useState(false);
  const [showProfileDetailModal, setShowProfileDetailModal] = useState(false);
  const [showAssistantModal, setShowAssistantModal] = useState(false);
  const [availabilityStatus, setAvailabilityStatus] = useState<AvailabilityStatus>('online');

  const loadNotificationsCount = useCallback(async (userId: string) => {
    try {
      const list = await fetchUserNotifications(userId);
      const unread = list.filter((n) => !n.is_read).length;
      setUnreadNotifCount(unread);
    } catch (err) {
      console.warn('Failed loading notification count:', err);
    }
  }, []);

  const loadPermissions = useCallback(async (role: string) => {
    try {
      const perms = await fetchRolePermissions(role);
      setUserPermissions(perms);
    } catch (err) {
      console.warn('Failed loading role permissions:', err);
    }
  }, []);

  // Restore saved session on launch
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const saved = await AsyncStorage.getItem('user_session');
        if (saved) {
          const parsed = JSON.parse(saved);

          // Verify platform permission: Mobile Login
          if (parsed.role) {
            const { data: mobPerm } = await supabase
              .from('role_menu_permissions')
              .select('can_view')
              .eq('role', parsed.role)
              .eq('menu_id', 'login_mobile')
              .maybeSingle();

            if (mobPerm && mobPerm.can_view === false) {
              await AsyncStorage.removeItem('user_session');
              setUser(null);
              Alert.alert(
                'Akses Dinonaktifkan',
                `Izin login Mobile App untuk role ${parsed.role} telah dinonaktifkan oleh Administrator.`
              );
              return;
            }
          }

          // Sync latest profile fields including base_face_photo_url
          if (parsed.id) {
            const { data: latestProf } = await supabase
              .from('profiles')
              .select('full_name, avatar_url, base_face_photo_url, role')
              .eq('id', parsed.id)
              .maybeSingle();
            if (latestProf) {
              parsed.full_name = latestProf.full_name || parsed.full_name;
              parsed.avatar_url = latestProf.avatar_url || parsed.avatar_url;
              parsed.base_face_photo_url = latestProf.base_face_photo_url || parsed.base_face_photo_url;
              parsed.role = latestProf.role || parsed.role;
              await AsyncStorage.setItem('user_session', JSON.stringify(parsed));
            }
          }

          setUser(parsed);
          if (parsed.role) {
            loadPermissions(parsed.role);
          }
          if (parsed.id) {
            loadNotificationsCount(parsed.id);
          }
        }
      } catch (err) {
        console.warn('Failed restoring session:', err);
      } finally {
        setTimeout(() => setInitializing(false), 1200);
      }
    };
    restoreSession();
  }, [loadPermissions, loadNotificationsCount]);

  // Periodic notification count poll
  useEffect(() => {
    if (user?.id) {
      const interval = setInterval(() => {
        loadNotificationsCount(user.id);
      }, 15000);
      return () => clearInterval(interval);
    }
  }, [user?.id, loadNotificationsCount]);

  const refreshUserProfile = useCallback(async (userId: string) => {
    try {
      const { data: latestProf } = await supabase
        .from('profiles')
        .select('full_name, avatar_url, base_face_photo_url, role')
        .eq('id', userId)
        .maybeSingle();
      if (latestProf) {
        setUser((prev) => {
          if (!prev) return prev;
          const updated: UserProfile = {
            ...prev,
            full_name: latestProf.full_name || prev.full_name,
            avatar_url: latestProf.avatar_url || prev.avatar_url,
            base_face_photo_url: latestProf.base_face_photo_url || prev.base_face_photo_url,
            role: latestProf.role || prev.role,
          };
          AsyncStorage.setItem('user_session', JSON.stringify(updated)).catch(() => {});
          return updated;
        });
      }
    } catch (err) {
      console.warn('Failed refreshing user profile:', err);
    }
  }, []);

  const handleLoginSuccess = (u: UserProfile) => {
    setUser(u);
    if (u.role) {
      loadPermissions(u.role);
    }
    if (u.id) {
      loadNotificationsCount(u.id);
      refreshUserProfile(u.id);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Konfirmasi Keluar',
      `Apakah Anda yakin ingin keluar dari akun ${user?.full_name || ''}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Keluar',
          style: 'destructive',
          onPress: async () => {
            try {
              await AsyncStorage.removeItem('user_session');
              setUser(null);
              setUserPermissions({});
              setActiveTab('dashboard');
            } catch (err) {
              console.warn('Logout error:', err);
            }
          },
        },
      ]
    );
  };

  if (initializing) {
    return (
      <View style={styles.loadingContainer}>
        <StatusBar style="dark" />
        <Image
          source={require('./assets/splash-icon.png')}
          style={styles.splashLogo}
          resizeMode="contain"
        />
        <ActivityIndicator size="small" color="#0284c7" style={{ marginTop: 20 }} />
        <Text style={styles.loadingText}>Memuat Sales Tracking...</Text>
      </View>
    );
  }

  // If not logged in, show Login Screen
  if (!user) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
      </SafeAreaView>
    );
  }

  // Dynamic Screen Routing based on activeTab & RBAC permissions
  const renderScreen = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <DashboardScreen
            user={user}
            onNavigate={(t) => setActiveTab(t as TabType)}
            permissions={userPermissions}
            onRefreshPermissions={() => loadPermissions(user.role)}
            unreadNotifCount={unreadNotifCount}
            onOpenNotifications={() => setShowNotifModal(true)}
          />
        );
      case 'sales':
        return <SalesConsolidationScreen user={user} onNavigateHome={() => setActiveTab('dashboard')} />;
      case 'attendance':
        return <AttendanceScreen user={user} />;
      case 'leaves':
        return <LeaveScreen user={user} />;
      case 'benefits':
        return <BenefitScreen user={user} onNavigateHome={() => setActiveTab('dashboard')} />;
      case 'customers':
        return <CustomerScreen user={user} onBack={() => setActiveTab('dashboard')} />;
      case 'users':
        return (
          <UserManagementScreen
            currentUser={user}
            onNavigateHome={() => setActiveTab('dashboard')}
            permission={userPermissions['users']}
          />
        );
      case 'stores':
        return (
          <StoreManagementScreen
            user={user}
            onNavigateHome={() => setActiveTab('dashboard')}
            permission={userPermissions['stores']}
          />
        );
      case 'mpp':
        return <MPPScreen user={user} onBack={() => setActiveTab('dashboard')} />;
      case 'settings':
        return (
          <SettingsScreen
            user={user}
            onLogout={handleLogout}
            onNavigateHome={() => setActiveTab('dashboard')}
            permission={userPermissions['settings']}
          />
        );
      default:
        return (
          <DashboardScreen
            user={user}
            onNavigate={(t) => setActiveTab(t as TabType)}
            permissions={userPermissions}
            onRefreshPermissions={() => loadPermissions(user.role)}
            unreadNotifCount={unreadNotifCount}
            onOpenNotifications={() => setShowNotifModal(true)}
          />
        );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />

      {/* Global Mobile Top Header */}
      <View style={styles.topHeader}>
        <View style={styles.headerLeft}>
          <Image source={require('./assets/icon.png')} style={styles.headerLogoImg} />
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>Sales Tracking</Text>
            <Text style={styles.headerUser} numberOfLines={1}>
              {user.full_name} ·{' '}
              <Text style={{ color: APP_COLORS.primaryLight, fontWeight: '600' }}>
                {user.role.replace('_', ' ').toUpperCase()}
              </Text>
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          {/* In-App Notification Bell Button */}
          <TouchableOpacity
            style={[
              styles.notifBtn,
              unreadNotifCount > 0 && styles.notifBtnActive,
            ]}
            onPress={() => setShowNotifModal(true)}
            activeOpacity={0.7}
            accessibilityLabel="Notifikasi"
          >
            <Ionicons
              name={unreadNotifCount > 0 ? 'notifications' : 'notifications-outline'}
              size={20}
              color={unreadNotifCount > 0 ? '#10b981' : '#f1f5f9'}
            />
            {unreadNotifCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>
                  {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          {/* User Profile Avatar / Menu Trigger Button */}
          <TouchableOpacity
            style={styles.profileTriggerBtn}
            onPress={() => {
              if (user?.id) refreshUserProfile(user.id);
              setShowProfileMenuModal(true);
            }}
            activeOpacity={0.7}
            accessibilityLabel="Menu Profil Pengguna"
          >
            <Image
              source={{
                uri:
                  user.base_face_photo_url ||
                  user.avatar_url ||
                  `https://api.dicebear.com/7.x/avataaars/png?seed=${user.id}`,
              }}
              style={styles.headerAvatar}
            />
            <View
              style={[
                styles.avatarStatusBadge,
                { backgroundColor: STATUS_CONFIG[availabilityStatus]?.dotColor || '#10b981' },
              ]}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Screen Viewport */}
      <View style={styles.screenContainer}>{renderScreen()}</View>

      {/* Profile Menu Dropdown Sheet (matches Web style) */}
      {showProfileMenuModal && user && (
        <UserProfileMenuModal
          visible={showProfileMenuModal}
          onClose={() => setShowProfileMenuModal(false)}
          user={user}
          availabilityStatus={availabilityStatus}
          onStatusChange={(st) => setAvailabilityStatus(st)}
          onOpenProfile={() => setShowProfileDetailModal(true)}
          onOpenSettings={
            user.role === 'admin' || canAccessMenu(userPermissions, 'settings')
              ? () => setActiveTab('settings')
              : undefined
          }
          onLogout={handleLogout}
        />
      )}

      {/* User Profile Detail & Password Change Modal */}
      {showProfileDetailModal && user && (
        <UserProfileDetailModal
          visible={showProfileDetailModal}
          onClose={() => setShowProfileDetailModal(false)}
          user={user}
        />
      )}

      {/* In-App Notification Modal */}
      {showNotifModal && user && (
        <NotificationModal
          visible={showNotifModal}
          user={user}
          onClose={() => setShowNotifModal(false)}
          onNotificationsUpdated={() => loadNotificationsCount(user.id)}
          onSelectNotification={(item) => {
            if (item.type?.startsWith('leave_')) {
              setActiveTab('leaves');
            } else if (item.type?.startsWith('reimbursement_')) {
              setActiveTab('benefits');
            }
          }}
        />
      )}

      {/* Virtual Assistant AI Modal */}
      {showAssistantModal && user && (
        <VirtualAssistantModal
          visible={showAssistantModal}
          user={user}
          onClose={() => setShowAssistantModal(false)}
        />
      )}

      {/* Floating Circular Logo Button to Start Chat with Sales Assistant */}
      {!showAssistantModal && user && (
        <TouchableOpacity
          style={styles.floatingAssistantBtn}
          onPress={() => setShowAssistantModal(true)}
          activeOpacity={0.85}
          accessibilityLabel="Buka Sales Assistant"
        >
          <Image
            source={require('./assets/icon.png')}
            style={styles.floatingAssistantLogo}
            resizeMode="cover"
          />
        </TouchableOpacity>
      )}

      {/* Dynamic Bottom Navigation Bar conforming to RBAC permissions */}
      <View style={styles.bottomNav}>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('dashboard')}
        >
          <Ionicons
            name={activeTab === 'dashboard' ? 'grid' : 'grid-outline'}
            size={20}
            color={activeTab === 'dashboard' ? APP_COLORS.primaryLight : APP_COLORS.textDim}
          />
          <Text style={[styles.navText, activeTab === 'dashboard' && styles.navTextActive]}>
            Beranda
          </Text>
        </TouchableOpacity>

        {canAccessMenu(userPermissions, 'reports') && (
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('sales')}
          >
            <Ionicons
              name={activeTab === 'sales' ? 'trending-up' : 'trending-up-outline'}
              size={20}
              color={activeTab === 'sales' ? APP_COLORS.primaryLight : APP_COLORS.textDim}
            />
            <Text style={[styles.navText, activeTab === 'sales' && styles.navTextActive]}>
              Penjualan
            </Text>
          </TouchableOpacity>
        )}

        {canAccessMenu(userPermissions, 'attendance') && (
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('attendance')}
          >
            <Ionicons
              name={activeTab === 'attendance' ? 'finger-print' : 'finger-print-outline'}
              size={20}
              color={activeTab === 'attendance' ? APP_COLORS.primaryLight : APP_COLORS.textDim}
            />
            <Text style={[styles.navText, activeTab === 'attendance' && styles.navTextActive]}>
              Absensi
            </Text>
          </TouchableOpacity>
        )}

        {canAccessMenu(userPermissions, 'leave') && (
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('leaves')}
          >
            <View style={{ position: 'relative' }}>
              <Ionicons
                name={activeTab === 'leaves' ? 'calendar' : 'calendar-outline'}
                size={20}
                color={activeTab === 'leaves' ? APP_COLORS.primaryLight : APP_COLORS.textDim}
              />
              {unreadNotifCount > 0 && (
                <View style={styles.bottomNavDot} />
              )}
            </View>
            <Text style={[styles.navText, activeTab === 'leaves' && styles.navTextActive]}>
              Cuti
            </Text>
          </TouchableOpacity>
        )}

        {/* Dynamic RBAC: Benefit & Reimbursement */}
        {canAccessMenu(userPermissions, 'benefits') && (
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('benefits')}
          >
            <Ionicons
              name={activeTab === 'benefits' ? 'wallet' : 'wallet-outline'}
              size={20}
              color={activeTab === 'benefits' ? APP_COLORS.primaryLight : APP_COLORS.textDim}
            />
            <Text style={[styles.navText, activeTab === 'benefits' && styles.navTextActive]}>
              Benefit
            </Text>
          </TouchableOpacity>
        )}

        {/* Dynamic RBAC: Customer & X2C */}
        {canAccessMenu(userPermissions, 'customers') && (
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('customers')}
          >
            <Ionicons
              name={activeTab === 'customers' ? 'heart-circle' : 'heart-circle-outline'}
              size={20}
              color={activeTab === 'customers' ? APP_COLORS.primaryLight : APP_COLORS.textDim}
            />
            <Text style={[styles.navText, activeTab === 'customers' && styles.navTextActive]}>
              Customer
            </Text>
          </TouchableOpacity>
        )}

        {/* Dynamic RBAC: Manajemen User (Muncul jika can_view users = true) */}
        {canAccessMenu(userPermissions, 'users') && (
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('users')}
          >
            <Ionicons
              name={activeTab === 'users' ? 'people' : 'people-outline'}
              size={20}
              color={activeTab === 'users' ? APP_COLORS.primaryLight : APP_COLORS.textDim}
            />
            <Text style={[styles.navText, activeTab === 'users' && styles.navTextActive]}>
              User
            </Text>
          </TouchableOpacity>
        )}

        {/* Dynamic RBAC: Master Toko */}
        {canAccessMenu(userPermissions, 'stores') && (
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('stores')}
          >
            <Ionicons
              name={activeTab === 'stores' ? 'storefront' : 'storefront-outline'}
              size={20}
              color={activeTab === 'stores' ? APP_COLORS.primaryLight : APP_COLORS.textDim}
            />
            <Text style={[styles.navText, activeTab === 'stores' && styles.navTextActive]}>
              Toko
            </Text>
          </TouchableOpacity>
        )}

        {/* Dynamic RBAC: Man Power Planning (MPP) */}
        {(canAccessMenu(userPermissions, 'mpp_jobs') || canAccessMenu(userPermissions, 'mpp_applicants')) && (
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('mpp')}
          >
            <Ionicons
              name={activeTab === 'mpp' ? 'briefcase' : 'briefcase-outline'}
              size={20}
              color={activeTab === 'mpp' ? APP_COLORS.primaryLight : APP_COLORS.textDim}
            />
            <Text style={[styles.navText, activeTab === 'mpp' && styles.navTextActive]}>
              MPP
            </Text>
          </TouchableOpacity>
        )}

        {/* Dynamic RBAC: Pengaturan Sistem */}
        {canAccessMenu(userPermissions, 'settings') && (
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('settings')}
          >
            <Ionicons
              name={activeTab === 'settings' ? 'settings' : 'settings-outline'}
              size={20}
              color={activeTab === 'settings' ? APP_COLORS.primaryLight : APP_COLORS.textDim}
            />
            <Text style={[styles.navText, activeTab === 'settings' && styles.navTextActive]}>
              Setting
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: APP_COLORS.bg },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#f4f5f7',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  splashLogo: {
    width: '88%',
    maxWidth: 340,
    height: 210,
  },
  loadingText: { color: '#475569', fontSize: 13, fontWeight: '600', marginTop: 10 },
  topHeader: {
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 28) + 8 : 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: APP_COLORS.surface,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: APP_COLORS.border,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginRight: 8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  headerLogoImg: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
  },
  headerTitle: { fontSize: 13, fontWeight: '700', color: APP_COLORS.text },
  headerUser: { fontSize: 11, color: APP_COLORS.textMuted, marginTop: 1 },
  logoutBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: APP_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileTriggerBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: APP_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  headerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 9,
  },
  avatarStatusBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: APP_COLORS.bg,
  },
  notifBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: APP_COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: APP_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifBtnActive: {
    backgroundColor: 'rgba(13, 148, 136, 0.14)',
    borderColor: 'rgba(20, 184, 166, 0.4)',
  },
  notifBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: APP_COLORS.danger,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: APP_COLORS.surface,
  },
  notifBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  bottomNavDot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: APP_COLORS.danger,
    borderWidth: 1,
    borderColor: APP_COLORS.surface,
  },
  screenContainer: { flex: 1 },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: APP_COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: APP_COLORS.border,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  navText: { fontSize: 10, color: APP_COLORS.textDim, marginTop: 3, fontWeight: '500' },
  navTextActive: { color: APP_COLORS.primaryLight, fontWeight: '700' },
  floatingAssistantBtn: {
    position: 'absolute',
    bottom: 68,
    right: 16,
    zIndex: 9999,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: APP_COLORS.surface,
    borderWidth: 1.5,
    borderColor: APP_COLORS.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  floatingAssistantLogo: {
    width: '100%',
    height: '100%',
  },
});
