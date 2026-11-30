import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  PackagePlus,
  Search,
  Save,
  RefreshCw,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Store,
  Calendar,
  Boxes,
  TrendingDown,
  Info,
  MapPin
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import {
  StoreOption,
  ProductVariantOption,
  StoreStockRow,
  formatIDR,
  parseCleanIntInput,
  getStorePlacementName
} from '../types';

export const InitialStockTab: React.FC = () => {
  const { user } = useAuthStore();
  const { hasOperationAccess } = useRbacStore();
  const canSave =
    hasOperationAccess(user?.role, 'stock_opname_initial', 'create') ||
    hasOperationAccess(user?.role, 'stock_opname_initial', 'edit');

  const [stores, setStores] = useState<StoreOption[]>([]);
  const [variants, setVariants] = useState<ProductVariantOption[]>([]);
  const [stocksMap, setStocksMap] = useState<Record<string, StoreStockRow>>({});
  const [draftInitial, setDraftInitial] = useState<Record<string, number>>({});

  const [selectedPlacement, setSelectedPlacement] = useState<string>('ALL');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('ALL');
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [initialDate, setInitialDate] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [searchTerm, setSearchTerm] = useState('');

  const [loading, setLoading] = useState(true);
  const [loadingStocks, setLoadingStocks] = useState(false);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fetchMaster = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const [{ data: storeRows, error: storeErr }, { data: varRows, error: varErr }] =
          await Promise.all([
            supabase
              .from('stores')
              .select('id, store_code, store_name, mall_name, channel_id, retail_channels:channel_id(id, channel_code, channel_name), is_active')
              .eq('is_active', true)
              .order('store_name', { ascending: true }),
            supabase
              .from('product_variants')
              .select('id, product_id, sku, variant_name, price, is_active, product:products(id, name, brand)')
              .eq('is_active', true)
              .order('sku', { ascending: true })
          ]);

        if (storeErr) throw storeErr;
        if (varErr) throw varErr;

        const cleanStores = (storeRows || []).map((s: any) => ({
          ...s,
          retail_channels: Array.isArray(s.retail_channels) ? s.retail_channels[0] : s.retail_channels
        })) as StoreOption[];
        const cleanVariants = (varRows || []).map((v: any) => ({
          ...v,
          product: Array.isArray(v.product) ? v.product[0] : v.product
        })) as ProductVariantOption[];

        setStores(cleanStores);
        setVariants(cleanVariants);
        if (cleanStores.length > 0) {
          setSelectedStoreId(cleanStores[0].id);
        }
      } catch (err: any) {
        setErrorMsg('Gagal memuat master toko dan produk: ' + (err.message || 'Unknown error'));
      } finally {
        setLoading(false);
      }
    };

    fetchMaster();
  }, []);

  const fetchStoreStocks = async (storeId: string) => {
    if (!storeId) return;
    setLoadingStocks(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('store_stocks')
        .select('*')
        .eq('store_id', storeId);

      if (error) throw error;

      const map: Record<string, StoreStockRow> = {};
      const drafts: Record<string, number> = {};
      let foundDate: string | null = null;

      (data || []).forEach((row: StoreStockRow) => {
        map[row.variant_id] = row;
        drafts[row.variant_id] = row.initial_stock;
        if (!foundDate && row.initial_stock_date) {
          foundDate = row.initial_stock_date;
        }
      });

      setStocksMap(map);
      setDraftInitial(drafts);
      if (foundDate) {
        setInitialDate(foundDate);
      }
    } catch (err: any) {
      setErrorMsg('Gagal memuat data stok toko: ' + (err.message || 'Unknown error'));
    } finally {
      setLoadingStocks(false);
    }
  };

  useEffect(() => {
    if (selectedStoreId) {
      fetchStoreStocks(selectedStoreId);
    }
  }, [selectedStoreId]);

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
    if (scopedStores.length > 0 && !scopedStores.some((s) => s.id === selectedStoreId)) {
      setSelectedStoreId(scopedStores[0].id);
    }
  }, [scopedStores, selectedStoreId]);

  const selectedStore = useMemo(
    () => stores.find((s) => s.id === selectedStoreId) || null,
    [stores, selectedStoreId]
  );

  const filteredVariants = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return variants;
    return variants.filter(
      (v) =>
        v.sku.toLowerCase().includes(q) ||
        v.variant_name.toLowerCase().includes(q) ||
        (v.product?.name || '').toLowerCase().includes(q) ||
        (v.product?.brand || '').toLowerCase().includes(q)
    );
  }, [variants, searchTerm]);

  const kpi = useMemo(() => {
    let totalInitial = 0;
    let totalReceived = 0;
    let totalSold = 0;
    let totalCurrent = 0;
    let configuredSku = 0;

    variants.forEach((v) => {
      const existing = stocksMap[v.id];
      const initVal = draftInitial[v.id] ?? existing?.initial_stock ?? 0;
      const receivedVal = existing?.received_qty ?? 0;
      const soldVal = existing?.sold_qty ?? 0;
      const adjVal = existing?.adjustment_qty ?? 0;
      const currVal = initVal + receivedVal - soldVal + adjVal;

      if (existing || draftInitial[v.id] !== undefined) {
        configuredSku += 1;
      }
      totalInitial += initVal;
      totalReceived += receivedVal;
      totalSold += soldVal;
      totalCurrent += currVal;
    });

    return { totalInitial, totalReceived, totalSold, totalCurrent, configuredSku };
  }, [variants, stocksMap, draftInitial]);

  const hasUnsavedChanges = useMemo(() => {
    return variants.some((v) => {
      const existing = stocksMap[v.id];
      const draftVal = draftInitial[v.id];
      if (draftVal === undefined) return false;
      if (!existing) return draftVal > 0;
      return draftVal !== existing.initial_stock || existing.initial_stock_date !== initialDate;
    });
  }, [variants, stocksMap, draftInitial, initialDate]);

  const handleSaveAll = async () => {
    if (!selectedStoreId || !canSave) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const targets = variants.filter((v) => {
        const existing = stocksMap[v.id];
        const draftVal = draftInitial[v.id];
        if (draftVal === undefined && !existing) return false;
        const val = draftVal ?? existing?.initial_stock ?? 0;
        if (!existing) return val > 0;
        return val !== existing.initial_stock || existing.initial_stock_date !== initialDate;
      });

      if (targets.length === 0) {
        setSuccessMsg('Tidak ada perubahan stok awal yang perlu disimpan.');
        setSaving(false);
        return;
      }

      const chunkSize = 10;
      for (let i = 0; i < targets.length; i += chunkSize) {
        const chunk = targets.slice(i, i + chunkSize);
        const results = await Promise.all(
          chunk.map((v) =>
            supabase.rpc('upsert_store_initial_stock', {
              p_store_id: selectedStoreId,
              p_variant_id: v.id,
              p_initial_stock: draftInitial[v.id] ?? stocksMap[v.id]?.initial_stock ?? 0,
              p_initial_stock_date: initialDate,
              p_updated_by: user?.id || null,
              p_updated_by_name: user?.full_name || user?.email || 'Admin'
            })
          )
        );
        const failed = results.find((r) => r.error);
        if (failed?.error) throw failed.error;
      }

      await fetchStoreStocks(selectedStoreId);
      setSuccessMsg(
        `Stok awal untuk ${selectedStore?.store_name || 'toko'} (${targets.length} SKU) berhasil disimpan & disinkronkan dengan penjualan konsolidasi sejak ${initialDate}.`
      );
    } catch (err: any) {
      setErrorMsg('Gagal menyimpan stok awal: ' + (err.message || 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadTemplate = () => {
    const rows = variants.map((v) => ({
      SKU: v.sku,
      Produk: v.product?.name || '-',
      Varian: v.variant_name,
      'Stok Awal': draftInitial[v.id] ?? stocksMap[v.id]?.initial_stock ?? 0
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Stok Awal');
    const safeStore = (selectedStore?.store_code || 'TOKO').replace(/[^a-zA-Z0-9_-]/g, '_');
    XLSX.writeFile(wb, `Template_Stok_Awal_${safeStore}.xlsx`);
  };

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const jsonRows = XLSX.utils.sheet_to_json<Record<string, any>>(ws);

        const nextDrafts = { ...draftInitial };
        let matched = 0;
        jsonRows.forEach((row) => {
          const sku = String(row['SKU'] || row['sku'] || '').trim().toLowerCase();
          const qtyRaw = row['Stok Awal'] ?? row['stok_awal'] ?? row['qty'] ?? row['Qty'];
          if (!sku || qtyRaw === undefined || qtyRaw === null || qtyRaw === '') return;

          const variant = variants.find((v) => v.sku.toLowerCase() === sku);
          if (variant) {
            nextDrafts[variant.id] = Math.max(0, parseInt(String(qtyRaw), 10) || 0);
            matched += 1;
          }
        });

        setDraftInitial(nextDrafts);
        setSuccessMsg(
          `Berhasil membaca ${matched} SKU dari file Excel. Klik "Simpan Stok Awal Toko" untuk menyimpan ke database.`
        );
      } catch (err: any) {
        setErrorMsg('Gagal membaca file Excel: ' + (err.message || 'Format tidak valid'));
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsArrayBuffer(file);
  };

  if (loading) {
    return (
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-12 text-center text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-emerald-400" />
        <p className="text-sm">Memuat daftar toko dan katalog produk...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Store Selector */}
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <PackagePlus className="w-5 h-5 text-emerald-400" />
              <span>Input & Monitoring Stok Awal Toko</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Tetapkan stok awal masing-masing toko. Setiap transaksi penjualan di Laporan Konsolidasi otomatis mengurangi stok sistem.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleDownloadTemplate}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-xs font-medium text-slate-200 transition"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>Template Excel</span>
            </button>

            {canSave && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleImportExcel}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-xs font-medium text-slate-200 transition"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>Import Excel</span>
                </button>
                <button
                  onClick={handleSaveAll}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white shadow-md shadow-emerald-600/20 transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan Stok Awal Toko'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-800">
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
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Pilih Toko / Cabang ({scopedStores.length})
            </label>
            <div className="relative">
              <Store className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                {scopedStores.length === 0 ? (
                  <option value="">Tidak ada toko cocok</option>
                ) : (
                  scopedStores.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.store_code}] {s.store_name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Tanggal Mulai Berlaku Stok Awal
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                value={initialDate}
                disabled={!canSave}
                onChange={(e) => setInitialDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Cari SKU / Nama Produk
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Ketik SKU, produk, atau varian..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Info Banner */}
        <div className="flex items-start gap-2.5 bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-[11px] text-slate-300">
          <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <span>
            Penjualan yang diinput pada <b>Laporan Konsolidasi</b> sejak tanggal <b>{initialDate}</b> untuk toko{' '}
            <b>{selectedStore?.store_name}</b> otomatis mengurangi <b>Stok Sistem Saat Ini</b>.
          </span>
        </div>
      </div>

      {/* Alerts */}
      {successMsg && (
        <div className="flex items-center gap-2.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-xl px-4 py-3 text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2.5 bg-rose-500/10 border border-rose-500/30 text-rose-300 rounded-xl px-4 py-3 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-slate-400 block">SKU Terdaftar</span>
          <span className="text-xl font-bold text-white tabular-nums mt-1 block">
            {kpi.configuredSku} / {variants.length}
          </span>
        </div>
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-slate-400 block">Total Stok Awal</span>
          <span className="text-xl font-bold text-cyan-400 tabular-nums mt-1 block">
            {kpi.totalInitial.toLocaleString('id-ID')} pcs
          </span>
        </div>
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-sky-400 block">Barang Masuk (DC)</span>
          <span className="text-xl font-bold text-sky-400 tabular-nums mt-1 block">
            +{kpi.totalReceived.toLocaleString('id-ID')} pcs
          </span>
        </div>
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5 text-amber-400" />
            Terjual (Konsolidasi)
          </span>
          <span className="text-xl font-bold text-amber-400 tabular-nums mt-1 block">
            -{kpi.totalSold.toLocaleString('id-ID')} pcs
          </span>
        </div>
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <Boxes className="w-3.5 h-3.5 text-emerald-400" />
            Stok Sistem Saat Ini
          </span>
          <span
            className={`text-xl font-bold tabular-nums mt-1 block ${
              kpi.totalCurrent < 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {kpi.totalCurrent.toLocaleString('id-ID')} pcs
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl shadow-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">SKU & Produk</th>
                <th className="py-3 px-4 text-right">Harga Satuan</th>
                <th className="py-3 px-4 text-center w-36">Stok Awal (pcs)</th>
                <th className="py-3 px-4 text-right">Barang Masuk (DC)</th>
                <th className="py-3 px-4 text-right">Terjual (Konsolidasi)</th>
                <th className="py-3 px-4 text-right">Penyesuaian</th>
                <th className="py-3 px-4 text-right">Stok Sistem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {loadingStocks ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-400" />
                    Memuat stok toko...
                  </td>
                </tr>
              ) : filteredVariants.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Tidak ada produk yang sesuai dengan pencarian.
                  </td>
                </tr>
              ) : (
                filteredVariants.map((v) => {
                  const existing = stocksMap[v.id];
                  const initVal = draftInitial[v.id] ?? existing?.initial_stock ?? 0;
                  const receivedVal = existing?.received_qty ?? 0;
                  const soldVal = existing?.sold_qty ?? 0;
                  const adjVal = existing?.adjustment_qty ?? 0;
                  const currVal = initVal + receivedVal - soldVal + adjVal;

                  return (
                    <tr key={v.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-mono text-[11px] text-cyan-400">{v.sku}</div>
                        <div className="font-semibold text-white">
                          {v.product?.name || 'Produk'} - {v.variant_name}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right text-slate-300 tabular-nums">
                        {formatIDR(Number(v.price) || 0)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <input
                          type="number"
                          min={0}
                          disabled={!canSave}
                          value={initVal === 0 ? '' : initVal}
                          placeholder="0"
                          onChange={(e) => {
                            const val = parseCleanIntInput(e.target.value);
                            setDraftInitial((prev) => ({ ...prev, [v.id]: val }));
                          }}
                          className="w-24 bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-lg px-2.5 py-1.5 text-center text-xs font-semibold text-white tabular-nums focus:outline-none disabled:opacity-60"
                        />
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <span className="text-sky-400 font-medium">
                          {receivedVal > 0 ? `+${receivedVal}` : '0'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <span className="text-amber-400 font-medium">
                          {soldVal > 0 ? `-${soldVal}` : '0'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-300">
                        {adjVal > 0 ? `+${adjVal}` : adjVal}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg font-bold ${
                            currVal < 0
                              ? 'bg-rose-500/15 text-rose-400'
                              : currVal === 0
                              ? 'bg-slate-800 text-slate-400'
                              : 'bg-emerald-500/15 text-emerald-400'
                          }`}
                        >
                          {currVal} pcs
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {hasUnsavedChanges && canSave && (
          <div className="bg-amber-500/10 border-t border-amber-500/30 px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-xs text-amber-300">
              Ada perubahan stok awal yang belum disimpan.
            </span>
            <button
              onClick={handleSaveAll}
              disabled={saving}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition"
            >
              {saving ? 'Menyimpan...' : 'Simpan Sekarang'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
