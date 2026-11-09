import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  Clock,
  Lock,
  Layers
} from 'lucide-react';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import { AttendanceRecapTab } from './AttendanceRecapTab';

export type ReportCenterSubTab = 'rekap_absensi';

interface ReportCenterManagementProps {
  activeSubTab?: ReportCenterSubTab;
  onSubTabChange?: (tab: ReportCenterSubTab) => void;
}

export const ReportCenterManagement: React.FC<ReportCenterManagementProps> = ({
  activeSubTab = 'rekap_absensi',
  onSubTabChange
}) => {
  const { user } = useAuthStore();
  const { hasMenuAccess } = useRbacStore();
  const userRole = user?.role;

  const [currentTab, setCurrentTab] = useState<ReportCenterSubTab>(activeSubTab);

  useEffect(() => {
    if (activeSubTab && activeSubTab !== currentTab) {
      setCurrentTab(activeSubTab);
    }
  }, [activeSubTab]);

  const handleTabChange = (tab: ReportCenterSubTab) => {
    setCurrentTab(tab);
    if (onSubTabChange) {
      onSubTabChange(tab);
    }
  };

  const canAccessRecap = hasMenuAccess(userRole, 'attendance_recap');

  if (!canAccessRecap) {
    return (
      <div className="min-h-[500px] flex items-center justify-center p-6">
        <div className="bg-slate-850 border border-slate-700/80 rounded-2xl p-8 max-w-md text-center shadow-xl">
          <div className="w-16 h-16 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">Akses Dibatasi (RBAC)</h3>
          <p className="text-slate-400 text-sm leading-relaxed">
            Role Anda ({userRole || 'Tidak Terdefinisi'}) tidak memiliki izin akses ke modul Report & Rekap Absensi.
            Silakan hubungi Administrator untuk meminta penyesuaian hak akses.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sub-menu Navigation Bar */}
      <div className="bg-slate-800/80 backdrop-blur border border-slate-700/80 rounded-2xl p-2 shadow-lg">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => handleTabChange('rekap_absensi')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition ${
              currentTab === 'rekap_absensi'
                ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30 font-semibold'
                : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Rekap Absensi</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div>
        {currentTab === 'rekap_absensi' && <AttendanceRecapTab />}
      </div>
    </div>
  );
};

