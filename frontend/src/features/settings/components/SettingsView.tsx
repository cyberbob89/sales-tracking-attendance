import React, { useState, useMemo } from 'react';
import { 
  Settings, 
  ShieldCheck, 
  Users, 
  Sparkles, 
  Sliders, 
  Tag, 
  Gift,
  Building2
} from 'lucide-react';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../store/useRbacStore';
import { RbacSettingsTab } from './RbacSettingsTab';
import { TeamManagementTab } from './TeamManagementTab';
import { BrandManagementTab } from './BrandManagementTab';
import { BenefitSettingsTab } from './BenefitSettingsTab';
import { ChannelManagementTab } from '../../stores/components/ChannelManagementTab';
import { ConfigManagement } from '../../config/components/ConfigManagement';
import { ThemePickerView } from '../../theme/components/ThemePickerView';

export type SettingsTabId = 'rbac' | 'teams' | 'channels' | 'brands' | 'benefits' | 'config' | 'theme';

interface SettingsViewProps {
  activeTab?: SettingsTabId;
  onTabChange?: (tab: SettingsTabId) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  activeTab: propTab,
  onTabChange
}) => {
  const { user } = useAuthStore();
  const { hasMenuAccess } = useRbacStore();

  const allTabs = [
    { id: 'rbac' as const, label: 'Hak Akses & Role (RBAC)', icon: ShieldCheck, badge: 'Akses Menu', rbacId: 'settings_rbac' },
    { id: 'teams' as const, label: 'Manajemen Tim & Anggota', icon: Users, badge: 'Team Leader', rbacId: 'settings_teams' },
    { id: 'channels' as const, label: 'Channel Retail & Akun', icon: Building2, badge: 'Watsons/Guardian', rbacId: 'settings_channels' },
    { id: 'brands' as const, label: 'Pengaturan Brand', icon: Tag, badge: 'Master Data', rbacId: 'settings_brands' },
    { id: 'benefits' as const, label: 'Pengaturan Benefit & Plafon', icon: Gift, badge: 'Plafon & Role', rbacId: 'settings_benefits' },
    { id: 'config' as const, label: 'Master Config & Cut-Off', icon: Sliders, badge: 'FR-17', rbacId: 'settings_config' },
    { id: 'theme' as const, label: 'Mode & Gaya Tampilan', icon: Sparkles, badge: '35 Tema', rbacId: 'settings_theme' },
  ];

  const visibleTabs = useMemo(() => {
    return allTabs.filter(t => hasMenuAccess(user?.role, t.rbacId));
  }, [allTabs, hasMenuAccess, user?.role]);

  const defaultTab: SettingsTabId = visibleTabs.length > 0 ? visibleTabs[0].id : 'theme';
  const [internalTab, setInternalTab] = useState<SettingsTabId>(defaultTab);

  const activeTab = useMemo(() => {
    const candidate = propTab || internalTab;
    if (visibleTabs.some(t => t.id === candidate)) return candidate;
    return defaultTab;
  }, [propTab, internalTab, visibleTabs, defaultTab]);

  const setActiveTab = (tab: SettingsTabId) => {
    setInternalTab(tab);
    if (onTabChange) onTabChange(tab);
  };

  const tabs = visibleTabs.length > 0 ? visibleTabs : allTabs;
  const currentTabObj = tabs.find(t => t.id === activeTab) || tabs[0];
  const CurrentIcon = currentTabObj.icon;

  return (
    <div className="space-y-6">
      {/* Header with Breadcrumb Indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400 shrink-0">
            <CurrentIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2 text-[11px] text-slate-400 font-mono">
              <span>Pengaturan Sistem</span>
              <span>/</span>
              <span className="text-teal-400 font-bold">{currentTabObj.label}</span>
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">{currentTabObj.label}</h2>
          </div>
        </div>

        {currentTabObj.badge && (
          <span className="self-start sm:self-auto text-xs px-2.5 py-1 rounded-full font-mono bg-teal-500/15 border border-teal-500/30 text-teal-300 font-bold">
            {currentTabObj.badge}
          </span>
        )}
      </div>

      {/* Tab Contents */}
      <div className="animate-fade-in">
        {activeTab === 'rbac' && <RbacSettingsTab />}
        {activeTab === 'teams' && <TeamManagementTab />}
        {activeTab === 'channels' && <ChannelManagementTab />}
        {activeTab === 'brands' && <BrandManagementTab />}
        {activeTab === 'benefits' && <BenefitSettingsTab />}
        {activeTab === 'config' && <ConfigManagement />}
        {activeTab === 'theme' && <ThemePickerView />}
      </div>
    </div>
  );
};

