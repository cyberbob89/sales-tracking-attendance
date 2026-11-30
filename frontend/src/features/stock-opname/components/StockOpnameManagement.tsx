import React, { useState, useEffect } from 'react';
import {
  PackagePlus,
  Truck,
  ClipboardCheck,
  FileBarChart2,
  Lock
} from 'lucide-react';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import { InitialStockTab } from './InitialStockTab';
import { GoodsReceivingTab } from './GoodsReceivingTab';
import { OpnameCountTab } from './OpnameCountTab';
import { OpnameReportTab } from './OpnameReportTab';

export type StockOpnameSubTab = 'initial' | 'receiving' | 'count' | 'report';

interface StockOpnameManagementProps {
  activeSubTab?: StockOpnameSubTab;
  onSubTabChange?: (tab: StockOpnameSubTab) => void;
}

export const StockOpnameManagement: React.FC<StockOpnameManagementProps> = ({
  activeSubTab = 'initial',
  onSubTabChange
}) => {
  const { user } = useAuthStore();
  const { hasMenuAccess } = useRbacStore();
  const userRole = user?.role;

  const [currentTab, setCurrentTab] = useState<StockOpnameSubTab>(activeSubTab);

  useEffect(() => {
    if (activeSubTab && activeSubTab !== currentTab) {
      setCurrentTab(activeSubTab);
    }
  }, [activeSubTab]);

  const handleTabChange = (tab: StockOpnameSubTab) => {
    setCurrentTab(tab);
    if (onSubTabChange) {
      onSubTabChange(tab);
    }
  };

  const canAccessInitial = hasMenuAccess(userRole, 'stock_opname_initial');
  const canAccessReceiving = hasMenuAccess(userRole, 'stock_opname_receiving');
  const canAccessCount = hasMenuAccess(userRole, 'stock_opname_count');
  const canAccessReport = hasMenuAccess(userRole, 'stock_opname_report');

  useEffect(() => {
    if (currentTab === 'initial' && !canAccessInitial) {
      if (canAccessReceiving) setCurrentTab('receiving');
      else if (canAccessCount) setCurrentTab('count');
      else if (canAccessReport) setCurrentTab('report');
    } else if (currentTab === 'receiving' && !canAccessReceiving) {
      if (canAccessInitial) setCurrentTab('initial');
      else if (canAccessCount) setCurrentTab('count');
      else if (canAccessReport) setCurrentTab('report');
    } else if (currentTab === 'count' && !canAccessCount) {
      if (canAccessInitial) setCurrentTab('initial');
      else if (canAccessReceiving) setCurrentTab('receiving');
      else if (canAccessReport) setCurrentTab('report');
    } else if (currentTab === 'report' && !canAccessReport) {
      if (canAccessInitial) setCurrentTab('initial');
      else if (canAccessReceiving) setCurrentTab('receiving');
      else if (canAccessCount) setCurrentTab('count');
    }
  }, [currentTab, canAccessInitial, canAccessReceiving, canAccessCount, canAccessReport]);

  if (!canAccessInitial && !canAccessReceiving && !canAccessCount && !canAccessReport) {
    return (
      <div className="min-h-[500px] flex items-center justify-center p-6">
        <div className="bg-slate-900 border border-slate-700/80 rounded-2xl p-8 max-w-md text-center shadow-xl">
          <div className="w-16 h-16 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Lock className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">Akses Dibatasi (RBAC)</h3>
          <p className="text-slate-400 text-sm leading-relaxed">
            Role Anda ({userRole || 'Tidak Terdefinisi'}) tidak memiliki izin akses ke modul Stock Opname.
            Silakan hubungi Administrator untuk meminta penyesuaian hak akses.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-2 shadow-lg">
        <div className="flex flex-wrap items-center gap-1.5">
          {canAccessInitial && (
            <button
              onClick={() => handleTabChange('initial')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition ${
                currentTab === 'initial'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <PackagePlus className="w-4 h-4" />
              <span>Stok Awal Toko</span>
            </button>
          )}

          {canAccessReceiving && (
            <button
              onClick={() => handleTabChange('receiving')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition ${
                currentTab === 'receiving'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Truck className="w-4 h-4" />
              <span>Penerimaan Barang</span>
            </button>
          )}

          {canAccessCount && (
            <button
              onClick={() => handleTabChange('count')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition ${
                currentTab === 'count'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Input Stock Opname</span>
            </button>
          )}

          {canAccessReport && (
            <button
              onClick={() => handleTabChange('report')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-xs transition ${
                currentTab === 'report'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <FileBarChart2 className="w-4 h-4" />
              <span>Laporan Stock Opname</span>
            </button>
          )}
        </div>
      </div>

      <div>
        {currentTab === 'initial' && canAccessInitial && <InitialStockTab />}
        {currentTab === 'receiving' && canAccessReceiving && <GoodsReceivingTab />}
        {currentTab === 'count' && canAccessCount && (
          <OpnameCountTab onCompleted={() => handleTabChange('report')} />
        )}
        {currentTab === 'report' && canAccessReport && <OpnameReportTab />}
      </div>
    </div>
  );
};
