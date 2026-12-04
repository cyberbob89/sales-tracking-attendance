import React, { useState, useEffect, useMemo } from 'react';
import {
  Truck,
  Store,
  Calendar,
  Search,
  Save,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  MapPin,
  History,
  Plus,
  Eye,
  Trash2,
  X,
  FileText,
  QrCode,
  FileDown
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import {
  StoreOption,
  ProductVariantOption,
  StoreStockRow,
  GoodsReceipt,
  GoodsReceiptItem,
  formatIDR,
  parseCleanIntInput,
  getStorePlacementName
} from '../types';

export const GoodsReceivingTab: React.FC = () => {
  const { user } = useAuthStore();
  const { hasOperationAccess } = useRbacStore();
  const canCreate = hasOperationAccess(user?.role, 'stock_opname_receiving', 'create');
  const canDelete = hasOperationAccess(user?.role, 'stock_opname_receiving', 'delete');

  const [subView, setSubView] = useState<'input' | 'history'>('input');

  const [stores, setStores] = useState<StoreOption[]>([]);
  const [variants, setVariants] = useState<ProductVariantOption[]>([]);
  const [stocksMap, setStocksMap] = useState<Record<string, StoreStockRow>>({});

  // Filters
  const [selectedPlacement, setSelectedPlacement] = useState<string>('ALL');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('ALL');
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Form fields
  const [receiptDate, setReceiptDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [sourceLocation, setSourceLocation] = useState<string>('DC (Distribution Center)');
  const [deliveryNoteNumber, setDeliveryNoteNumber] = useState<string>('');
  const [receiptNotes, setReceiptNotes] = useState<string>('');
  const [qtyInputs, setQtyInputs] = useState<Record<string, number>>({});
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({});

  // DC Shipment Import / Barcode Scan state
  const [pendingShipments, setPendingShipments] = useState<any[]>([]);
  const [scanBarcodeInput, setScanBarcodeInput] = useState<string>('');
  const [activeDcShipment, setActiveDcShipment] = useState<any | null>(null);
  const [loadingDcImport, setLoadingDcImport] = useState<boolean>(false);

  // History state
  const [receipts, setReceipts] = useState<GoodsReceipt[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [detailReceipt, setDetailReceipt] = useState<GoodsReceipt | null>(null);
  const [detailItems, setDetailItems] = useState<GoodsReceiptItem[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingStocks, setLoadingStocks] = useState(false);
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
              .select(
                'id, store_code, store_name, mall_name, channel_id, retail_channels:channel_id(id, channel_code, channel_name), is_active'
              )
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

        // Load pending DC shipments (in_transit) for quick import
        const { data: dcRows } = await supabase
          .from('dc_shipments')
          .select('id, shipment_number, store_id, shipment_date, total_items, total_qty, source_location, notes, store:stores(store_code, store_name)')
          .eq('status', 'in_transit')
          .order('shipment_date', { ascending: false });
        setPendingShipments(dcRows || []);
      } catch (err: any) {
        setErrorMsg('Gagal memuat master toko dan produk: ' + (err.message || 'Unknown error'));
      } finally {
        setLoading(false);
      }
    };
    loadMaster();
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
    if (subView === 'input' && scopedStores.length > 0 && !scopedStores.some((s) => s.id === selectedStoreId)) {
      setSelectedStoreId(scopedStores[0].id);
    }
  }, [subView, scopedStores, selectedStoreId]);

  const fetchStoreStocks = async (storeId: string) => {
    if (!storeId) return;
    setLoadingStocks(true);
    try {
      const { data, error } = await supabase
        .from('store_stocks')
        .select('*')
        .eq('store_id', storeId);
      if (error) throw error;

      const map: Record<string, StoreStockRow> = {};
      (data || []).forEach((r: StoreStockRow) => {
        map[r.variant_id] = r;
      });
      setStocksMap(map);
    } catch (err: any) {
      setErrorMsg('Gagal memuat stok toko: ' + (err.message || 'Unknown error'));
    } finally {
      setLoadingStocks(false);
    }
  };

  useEffect(() => {
    if (selectedStoreId) {
      fetchStoreStocks(selectedStoreId);
    }
  }, [selectedStoreId]);

  const fetchReceiptsHistory = async () => {
    setLoadingHistory(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('goods_receipts')
        .select(
          '*, store:stores(id, store_code, store_name, mall_name, channel_id, retail_channels:channel_id(id, channel_code, channel_name), is_active)'
        )
        .order('receipt_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;

      const normalized = (data || []).map((r: any) => {
        const st = Array.isArray(r.store) ? r.store[0] : r.store;
        if (st && Array.isArray(st.retail_channels)) {
          st.retail_channels = st.retail_channels[0];
        }
        return { ...r, store: st };
      }) as GoodsReceipt[];
      setReceipts(normalized);
    } catch (err: any) {
      setErrorMsg('Gagal memuat riwayat penerimaan barang: ' + (err.message || 'Unknown error'));
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (subView === 'history') {
      fetchReceiptsHistory();
    }
  }, [subView]);

  const filteredVariants = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return variants;
    return variants.filter(
      (v) =>
        v.sku.toLowerCase().includes(q) ||
        v.variant_name.toLowerCase().includes(q) ||
        (v.product?.name || '').toLowerCase().includes(q)
    );
  }, [variants, searchTerm]);

  const inputSummary = useMemo(() => {
    let totalSku = 0;
    let totalQty = 0;
    variants.forEach((v) => {
      const qty = qtyInputs[v.id] || 0;
      if (qty > 0) {
        totalSku += 1;
        totalQty += qty;
      }
    });
    return { totalSku, totalQty };
  }, [variants, qtyInputs]);

  const handleImportDcShipment = async (shipmentIdOrNumber: string) => {
    const keyword = shipmentIdOrNumber.trim();
    if (!keyword) return;
    setLoadingDcImport(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(keyword);
      const query = supabase
        .from('dc_shipments')
        .select('*, store:stores(id, store_code, store_name)')
        .limit(1);

      const { data: shipmentData, error: sErr } = isUuid
        ? await query.eq('id', keyword).maybeSingle()
        : await query.ilike('shipment_number', keyword).maybeSingle();

      if (sErr) throw sErr;
      if (!shipmentData) {
        setErrorMsg(`Faktur / Surat Jalan DC "${keyword}" tidak ditemukan.`);
        return;
      }
      if (shipmentData.status === 'approved') {
        setErrorMsg(`Surat Jalan ${shipmentData.shipment_number} sudah pernah di-approve oleh cabang pada ${shipmentData.approved_at || '-'}.`);
        return;
      }

      const { data: itemsData, error: iErr } = await supabase
        .from('dc_shipment_items')
        .select('variant_id, qty_sent, notes')
        .eq('shipment_id', shipmentData.id);
      if (iErr) throw iErr;

      // Switch store & reset placement/channel filters so the destination store is active
      setSelectedPlacement('ALL');
      setSelectedChannelId('ALL');
      setSelectedStoreId(shipmentData.store_id);
      setSourceLocation(shipmentData.source_location || 'DC (Distribution Center)');
      setDeliveryNoteNumber(shipmentData.shipment_number);
      setReceiptNotes(shipmentData.notes || `Penerimaan dari Surat Jalan DC ${shipmentData.shipment_number}`);

      const nextQty: Record<string, number> = {};
      const nextNotes: Record<string, string> = {};
      (itemsData || []).forEach((it: any) => {
        nextQty[it.variant_id] = it.qty_sent;
        if (it.notes) nextNotes[it.variant_id] = it.notes;
      });
      setQtyInputs(nextQty);
      setItemNotes(nextNotes);
      setActiveDcShipment(shipmentData);
      setScanBarcodeInput(shipmentData.shipment_number);

      const st = Array.isArray(shipmentData.store) ? shipmentData.store[0] : shipmentData.store;
      setSuccessMsg(
        `Faktur DC ${shipmentData.shipment_number} (${st?.store_name || ''}, ${shipmentData.total_qty} pcs) berhasil di-import! Silakan cek fisik quantity lalu klik "Approve & Terima Barang DC".`
      );
    } catch (err: any) {
      setErrorMsg('Gagal memuat faktur DC: ' + (err.message || 'Unknown error'));
    } finally {
      setLoadingDcImport(false);
    }
  };

  const handleClearDcImport = () => {
    setActiveDcShipment(null);
    setScanBarcodeInput('');
    setQtyInputs({});
    setItemNotes({});
    setDeliveryNoteNumber('');
    setReceiptNotes('');
  };

  const handleSubmitReceipt = async () => {
    if (!selectedStoreId || !canCreate) return;
    if (inputSummary.totalQty <= 0) {
      setErrorMsg('Masukkan minimal 1 produk dengan Qty Barang Masuk > 0.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const store = stores.find((s) => s.id === selectedStoreId);

      // If approving an imported DC Shipment, call approve_dc_shipment RPC
      if (activeDcShipment) {
        const receivedMap: Record<string, number> = {};
        variants.forEach((v) => {
          const q = qtyInputs[v.id];
          if (q !== undefined && q >= 0) {
            receivedMap[v.id] = q;
          }
        });

        const { error: rpcErr } = await supabase.rpc('approve_dc_shipment', {
          p_shipment_id: activeDcShipment.id,
          p_approved_by: user?.id || null,
          p_approved_by_name: user?.full_name || user?.email || 'Sales Cabang',
          p_received_items: receivedMap,
          p_notes: receiptNotes.trim() || null
        });
        if (rpcErr) throw rpcErr;

        const approvedNum = activeDcShipment.shipment_number;
        setPendingShipments((prev) => prev.filter((p) => p.id !== activeDcShipment.id));
        handleClearDcImport();
        await fetchStoreStocks(selectedStoreId);

        setSuccessMsg(
          `Kiriman DC ${approvedNum} (${inputSummary.totalQty} pcs) untuk ${store?.store_name} berhasil di-APPROVE! Stok toko & kolom Barang Masuk di Stock Opname otomatis bertambah.`
        );
        return;
      }

      const receiptNumber = `GR-${(store?.store_code || 'STR').replace(/[^A-Z0-9]/gi, '')}-${receiptDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;

      const { data: headerData, error: headerErr } = await supabase
        .from('goods_receipts')
        .insert({
          receipt_number: receiptNumber,
          store_id: selectedStoreId,
          receipt_date: receiptDate,
          source_location: sourceLocation.trim() || 'DC (Distribution Center)',
          delivery_note_number: deliveryNoteNumber.trim() || null,
          total_items: inputSummary.totalSku,
          total_qty: inputSummary.totalQty,
          notes: receiptNotes.trim() || null,
          created_by: user?.id || null,
          created_by_name: user?.full_name || user?.email || 'Admin'
        })
        .select('id')
        .single();

      if (headerErr) throw headerErr;

      const itemsPayload = variants
        .filter((v) => (qtyInputs[v.id] || 0) > 0)
        .map((v) => ({
          receipt_id: headerData.id,
          variant_id: v.id,
          quantity: qtyInputs[v.id],
          notes: itemNotes[v.id]?.trim() || null
        }));

      const { error: itemsErr } = await supabase.from('goods_receipt_items').insert(itemsPayload);
      if (itemsErr) throw itemsErr;

      setQtyInputs({});
      setItemNotes({});
      setDeliveryNoteNumber('');
      setReceiptNotes('');
      await fetchStoreStocks(selectedStoreId);

      setSuccessMsg(
        `Penerimaan barang ${receiptNumber} (${inputSummary.totalQty} pcs, ${inputSummary.totalSku} SKU) untuk ${store?.store_name} berhasil disimpan! Stok sistem & kolom Barang Masuk di Input Stock Opname otomatis bertambah.`
      );
    } catch (err: any) {
      setErrorMsg('Gagal menyimpan penerimaan barang: ' + (err.message || 'Unknown error'));
    } finally {
      setSubmitting(false);
    }
  };

  const filteredHistory = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return receipts.filter((r) => {
      if (selectedPlacement !== 'ALL') {
        const p = r.store ? getStorePlacementName(r.store) : '';
        if (p !== selectedPlacement) return false;
      }
      if (selectedChannelId !== 'ALL' && r.store?.channel_id !== selectedChannelId) return false;
      if (q) {
        const matchNum = r.receipt_number.toLowerCase().includes(q);
        const matchDo = (r.delivery_note_number || '').toLowerCase().includes(q);
        const matchStore = (r.store?.store_name || '').toLowerCase().includes(q);
        if (!matchNum && !matchDo && !matchStore) return false;
      }
      return true;
    });
  }, [receipts, selectedPlacement, selectedChannelId, searchTerm]);

  const openDetailModal = async (receipt: GoodsReceipt) => {
    setDetailReceipt(receipt);
    setLoadingDetail(true);
    try {
      const { data, error } = await supabase
        .from('goods_receipt_items')
        .select('*, variant:product_variants(id, product_id, sku, variant_name, price, product:products(id, name, brand))')
        .eq('receipt_id', receipt.id);
      if (error) throw error;

      const items = (data || []).map((it: any) => {
        const v = Array.isArray(it.variant) ? it.variant[0] : it.variant;
        if (v && Array.isArray(v.product)) v.product = v.product[0];
        return { ...it, variant: v };
      }) as GoodsReceiptItem[];
      setDetailItems(items);
    } catch (err: any) {
      setErrorMsg('Gagal memuat detail penerimaan: ' + (err.message || 'Unknown error'));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleDeleteReceipt = async (receipt: GoodsReceipt) => {
    if (!canDelete) return;
    if (!window.confirm(`Batalkan & hapus penerimaan ${receipt.receipt_number}? Stok toko akan dikurangi kembali.`)) {
      return;
    }
    try {
      const { error } = await supabase.from('goods_receipts').delete().eq('id', receipt.id);
      if (error) throw error;
      setSuccessMsg(`Penerimaan ${receipt.receipt_number} berhasil dibatalkan dan stok toko telah disesuaikan.`);
      await fetchReceiptsHistory();
      if (selectedStoreId === receipt.store_id) {
        await fetchStoreStocks(selectedStoreId);
      }
    } catch (err: any) {
      setErrorMsg('Gagal membatalkan penerimaan: ' + (err.message || 'Unknown error'));
    }
  };

  if (loading) {
    return (
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-12 text-center text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-emerald-400" />
        <p className="text-sm">Memuat modul penerimaan barang dari DC...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Truck className="w-5 h-5 text-emerald-400" />
              <span>Penerimaan Barang dari DC (Goods Receiving)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Catat barang masuk kiriman DC ke masing-masing toko. Quantity barang masuk otomatis menambah stok sistem di menu Stock Opname.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-0.5 bg-slate-950 border border-slate-800 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setSubView('input')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-medium transition ${
                  subView === 'input'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Input Penerimaan</span>
              </button>
              <button
                type="button"
                onClick={() => setSubView('history')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-medium transition ${
                  subView === 'history'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Riwayat Penerimaan</span>
              </button>
            </div>

            {subView === 'input' && canCreate && (
              <button
                onClick={handleSubmitReceipt}
                disabled={submitting || inputSummary.totalQty === 0}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white shadow-md shadow-emerald-600/20 transition"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {submitting
                    ? 'Memproses...'
                    : activeDcShipment
                    ? `Approve & Terima Barang DC (${inputSummary.totalQty} pcs)`
                    : `Simpan Penerimaan (${inputSummary.totalQty} pcs)`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-800">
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

          {subView === 'input' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Toko Tujuan ({scopedStores.length})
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
          )}

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
              {subView === 'input' ? 'Cari SKU / Produk' : 'Cari No. Penerimaan / Surat Jalan'}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={subView === 'input' ? 'Ketik SKU atau nama produk...' : 'Cari GR / DO / toko...'}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Receipt Metadata (only in input view) */}
        {subView === 'input' && (
          <>
            {/* Import Faktur DC / Scan Barcode Surat Jalan */}
            <div className="bg-slate-950/80 border border-cyan-500/30 rounded-xl p-3.5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                  <QrCode className="w-4 h-4 text-cyan-400" />
                  <span>Import Faktur / Scan Barcode Surat Jalan DC</span>
                </div>
                {activeDcShipment && (
                  <button
                    type="button"
                    onClick={handleClearDcImport}
                    className="text-[11px] text-rose-400 hover:text-rose-300 font-medium self-start sm:self-auto"
                  >
                    Batalkan Import ({activeDcShipment.shipment_number})
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={scanBarcodeInput}
                    onChange={(e) => setScanBarcodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleImportDcShipment(scanBarcodeInput);
                      }
                    }}
                    placeholder="Scan barcode atau ketik No. Surat Jalan (misal: SJ-DC-...)"
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => handleImportDcShipment(scanBarcodeInput)}
                    disabled={loadingDcImport || !scanBarcodeInput.trim()}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-xs font-semibold text-white transition"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>{loadingDcImport ? 'Memuat...' : 'Import'}</span>
                  </button>
                </div>

                <select
                  value={activeDcShipment?.id || ''}
                  onChange={(e) => {
                    if (e.target.value) handleImportDcShipment(e.target.value);
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
                >
                  <option value="">
                    -- Pilih Kiriman DC Menunggu Penerimaan ({pendingShipments.length}) --
                  </option>
                  {pendingShipments.map((sh) => {
                    const st = Array.isArray(sh.store) ? sh.store[0] : sh.store;
                    return (
                      <option key={sh.id} value={sh.id}>
                        {sh.shipment_number} | {st?.store_name || '-'} ({sh.total_qty} pcs)
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-slate-800">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Tanggal Terima
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="date"
                  value={receiptDate}
                  onChange={(e) => setReceiptDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Asal Pengiriman
              </label>
              <input
                type="text"
                value={sourceLocation}
                onChange={(e) => setSourceLocation(e.target.value)}
                placeholder="DC (Distribution Center)"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                No. Surat Jalan / DO DC
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={deliveryNoteNumber}
                  onChange={(e) => setDeliveryNoteNumber(e.target.value)}
                  placeholder="Misal: SJ-DC-202611-001"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Catatan Penerimaan
              </label>
              <input
                type="text"
                value={receiptNotes}
                onChange={(e) => setReceiptNotes(e.target.value)}
                placeholder="Misal: Restock mingguan DC"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
          </>
        )}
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

      {subView === 'input' ? (
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">SKU & Produk</th>
                  <th className="py-3 px-3 text-right">Harga Satuan</th>
                  <th className="py-3 px-3 text-right">Stok Sistem Saat Ini</th>
                  <th className="py-3 px-3 text-right">Total Masuk Sebelumnya</th>
                  <th className="py-3 px-3 text-center w-36">Qty Barang Masuk</th>
                  <th className="py-3 px-3 text-right">Proyeksi Stok Baru</th>
                  <th className="py-3 px-4">Catatan Item</th>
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
                ) : (
                  filteredVariants.map((v) => {
                    const st = stocksMap[v.id];
                    const currStock = st?.current_stock ?? 0;
                    const prevReceived = st?.received_qty ?? 0;
                    const incoming = qtyInputs[v.id] || 0;
                    const projected = currStock + incoming;

                    return (
                      <tr key={v.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-mono text-[11px] text-cyan-400">{v.sku}</div>
                          <div className="font-semibold text-white">
                            {v.product?.name || 'Produk'} - {v.variant_name}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right text-slate-300 tabular-nums">
                          {formatIDR(Number(v.price) || 0)}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-slate-200 tabular-nums">
                          {currStock} pcs
                        </td>
                        <td className="py-3 px-3 text-right text-cyan-400 tabular-nums">
                          +{prevReceived} pcs
                        </td>
                        <td className="py-3 px-3 text-center">
                          <input
                            type="number"
                            min={0}
                            disabled={!canCreate}
                            value={incoming === 0 ? '' : incoming}
                            placeholder="0"
                            onChange={(e) => {
                              const val = parseCleanIntInput(e.target.value);
                              setQtyInputs((prev) => ({ ...prev, [v.id]: val }));
                            }}
                            className="w-24 bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-lg px-2.5 py-1.5 text-center text-xs font-bold text-emerald-300 tabular-nums focus:outline-none disabled:opacity-60"
                          />
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-lg font-bold ${
                              incoming > 0
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {projected} pcs
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <input
                            type="text"
                            disabled={!canCreate}
                            value={itemNotes[v.id] || ''}
                            onChange={(e) =>
                              setItemNotes((prev) => ({ ...prev, [v.id]: e.target.value }))
                            }
                            placeholder="Keterangan batch/dus..."
                            className="w-full min-w-[140px] bg-slate-950 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 disabled:opacity-60"
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">No. Penerimaan & Tanggal</th>
                  <th className="py-3 px-4">Toko Tujuan</th>
                  <th className="py-3 px-4">Asal & Surat Jalan</th>
                  <th className="py-3 px-3 text-right">Total SKU</th>
                  <th className="py-3 px-3 text-right">Total Qty Masuk</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs">
                {loadingHistory ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-400" />
                      Memuat riwayat penerimaan...
                    </td>
                  </tr>
                ) : filteredHistory.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Belum ada riwayat penerimaan barang dari DC.
                    </td>
                  </tr>
                ) : (
                  filteredHistory.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-white">{r.receipt_number}</div>
                        <div className="text-[11px] text-slate-400">
                          {r.receipt_date} • {r.created_by_name || 'Admin'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white">{r.store?.store_name || '-'}</div>
                        <div className="text-[11px] text-cyan-400 font-mono">
                          {r.store?.store_code || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-200">{r.source_location}</div>
                        <div className="text-[11px] text-slate-400">
                          SJ/DO: {r.delivery_note_number || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right text-slate-300 tabular-nums">
                        {r.total_items} SKU
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 font-bold">
                          +{r.total_qty} pcs
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => openDetailModal(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-xs font-medium text-white transition"
                        >
                          <Eye className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Detail</span>
                        </button>
                        {canDelete && (
                          <button
                            onClick={() => handleDeleteReceipt(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-medium text-rose-400 transition"
                            title="Batalkan penerimaan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  Detail Penerimaan Barang: {detailReceipt.receipt_number}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {detailReceipt.store?.store_name} ({detailReceipt.store?.store_code}) •{' '}
                  {detailReceipt.receipt_date} • SJ/DO: {detailReceipt.delivery_note_number || '-'}
                </p>
              </div>
              <button
                onClick={() => setDetailReceipt(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 space-y-3">
              {detailReceipt.notes && (
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-2 text-xs text-slate-300">
                  <b>Catatan:</b> {detailReceipt.notes}
                </div>
              )}
              {loadingDetail ? (
                <div className="py-10 text-center text-slate-400 text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-400" />
                  Memuat item...
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-800 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-950 border-b border-slate-800 text-[11px] uppercase text-slate-400">
                        <th className="py-2.5 px-3">SKU & Produk</th>
                        <th className="py-2.5 px-3 text-right">Qty Masuk</th>
                        <th className="py-2.5 px-3">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {detailItems.map((it) => (
                        <tr key={it.id || it.variant_id}>
                          <td className="py-2.5 px-3">
                            <div className="font-mono text-[11px] text-cyan-400">
                              {it.variant?.sku}
                            </div>
                            <div className="font-medium text-white">
                              {it.variant?.product?.name} - {it.variant?.variant_name}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-emerald-400 tabular-nums">
                            +{it.quantity} pcs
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
