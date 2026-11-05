import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Users, 
  Store, 
  Package, 
  Target, 
  Settings, 
  FileSpreadsheet, 
  LogOut, 
  Bell, 
  ShieldCheck, 
  Menu, 
  X, 
  Clock, 
  MapPin, 
  Sparkles,
  Route,
  CalendarCheck,
  Award,
  Wallet
} from 'lucide-react';
import { useAuthStore } from '../../features/auth/store/useAuthStore';
import { useThemeStore } from '../../features/theme/store/useThemeStore';
import { useRbacStore } from '../../features/settings/store/useRbacStore';
import { ThemePickerModal } from '../../features/theme/components/ThemePickerModal';
import { NotificationDropdown } from '../../features/notifications/components/NotificationDropdown';

interface LayoutProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ currentTab, onTabChange, children }) => {
  const { user, logout } = useAuthStore();
  const { currentTheme } = useThemeStore();
  const { hasMenuAccess, fetchPermissions } = useRbacStore();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showThemeModal, setShowThemeModal] = useState(false);

  React.useEffect(() => {
    fetchPermissions();
  }, [fetchPermissions]);

  const navigationItems = [
    { id: 'dashboard', label: 'Dashboard Utama', icon: LayoutDashboard },
    { id: 'users', label: 'Manajemen User', icon: Users, badge: 'FR-13' },
    { id: 'assignments', label: 'List Penempatan', icon: MapPin, badge: 'FR-14' },
    { id: 'attendance', label: 'Absensi Multi-Toko', icon: Clock, badge: 'LIVE' },
    { id: 'visits', label: 'Rute & Kunjungan Toko', icon: Route, badge: 'FR-18' },
    { id: 'leave', label: 'Pengajuan Cuti & Izin', icon: CalendarCheck, badge: 'FR-19' },
    { id: 'benefits', label: 'Benefit & Reimbursement', icon: Wallet, badge: 'KLAIM' },
    { id: 'stores', label: 'Master Toko & Cabang', icon: Store },
    { id: 'products', label: 'Katalog & Harga Master', icon: Package, badge: 'FR-15' },
    { id: 'targets', label: 'Penetapan Target Omset', icon: Target, badge: 'FR-16' },
    { id: 'reports', label: 'Laporan Konsolidasi', icon: FileSpreadsheet },
    { id: 'incentives', label: 'Insentif & Komisi Sales', icon: Award, badge: 'FR-20' },
    { id: 'settings', label: 'Pengaturan Sistem', icon: Settings, badge: 'RBAC' },
  ];

  // Dynamic RBAC filtering based on current active user role
  const visibleNavigationItems = navigationItems.filter(item => 
    hasMenuAccess(user?.role, item.id)
  );

  return (
    <div 
      className="flex h-screen overflow-hidden font-sans transition-colors duration-300"
      style={{
        backgroundColor: 'var(--theme-bg, #0f172a)',
        color: 'var(--theme-text, #f8fafc)',
      }}
    >
      {/* Sidebar */}
      <aside 
        className={`${
          sidebarOpen ? 'w-64' : 'w-20'
        } transition-all duration-300 ease-in-out glass-panel border-r flex flex-col z-30`}
        style={{
          borderColor: 'var(--theme-border, rgba(255, 255, 255, 0.08))',
        }}
      >
        {/* Brand Header */}
        <div 
          className="h-16 flex items-center justify-between px-4 border-b"
          style={{ borderColor: 'var(--theme-border, rgba(255, 255, 255, 0.08))' }}
        >
          <div className="flex items-center space-x-3 overflow-hidden">
            <div 
              className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg shrink-0"
              style={{
                backgroundColor: 'var(--theme-primary, #10b981)',
                color: '#ffffff',
              }}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
            {sidebarOpen && (
              <div className="truncate">
                <span className="font-bold text-sm tracking-wide block">SALES TRACKING</span>
                <span 
                  className="text-[10px] font-medium tracking-wider uppercase"
                  style={{ color: 'var(--theme-primary, #10b981)' }}
                >
                  Web Admin Panel
                </span>
              </div>
            )}
          </div>
          <button 
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1.5 rounded-lg opacity-70 hover:opacity-100 hover:bg-black/10 transition-colors cursor-pointer"
          >
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation List (Filtered by RBAC) */}
        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {visibleNavigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center px-3 py-2.5 rounded-xl text-xs font-medium transition-all group cursor-pointer ${
                  isActive
                    ? 'shadow-md text-white keep-white'
                    : 'opacity-85 hover:opacity-100 hover:bg-black/10'
                }`}
                style={{
                  backgroundColor: isActive ? 'var(--theme-primary, #10b981)' : 'transparent',
                }}
                title={!sidebarOpen ? item.label : undefined}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white keep-white' : ''}`} />
                {sidebarOpen && (
                  <div className="flex-1 ml-3 flex items-center justify-between truncate text-left">
                    <span className="truncate">{item.label}</span>
                    {item.badge && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded font-mono bg-black/20 text-inherit opacity-90">
                        {item.badge}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </nav>

        {/* User Card & Logout */}
        <div 
          className="p-3 border-t bg-black/10"
          style={{ borderColor: 'var(--theme-border, rgba(255, 255, 255, 0.08))' }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5 overflow-hidden">
              <img 
                src={user?.avatar_url || 'https://api.dicebear.com/7.x/bottts/svg?seed=admin'} 
                alt="Avatar" 
                className="w-8 h-8 rounded-full border shrink-0" 
                style={{ borderColor: 'var(--theme-border, rgba(255, 255, 255, 0.1))' }}
              />
              {sidebarOpen && (
                <div className="truncate">
                  <p className="text-xs font-medium truncate">{user?.full_name}</p>
                  <p 
                    className="text-[10px] font-mono capitalize"
                    style={{ color: 'var(--theme-primary, #10b981)' }}
                  >
                    Role: {user?.role === 'team_leader' ? 'Team Leader' : user?.role}
                  </p>
                </div>
              )}
            </div>
            {sidebarOpen && (
              <button 
                onClick={logout}
                title="Keluar"
                className="p-1.5 opacity-70 hover:opacity-100 hover:text-red-400 rounded-lg hover:bg-black/10 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Navbar */}
        <header 
          className="h-16 glass-panel border-b px-6 flex items-center justify-between z-20 shrink-0"
          style={{ borderColor: 'var(--theme-border, rgba(255, 255, 255, 0.08))' }}
        >
          <div className="flex items-center space-x-3">
            <span className="text-xs font-semibold uppercase tracking-wider opacity-80">Panel Administrasi</span>
            <span className="opacity-50">/</span>
            <span 
              className="text-xs font-bold capitalize"
              style={{ color: 'var(--theme-primary, #10b981)' }}
            >
              {currentTab === 'settings' 
                ? 'Pengaturan Sistem' 
                : currentTab === 'theme' 
                ? 'Mode & Gaya Tampilan' 
                : currentTab.replace('-', ' ')}
            </span>
          </div>

          <div className="flex items-center space-x-3 sm:space-x-4">
            {/* Quick Theme Picker Pill Button matching user image */}
            <button
              onClick={() => setShowThemeModal(true)}
              className="flex items-center space-x-2 px-3.5 py-1.5 rounded-full border transition-all cursor-pointer shadow-sm hover:scale-105"
              style={{
                backgroundColor: 'var(--theme-surface, rgba(255, 255, 255, 0.2))',
                borderColor: 'var(--theme-border, rgba(0, 0, 0, 0.15))',
                color: 'var(--theme-text, #f8fafc)',
              }}
              title="Buka Koleksi 35 Pilihan Tema Warna"
            >
              <Sparkles className="w-3.5 h-3.5 text-pink-400 animate-pulse" />
              <span className="text-xs font-semibold capitalize">Tema: {currentTheme.name}</span>
              <span 
                className="w-2.5 h-2.5 rounded-full border border-white/30 shadow-sm"
                style={{ backgroundColor: currentTheme.colors.primary }}
              />
            </button>

            <div className="hidden md:flex items-center space-x-2 border px-3 py-1 rounded-full bg-black/10"
              style={{ borderColor: 'var(--theme-border, rgba(255, 255, 255, 0.1))' }}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="text-[11px] font-mono opacity-80">Supabase Connected</span>
            </div>

            {/* In-App Notifications Dropdown */}
            <NotificationDropdown onNavigateTab={onTabChange} />
          </div>
        </header>

        {/* Page Content Body */}
        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          {children}
        </main>
      </div>

      {/* Theme Picker Modal */}
      <ThemePickerModal 
        isOpen={showThemeModal} 
        onClose={() => setShowThemeModal(false)} 
      />
    </div>
  );
};
