import React, { useState, useEffect, useMemo } from 'react';
import {
  FileBarChart2,
  Store,
  Calendar,
  Search,
  Download,
  Printer,
  Eye,
  X,
  RefreshCw,
  CheckCircle2,
  ArrowUpCircle,
  ArrowDownCircle,
  AlertCircle,
  MapPin
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from '../../../lib/supabase';
import {
  StoreOption,
  StockOpnameSession,
  StockOpnameItem,
  formatIDR,
  getStorePlacementName
} from '../types';

export const OpnameReportTab: React.FC = () => {
  const now = new Date();
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [sessions, setSessions] = useState<StockOpnameSession[]>([]);

  const [selectedPlacement, setSelectedPlacement] = useState<string>('ALL');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('ALL');
  const [selectedStoreId, setSelectedStoreId] = useState<string>('all');
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [varianceFilter, setVarianceFilter] = useState<'all' | 'match' | 'variance'>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Detail Modal
  const [detailSession, setDetailSession] = useState<StockOpnameSession | null>(null);
  const [detailItems, setDetailItems] = useState<StockOpnameItem[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const fetchReports = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [{ data: storeRows, error: storeErr }, opnameQuery] = await Promise.all([
        supabase
          .from('stores')
          .select('id, store_code, store_name, mall_name, channel_id, retail_channels:channel_id(id, channel_code, channel_name), is_active')
          .order('store_name', { ascending: true }),
        supabase
          .from('stock_opnames')
          .select('*, store:stores(id, store_code, store_name, mall_name, channel_id, retail_channels:channel_id(id, channel_code, channel_name), is_active)')
          .order('opname_date', { ascending: false })
          .order('created_at', { ascending: false })
      ]);

      if (storeErr) throw storeErr;
      if (opnameQuery.error) throw opnameQuery.error;

      setStores(
        (storeRows || []).map((s: any) => ({
          ...s,
          retail_channels: Array.isArray(s.retail_channels) ? s.retail_channels[0] : s.retail_channels
        })) as StoreOption[]
      );
      const normalized = (opnameQuery.data || []).map((row: any) => {
        const st = Array.isArray(row.store) ? row.store[0] : row.store;
        if (st && Array.isArray(st.retail_channels)) {
          st.retail_channels = st.retail_channels[0];
        }
        return { ...row, store: st };
      }) as StockOpnameSession[];
      setSessions(normalized);
    } catch (err: any) {
      setErrorMsg('Gagal memuat laporan stock opname: ' + (err.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const placementOptions = useMemo(() => {
    const set = new Set<string>();
    stores.forEach((s) => set.add(getStorePlacementName(s)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [stores]);

  const channelOptions = useMemo(() => {
    const map = new Map<string, string>();
    stores.forEach((s) => {
      if (s.retail_channels?.id) {
        map.set(s.retail_channels.id, s.retail_channels.channel_name);
      }
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }, [stores]);

  const scopedStores = useMemo(() => {
    return stores.filter((s) => {
      if (selectedPlacement !== 'ALL' && getStorePlacementName(s) !== selectedPlacement) return false;
      if (selectedChannelId !== 'ALL' && s.channel_id !== selectedChannelId) return false;
      return true;
    });
  }, [stores, selectedPlacement, selectedChannelId]);

  useEffect(() => {
    if (selectedStoreId !== 'all' && !scopedStores.some((s) => s.id === selectedStoreId)) {
      setSelectedStoreId('all');
    }
  }, [scopedStores, selectedStoreId]);

  const filteredSessions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return sessions.filter((s) => {
      if (selectedPlacement !== 'ALL') {
        const placement = s.store ? getStorePlacementName(s.store) : '';
        if (placement !== selectedPlacement) return false;
      }
      if (selectedChannelId !== 'ALL' && s.store?.channel_id !== selectedChannelId) return false;
      if (selectedStoreId !== 'all' && s.store_id !== selectedStoreId) return false;
      if (selectedMonth !== 0 && s.period_month !== selectedMonth) return false;
      if (selectedYear !== 0 && s.period_year !== selectedYear) return false;
      if (varianceFilter === 'match' && (s.plus_items > 0 || s.minus_items > 0)) return false;
      if (varianceFilter === 'variance' && s.plus_items === 0 && s.minus_items === 0) return false;
      if (q) {
        const matchNum = s.opname_number.toLowerCase().includes(q);
        const matchStore = (s.store?.store_name || '').toLowerCase().includes(q);
        const matchCreator = (s.created_by_name || '').toLowerCase().includes(q);
        if (!matchNum && !matchStore && !matchCreator) return false;
      }
      return true;
    });
  }, [sessions, selectedStoreId, selectedMonth, selectedYear, varianceFilter, searchTerm]);

  const kpi = useMemo(() => {
    let totalReports = filteredSessions.length;
    let cleanStores = 0;
    let totalPlus = 0;
    let totalMinus = 0;
    let totalVarianceValue = 0;

    filteredSessions.forEach((s) => {
      if (s.plus_items === 0 && s.minus_items === 0) cleanStores += 1;
      totalPlus += s.plus_items;
      totalMinus += s.minus_items;
      totalVarianceValue += Number(s.total_variance_value) || 0;
    });

    return { totalReports, cleanStores, totalPlus, totalMinus, totalVarianceValue };
  }, [filteredSessions]);

  const openDetailModal = async (session: StockOpnameSession) => {
    setDetailSession(session);
    setLoadingDetail(true);
    try {
      const { data, error } = await supabase
        .from('stock_opname_items')
        .select('*, variant:product_variants(id, product_id, sku, variant_name, price, product:products(id, name, brand))')
        .eq('opname_id', session.id);

      if (error) throw error;
      const items = (data || []).map((it: any) => {
        const v = Array.isArray(it.variant) ? it.variant[0] : it.variant;
        if (v && Array.isArray(v.product)) {
          v.product = v.product[0];
        }
        return { ...it, variant: v };
      }) as StockOpnameItem[];
      items.sort((a, b) => (a.variant?.sku || '').localeCompare(b.variant?.sku || ''));
      setDetailItems(items);
    } catch (err: any) {
      setErrorMsg('Gagal memuat rincian item opname: ' + (err.message || 'Unknown error'));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleExportSummaryExcel = () => {
    const rows = filteredSessions.map((s) => ({
      'No. Berita Acara': s.opname_number,
      Tanggal: s.opname_date,
      'Kode Toko': s.store?.store_code || '-',
      'Nama Toko': s.store?.store_name || '-',
      Petugas: s.created_by_name || '-',
      Status: s.status === 'completed' ? 'Selesai' : 'Draft',
      'Total SKU': s.total_items,
      'SKU Sesuai': s.matched_items,
      'SKU Plus (+)': s.plus_items,
      'SKU Minus (-)': s.minus_items,
      'Total Stok Sistem': s.total_system_qty,
      'Total Stok Fisik': s.total_physical_qty,
      'Total Selisih Qty': s.total_variance_qty,
      'Total Nilai Selisih (Rp)': Number(s.total_variance_value) || 0
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Rekap Stock Opname');
    XLSX.writeFile(wb, `Laporan_Stock_Opname_${selectedYear}_${selectedMonth || 'ALL'}.xlsx`);
  };

  const handleExportSingleStoreExcel = (session: StockOpnameSession, items: StockOpnameItem[]) => {
    const rows = items.map((it) => ({
      SKU: it.variant?.sku || '-',
      Produk: it.variant?.product?.name || '-',
      Varian: it.variant?.variant_name || '-',
      'Stok Awal': it.initial_stock,
      'Barang Masuk (DC)': it.received_qty || 0,
      'Terjual (Konsolidasi)': it.sold_qty,
      'Stok Sistem': it.system_stock,
      'Stok Fisik': it.physical_stock,
      'Selisih (+/-)': it.variance_qty,
      Status: it.status === 'match' ? 'Sesuai' : it.status === 'plus' ? 'Plus' : 'Minus',
      'Harga Satuan': Number(it.unit_price) || 0,
      'Nilai Selisih (Rp)': Number(it.variance_value) || 0,
      Catatan: it.notes || ''
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Detail Stock Opname');
    const safeCode = (session.store?.store_code || 'TOKO').replace(/[^a-zA-Z0-9_-]/g, '_');
    XLSX.writeFile(wb, `Laporan_Opname_${safeCode}_${session.opname_date}.xlsx`);
  };

  return (
    <div className="space-y-5">
      {/* Filter & Export Header */}
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <FileBarChart2 className="w-5 h-5 text-emerald-400" />
              <span>Laporan Stock Opname per Toko</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Rekapitulasi berita acara stock opname masing-masing toko beserta rincian barang sesuai, plus (+), dan minus (-).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={fetchReports}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-xs font-medium text-slate-200 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Muat Ulang</span>
            </button>
            <button
              onClick={handleExportSummaryExcel}
              disabled={filteredSessions.length === 0}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white shadow-md shadow-emerald-600/20 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Rekap Excel</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3 pt-2 border-t border-slate-800">
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Filter Penempatan
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={selectedPlacement}
                onChange={(e) => setSelectedPlacement(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Semua Penempatan</option>
                {placementOptions.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Channel Retail
            </label>
            <select
              value={selectedChannelId}
              onChange={(e) => setSelectedChannelId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">Semua Channel</option>
              {channelOptions.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">Toko</label>
            <div className="relative">
              <Store className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="all">Semua Toko ({scopedStores.length})</option>
                {scopedStores.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.store_code}] {s.store_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">Bulan</label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value={0}>Semua Bulan</option>
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                  <option key={m} value={m}>
                    {new Date(2026, m - 1, 1).toLocaleString('id-ID', { month: 'long' })}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">Tahun</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value={0}>Semua Tahun</option>
              {[2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Kondisi Selisih
            </label>
            <select
              value={varianceFilter}
              onChange={(e) => setVarianceFilter(e.target.value as any)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="all">Semua Kondisi</option>
              <option value="match">Sesuai (0 Selisih)</option>
              <option value="variance">Ada Selisih (+/-)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">Cari</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="No. opname / toko..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2.5 bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl px-4 py-3 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-slate-400 block">Total Berita Acara</span>
          <span className="text-xl font-bold text-white tabular-nums mt-1 block">
            {kpi.totalReports}
          </span>
        </div>
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-emerald-400 block">Sesuai (0 Selisih)</span>
          <span className="text-xl font-bold text-emerald-400 tabular-nums mt-1 block">
            {kpi.cleanStores} Sesi
          </span>
        </div>
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-cyan-400 block">Total SKU Plus (+)</span>
          <span className="text-xl font-bold text-cyan-400 tabular-nums mt-1 block">
            {kpi.totalPlus} SKU
          </span>
        </div>
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-rose-400 block">Total SKU Minus (-)</span>
          <span className="text-xl font-bold text-rose-400 tabular-nums mt-1 block">
            {kpi.totalMinus} SKU
          </span>
        </div>
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-slate-400 block">Akumulasi Nilai Selisih</span>
          <span
            className={`text-base font-bold tabular-nums mt-1 block ${
              kpi.totalVarianceValue === 0
                ? 'text-emerald-400'
                : kpi.totalVarianceValue > 0
                ? 'text-cyan-400'
                : 'text-rose-400'
            }`}
          >
            {kpi.totalVarianceValue > 0 ? '+' : ''}
            {formatIDR(kpi.totalVarianceValue)}
          </span>
        </div>
      </div>

      {/* Reports Table */}
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl shadow-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">No. Opname & Tanggal</th>
                <th className="py-3 px-4">Toko</th>
                <th className="py-3 px-3 text-center">Ringkasan SKU</th>
                <th className="py-3 px-3 text-right">Sistem vs Fisik</th>
                <th className="py-3 px-3 text-right">Selisih Qty</th>
                <th className="py-3 px-4 text-right">Nilai Selisih</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-400" />
                    Memuat laporan stock opname...
                  </td>
                </tr>
              ) : filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Belum ada laporan stock opname untuk filter yang dipilih.
                  </td>
                </tr>
              ) : (
                filteredSessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-mono font-semibold text-white">{s.opname_number}</div>
                      <div className="text-[11px] text-slate-400">
                        {s.opname_date} • {s.created_by_name || 'Admin'}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-white">
                        {s.store?.store_name || '-'}
                      </div>
                      <div className="text-[11px] text-cyan-400 font-mono">
                        {s.store?.store_code || '-'}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="inline-flex items-center gap-1.5 text-[11px] tabular-nums">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-medium">
                          {s.matched_items} Ok
                        </span>
                        {s.plus_items > 0 && (
                          <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-400 font-medium">
                            +{s.plus_items}
                          </span>
                        )}
                        {s.minus_items > 0 && (
                          <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 font-medium">
                            -{s.minus_items}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right text-slate-300 tabular-nums">
                      {s.total_system_qty} / <b className="text-white">{s.total_physical_qty}</b>
                    </td>
                    <td className="py-3 px-3 text-right font-bold tabular-nums">
                      <span
                        className={
                          s.total_variance_qty === 0
                            ? 'text-emerald-400'
                            : s.total_variance_qty > 0
                            ? 'text-cyan-400'
                            : 'text-rose-400'
                        }
                      >
                        {s.total_variance_qty > 0 ? `+${s.total_variance_qty}` : s.total_variance_qty}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">
                      <span
                        className={
                          Number(s.total_variance_value) === 0
                            ? 'text-emerald-400'
                            : Number(s.total_variance_value) > 0
                            ? 'text-cyan-400'
                            : 'text-rose-400'
                        }
                      >
                        {Number(s.total_variance_value) > 0 ? '+' : ''}
                        {formatIDR(Number(s.total_variance_value) || 0)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-[10px] font-semibold ${
                          s.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-amber-500/15 text-amber-400'
                        }`}
                      >
                        {s.status === 'completed' ? 'Final' : 'Draft'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => openDetailModal(s)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-xs font-medium text-white transition"
                      >
                        <Eye className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Detail</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      {detailSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  Berita Acara Stock Opname: {detailSession.store?.store_name} (
                  {detailSession.store?.store_code})
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  No: <span className="font-mono text-cyan-400">{detailSession.opname_number}</span> •
                  Tanggal: {detailSession.opname_date} • Petugas: {detailSession.created_by_name}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleExportSingleStoreExcel(detailSession, detailItems)}
                  disabled={loadingDetail}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Excel Toko</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-medium text-slate-200 transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak</span>
                </button>
                <button
                  onClick={() => setDetailSession(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              {detailSession.notes && (
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-300">
                  <b>Catatan:</b> {detailSession.notes}
                </div>
              )}

              {loadingDetail ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-400" />
                  Memuat rincian item...
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-800 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-950 border-b border-slate-800 text-[11px] uppercase text-slate-400">
                        <th className="py-2.5 px-3">SKU & Produk</th>
                        <th className="py-2.5 px-3 text-right">Stok Awal</th>
                        <th className="py-2.5 px-3 text-right">Barang Masuk</th>
                        <th className="py-2.5 px-3 text-right">Terjual</th>
                        <th className="py-2.5 px-3 text-right">Stok Sistem</th>
                        <th className="py-2.5 px-3 text-right">Stok Fisik</th>
                        <th className="py-2.5 px-3 text-center">Selisih</th>
                        <th className="py-2.5 px-3 text-right">Nilai Selisih</th>
                        <th className="py-2.5 px-3">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {detailItems.map((it) => (
                        <tr key={it.id || it.variant_id} className="hover:bg-slate-800/30">
                          <td className="py-2.5 px-3">
                            <div className="font-mono text-[11px] text-cyan-400">
                              {it.variant?.sku}
                            </div>
                            <div className="font-medium text-white">
                              {it.variant?.product?.name} - {it.variant?.variant_name}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-400 tabular-nums">
                            {it.initial_stock}
                          </td>
                          <td className="py-2.5 px-3 text-right text-sky-400 font-medium tabular-nums">
                            {(it.received_qty || 0) > 0 ? `+${it.received_qty}` : '0'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-amber-400 tabular-nums">
                            {it.sold_qty > 0 ? `-${it.sold_qty}` : '0'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-white font-semibold tabular-nums">
                            {it.system_stock}
                          </td>
                          <td className="py-2.5 px-3 text-right text-white font-bold tabular-nums">
                            {it.physical_stock}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {it.status === 'match' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[11px] font-semibold">
                                <CheckCircle2 className="w-3 h-3" />
                                Sesuai (0)
                              </span>
                            )}
                            {it.status === 'plus' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-400 text-[11px] font-semibold">
                                <ArrowUpCircle className="w-3 h-3" />
                                +{it.variance_qty}
                              </span>
                            )}
                            {it.status === 'minus' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 text-[11px] font-semibold">
                                <ArrowDownCircle className="w-3 h-3" />
                                {it.variance_qty}
                              </span>
                            )}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-semibold tabular-nums ${
                              Number(it.variance_value) === 0
                                ? 'text-slate-400'
                                : Number(it.variance_value) > 0
                                ? 'text-cyan-400'
                                : 'text-rose-400'
                            }`}
                          >
                            {Number(it.variance_value) > 0 ? '+' : ''}
                            {formatIDR(Number(it.variance_value) || 0)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-400">{it.notes || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
