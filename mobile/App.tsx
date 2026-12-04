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
          <View style={styles.headerLogo}>
            <Ionicons name="shield-checkmark" size={16} color="#10b981" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>SALES TRACKING</Text>
            <Text style={styles.headerUser} numberOfLines={1}>
              {user.full_name} •{' '}
              <Text style={{ color: '#10b981', fontWeight: 'bold' }}>{user.role.toUpperCase()}</Text>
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

          {/* Virtual Assistant AI Button */}
          <TouchableOpacity
            style={[
              styles.notifBtn,
              {
                borderColor: 'rgba(16, 185, 129, 0.4)',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
              },
            ]}
            onPress={() => setShowAssistantModal(true)}
            activeOpacity={0.7}
            accessibilityLabel="Virtual Assistant AI"
          >
            <Ionicons name="sparkles" size={18} color="#10b981" />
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

      {/* Floating Logo Button to Start Chat with Virtual Assistant */}
      {!showAssistantModal && user && (
        <TouchableOpacity
          style={styles.floatingAssistantBtn}
          onPress={() => setShowAssistantModal(true)}
          activeOpacity={0.85}
          accessibilityLabel="Start Chat dengan Virtual Assistant"
        >
          <View style={styles.floatingAssistantInner}>
            <Ionicons name="sparkles" size={22} color="#ffffff" />
            <View style={styles.floatingAssistantBadge}>
              <Text style={styles.floatingAssistantBadgeText}>AI</Text>
            </View>
          </View>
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
            color={activeTab === 'dashboard' ? '#10b981' : '#64748b'}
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
              color={activeTab === 'sales' ? '#10b981' : '#64748b'}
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
              color={activeTab === 'attendance' ? '#10b981' : '#64748b'}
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
                color={activeTab === 'leaves' ? '#10b981' : '#64748b'}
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
              color={activeTab === 'benefits' ? '#10b981' : '#64748b'}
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
              color={activeTab === 'customers' ? '#10b981' : '#64748b'}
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
              color={activeTab === 'users' ? '#10b981' : '#64748b'}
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
              color={activeTab === 'stores' ? '#10b981' : '#64748b'}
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
              color={activeTab === 'mpp' ? '#10b981' : '#64748b'}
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
              color={activeTab === 'settings' ? '#10b981' : '#64748b'}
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
  safeArea: { flex: 1, backgroundColor: '#020617' },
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
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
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
  headerLogo: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 12, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
  headerUser: { fontSize: 10, color: '#94a3b8', marginTop: 1 },
  logoutBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileTriggerBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#1e293b',
    borderWidth: 1.5,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  headerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 10,
  },
  avatarStatusBadge: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#020617',
  },
  notifBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifBtnActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  notifBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#ef4444',
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#0f172a',
  },
  notifBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  bottomNavDot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
    borderWidth: 1,
    borderColor: '#0f172a',
  },
  screenContainer: { flex: 1 },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  navText: { fontSize: 9, color: '#64748b', marginTop: 3, fontWeight: '500' },
  navTextActive: { color: '#10b981', fontWeight: '700' },
  floatingAssistantBtn: {
    position: 'absolute',
    bottom: 65,
    right: 18,
    zIndex: 9999,
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 10,
    elevation: 8,
  },
  floatingAssistantInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#34d399',
  },
  floatingAssistantBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#020617',
    borderWidth: 1.5,
    borderColor: '#10b981',
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  floatingAssistantBadgeText: {
    color: '#10b981',
    fontSize: 8,
    fontWeight: '900',
  },
});
