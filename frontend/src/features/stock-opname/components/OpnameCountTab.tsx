import React, { useState, useEffect, useMemo } from 'react';
import {
  ClipboardCheck,
  Store,
  Calendar,
  Search,
  Save,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Wand2,
  ArrowUpCircle,
  ArrowDownCircle,
  MinusCircle,
  MapPin
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import {
  StoreOption,
  ProductVariantOption,
  StoreStockRow,
  OpnameItemStatus,
  formatIDR,
  parseCleanIntInput,
  getStorePlacementName
} from '../types';

interface OpnameCountTabProps {
  onCompleted?: () => void;
}

export const OpnameCountTab: React.FC<OpnameCountTabProps> = ({ onCompleted }) => {
  const { user } = useAuthStore();
  const { hasOperationAccess } = useRbacStore();
  const canSubmit =
    hasOperationAccess(user?.role, 'stock_opname_count', 'create') ||
    hasOperationAccess(user?.role, 'stock_opname_count', 'edit');

  const [stores, setStores] = useState<StoreOption[]>([]);
  const [variants, setVariants] = useState<ProductVariantOption[]>([]);
  const [stocksMap, setStocksMap] = useState<Record<string, StoreStockRow>>({});

  const [selectedPlacement, setSelectedPlacement] = useState<string>('ALL');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('ALL');
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [opnameDate, setOpnameDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [sessionNotes, setSessionNotes] = useState<string>('');
  const [syncAdjustment, setSyncAdjustment] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [physicalInputs, setPhysicalInputs] = useState<Record<string, number>>({});
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({});
  const [draftOpnameId, setDraftOpnameId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingStoreData, setLoadingStoreData] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const loadMaster = async () => {
      setLoading(true);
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
        setErrorMsg('Gagal memuat master data: ' + (err.message || 'Unknown error'));
      } finally {
        setLoading(false);
      }
    };
    loadMaster();
  }, []);

  const loadStoreOpnameContext = async (storeId: string) => {
    if (!storeId) return;
    setLoadingStoreData(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const [{ data: stockRows, error: stockErr }, { data: draftRows, error: draftErr }] =
        await Promise.all([
          supabase.from('store_stocks').select('*').eq('store_id', storeId),
          supabase
            .from('stock_opnames')
            .select('*, stock_opname_items(*)')
            .eq('store_id', storeId)
            .eq('status', 'draft')
            .order('updated_at', { ascending: false })
            .limit(1)
        ]);

      if (stockErr) throw stockErr;
      if (draftErr) throw draftErr;

      const sMap: Record<string, StoreStockRow> = {};
      const initPhysical: Record<string, number> = {};
      (stockRows || []).forEach((r: StoreStockRow) => {
        sMap[r.variant_id] = r;
        initPhysical[r.variant_id] = Math.max(0, r.current_stock);
      });
      setStocksMap(sMap);

      const activeDraft = draftRows?.[0];
      if (activeDraft) {
        setDraftOpnameId(activeDraft.id);
        setOpnameDate(activeDraft.opname_date);
        setSessionNotes(activeDraft.notes || '');
        setSyncAdjustment(activeDraft.sync_adjustment);

        const notesMap: Record<string, string> = {};
        (activeDraft.stock_opname_items || []).forEach((it: any) => {
          initPhysical[it.variant_id] = it.physical_stock;
          if (it.notes) notesMap[it.variant_id] = it.notes;
        });
        setPhysicalInputs(initPhysical);
        setItemNotes(notesMap);
      } else {
        setDraftOpnameId(null);
        setSessionNotes('');
        setPhysicalInputs(initPhysical);
        setItemNotes({});
      }
    } catch (err: any) {
      setErrorMsg('Gagal memuat stok sistem toko: ' + (err.message || 'Unknown error'));
    } finally {
      setLoadingStoreData(false);
    }
  };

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

  useEffect(() => {
    if (selectedStoreId) {
      loadStoreOpnameContext(selectedStoreId);
    }
  }, [selectedStoreId]);

  const computedRows = useMemo(() => {
    return variants.map((v) => {
      const stock = stocksMap[v.id];
      const initialStock = stock?.initial_stock ?? 0;
      const receivedQty = stock?.received_qty ?? 0;
      const soldQty = stock?.sold_qty ?? 0;
      const systemStock = stock?.current_stock ?? 0;
      const physicalStock = physicalInputs[v.id] ?? Math.max(0, systemStock);
      const varianceQty = physicalStock - systemStock;
      const unitPrice = Number(v.price) || 0;
      const varianceValue = varianceQty * unitPrice;
      const status: OpnameItemStatus =
        varianceQty === 0 ? 'match' : varianceQty > 0 ? 'plus' : 'minus';

      return {
        variant: v,
        initialStock,
        receivedQty,
        soldQty,
        systemStock,
        physicalStock,
        varianceQty,
        unitPrice,
        varianceValue,
        status,
        notes: itemNotes[v.id] || ''
      };
    });
  }, [variants, stocksMap, physicalInputs, itemNotes]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return computedRows;
    return computedRows.filter(
      (r) =>
        r.variant.sku.toLowerCase().includes(q) ||
        r.variant.variant_name.toLowerCase().includes(q) ||
        (r.variant.product?.name || '').toLowerCase().includes(q)
    );
  }, [computedRows, searchTerm]);

  const summary = useMemo(() => {
    let matchedItems = 0;
    let plusItems = 0;
    let minusItems = 0;
    let totalSystemQty = 0;
    let totalPhysicalQty = 0;
    let totalVarianceQty = 0;
    let totalVarianceValue = 0;

    computedRows.forEach((r) => {
      if (r.status === 'match') matchedItems += 1;
      else if (r.status === 'plus') plusItems += 1;
      else minusItems += 1;

      totalSystemQty += r.systemStock;
      totalPhysicalQty += r.physicalStock;
      totalVarianceQty += r.varianceQty;
      totalVarianceValue += r.varianceValue;
    });

    return {
      totalItems: computedRows.length,
      matchedItems,
      plusItems,
      minusItems,
      totalSystemQty,
      totalPhysicalQty,
      totalVarianceQty,
      totalVarianceValue
    };
  }, [computedRows]);

  const handleMatchAllWithSystem = () => {
    const next: Record<string, number> = {};
    variants.forEach((v) => {
      next[v.id] = Math.max(0, stocksMap[v.id]?.current_stock ?? 0);
    });
    setPhysicalInputs(next);
  };

  const handleSaveOpname = async (targetStatus: 'draft' | 'completed') => {
    if (!selectedStoreId || !canSubmit) return;
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const store = stores.find((s) => s.id === selectedStoreId);
      const dateObj = new Date(opnameDate);
      const month = dateObj.getMonth() + 1;
      const year = dateObj.getFullYear();
      const opnameNumber =
        draftOpnameId
          ? undefined
          : `SO-${(store?.store_code || 'STR').replace(/[^A-Z0-9]/gi, '')}-${opnameDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;

      const headerPayload: Record<string, any> = {
        store_id: selectedStoreId,
        opname_date: opnameDate,
        period_month: month,
        period_year: year,
        status: targetStatus,
        total_items: summary.totalItems,
        matched_items: summary.matchedItems,
        plus_items: summary.plusItems,
        minus_items: summary.minusItems,
        total_system_qty: summary.totalSystemQty,
        total_physical_qty: summary.totalPhysicalQty,
        total_variance_qty: summary.totalVarianceQty,
        total_variance_value: summary.totalVarianceValue,
        sync_adjustment: targetStatus === 'completed' ? syncAdjustment : false,
        notes: sessionNotes || null,
        created_by: user?.id || null,
        created_by_name: user?.full_name || user?.email || 'Petugas',
        finalized_at: targetStatus === 'completed' ? new Date().toISOString() : null,
        updated_at: new Date().toISOString()
      };

      if (opnameNumber) {
        headerPayload.opname_number = opnameNumber;
      }

      let activeOpnameId = draftOpnameId;
      if (activeOpnameId) {
        const { error: updErr } = await supabase
          .from('stock_opnames')
          .update(headerPayload)
          .eq('id', activeOpnameId);
        if (updErr) throw updErr;
      } else {
        const { data: insData, error: insErr } = await supabase
          .from('stock_opnames')
          .insert(headerPayload)
          .select('id')
          .single();
        if (insErr) throw insErr;
        activeOpnameId = insData.id;
      }

      // Replace items cleanly
      await supabase.from('stock_opname_items').delete().eq('opname_id', activeOpnameId);

      const itemRows = computedRows.map((r) => ({
        opname_id: activeOpnameId,
        variant_id: r.variant.id,
        initial_stock: r.initialStock,
        received_qty: r.receivedQty,
        sold_qty: r.soldQty,
        system_stock: r.systemStock,
        physical_stock: r.physicalStock,
        variance_qty: r.varianceQty,
        unit_price: r.unitPrice,
        variance_value: r.varianceValue,
        status: r.status,
        notes: r.notes || null
      }));

      const { error: itemsErr } = await supabase.from('stock_opname_items').insert(itemRows);
      if (itemsErr) throw itemsErr;

      // Sync adjustment to store_stocks if completed and syncAdjustment is checked
      if (targetStatus === 'completed' && syncAdjustment) {
        const nowIso = new Date().toISOString();
        const updates = computedRows.filter((r) => r.varianceQty !== 0 || stocksMap[r.variant.id]);
        const chunkSize = 10;
        for (let i = 0; i < updates.length; i += chunkSize) {
          const chunk = updates.slice(i, i + chunkSize);
          await Promise.all(
            chunk.map(async (r) => {
              const existing = stocksMap[r.variant.id];
              if (existing) {
                const nextAdj = existing.adjustment_qty + r.varianceQty;
                await supabase
                  .from('store_stocks')
                  .update({
                    adjustment_qty: nextAdj,
                    current_stock: r.physicalStock,
                    last_opname_at: nowIso,
                    updated_at: nowIso
                  })
                  .eq('id', existing.id);
              } else if (r.physicalStock !== 0) {
                await supabase.from('store_stocks').insert({
                  store_id: selectedStoreId,
                  variant_id: r.variant.id,
                  initial_stock: 0,
                  initial_stock_date: opnameDate,
                  sold_qty: 0,
                  adjustment_qty: r.physicalStock,
                  current_stock: r.physicalStock,
                  last_opname_at: nowIso,
                  updated_by: user?.id || null,
                  updated_by_name: user?.full_name || user?.email || 'Petugas'
                });
              }
            })
          );
        }
      }

      if (targetStatus === 'draft') {
        setDraftOpnameId(activeOpnameId);
        setSuccessMsg('Draft Stock Opname berhasil disimpan. Anda dapat melanjutkannya kapan saja.');
      } else {
        setDraftOpnameId(null);
        setSuccessMsg('Berita Acara Stock Opname berhasil diselesaikan dan masuk ke Laporan Stock Opname!');
        if (onCompleted) {
          setTimeout(() => onCompleted(), 600);
        }
      }
    } catch (err: any) {
      setErrorMsg('Gagal menyimpan Stock Opname: ' + (err.message || 'Unknown error'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-12 text-center text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-emerald-400" />
        <p className="text-sm">Memuat form Stock Opname...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-emerald-400" />
              <span>Input Hitungan Fisik (Stock Opname)</span>
              {draftOpnameId && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  DRAFT AKTIF
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Masukkan jumlah fisik barang di toko. Sistem otomatis membandingkan dengan stok setelah penjualan dan menghitung selisih Plus (+) atau Minus (-).
            </p>
          </div>

          {canSubmit && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleMatchAllWithSystem}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-xs font-medium text-slate-200 transition"
              >
                <Wand2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>Samakan dengan Stok Sistem</span>
              </button>
              <button
                onClick={() => handleSaveOpname('draft')}
                disabled={submitting}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-white transition disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5 text-amber-400" />
                <span>Simpan Draft</span>
              </button>
              <button
                onClick={() => handleSaveOpname('completed')}
                disabled={submitting}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shadow-md shadow-emerald-600/20 transition disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{submitting ? 'Memproses...' : 'Selesaikan & Buat Laporan'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3 pt-2 border-t border-slate-800">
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
              Toko ({scopedStores.length})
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
              Tanggal Stock Opname
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                value={opnameDate}
                onChange={(e) => setOpnameDate(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Catatan Kegiatan
            </label>
            <input
              type="text"
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder="Misal: Opname rutin akhir bulan"
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Cari SKU / Produk
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter produk..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none pt-1">
          <input
            type="checkbox"
            checked={syncAdjustment}
            onChange={(e) => setSyncAdjustment(e.target.checked)}
            className="rounded border-slate-600 bg-slate-950 text-emerald-500 focus:ring-emerald-500"
          />
          <span>
            Terapkan selisih hasil opname sebagai penyesuaian stok berjalan toko saat finalisasi
          </span>
        </label>
      </div>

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

      {/* Live Variance Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-slate-400 block">Stok Sistem vs Fisik</span>
          <span className="text-base font-bold text-white tabular-nums mt-1 block">
            {summary.totalSystemQty} / {summary.totalPhysicalQty} pcs
          </span>
        </div>
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-emerald-400 block">Item Sesuai</span>
          <span className="text-xl font-bold text-emerald-400 tabular-nums mt-1 block">
            {summary.matchedItems} SKU
          </span>
        </div>
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-cyan-400 block">Item Plus (+)</span>
          <span className="text-xl font-bold text-cyan-400 tabular-nums mt-1 block">
            {summary.plusItems} SKU
          </span>
        </div>
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-rose-400 block">Item Minus (-)</span>
          <span className="text-xl font-bold text-rose-400 tabular-nums mt-1 block">
            {summary.minusItems} SKU
          </span>
        </div>
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4">
          <span className="text-[11px] text-slate-400 block">Total Nilai Selisih</span>
          <span
            className={`text-base font-bold tabular-nums mt-1 block ${
              summary.totalVarianceValue === 0
                ? 'text-emerald-400'
                : summary.totalVarianceValue > 0
                ? 'text-cyan-400'
                : 'text-rose-400'
            }`}
          >
            {summary.totalVarianceValue > 0 ? '+' : ''}
            {formatIDR(summary.totalVarianceValue)}
          </span>
        </div>
      </div>

      {/* Opname Table */}
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl shadow-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">SKU & Produk</th>
                <th className="py-3 px-3 text-right">Stok Awal</th>
                <th className="py-3 px-3 text-right">Barang Masuk</th>
                <th className="py-3 px-3 text-right">Terjual</th>
                <th className="py-3 px-3 text-right">Stok Sistem</th>
                <th className="py-3 px-3 text-center w-32">Stok Fisik</th>
                <th className="py-3 px-3 text-center">Selisih (+/-)</th>
                <th className="py-3 px-4 text-right">Nilai Selisih</th>
                <th className="py-3 px-4">Catatan Item</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-xs">
              {loadingStoreData ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-400" />
                    Memuat data stok toko...
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.variant.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-mono text-[11px] text-cyan-400">{row.variant.sku}</div>
                      <div className="font-semibold text-white">
                        {row.variant.product?.name || 'Produk'} - {row.variant.variant_name}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {formatIDR(row.unitPrice)} / pcs
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right text-slate-400 tabular-nums">
                      {row.initialStock}
                    </td>
                    <td className="py-3 px-3 text-right text-sky-400 font-medium tabular-nums">
                      {row.receivedQty > 0 ? `+${row.receivedQty}` : '0'}
                    </td>
                    <td className="py-3 px-3 text-right text-amber-400 tabular-nums">
                      {row.soldQty > 0 ? `-${row.soldQty}` : '0'}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-white tabular-nums">
                      {row.systemStock}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <input
                        type="number"
                        min={0}
                        disabled={!canSubmit}
                        value={row.physicalStock === 0 ? '' : row.physicalStock}
                        placeholder="0"
                        onChange={(e) => {
                          const val = parseCleanIntInput(e.target.value);
                          setPhysicalInputs((prev) => ({ ...prev, [row.variant.id]: val }));
                        }}
                        className="w-24 bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-lg px-2.5 py-1.5 text-center text-xs font-bold text-white tabular-nums focus:outline-none disabled:opacity-60"
                      />
                    </td>
                    <td className="py-3 px-3 text-center">
                      {row.status === 'match' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold text-[11px] tabular-nums">
                          <MinusCircle className="w-3 h-3" />
                          Sesuai (0)
                        </span>
                      )}
                      {row.status === 'plus' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-400 font-semibold text-[11px] tabular-nums">
                          <ArrowUpCircle className="w-3 h-3" />
                          Plus (+{row.varianceQty})
                        </span>
                      )}
                      {row.status === 'minus' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-400 font-semibold text-[11px] tabular-nums">
                          <ArrowDownCircle className="w-3 h-3" />
                          Minus ({row.varianceQty})
                        </span>
                      )}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-semibold tabular-nums ${
                        row.varianceValue === 0
                          ? 'text-slate-400'
                          : row.varianceValue > 0
                          ? 'text-cyan-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {row.varianceValue > 0 ? '+' : ''}
                      {formatIDR(row.varianceValue)}
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        disabled={!canSubmit}
                        value={row.notes}
                        onChange={(e) =>
                          setItemNotes((prev) => ({ ...prev, [row.variant.id]: e.target.value }))
                        }
                        placeholder="Alasan selisih..."
                        className="w-full min-w-[140px] bg-slate-950 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 disabled:opacity-60"
                      />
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
