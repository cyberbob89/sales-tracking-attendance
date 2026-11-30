import React, { useState, useEffect, useRef } from 'react';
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
  Wallet,
  HeartHandshake,
  Briefcase,
  CreditCard,
  ClipboardCheck,
  Boxes,
  User,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Check
} from 'lucide-react';
import { useAuthStore } from '../../features/auth/store/useAuthStore';
import { useThemeStore } from '../../features/theme/store/useThemeStore';
import { useRbacStore } from '../../features/settings/store/useRbacStore';
import { ThemePickerModal } from '../../features/theme/components/ThemePickerModal';
import { NotificationDropdown } from '../../features/notifications/components/NotificationDropdown';
import { UserProfileModal } from '../../features/auth/components/UserProfileModal';
import { VirtualAssistantWidget } from '../../features/assistant/components/VirtualAssistantWidget';
import { useAssistantStore } from '../../features/assistant/store/useAssistantStore';

export type UserPresenceStatus = 'online' | 'field' | 'break' | 'offline';

const STATUS_CONFIG: Record<UserPresenceStatus, { label: string; sub: string; dot: string; text: string; bg: string; border: string }> = {
  online: { 
    label: 'Online / Aktif', 
    sub: 'Siaga di dashboard & kantor', 
    dot: 'bg-emerald-500', 
    text: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/30'
  },
  field: { 
    label: 'Di Lapangan / Toko', 
    sub: 'Sedang bertugas visit toko', 
    dot: 'bg-blue-500', 
    text: 'text-blue-400',
    bg: 'bg-blue-500/10',
    border: 'border-blue-500/30'
  },
  break: { 
    label: 'Sedang Istirahat', 
    sub: 'Jam istirahat kerja', 
    dot: 'bg-amber-500', 
    text: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/30'
  },
  offline: { 
    label: 'Away / Off Duty', 
    sub: 'Sedang tidak aktif bertugas', 
    dot: 'bg-slate-400', 
    text: 'text-slate-400',
    bg: 'bg-slate-500/10',
    border: 'border-slate-500/30'
  },
};

export interface SubMenuItem {
  id: string;
  label: string;
  badge?: string;
  rbacMenuId?: string;
}

export interface NavigationItem {
  id: string;
  label: string;
  icon: any;
  badge?: string;
  rbacMenuId?: string;
  subItems?: SubMenuItem[];
}

