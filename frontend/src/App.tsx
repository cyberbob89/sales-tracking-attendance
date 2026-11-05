import React, { useState, useEffect } from 'react';
import { Layout } from './components/ui/Layout';
import { DashboardOverview } from './features/dashboard/components/DashboardOverview';
import { UserManagement } from './features/users/components/UserManagement';
import { StoreAssignment } from './features/stores/components/StoreAssignment';
import { PlacementList } from './features/stores/components/PlacementList';
import { AttendanceManagement } from './features/attendance/components/AttendanceManagement';
import { ProductManagement } from './features/products/components/ProductManagement';
import { TargetManagement } from './features/targets/components/TargetManagement';
import { ConfigManagement } from './features/config/components/ConfigManagement';
import { ReportView } from './features/reports/components/ReportView';
import { ThemePickerView } from './features/theme/components/ThemePickerView';
import { SettingsView } from './features/settings/components/SettingsView';
import { IncentiveManagement } from './features/incentives/components/IncentiveManagement';
import { VisitManagement } from './features/visits/components/VisitManagement';
import { LeaveManagement } from './features/leave/components/LeaveManagement';
import { BenefitManagement } from './features/benefits/components/BenefitManagement';
import { AuthPage } from './features/auth/components/AuthPage';
import { useAuthStore } from './features/auth/store/useAuthStore';
import { useInactivityTimeout } from './features/auth/hooks/useInactivityTimeout';
import { useThemeStore } from './features/theme/store/useThemeStore';
import { Loader2, ShieldCheck } from 'lucide-react';

export function App() {
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const { isAuthenticated, isLoading, checkSession } = useAuthStore();
  const { initTheme } = useThemeStore();

  // 1-Hour Inactivity Auto-Logout Guard (60 minutes * 60 seconds * 1000 ms)
  useInactivityTimeout(60 * 60 * 1000);

  useEffect(() => {
    initTheme();
    checkSession();
  }, [initTheme, checkSession]);

  // Loading Screen while verifying active session
  if (isLoading) {
    return (
      <div className="h-screen w-screen bg-slate-950 flex flex-col items-center justify-center space-y-4 font-sans text-slate-100">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-xl shadow-emerald-500/20 animate-pulse">
          <ShieldCheck className="w-6 h-6 text-white" />
        </div>
        <div className="flex items-center space-x-2 text-xs text-slate-400 font-mono">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
          <span>Memverifikasi autentikasi Supabase...</span>
        </div>
      </div>
    );
  }

  // Unauthenticated -> Guard to Auth Page (Login & Register)
  if (!isAuthenticated) {
    return <AuthPage />;
  }

  // Authenticated -> Web Admin Dashboard
  const renderContent = () => {
    switch (currentTab) {
      case 'dashboard':
        return <DashboardOverview onNavigate={setCurrentTab} />;
      case 'users':
        return <UserManagement />;
      case 'assignments':
        return <PlacementList />;
      case 'attendance':
        return <AttendanceManagement />;
      case 'visits':
        return <VisitManagement />;
      case 'leave':
        return <LeaveManagement />;
      case 'benefits':
        return <BenefitManagement />;
      case 'stores':
        return <StoreAssignment />;
      case 'products':
        return <ProductManagement />;
      case 'targets':
        return <TargetManagement />;
      case 'reports':
        return <ReportView />;
      case 'incentives':
        return <IncentiveManagement />;
      case 'config':
      case 'theme':
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardOverview onNavigate={setCurrentTab} />;
    }
  };

  return (
    <Layout currentTab={currentTab} onTabChange={setCurrentTab}>
      {renderContent()}
    </Layout>
  );
}

export default App;
