import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  Calculator,
  Clock,
  Shield,
  FileText,
  AlertTriangle,
  Lock
} from 'lucide-react';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import { PayrollCalculationTab } from './PayrollCalculationTab';
import { OvertimeSettingsTab } from './OvertimeSettingsTab';
import { BpjsSettingsTab } from './BpjsSettingsTab';
import { Pph21SettingsTab } from './Pph21SettingsTab';

export type PayrollSubTab = 'calculation' | 'overtime' | 'bpjs' | 'pph21';

interface PayrollManagementProps {
  activeSubTab?: PayrollSubTab;
  onSubTabChange?: (tab: PayrollSubTab) => void;
}

export const PayrollManagement: React.FC<PayrollManagementProps> = ({
  activeSubTab = 'calculation',
  onSubTabChange
}) => {
  const { user } = useAuthStore();
  const { hasMenuAccess } = useRbacStore();
  const userRole = user?.role;

  const [currentTab, setCurrentTab] = useState<PayrollSubTab>(activeSubTab);

  // Sync with prop when changed externally (from sidebar sub-menus)
  useEffect(() => {
    if (activeSubTab && activeSubTab !== currentTab) {
      setCurrentTab(activeSubTab);
    }
  }, [activeSubTab]);

  const handleTabChange = (tab: PayrollSubTab) => {
    setCurrentTab(tab);
    if (onSubTabChange) {
      onSubTabChange(tab);
    }
  };

  // RBAC Permission checks
  const canAccessCalculation = hasMenuAccess(userRole, 'payroll_calculation');
  const canAccessOvertime = hasMenuAccess(userRole, 'payroll_overtime');
  const canAccessBpjs = hasMenuAccess(userRole, 'payroll_bpjs');
  const canAccessPph21 = hasMenuAccess(userRole, 'payroll_pph21');

  // Fallback to first accessible tab if current tab is forbidden
  useEffect(() => {
    if (currentTab === 'calculation' && !canAccessCalculation) {
      if (canAccessOvertime) setCurrentTab('overtime');
      else if (canAccessBpjs) setCurrentTab('bpjs');
      else if (canAccessPph21) setCurrentTab('pph21');
    }
  }, [currentTab, canAccessCalculation, canAccessOvertime, canAccessBpjs, canAccessPph21]);

  // If user has no access to any sub-menu
  if (!canAccessCalculation && !canAccessOvertime && !canAccessBpjs && !canAccessPph21) {
    return (
      <div className="min-h-[500px] flex items-center justify-center p-6">
        <div className="bg-slate-850 border border-slate-700/80 rounded-2xl p-8 max-w-md text-center shadow-xl">
          <div className="w-16 h-16 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">Akses Dibatasi (RBAC)</h3>
          <p className="text-slate-400 text-sm leading-relaxed">
            Role Anda ({userRole || 'Tidak Terdefinisi'}) tidak memiliki izin akses ke modul Payroll & Penggajian.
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
          {canAccessCalculation && (
            <button
              onClick={() => handleTabChange('calculation')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition ${
                currentTab === 'calculation'
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              <Calculator className="w-4 h-4" />
              <span>Kalkulasi & Slip Gaji</span>
            </button>
          )}

          {canAccessOvertime && (
            <button
              onClick={() => handleTabChange('overtime')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition ${
                currentTab === 'overtime'
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>Setting Lembur Karyawan</span>
            </button>
          )}

          {canAccessBpjs && (
            <button
              onClick={() => handleTabChange('bpjs')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition ${
                currentTab === 'bpjs'
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              <Shield className="w-4 h-4" />
              <span>Setting Potongan BPJS</span>
            </button>
          )}

          {canAccessPph21 && (
            <button
              onClick={() => handleTabChange('pph21')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition ${
                currentTab === 'pph21'
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Setting Tarif PPh 21</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab Content Display */}
      <div>
        {currentTab === 'calculation' && canAccessCalculation && <PayrollCalculationTab />}
        {currentTab === 'overtime' && canAccessOvertime && <OvertimeSettingsTab />}
        {currentTab === 'bpjs' && canAccessBpjs && <BpjsSettingsTab />}
        {currentTab === 'pph21' && canAccessPph21 && <Pph21SettingsTab />}
      </div>
    </div>
  );
};