interface LayoutProps {
  currentTab: string;
  currentSubTab?: string;
  onTabChange: (tab: string, subTab?: string) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ 
  currentTab, 
  currentSubTab, 
  onTabChange, 
  children 
}) => {
  const { user, logout } = useAuthStore();
  const { currentTheme } = useThemeStore();
  const { hasMenuAccess, fetchPermissions } = useRbacStore();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [userStatus, setUserStatus] = useState<UserPresenceStatus>(() => {
    return (localStorage.getItem('user_status') as UserPresenceStatus) || 'online';
  });

  // State for collapsible sub-menus
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({
    settings: true,
    customers: true,
    benefits: true,
    mpp: true,
    payroll: true,
    reports: true,
    stock_opname: true,
    operational_reports: true,
    targets: false,
    incentives: false,
  });

  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchPermissions();
  }, [fetchPermissions]);

  // Auto-expand parent menu when currentTab changes
  useEffect(() => {
    if (currentTab) {
      setExpandedMenus(prev => ({ ...prev, [currentTab]: true }));
    }
  }, [currentTab]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    if (showUserMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showUserMenu]);

  const handleStatusChange = (status: UserPresenceStatus) => {
    setUserStatus(status);
    localStorage.setItem('user_status', status);
  };

  const navigationItems: NavigationItem[] = [
    { id: 'dashboard', label: 'Dashboard Utama', icon: LayoutDashboard },
    { id: 'users', label: 'Manajemen User', icon: Users, badge: 'FR-13' },
    { id: 'assignments', label: 'List Penempatan', icon: MapPin, badge: 'FR-14' },
    { id: 'attendance', label: 'Absensi Multi-Toko', icon: Clock, badge: 'LIVE' },
    { id: 'visits', label: 'Rute & Kunjungan Toko', icon: Route, badge: 'FR-18' },
    { id: 'leave', label: 'Pengajuan Cuti & Izin', icon: CalendarCheck, badge: 'FR-19' },
    { 
      id: 'benefits', 
      label: 'Benefit & Reimbursement', 
      icon: Wallet, 
      badge: 'KLAIM',
      subItems: [
        { id: 'my_claims', label: 'Klaim Benefit Saya', rbacMenuId: 'benefit_claims' },
        { id: 'inbox', label: 'Inbox Approval & Verifikasi', rbacMenuId: 'benefit_inbox' },
        { id: 'catalog', label: 'Katalog Benefit & Plafon', rbacMenuId: 'benefit_catalog' },
      ]
    },
    { 
      id: 'customers', 
      label: 'Customer & CRM', 
      icon: HeartHandshake, 
      badge: 'BARU',
      subItems: [
        { id: 'follow_up', label: 'Follow Up Customer', rbacMenuId: 'customer_follow_up' },
        { id: 'x2c', label: 'Experience to Customer (X2C)', rbacMenuId: 'customer_x2c' },
      ]
    },
    { 
      id: 'mpp', 
      label: 'MPP (Man Power Planning)', 
      icon: Briefcase, 
      badge: 'HR',
      subItems: [
        { id: 'jobs', label: 'Lowongan Kerja', rbacMenuId: 'mpp_jobs' },
        { id: 'applicants', label: 'Daftar Pelamar', rbacMenuId: 'mpp_applicants' },
      ]
    },
    { 
      id: 'payroll', 
      label: 'Payroll & Gaji', 
      icon: CreditCard, 
      badge: 'GAJI',
      subItems: [
        { id: 'calculation', label: 'Kalkulasi & Slip Gaji', rbacMenuId: 'payroll_calculation' },
        { id: 'overtime', label: 'Setting Lembur Karyawan', rbacMenuId: 'payroll_overtime' },
        { id: 'bpjs', label: 'Setting Potongan BPJS', rbacMenuId: 'payroll_bpjs' },
        { id: 'pph21', label: 'Setting Tarif PPh 21', rbacMenuId: 'payroll_pph21' },
      ]
    },
    { id: 'stores', label: 'Master Toko & Cabang', icon: Store },
    { id: 'products', label: 'Katalog & Harga Master', icon: Package, badge: 'FR-15' },
    { 
      id: 'targets', 
      label: 'Penetapan Target Omset', 
      icon: Target, 
      badge: 'FR-16',
      subItems: [
        { id: 'sales', label: 'Target Omset Sales', rbacMenuId: 'target_sales' },
        { id: 'stores', label: 'Target Toko & Cabang', rbacMenuId: 'target_stores' },
      ]
    },
    { 
      id: 'reports', 
      label: 'Laporan Konsolidasi', 
      icon: FileSpreadsheet,
      badge: 'PRODUK',
      subItems: [
        { id: 'omset', label: 'Laporan Omset', rbacMenuId: 'report_omset' },
        { id: 'focus_products', label: 'Laporan Produk Fokus', rbacMenuId: 'report_focus_products' },
        { id: 'focus_settings', label: 'Setting Produk Fokus', rbacMenuId: 'report_focus_settings' },
      ]
    },
    { 
      id: 'stock_opname', 
      label: 'Stock Opname', 
      icon: Boxes,
      badge: 'STOK',
      subItems: [
        { id: 'initial', label: 'Stok Awal Toko', rbacMenuId: 'stock_opname_initial' },
        { id: 'receiving', label: 'Penerimaan Barang', rbacMenuId: 'stock_opname_receiving' },
        { id: 'count', label: 'Input Stock Opname', rbacMenuId: 'stock_opname_count' },
        { id: 'report', label: 'Laporan Stock Opname', rbacMenuId: 'stock_opname_report' },
      ]
    },
    { 
      id: 'incentives', 
      label: 'Insentif & Komisi Sales', 
      icon: Award, 
      badge: 'FR-20',
      subItems: [
        { id: 'summary', label: 'Ringkasan Komisi & Payout', rbacMenuId: 'incentive_summary' },
        { id: 'schemes', label: 'Skema & Aturan Komisi', rbacMenuId: 'incentive_schemes' },
      ]
    },
    { 
      id: 'operational_reports', 
      label: 'Report', 
      icon: ClipboardCheck, 
      badge: 'BARU',
      subItems: [
        { id: 'rekap_absensi', label: 'Rekap Absensi', rbacMenuId: 'attendance_recap' },
      ]
    },
    { 
      id: 'settings', 
      label: 'Pengaturan Sistem', 
      icon: Settings, 
      badge: 'RBAC',
      subItems: [
        { id: 'rbac', label: 'Hak Akses & Role (RBAC)', badge: 'Akses', rbacMenuId: 'settings_rbac' },
        { id: 'teams', label: 'Manajemen Tim & Anggota', badge: 'TL', rbacMenuId: 'settings_teams' },
        { id: 'channels', label: 'Channel Retail (Watsons, Guardian)', badge: 'Ritel', rbacMenuId: 'settings_channels' },
        { id: 'brands', label: 'Pengaturan Brand', badge: 'Master', rbacMenuId: 'settings_brands' },
        { id: 'benefits', label: 'Pengaturan Benefit & Plafon', badge: 'Plafon', rbacMenuId: 'settings_benefits' },
        { id: 'config', label: 'Master Config & Cut-Off', badge: 'Cut-Off', rbacMenuId: 'settings_config' },
        { id: 'theme', label: 'Mode & Gaya Tampilan', badge: 'Tema', rbacMenuId: 'settings_theme' },
      ]
    },
  ];

  // Dynamic RBAC filtering based on current active user role (checks parent and sub-menu permissions)
  const visibleNavigationItems = navigationItems
    .map(item => {
      if (item.subItems && item.subItems.length > 0) {
        const filteredSubs = item.subItems.filter(sub => 
          hasMenuAccess(user?.role, sub.rbacMenuId || item.id)
        );
        return {
          ...item,
          subItems: filteredSubs
        };
      }
      return item;
    })
    .filter(item => {
      if (item.subItems && item.subItems.length > 0) {
        return item.subItems.length > 0;
      }
      return hasMenuAccess(user?.role, item.rbacMenuId || item.id);
    });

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

        {/* Navigation List (Filtered by RBAC & Hierarchical Sub-menus) */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          {visibleNavigationItems.map((item) => {
            const Icon = item.icon;
            const hasSub = item.subItems && item.subItems.length > 0;
            const isParentActive = currentTab === item.id;
            const isExpanded = !!expandedMenus[item.id];

            return (
              <div key={item.id} className="space-y-0.5">
                {/* Parent Menu Item with Distinct Hover Effect */}
                <button
                  type="button"
                  onClick={() => {
                    if (hasSub) {
                      if (!sidebarOpen) {
                        setSidebarOpen(true);
                        setExpandedMenus(prev => ({ ...prev, [item.id]: true }));
                        const firstSub = item.subItems![0].id;
                        onTabChange(item.id, currentSubTab || firstSub);
                      } else {
                        // Toggle menu expansion
                        setExpandedMenus(prev => ({ ...prev, [item.id]: !prev[item.id] }));
                        if (currentTab !== item.id) {
                          const firstSub = item.subItems![0].id;
                          onTabChange(item.id, firstSub);
                        }
                      }
                    } else {
                      onTabChange(item.id);
                    }
                  }}
                  className={`w-full flex items-center px-3 py-2.5 rounded-xl text-xs font-medium transition-all duration-150 group cursor-pointer relative select-none ${
                    isParentActive
                      ? 'shadow-md text-white keep-white font-semibold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80 border border-transparent hover:border-slate-700/60 hover:shadow-sm'
                  }`}
                  style={{
                    backgroundColor: isParentActive ? 'var(--theme-primary, #10b981)' : undefined,
                  }}
                  title={!sidebarOpen ? item.label : undefined}
                >
                  {/* Subtle hover accent pill bar on the left edge */}
                  {!isParentActive && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-emerald-400 rounded-r opacity-0 group-hover:opacity-100 transition-opacity duration-150 shadow-sm shadow-emerald-400/50" />
                  )}

                  <Icon className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                    isParentActive ? 'text-white keep-white' : 'text-slate-400 group-hover:text-emerald-400 group-hover:scale-110'
                  }`} />

                  {sidebarOpen && (
                    <div className="flex-1 ml-3 flex items-center justify-between truncate text-left">
                      <span className={`truncate ${isParentActive ? 'font-bold' : 'group-hover:text-emerald-300 transition-colors'}`}>
                        {item.label}
                      </span>
                      <div className="flex items-center space-x-1.5 shrink-0 ml-2">
                        {item.badge && (
                          <span className={`text-[9px] px-1.5 py-0.5 rounded font-mono ${
                            isParentActive ? 'bg-black/25 text-white' : 'bg-slate-800 text-slate-400 group-hover:bg-slate-700 group-hover:text-slate-200'
                          }`}>
                            {item.badge}
                          </span>
                        )}
                        {hasSub && (
                          <span className="p-0.5 rounded transition-transform duration-200">
                            {isExpanded ? (
                              <ChevronDown className={`w-3.5 h-3.5 ${isParentActive ? 'text-white' : 'text-slate-400 group-hover:text-emerald-300'}`} />
                            ) : (
                              <ChevronRight className={`w-3.5 h-3.5 ${isParentActive ? 'text-white' : 'text-slate-400 group-hover:text-emerald-300'}`} />
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </button>

                {/* Sub-menu Items (Indented, bullet point dot, matching Image 2) */}
                {sidebarOpen && hasSub && isExpanded && (
                  <div className="ml-4 pl-3 border-l border-slate-800/80 space-y-1 py-1 animate-fade-in">
                    {item.subItems!.map((sub) => {
                      const isSubActive = isParentActive && currentSubTab === sub.id;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => onTabChange(item.id, sub.id)}
                          className={`w-full flex items-center px-2.5 py-1.5 rounded-lg text-[11px] transition-all duration-150 group/sub cursor-pointer text-left ${
                            isSubActive
                              ? 'bg-emerald-500/15 text-emerald-300 font-bold border border-emerald-500/30 shadow-xs'
                              : 'text-slate-400 hover:text-emerald-300 hover:bg-slate-800/80 hover:translate-x-1 border border-transparent'
                          }`}
                        >
                          {/* Bullet Dot Indicator */}
                          <span className={`w-1.5 h-1.5 rounded-full mr-2.5 shrink-0 transition-all duration-150 ${
                            isSubActive 
                              ? 'bg-emerald-400 scale-125 shadow-xs shadow-emerald-400/80' 
                              : 'bg-slate-600 group-hover/sub:bg-emerald-400 group-hover/sub:scale-125'
                          }`} />
                          
                          <span className="truncate flex-1">{sub.label}</span>

                          {sub.badge && (
                            <span className={`text-[8.5px] font-mono px-1 py-0.2 rounded ml-1 shrink-0 ${
                              isSubActive 
                                ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/30' 
                                : 'bg-slate-800 text-slate-500 group-hover/sub:text-slate-300'
                            }`}>
                              {sub.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* User Card & Popover Menu */}
        <div 
          ref={userMenuRef}
          className="p-3 border-t bg-black/10 relative"
          style={{ borderColor: 'var(--theme-border, rgba(255, 255, 255, 0.08))' }}
        >
          {/* User Popover Menu */}
          {showUserMenu && (
            <div 
              className={`absolute ${
                sidebarOpen ? 'bottom-full mb-2 left-2 right-2' : 'bottom-2 left-20 w-72'
              } bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 rounded-2xl shadow-2xl p-3 z-50 animate-fade-in text-slate-200`}
              style={{ boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)' }}
            >
              {/* Popover Header: User Info */}
              <div className="flex items-center space-x-3 p-2 bg-slate-800/70 rounded-xl mb-3 border border-slate-700/50">
                <div className="relative shrink-0">
                  <img 
                    src={user?.avatar_url || 'https://api.dicebear.com/7.x/bottts/svg?seed=admin'} 
                    alt="Avatar" 
                    className="w-10 h-10 rounded-xl border border-slate-700 object-cover" 
                  />
                  <span 
                    className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-slate-900 ${STATUS_CONFIG[userStatus].dot}`}
                    title={STATUS_CONFIG[userStatus].label}
                  />
                </div>
                <div className="truncate flex-1 min-w-0">
                  <p className="font-semibold text-white truncate text-xs">{user?.full_name}</p>
                  <p className="text-[10px] text-slate-400 font-mono truncate">{user?.email}</p>
                  <span className={`inline-block mt-0.5 text-[9px] px-1.5 py-0.2 rounded font-semibold border ${
                    user?.role === 'admin' 
                      ? 'bg-purple-500/15 text-purple-300 border-purple-500/30' 
                      : user?.role === 'team_leader' 
                      ? 'bg-blue-500/15 text-blue-300 border-blue-500/30' 
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  }`}>
                    {user?.role === 'team_leader' ? 'Team Leader' : user?.role === 'admin' ? 'Administrator' : 'Sales Field'}
                  </span>
                </div>
              </div>

              {/* Status Picker Section */}
              <div className="mb-3">
                <div className="flex items-center justify-between px-1 mb-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status Ketersediaan</span>
                  <span className={`text-[10px] font-semibold ${STATUS_CONFIG[userStatus].text}`}>
                    {STATUS_CONFIG[userStatus].label}
                  </span>
                </div>
                <div className="space-y-1">
                  {(Object.keys(STATUS_CONFIG) as UserPresenceStatus[]).map((statusKey) => {
                    const item = STATUS_CONFIG[statusKey];
                    const isSelected = userStatus === statusKey;
                    return (
                      <button
                        key={statusKey}
                        type="button"
                        onClick={() => handleStatusChange(statusKey)}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer ${
                          isSelected 
                            ? `${item.bg} ${item.border} border` 
                            : 'hover:bg-slate-800/80 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center space-x-2 truncate">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dot}`} />
                          <div className="truncate">
                            <p className={`text-xs font-medium ${isSelected ? item.text : 'text-slate-200'}`}>
                              {item.label}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate leading-tight">
                              {item.sub}
                            </p>
                          </div>
                        </div>
                        {isSelected && <Check className={`w-3.5 h-3.5 shrink-0 ${item.text}`} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Menu Actions Section */}
              <div className="border-t border-slate-800 pt-2 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    setShowProfileModal(true);
                  }}
                  className="w-full flex items-center space-x-2.5 px-2.5 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer text-left"
                >
                  <User className="w-4 h-4 text-teal-400 shrink-0" />
                  <div className="truncate flex-1">
                    <p className="text-xs font-medium">Data Profil Saya</p>
                    <p className="text-[10px] text-slate-400">Lihat profil, tim, toko & edit data</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    onTabChange('settings');
                  }}
                  className="w-full flex items-center space-x-2.5 px-2.5 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer text-left"
                >
                  <Settings className="w-4 h-4 text-blue-400 shrink-0" />
                  <div className="truncate flex-1">
                    <p className="text-xs font-medium">Pengaturan Sistem</p>
                    <p className="text-[10px] text-slate-400">RBAC, Benefit & Konfigurasi</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    setShowThemeModal(true);
                  }}
                  className="w-full flex items-center space-x-2.5 px-2.5 py-2 rounded-lg text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer text-left"
                >
                  <Sparkles className="w-4 h-4 text-purple-400 shrink-0" />
                  <div className="truncate flex-1">
                    <p className="text-xs font-medium">Gaya Tampilan Tema</p>
                    <p className="text-[10px] text-slate-400">Pilih palet warna dashboard</p>
                  </div>
                </button>

                <div className="border-t border-slate-800/80 my-1" />

                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    logout();
                  }}
                  className="w-full flex items-center space-x-2.5 px-2.5 py-2 rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer text-left"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <div className="truncate flex-1">
                    <p className="text-xs font-semibold">Keluar Akun (Logout)</p>
                    <p className="text-[10px] text-rose-400/70">Akhiri sesi login saat ini</p>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Trigger Card at Bottom-Left */}
          <button
            type="button"
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="w-full flex items-center justify-between text-left p-1 rounded-xl hover:bg-black/10 transition-all cursor-pointer group"
            title="Klik untuk membuka menu profil & status"
          >
            <div className="flex items-center space-x-2.5 overflow-hidden">
              <div className="relative shrink-0">
                <img 
                  src={user?.avatar_url || 'https://api.dicebear.com/7.x/bottts/svg?seed=admin'} 
                  alt="Avatar" 
                  className="w-8 h-8 rounded-full border shrink-0 object-cover" 
                  style={{ borderColor: 'var(--theme-border, rgba(255, 255, 255, 0.1))' }}
                />
                <span 
                  className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-slate-900 ${STATUS_CONFIG[userStatus].dot}`}
                />
              </div>
              {sidebarOpen && (
                <div className="truncate">
                  <p className="text-xs font-medium truncate group-hover:text-teal-300 transition-colors">{user?.full_name}</p>
                  <div className="flex items-center space-x-1.5">
                    <span 
                      className="text-[10px] font-mono capitalize"
                      style={{ color: 'var(--theme-primary, #10b981)' }}
                    >
                      {user?.role === 'team_leader' ? 'Team Leader' : user?.role === 'admin' ? 'Administrator' : 'Sales'}
                    </span>
                    <span className="text-[9px] opacity-40">•</span>
                    <span className="text-[10px] opacity-70 truncate">{STATUS_CONFIG[userStatus].label}</span>
                  </div>
                </div>
              )}
            </div>
            {sidebarOpen && (
              <div className="p-1 opacity-60 group-hover:opacity-100 transition-opacity">
                <ChevronUp className={`w-4 h-4 transition-transform duration-200 ${showUserMenu ? 'rotate-180 text-teal-400' : ''}`} />
              </div>
            )}
          </button>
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

            {/* Virtual Assistant Header Launcher */}
            <button
              onClick={() => useAssistantStore.getState().toggleOpen()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 hover:border-emerald-400 transition-all shadow-sm"
              title="Tanya Virtual Assistant AI"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              <span className="hidden sm:inline font-semibold">AI Assistant</span>
            </button>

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

      {/* User Profile Detail & Edit Modal */}
      <UserProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
      />

      {/* Floating Virtual Assistant Widget */}
      <VirtualAssistantWidget />
    </div>
  );
};
