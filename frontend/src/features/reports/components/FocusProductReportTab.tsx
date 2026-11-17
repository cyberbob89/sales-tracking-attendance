import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Search,
  Filter,
  Calendar,
  Download,
  Users,
  TrendingUp,
  Award,
  CheckCircle2,
  XCircle,
  Package,
  Store,
  DollarSign,
  RefreshCw,
  AlertCircle,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from '../../../lib/supabase';
import { FocusProductSetting, FocusProductAchievement } from '../types';

export const FocusProductReportTab: React.FC = () => {
  const [achievements, setAchievements] = useState<FocusProductAchievement[]>([]);
  const [settings, setSettings] = useState<FocusProductSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Period Filter
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  // Search & Status Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'reached' | 'unreached'>('all');

  const fetchReportData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      // 1. Fetch Focus Product Settings for the period
      const { data: sets, error: setsErr } = await supabase
        .from('focus_product_settings')
        .select(`
          *,
          product:products (id, name),
          variant:product_variants (id, variant_name, sku, price)
        `)
        .eq('period_month', selectedMonth)
        .eq('period_year', selectedYear)
        .eq('is_active', true);

      if (setsErr) throw setsErr;
      setSettings(sets || []);

      if (!sets || sets.length === 0) {
        setAchievements([]);
        setLoading(false);
        return;
      }

      // 2. Fetch all sales profiles and their assigned stores
      const { data: users, error: userErr } = await supabase
        .from('profiles')
        .select(`
          id,
          full_name,
          email,
          role,
          user_store_assignments (
            store:stores (store_name)
          )
        `)
        .in('role', ['sales', 'team_leader'])
        .eq('is_active', true);

      if (userErr) throw userErr;

      // 3. Fetch transaction items in this month/year
      // Format start date and end date
      const startDate = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`;
      const lastDay = new Date(selectedYear, selectedMonth, 0).getDate();
      const endDate = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      const { data: txs, error: txErr } = await supabase
        .from('daily_transactions')
        .select(`
          id,
          user_id,
          store_id,
          transaction_date,
          daily_transaction_items (
            id,
            variant_id,
            quantity,
            unit_price,
            subtotal,
            variant:product_variants (
              id,
              product_id
            )
          )
        `)
        .gte('transaction_date', startDate)
        .lte('transaction_date', endDate);

      if (txErr) throw txErr;

      // 4. Calculate achievement for each user & focus product program
      const result: FocusProductAchievement[] = [];

      (users || []).forEach((u: any) => {
        const storeName =
          u.user_store_assignments && u.user_store_assignments.length > 0
            ? u.user_store_assignments[0]?.store?.store_name || 'Toko Cabang'
            : 'Belum Ditempatkan';

        // Filter user transactions
        const userTxs = (txs || []).filter((t: any) => t.user_id === u.id);

        sets.forEach(prog => {
          let actualQty = 0;
          let actualOmset = 0;

          userTxs.forEach((t: any) => {
            (t.daily_transaction_items || []).forEach((item: any) => {
              const matchesVariant = prog.variant_id
                ? item.variant_id === prog.variant_id
                : true;
              const matchesProduct =
                item.variant?.product_id === prog.product_id;

              if (matchesVariant && matchesProduct) {
                actualQty += Number(item.quantity) || 0;
                actualOmset += Number(item.subtotal) || 0;
              }
            });
          });

          const targetQty = Number(prog.target_qty) || 1;
          const targetNominal = Number(prog.target_nominal) || 0;

          const isQtyReached = actualQty >= targetQty;
          const isNominalReached = targetNominal > 0 ? actualOmset >= targetNominal : true;
          const isTargetReached = isQtyReached && isNominalReached;

          let earnedIncentive = 0;
          let rawIncentive = 0;
          let isCapped = false;

          if (isTargetReached) {
            if (prog.reward_type === 'per_unit') {
              rawIncentive = actualQty * Number(prog.reward_amount);
            } else {
              rawIncentive = Number(prog.reward_amount);
            }

            const maxCap = prog.max_reward_amount ? Number(prog.max_reward_amount) : 0;
            if (maxCap > 0 && rawIncentive > maxCap) {
              earnedIncentive = maxCap;
              isCapped = true;
            } else {
              earnedIncentive = rawIncentive;
            }
          }

          const qtyPercentage = Math.round((actualQty / targetQty) * 100);
          const omsetPercentage =
            targetNominal > 0 ? Math.round((actualOmset / targetNominal) * 100) : 100;

          result.push({
            user_id: u.id,
            user_name: u.full_name || u.email,
            user_email: u.email,
            user_role: u.role,
            store_name: storeName,
            setting_id: prog.id,
            program_name: prog.program_name,
            product_name: prog.product?.name || 'Produk Fokus',
            variant_name: prog.variant?.variant_name,
            target_qty: targetQty,
            target_nominal: targetNominal,
            actual_qty: actualQty,
            actual_omset: actualOmset,
            qty_percentage: qtyPercentage,
            omset_percentage: omsetPercentage,
            is_target_reached: isTargetReached,
            reward_type: prog.reward_type,
            reward_amount: Number(prog.reward_amount),
            max_reward_amount: prog.max_reward_amount ? Number(prog.max_reward_amount) : null,
            earned_incentive: earnedIncentive,
            raw_earned_incentive: rawIncentive,
            is_capped: isCapped
          });
        });
      });

      // Sort by earned incentive desc, then actual qty desc
      result.sort((a, b) => b.earned_incentive - a.earned_incentive || b.actual_qty - a.actual_qty);
      setAchievements(result);
    } catch (err: any) {
      console.error('Error fetching focus product report:', err);
      setErrorMsg(err.message || 'Gagal memuat laporan produk fokus.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [selectedMonth, selectedYear]);

  // Filter achievements
  const filteredAchievements = useMemo(() => {
    return achievements.filter(a => {
      const matchSearch =
        a.user_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.program_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (a.store_name && a.store_name.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'reached'
          ? a.is_target_reached
          : !a.is_target_reached;

      return matchSearch && matchStatus;
    });
  }, [achievements, searchTerm, statusFilter]);

  // KPI Calculations
  const kpis = useMemo(() => {
    const totalPrograms = settings.length;
    const totalQtySold = achievements.reduce((acc, a) => acc + a.actual_qty, 0);
    const totalOmset = achievements.reduce((acc, a) => acc + a.actual_omset, 0);
    const totalIncentive = achievements.reduce((acc, a) => acc + a.earned_incentive, 0);
    const reachedCount = achievements.filter(a => a.is_target_reached).length;
    const reachedRate =
      achievements.length > 0 ? Math.round((reachedCount / achievements.length) * 100) : 0;

    return {
      totalPrograms,
      totalQtySold,
      totalOmset,
      totalIncentive,
      reachedCount,
      reachedRate
    };
  }, [settings, achievements]);

  // Export to Excel
  const handleExportExcel = () => {
    if (filteredAchievements.length === 0) return;

    const dataToExport = filteredAchievements.map((item, idx) => ({
      No: idx + 1,
      'Nama Sales': item.user_name,
      Email: item.user_email,
      'Toko Penempatan': item.store_name || '-',
      'Nama Program': item.program_name,
      'Produk Fokus': item.product_name,
      'Varian Spesifik': item.variant_name || 'Semua Varian',
      'Target Unit': item.target_qty,
      'Realisasi Unit Terjual': item.actual_qty,
      'Pencapaian (%)': `${item.qty_percentage}%`,
      'Realisasi Omset (Rp)': item.actual_omset,
      'Status Capaian': item.is_target_reached ? 'TERCAPAI' : 'BELUM TERCAPAI',
      'Skema Reward': item.reward_type === 'per_unit' ? 'Per Unit' : 'Bonus Tetap',
      'Tarif Reward (Rp)': item.reward_amount,
      'Plafon Maksimal Insentif (Rp)': item.max_reward_amount ? item.max_reward_amount : 'Tanpa Batas',
      'Nilai Insentif Diperoleh (Rp)': item.earned_incentive,
      'Status Plafon': item.is_capped ? 'Dibatasi Plafon Maksimal' : 'Normal',
      'Masuk Payroll': item.earned_incentive > 0 ? 'Siap Dicairkan ke Slip' : 'Tidak Ada'
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Laporan Produk Fokus');
    XLSX.writeFile(
      workbook,
      `Laporan_Produk_Fokus_${selectedMonth}_${selectedYear}.xlsx`
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-800/80 backdrop-blur border border-slate-700/80 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30">
                <Sparkles className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-white tracking-wide">
                Laporan Penjualan Produk Fokus & Realisasi Insentif
              </h2>
            </div>
            <p className="text-slate-400 text-sm max-w-3xl leading-relaxed">
              Monitoring performa penjualan produk yang di-highlight perusahaan pada bulan berjalan.
              Sales staf yang berhasil mencapai target minimal penjualan produk fokus berhak mendapatkan
              insentif perusahaan yang otomatis dialokasikan ke perhitungan slip gaji payroll bulanan.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchReportData}
              className="px-3.5 py-2.5 bg-slate-700/80 hover:bg-slate-700 text-slate-200 rounded-xl font-medium transition flex items-center gap-2 border border-slate-600/80 text-sm"
              title="Refresh Data"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
            <button
              onClick={handleExportExcel}
              disabled={filteredAchievements.length === 0}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-medium transition flex items-center gap-2 shadow-lg shadow-emerald-600/30 text-sm disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Export Excel (.xlsx)
            </button>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div className="p-4 bg-red-500/15 border border-red-500/40 text-red-400 rounded-xl flex items-center gap-3 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Program Fokus Aktif</span>
            <Sparkles className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-white">
            {kpis.totalPrograms} <span className="text-xs font-normal text-slate-400">Campaign</span>
          </div>
          <div className="text-[11px] text-amber-400/90 mt-1">Periode {selectedMonth}/{selectedYear}</div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Total Unit Terjual</span>
            <Package className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-cyan-300 font-mono">
            {kpis.totalQtySold} <span className="text-xs font-normal text-slate-400">Unit</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Omset: Rp {kpis.totalOmset.toLocaleString('id-ID')}
          </div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Sales Capai Target</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-400">
            {kpis.reachedCount} <span className="text-xs font-normal text-slate-400">Karyawan ({kpis.reachedRate}%)</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Kualifikasi bonus terpenuhi</div>
        </div>

        <div className="bg-gradient-to-br from-amber-950/40 to-slate-800/90 border border-amber-600/40 rounded-2xl p-4 shadow-xl">
          <div className="flex items-center justify-between text-amber-400 mb-2">
            <span className="text-xs font-bold">Total Insentif Diraih</span>
            <Award className="w-4 h-4" />
          </div>
          <div className="text-xl font-extrabold text-amber-300 font-mono">
            Rp {kpis.totalIncentive.toLocaleString('id-ID')}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Dialokasikan ke Slip Gaji Payroll
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Period selector */}
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-amber-400" />
            <select
              value={selectedMonth}
              onChange={e => setSelectedMonth(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => (
                <option key={m} value={m}>
                  {new Date(2026, m - 1).toLocaleString('id-ID', { month: 'long' })}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={e => setSelectedYear(Number(e.target.value))}
              className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500 font-mono"
            >
              {[2026, 2027, 2028].map(y => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* Status filter */}
          <div className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-xl border border-slate-700">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                statusFilter === 'all'
                  ? 'bg-amber-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Semua
            </button>
            <button
              onClick={() => setStatusFilter('reached')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                statusFilter === 'reached'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Target Tercapai
            </button>
            <button
              onClick={() => setStatusFilter('unreached')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                statusFilter === 'unreached'
                  ? 'bg-slate-700 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Belum Capai
            </button>
          </div>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Cari sales, produk, toko..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900/90 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white text-base">
            Matriks Pencapaian & Realisasi Insentif Sales
          </h3>
          <span className="text-xs text-slate-400">
            Menampilkan {filteredAchievements.length} baris performa
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-700 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">Sales & Toko</th>
                <th className="py-3 px-4">Program & Produk Fokus</th>
                <th className="py-3 px-4 text-center">Realisasi / Target</th>
                <th className="py-3 px-4 text-right">Omset Produk</th>
                <th className="py-3 px-4 text-center">Status Target</th>
                <th className="py-3 px-4 text-right">Insentif Diraih</th>
                <th className="py-3 px-4 text-center">Payroll Integration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <div className="inline-block animate-spin rounded-full h-7 w-7 border-t-2 border-b-2 border-amber-500 mb-2"></div>
                    <div>Mengkalkulasi capaian produk fokus & insentif...</div>
                  </td>
                </tr>
              ) : filteredAchievements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Tidak ada data penjualan produk fokus untuk periode ini.
                  </td>
                </tr>
              ) : (
                filteredAchievements.map((item, idx) => (
                  <tr key={`${item.user_id}-${item.setting_id}-${idx}`} className="hover:bg-slate-700/30 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white">{item.user_name}</div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <Store className="w-3 h-3 text-slate-500" />
                        <span>{item.store_name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-amber-300 flex items-center gap-1.5">
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        <span>{item.program_name}</span>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        {item.product_name} {item.variant_name ? `(${item.variant_name})` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="font-bold text-white font-mono">
                        {item.actual_qty} <span className="text-slate-400 font-normal">/ {item.target_qty} Unit</span>
                      </div>
                      {/* Mini progress bar */}
                      <div className="w-24 bg-slate-700 rounded-full h-1.5 mx-auto mt-1 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            item.is_target_reached ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${Math.min(100, item.qty_percentage)}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                        {item.qty_percentage}%
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-200">
                      Rp {Number(item.actual_omset).toLocaleString('id-ID')}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {item.is_target_reached ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                          <CheckCircle2 className="w-3 h-3" />
                          TERCAPAI
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-slate-700 text-slate-400 border border-slate-600">
                          <XCircle className="w-3 h-3" />
                          BELUM CAPAI
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {item.earned_incentive > 0 ? (
                        <div>
                          <div className="font-bold text-amber-300 font-mono text-sm">
                            Rp {Number(item.earned_incentive).toLocaleString('id-ID')}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {item.reward_type === 'per_unit'
                              ? `@ Rp ${item.reward_amount.toLocaleString('id-ID')}/unit`
                              : 'Bonus Tetap'}
                            {Number(item.max_reward_amount) > 0 && !item.is_capped && (
                              <span className="text-slate-500 ml-1">
                                (Maks: Rp {Number(item.max_reward_amount).toLocaleString('id-ID')})
                              </span>
                            )}
                          </div>
                          {item.is_capped && (
                            <div className="mt-1">
                              <span className="inline-block px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30" title={`Perhitungan awal: Rp ${Number(item.raw_earned_incentive).toLocaleString('id-ID')} (${item.actual_qty} unit × Rp ${item.reward_amount.toLocaleString('id-ID')}) dibatasi plafon maksimal`}>
                                Plafon Maksimal Tercapai
                              </span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-500 font-mono text-xs">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {item.earned_incentive > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                          <ShieldCheck className="w-3 h-3 text-emerald-400" />
                          Siap ke Slip Payroll
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-500">Tidak Memenuhi</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

