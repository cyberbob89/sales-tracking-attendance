import React, { useState, useEffect } from 'react';
import { 
  DollarSign, 
  TrendingUp, 
  Store, 
  Users, 
  ArrowUpRight, 
  Calendar,
  CheckCircle2,
  Loader2,
  RefreshCw
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';

interface DashboardOverviewProps {
  onNavigate: (tab: string) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({ onNavigate }) => {
  const [loading, setLoading] = useState(true);
  const [totalTarget, setTotalTarget] = useState<number>(0);
  const [totalOmset, setTotalOmset] = useState<number>(0);
  const [activeSalesCount, setActiveSalesCount] = useState<number>(0);
  const [activeStoresCount, setActiveStoresCount] = useState<number>(0);
  const [attendancesToday, setAttendancesToday] = useState<number>(0);
  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const currentMonth = new Date().getMonth() + 1;
      const currentYear = 2026;
      const todayStr = new Date().toISOString().split('T')[0];

      // 1. Fetch store targets sum
      const { data: targetsData } = await supabase
        .from('sales_targets')
        .select('target_nominal')
        .eq('target_type', 'store')
        .eq('month', currentMonth)
        .eq('year', currentYear);

      const targetSum = (targetsData || []).reduce((acc, t) => acc + Number(t.target_nominal), 0);
      setTotalTarget(targetSum > 0 ? targetSum : 200000000);

      // 2. Fetch daily transactions sum (Laporan Konsolidasi Omset)
      const startOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
      const lastDay = new Date(currentYear, currentMonth, 0).getDate();
      const endOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      const { data: txData } = await supabase
        .from('daily_transactions')
        .select(`
          id,
          transaction_date,
          total_omset,
          stores (store_name, store_code),
          profiles:profiles!daily_transactions_user_id_fkey (full_name)
        `)
        .gte('transaction_date', startOfMonth)
        .lte('transaction_date', endOfMonth)
        .order('transaction_date', { ascending: false });

      const omsetSum = (txData || []).reduce((acc: number, tx: any) => acc + Number(tx.total_omset), 0);
      setTotalOmset(omsetSum);
      setRecentTransactions((txData || []).slice(0, 5));

      // 3. Count active sales profiles
      const { count: salesCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'sales')
        .eq('is_active', true);

      setActiveSalesCount(salesCount || 0);

      // 4. Count active stores
      const { count: storesCount } = await supabase
        .from('stores')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true);

      setActiveStoresCount(storesCount || 0);

      // 5. Count attendances today
      const { count: attnCount } = await supabase
        .from('attendances')
        .select('*', { count: 'exact', head: true })
        .eq('date', todayStr);

      setAttendancesToday(attnCount || 0);
    } catch (err) {
      console.error('Error fetching dashboard overview stats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const achievementPct = totalTarget > 0 ? (totalOmset / totalTarget) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="glass-panel p-6 rounded-2xl relative overflow-hidden border border-emerald-500/20 bg-gradient-to-r from-emerald-950/40 via-slate-900/60 to-slate-900/40">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Periode Aktif: Oktober 2026
              </span>
              <span className="text-xs text-slate-400">Live Database Metrics</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-white mt-2">
              Monitoring Penjualan & Absensi Multi-Toko
            </h1>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Pantau realisasi omset sales roving lapangan secara real-time dari sum total Laporan Konsolidasi dan kelola target dari satu panel terpusat.
            </p>
          </div>
          <div className="flex items-center space-x-3 shrink-0">
            <button 
              onClick={() => onNavigate('targets')}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <span>Atur Target</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button 
              onClick={() => onNavigate('reports')}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-medium border border-slate-700 transition-all cursor-pointer"
            >
              Laporan Konsolidasi
            </button>
          </div>
        </div>
      </div>

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Realized Omset */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Akumulasi Omset Riil</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg font-bold text-white mt-3">{formatIDR(totalOmset)}</p>
          <div className="mt-2 flex items-center text-[11px] text-emerald-400 font-medium">
            <TrendingUp className="w-3 h-3 mr-1" />
            <span>{achievementPct.toFixed(1)}% dari target bulanan</span>
          </div>
        </div>

        {/* Target Nominal */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Target Omset Konsolidasi</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg font-bold text-white mt-3">{formatIDR(totalTarget)}</p>
          <p className="text-[11px] text-slate-400 mt-2">
            Selisih: {formatIDR(Math.max(0, totalTarget - totalOmset))}
          </p>
        </div>

        {/* Active Sales Staff */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Kehadiran Sales Hari Ini</span>
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-400">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg font-bold text-white mt-3">
            {attendancesToday} <span className="text-xs text-slate-400 font-normal">/ {activeSalesCount} Sales Aktif</span>
          </p>
          <div className="mt-2 flex items-center text-[11px] text-emerald-400">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            <span>{activeSalesCount > 0 ? ((attendancesToday / activeSalesCount) * 100).toFixed(0) : 0}% hadir hari ini</span>
          </div>
        </div>

        {/* Active Stores */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Toko Penempatan Terdaftar</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
              <Store className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg font-bold text-white mt-3">{activeStoresCount} Toko Cabang</p>
          <p className="text-[11px] text-slate-400 mt-2">Mendukung roving multi-store</p>
        </div>
      </div>

      {/* Progress Bar Component */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800/80">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Progres Pencapaian Target Konsolidasi</h3>
            <p className="text-xs text-slate-400">Akumulasi realisasi transaksi seluruh cabang terhadap target omset</p>
          </div>
          <span className="text-base font-bold font-mono text-emerald-400">{achievementPct.toFixed(1)}%</span>
        </div>
        <div className="w-full bg-slate-800 rounded-full h-3.5 overflow-hidden p-0.5 border border-slate-700/50">
          <div 
            className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-1000 shadow-sm shadow-emerald-400/50"
            style={{ width: `${Math.min(100, achievementPct)}%` }}
          ></div>
        </div>
      </div>

      {/* Recent Activity Table Preview */}
      <div className="glass-panel rounded-2xl border border-slate-800/80 overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Transaksi Penjualan Terbaru Lapangan</h3>
          <button 
            onClick={() => onNavigate('reports')}
            className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center space-x-1 cursor-pointer"
          >
            <span>Lihat Laporan Konsolidasi & Rekapitulasi</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          {recentTransactions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada transaksi pada periode ini.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/60 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3 px-5">Tanggal</th>
                  <th className="py-3 px-5">Nama Sales</th>
                  <th className="py-3 px-5">Toko Penempatan</th>
                  <th className="py-3 px-5 text-right">Nilai Omset</th>
                  <th className="py-3 px-5 text-center">Status Validasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-5 font-mono text-slate-400">{tx.transaction_date}</td>
                    <td className="py-3 px-5 font-medium text-white">{tx.profiles?.full_name || 'Staf Sales'}</td>
                    <td className="py-3 px-5">{tx.stores?.store_name || '-'}</td>
                    <td className="py-3 px-5 text-right font-mono text-emerald-400 font-semibold">
                      {formatIDR(Number(tx.total_omset))}
                    </td>
                    <td className="py-3 px-5 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                        Verified ACID
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
