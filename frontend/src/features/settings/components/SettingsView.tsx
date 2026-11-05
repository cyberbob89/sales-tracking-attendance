import React, { useState } from 'react';
import { 
  Settings, 
  ShieldCheck, 
  Users, 
  Sparkles, 
  Sliders,
  Tag,
  Gift
} from 'lucide-react';
import { RbacSettingsTab } from './RbacSettingsTab';
import { TeamManagementTab } from './TeamManagementTab';
import { BrandManagementTab } from './BrandManagementTab';
import { BenefitSettingsTab } from './BenefitSettingsTab';
import { ConfigManagement } from '../../config/components/ConfigManagement';
import { ThemePickerView } from '../../theme/components/ThemePickerView';

export const SettingsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'rbac' | 'teams' | 'brands' | 'benefits' | 'config' | 'theme'>('rbac');

  const tabs = [
    { id: 'rbac' as const, label: 'Hak Akses & Role (RBAC)', icon: ShieldCheck, badge: 'Akses Menu' },
    { id: 'teams' as const, label: 'Manajemen Tim & Anggota', icon: Users, badge: 'Team Leader' },
    { id: 'brands' as const, label: 'Pengaturan Brand', icon: Tag, badge: 'Master Data' },
    { id: 'benefits' as const, label: 'Pengaturan Benefit & Plafon', icon: Gift, badge: 'Plafon & Role' },
    { id: 'config' as const, label: 'Master Config & Cut-Off', icon: Sliders, badge: 'FR-17' },
    { id: 'theme' as const, label: 'Mode & Gaya Tampilan', icon: Sparkles, badge: '35 Tema' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-xl bg-teal-500/10 flex items-center justify-center text-teal-400">
            <Settings className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Pengaturan Sistem & Konfigurasi Global</h2>
            <p className="text-xs text-slate-400">
              Pusat kendali hak akses RBAC, struktur tim kerja sales, parameter operasional, dan kustomisasi tema visual.
            </p>
          </div>
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="glass-panel p-1.5 rounded-2xl border border-slate-800 flex flex-wrap gap-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-teal-600 text-white shadow-md shadow-teal-600/20'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                  isActive ? 'bg-black/20 text-white' : 'bg-slate-800 text-slate-400'
                }`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Contents */}
      <div className="animate-fade-in">
        {activeTab === 'rbac' && <RbacSettingsTab />}
        {activeTab === 'teams' && <TeamManagementTab />}
        {activeTab === 'brands' && <BrandManagementTab />}
        {activeTab === 'benefits' && <BenefitSettingsTab />}
        {activeTab === 'config' && <ConfigManagement />}
        {activeTab === 'theme' && <ThemePickerView />}
      </div>
    </div>
  );
};

