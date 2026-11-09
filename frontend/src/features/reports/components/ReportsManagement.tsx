import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  TrendingUp,
  Sparkles,
  Settings,
  Lock
} from 'lucide-react';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import { ReportView } from './ReportView';
import { FocusProductReportTab } from './FocusProductReportTab';
import { FocusProductSettingsTab } from './FocusProductSettingsTab';

export type ReportsSubTab = 'omset' | 'focus_products' | 'focus_settings';

interface ReportsManagementProps {
  activeSubTab?: ReportsSubTab;
  onSubTabChange?: (tab: ReportsSubTab) => void;
}

export const ReportsManagement: React.FC<ReportsManagementProps> = ({
  activeSubTab = 'omset',
  onSubTabChange
}) => {
  const { user } = useAuthStore();
  const { hasMenuAccess } = useRbacStore();
  const userRole = user?.role;

  const [currentTab, setCurrentTab] = useState<ReportsSubTab>(activeSubTab);

  // Sync with prop when changed externally (e.g. from sidebar navigation)
  useEffect(() => {
    if (activeSubTab && activeSubTab !== currentTab) {
      setCurrentTab(activeSubTab);
    }
  }, [activeSubTab]);

  const handleTabChange = (tab: ReportsSubTab) => {
    setCurrentTab(tab);
    if (onSubTabChange) {
      onSubTabChange(tab);
    }
  };

  // RBAC Permission checks
  const canAccessOmset = hasMenuAccess(userRole, 'report_omset');
  const canAccessFocusProducts = hasMenuAccess(userRole, 'report_focus_products');
  const canAccessFocusSettings = hasMenuAccess(userRole, 'report_focus_settings');

  // Fallback to first accessible tab if current tab is restricted
  useEffect(() => {
    if (currentTab === 'omset' && !canAccessOmset) {
      if (canAccessFocusProducts) setCurrentTab('focus_products');
      else if (canAccessFocusSettings) setCurrentTab('focus_settings');
    } else if (currentTab === 'focus_products' && !canAccessFocusProducts) {
      if (canAccessOmset) setCurrentTab('omset');
      else if (canAccessFocusSettings) setCurrentTab('focus_settings');
    } else if (currentTab === 'focus_settings' && !canAccessFocusSettings) {
      if (canAccessOmset) setCurrentTab('omset');
      else if (canAccessFocusProducts) setCurrentTab('focus_products');
    }
  }, [currentTab, canAccessOmset, canAccessFocusProducts, canAccessFocusSettings]);

  // If role has no access to any sub-menu in reports
  if (!canAccessOmset && !canAccessFocusProducts && !canAccessFocusSettings) {
    return (
      <div className="min-h-[500px] flex items-center justify-center p-6">
        <div className="bg-slate-850 border border-slate-700/80 rounded-2xl p-8 max-w-md text-center shadow-xl">
          <div className="w-16 h-16 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">Akses Dibatasi (RBAC)</h3>
          <p className="text-slate-400 text-sm leading-relaxed">
            Role Anda ({userRole || 'Tidak Terdefinisi'}) tidak memiliki izin akses ke modul Laporan Konsolidasi.
            Silakan hubungi Administrator untuk meminta penyesuaian hak akses.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sub-menu Tabs Switcher */}
      <div className="bg-slate-800/80 backdrop-blur border border-slate-700/80 rounded-2xl p-2 shadow-lg">
        <div className="flex flex-wrap items-center gap-1.5">
          {canAccessOmset && (
            <button
              onClick={() => handleTabChange('omset')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition ${
                currentTab === 'omset'
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              <span>Laporan Omset</span>
            </button>
          )}

          {canAccessFocusProducts && (
            <button
              onClick={() => handleTabChange('focus_products')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition ${
                currentTab === 'focus_products'
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Laporan Produk Fokus</span>
            </button>
          )}

          {canAccessFocusSettings && (
            <button
              onClick={() => handleTabChange('focus_settings')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition ${
                currentTab === 'focus_settings'
                  ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Setting Produk Fokus</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab Content Display */}
      <div>
        {currentTab === 'omset' && canAccessOmset && <ReportView />}
        {currentTab === 'focus_products' && canAccessFocusProducts && <FocusProductReportTab />}
        {currentTab === 'focus_settings' && canAccessFocusSettings && <FocusProductSettingsTab />}
      </div>
    </div>
  );
};

