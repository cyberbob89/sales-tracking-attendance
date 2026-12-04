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
import { ReportsManagement } from './features/reports/components/ReportsManagement';
import { StockOpnameManagement } from './features/stock-opname/components/StockOpnameManagement';
import { DcManagement } from './features/dc/components/DcManagement';
import { ThemePickerView } from './features/theme/components/ThemePickerView';
import { SettingsView } from './features/settings/components/SettingsView';
import { IncentiveManagement } from './features/incentives/components/IncentiveManagement';
import { VisitManagement } from './features/visits/components/VisitManagement';
import { LeaveManagement } from './features/leave/components/LeaveManagement';
import { BenefitManagement } from './features/benefits/components/BenefitManagement';
import { CustomerManagement } from './features/customers/components/CustomerManagement';
import { MppManagement } from './features/mpp/components/MppManagement';
import { PublicApplicantForm } from './features/mpp/components/PublicApplicantForm';
import { PayrollManagement } from './features/payroll/components/PayrollManagement';
import { ReportCenterManagement } from './features/report-center/components/ReportCenterManagement';
import { AuthPage } from './features/auth/components/AuthPage';
import { useAuthStore } from './features/auth/store/useAuthStore';
import { useInactivityTimeout } from './features/auth/hooks/useInactivityTimeout';
import { useThemeStore } from './features/theme/store/useThemeStore';
import { Loader2, ShieldCheck } from 'lucide-react';

export function App() {
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [currentSubTab, setCurrentSubTab] = useState<string>('');
  const { isAuthenticated, isLoading, checkSession } = useAuthStore();
  const { initTheme } = useThemeStore();

  const handleTabChange = (tab: string, subTab?: string) => {
    setCurrentTab(tab);
    if (subTab) {
      setCurrentSubTab(subTab);
    } else {
      if (tab === 'customers') setCurrentSubTab('follow_up');
      else if (tab === 'mpp') setCurrentSubTab('jobs');
      else if (tab === 'payroll') setCurrentSubTab('calculation');
      else if (tab === 'settings') setCurrentSubTab('rbac');
      else if (tab === 'benefits') setCurrentSubTab('my_claims');
      else if (tab === 'targets') setCurrentSubTab('sales');
      else if (tab === 'reports') setCurrentSubTab('omset');
      else if (tab === 'stock_opname') setCurrentSubTab('initial');
      else if (tab === 'incentives') setCurrentSubTab('summary');
      else if (tab === 'operational_reports') setCurrentSubTab('rekap_absensi');
      else setCurrentSubTab('');
    }
  };

  // 1-Hour Inactivity Auto-Logout Guard (60 minutes * 60 seconds * 1000 ms)
  useInactivityTimeout(60 * 60 * 1000);

  useEffect(() => {
    initTheme();
    checkSession();
  }, [initTheme, checkSession]);

  // Public Applicant Form bypass (Candidate fills out form via secure link without login)
  const urlParams = new URLSearchParams(window.location.search);
  const applyToken = urlParams.get('apply') || (window.location.pathname.startsWith('/apply/') ? window.location.pathname.split('/apply/')[1] : null);
  if (applyToken) {
    return <PublicApplicantForm token={applyToken} />;
  }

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
        return <BenefitManagement activeTab={(currentSubTab || 'my_claims') as any} onTabChange={setCurrentSubTab as any} />;
      case 'customers':
        return <CustomerManagement activeSubTab={(currentSubTab || 'follow_up') as any} onSubTabChange={setCurrentSubTab as any} />;
      case 'mpp':
        return <MppManagement activeSubTab={(currentSubTab || 'jobs') as any} onSubTabChange={setCurrentSubTab as any} />;
      case 'payroll':
        return <PayrollManagement activeSubTab={(currentSubTab || 'calculation') as any} onSubTabChange={setCurrentSubTab as any} />;
      case 'stores':
        return <StoreAssignment />;
      case 'dc':
        return <DcManagement />;
      case 'products':
        return <ProductManagement />;
      case 'targets':
        return <TargetManagement activeView={(currentSubTab || 'sales') as any} onViewChange={setCurrentSubTab as any} />;
      case 'reports':
        return <ReportsManagement activeSubTab={(currentSubTab || 'omset') as any} onSubTabChange={setCurrentSubTab as any} />;
      case 'stock_opname':
        return <StockOpnameManagement activeSubTab={(currentSubTab || 'initial') as any} onSubTabChange={setCurrentSubTab as any} />;
      case 'incentives':
        return <IncentiveManagement activeTab={(currentSubTab || 'summary') as any} onTabChange={setCurrentSubTab as any} />;
      case 'operational_reports':
        return <ReportCenterManagement activeSubTab={(currentSubTab || 'rekap_absensi') as any} onSubTabChange={setCurrentSubTab as any} />;
      case 'config':
      case 'theme':
      case 'settings':
        return <SettingsView activeTab={(currentSubTab || 'rbac') as any} onTabChange={setCurrentSubTab as any} />;
      default:
        return <DashboardOverview onNavigate={setCurrentTab} />;
    }
  };

  return (
    <Layout currentTab={currentTab} currentSubTab={currentSubTab} onTabChange={handleTabChange}>
      {renderContent()}
    </Layout>
  );
}

export default App;
