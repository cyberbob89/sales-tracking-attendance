import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Warehouse,
  Plus,
  ListChecks,
  Store,
  Calendar,
  Search,
  Save,
  Printer,
  FileText,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  MapPin,
  Truck,
  X,
  Trash2,
  QrCode,
  Pencil,
  Building2,
  ArrowLeft
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import {
  StoreOption,
  ProductVariantOption,
  formatIDR,
  parseCleanIntInput,
  getStorePlacementName
} from '../../stock-opname/types';
import { BarcodeSvg } from './BarcodeSvg';

interface DistributionCenter {
  id: string;
  dc_code: string;
  dc_name: string;
  city: string;
  province?: string | null;
  address?: string | null;
  phone?: string | null;
  pic_name?: string | null;
  is_active: boolean;
}

interface DcShipment {
  id: string;
  shipment_number: string;
  dc_id?: string | null;
  store_id: string;
  shipment_date: string;
  source_location: string;
  driver_name?: string | null;
  courier_name?: string | null;
  vehicle_number?: string | null;
  status: 'draft' | 'in_transit' | 'approved' | 'rejected';
  total_items: number;
  total_qty: number;
  total_received_qty: number;
  notes?: string | null;
  created_by_name?: string | null;
  approved_by_name?: string | null;
  approved_at?: string | null;
  created_at: string;
  store?: StoreOption & { address?: string | null };
}

interface DcShipmentItem {
  id?: string;
  shipment_id?: string;
  variant_id: string;
  qty_sent: number;
  qty_received: number;
  notes?: string | null;
  variant?: ProductVariantOption;
}

export const DcManagement: React.FC = () => {
  const { user } = useAuthStore();
  const { hasOperationAccess } = useRbacStore();
  const canCreate = hasOperationAccess(user?.role, 'dc_management', 'create');
  const canEdit = hasOperationAccess(user?.role, 'dc_management', 'edit');
  const canDelete = hasOperationAccess(user?.role, 'dc_management', 'delete');

  // Default view is 'list' (Daftar Surat Jalan yang sudah dibuat)
  const [activeTab, setActiveTab] = useState<'list' | 'create' | 'master_dc'>('list');

  const [stores, setStores] = useState<(StoreOption & { address?: string | null })[]>([]);
  const [channels, setChannels] = useState<{ id: string; channel_code: string; channel_name: string }[]>([]);
  const [dcs, setDcs] = useState<DistributionCenter[]>([]);
  const [variants, setVariants] = useState<ProductVariantOption[]>([]);
  const [shipments, setShipments] = useState<DcShipment[]>([]);

  // Filters
  const [selectedPlacement, setSelectedPlacement] = useState<string>('ALL');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('ALL');
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [selectedDcId, setSelectedDcId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Create Surat Jalan Form fields
  const [shipmentDate, setShipmentDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [driverName, setDriverName] = useState<string>('');
  const [courierName, setCourierName] = useState<string>('');
  const [vehicleNumber, setVehicleNumber] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [qtyInputs, setQtyInputs] = useState<Record<string, number>>({});
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({});

  // Detail & Print Modal
  const [selectedShipment, setSelectedShipment] = useState<DcShipment | null>(null);
  const [shipmentItems, setShipmentItems] = useState<DcShipmentItem[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const printBarcodeRef = useRef<HTMLDivElement>(null);

  // Master DC CRUD Modal State
  const [showDcModal, setShowDcModal] = useState(false);
  const [editingDc, setEditingDc] = useState<DistributionCenter | null>(null);
  const [dcCode, setDcCode] = useState('');
  const [dcName, setDcName] = useState('');
  const [dcCity, setDcCity] = useState('');
  const [dcProvince, setDcProvince] = useState('');
  const [dcAddress, setDcAddress] = useState('');
  const [dcPhone, setDcPhone] = useState('');
  const [dcPic, setDcPic] = useState('');
  const [dcActive, setDcActive] = useState(true);
  const [savingDc, setSavingDc] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingList, setLoadingList] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadMasterData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [storesRes, channelsRes, dcsRes, productsRes, variantsRes] = await Promise.all([
        supabase.from('stores').select('id, store_code, store_name, mall_name, address, channel_id, is_active').eq('is_active', true).order('store_name', { ascending: true }),
        supabase.from('retail_channels').select('id, channel_code, channel_name').eq('is_active', true).order('channel_name', { ascending: true }),
        supabase.from('distribution_centers').select('*').order('city', { ascending: true }),
        supabase.from('products').select('id, name, brand').eq('is_active', true),
        supabase.from('product_variants').select('id, product_id, sku, variant_name, price, is_active').eq('is_active', true).order('sku', { ascending: true })
      ]);

      if (storesRes.error) throw storesRes.error;
      if (dcsRes.error) throw dcsRes.error;
      if (variantsRes.error) throw variantsRes.error;

      const channelList = channelsRes.data || [];
      setChannels(channelList);
      const channelMap = new Map(channelList.map((c: any) => [c.id, c]));

      const cleanStores = (storesRes.data || []).map((s: any) => ({
        ...s,
        retail_channels: s.channel_id ? channelMap.get(s.channel_id) || null : null
      }));
      setStores(cleanStores);
      if (cleanStores.length > 0 && !selectedStoreId) {
        setSelectedStoreId(cleanStores[0].id);
      }

      const dcList = (dcsRes.data || []) as DistributionCenter[];
      setDcs(dcList);
      const firstActiveDc = dcList.find((d) => d.is_active);
      if (firstActiveDc && !selectedDcId) {
        setSelectedDcId(firstActiveDc.id);
      }

      const prodMap = new Map((productsRes.data || []).map((p: any) => [p.id, p]));
      const cleanVariants: ProductVariantOption[] = (variantsRes.data || []).map((v: any) => ({
        ...v,
        product: prodMap.get(v.product_id) || undefined
      }));
      setVariants(cleanVariants);
    } catch (err: any) {
      setErrorMsg('Gagal memuat master data DC: ' + (err.message || 'Unknown error'));
    } finally {
      setLoading(false);
    }
  };

  const fetchShipments = async () => {
    setLoadingList(true);
    try {
      const { data, error } = await supabase
        .from('dc_shipments')
        .select('*')
        .order('shipment_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(150);

      if (error) throw error;

      const storeMap = new Map(stores.map((s) => [s.id, s]));
      const normalized = (data || []).map((r: any) => ({
        ...r,
        store: storeMap.get(r.store_id)
      })) as DcShipment[];
      setShipments(normalized);
    } catch (err: any) {
      setErrorMsg('Gagal memuat daftar surat jalan: ' + (err.message || 'Unknown error'));
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadMasterData();
  }, []);

  useEffect(() => {
    if (!loading && activeTab === 'list') {
      fetchShipments();
    }
  }, [loading, activeTab, stores.length]);

  const placementOptions = useMemo(() => {
    const set = new Set<string>();
    stores.forEach((s) => set.add(getStorePlacementName(s)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [stores]);

  const scopedStores = useMemo(() => {
    return stores.filter((s) => {
      if (selectedPlacement !== 'ALL' && getStorePlacementName(s) !== selectedPlacement) return false;
      if (selectedChannelId !== 'ALL' && s.channel_id !== selectedChannelId) return false;
      return true;
    });
  }, [stores, selectedPlacement, selectedChannelId]);

  useEffect(() => {
    if (activeTab === 'create' && scopedStores.length > 0 && !scopedStores.some((s) => s.id === selectedStoreId)) {
      setSelectedStoreId(scopedStores[0].id);
    }
  }, [activeTab, scopedStores, selectedStoreId]);

  const activeDcs = useMemo(() => dcs.filter((d) => d.is_active), [dcs]);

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

  const createSummary = useMemo(() => {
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

  const openDetailModal = async (shipment: DcShipment) => {
    setSelectedShipment(shipment);
    setLoadingDetail(true);
    try {
      const { data, error } = await supabase
        .from('dc_shipment_items')
        .select('*')
        .eq('shipment_id', shipment.id);
      if (error) throw error;

      const varMap = new Map(variants.map((v) => [v.id, v]));
      const items: DcShipmentItem[] = (data || []).map((it: any) => ({
        ...it,
        variant: varMap.get(it.variant_id)
      }));
      items.sort((a, b) => (a.variant?.sku || '').localeCompare(b.variant?.sku || ''));
      setShipmentItems(items);
    } catch (err: any) {
      setErrorMsg('Gagal memuat detail surat jalan: ' + (err.message || 'Unknown error'));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleCreateShipment = async () => {
    if (!selectedStoreId || !canCreate) {
      setErrorMsg('Pilih cabang penempatan tujuan terlebih dahulu.');
      return;
    }
    if (!selectedDcId) {
      setErrorMsg('Pilih Asal Gudang / DC terlebih dahulu.');
      return;
    }
    if (createSummary.totalQty <= 0) {
      setErrorMsg('Masukkan minimal 1 barang dengan Qty Dikirim > 0.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const store = stores.find((s) => s.id === selectedStoreId);
      const dc = dcs.find((d) => d.id === selectedDcId);
      const shipmentNumber = `SJ-DC-${shipmentDate.replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;

      const { data: headerData, error: headerErr } = await supabase
        .from('dc_shipments')
        .insert({
          shipment_number: shipmentNumber,
          dc_id: selectedDcId,
          store_id: selectedStoreId,
          shipment_date: shipmentDate,
          source_location: dc ? dc.dc_name : 'Distribution Center',
          driver_name: driverName.trim() || null,
          courier_name: courierName.trim() || null,
          vehicle_number: vehicleNumber.trim() || null,
          status: 'in_transit',
          total_items: createSummary.totalSku,
          total_qty: createSummary.totalQty,
          total_received_qty: 0,
          notes: notes.trim() || null,
          created_by: user?.id || null,
          created_by_name: user?.full_name || user?.email || 'Admin DC'
        })
        .select('*')
        .single();

      if (headerErr) throw headerErr;

      const itemsPayload = variants
        .filter((v) => (qtyInputs[v.id] || 0) > 0)
        .map((v) => ({
          shipment_id: headerData.id,
          variant_id: v.id,
          qty_sent: qtyInputs[v.id],
          qty_received: 0,
          notes: itemNotes[v.id]?.trim() || null
        }));

      const { error: itemsErr } = await supabase.from('dc_shipment_items').insert(itemsPayload);
      if (itemsErr) throw itemsErr;

      setQtyInputs({});
      setItemNotes({});
      setDriverName('');
      setCourierName('');
      setVehicleNumber('');
      setNotes('');

      const fullHeader: DcShipment = { ...headerData, store };
      setSuccessMsg(
        `Surat Jalan ${shipmentNumber} (${createSummary.totalQty} pcs) dari ${dc?.dc_name || 'DC'} ke ${store?.store_name} berhasil diterbitkan!`
      );
      setActiveTab('list');
      await fetchShipments();
      await openDetailModal(fullHeader);
    } catch (err: any) {
      setErrorMsg('Gagal membuat surat jalan DC: ' + (err.message || 'Unknown error'));
    } finally {
      setSubmitting(false);
    }
  };

  // Master DC CRUD handlers
  const openAddDcModal = () => {
    setEditingDc(null);
    setDcCode('');
    setDcName('Distribution Center - ');
    setDcCity('');
    setDcProvince('');
    setDcAddress('');
    setDcPhone('');
    setDcPic('');
    setDcActive(true);
    setShowDcModal(true);
  };

  const openEditDcModal = (dc: DistributionCenter) => {
    setEditingDc(dc);
    setDcCode(dc.dc_code);
    setDcName(dc.dc_name);
    setDcCity(dc.city);
    setDcProvince(dc.province || '');
    setDcAddress(dc.address || '');
    setDcPhone(dc.phone || '');
    setDcPic(dc.pic_name || '');
    setDcActive(dc.is_active);
    setShowDcModal(true);
  };

  const handleSaveDc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dcCode.trim() || !dcName.trim() || !dcCity.trim()) {
      setErrorMsg('Kode DC, Nama DC, dan Kota DC wajib diisi.');
      return;
    }

    setSavingDc(true);
    setErrorMsg(null);
    try {
      const payload = {
        dc_code: dcCode.trim().toUpperCase(),
        dc_name: dcName.trim(),
        city: dcCity.trim(),
        province: dcProvince.trim() || null,
        address: dcAddress.trim() || null,
        phone: dcPhone.trim() || null,
        pic_name: dcPic.trim() || null,
        is_active: dcActive,
        updated_at: new Date().toISOString()
      };

      if (editingDc) {
        const { error } = await supabase.from('distribution_centers').update(payload).eq('id', editingDc.id);
        if (error) throw error;
        setSuccessMsg(`Master DC "${payload.dc_name}" berhasil diperbarui.`);
      } else {
        const { error } = await supabase.from('distribution_centers').insert(payload);
        if (error) throw error;
        setSuccessMsg(`Master DC "${payload.dc_name}" berhasil ditambahkan.`);
      }

      setShowDcModal(false);
      await loadMasterData();
    } catch (err: any) {
      setErrorMsg('Gagal menyimpan Master DC: ' + (err.message || 'Unknown error'));
    } finally {
      setSavingDc(false);
    }
  };

  const handleDeleteDc = async (dc: DistributionCenter) => {
    if (!canDelete) return;
    if (!window.confirm(`Hapus Master DC "${dc.dc_name}" (${dc.dc_code})?`)) return;
    try {
      const { error } = await supabase.from('distribution_centers').delete().eq('id', dc.id);
      if (error) throw error;
      setSuccessMsg(`Master DC "${dc.dc_name}" berhasil dihapus.`);
      await loadMasterData();
    } catch (err: any) {
      setErrorMsg('Gagal menghapus Master DC: ' + (err.message || 'Unknown error'));
    }
  };

  const handlePrintPdfSuratJalan = () => {
    if (!selectedShipment) return;
    const barcodeSvgHtml = printBarcodeRef.current?.innerHTML || '';
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      alert('Popup browser diblokir. Izinkan popup untuk mencetak Surat Jalan PDF.');
      return;
    }

    const rowsHtml = shipmentItems
      .map(
        (it, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td style="font-family:monospace;">${it.variant?.sku || '-'}</td>
        <td><strong>${it.variant?.product?.name || '-'}</strong> - ${it.variant?.variant_name || '-'}</td>
        <td style="text-align:right;font-weight:bold;">${it.qty_sent} pcs</td>
        <td style="text-align:center;">${selectedShipment.status === 'approved' ? `${it.qty_received} pcs` : '________'}</td>
        <td>${it.notes || '-'}</td>
      </tr>`
      )
      .join('');

    win.document.write(`
      <!doctype html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Surat Jalan DC - ${selectedShipment.shipment_number}</title>
        <style>
          body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; margin: 28px; font-size: 12px; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 18px; }
          .title { font-size: 18px; font-weight: 800; letter-spacing: 0.5px; margin: 0 0 4px 0; }
          .sub { color: #475569; font-size: 11px; margin: 0; }
          .barcode-box { text-align: right; }
          .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 18px; background: #f8fafc; padding: 12px 14px; border: 1px solid #cbd5e1; border-radius: 6px; }
          .meta-row { margin-bottom: 4px; font-size: 11.5px; }
          .meta-label { color: #475569; display: inline-block; width: 125px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 22px; }
          th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; font-size: 11.5px; }
          th { background: #f1f5f9; font-weight: 700; text-transform: uppercase; font-size: 10.5px; }
          .summary { text-align: right; font-size: 12px; font-weight: 700; margin-bottom: 28px; }
          .signs { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; text-align: center; margin-top: 32px; }
          .sign-line { border-top: 1px solid #334155; margin-top: 56px; padding-top: 6px; font-size: 11px; }
          @media print { body { margin: 14px; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1 class="title">SURAT JALAN PENGIRIMAN BARANG</h1>
            <p class="sub">${selectedShipment.source_location} &bull; Scan Barcode untuk Penerimaan Cabang</p>
            <p style="margin:8px 0 0 0;font-size:13px;font-weight:700;">No: ${selectedShipment.shipment_number}</p>
          </div>
          <div class="barcode-box">${barcodeSvgHtml}</div>
        </div>

        <div class="meta-grid">
          <div>
            <div class="meta-row"><span class="meta-label">Asal Gudang / DC:</span><strong>${selectedShipment.source_location}</strong></div>
            <div class="meta-row"><span class="meta-label">Tanggal Kirim:</span><strong>${selectedShipment.shipment_date}</strong></div>
            <div class="meta-row"><span class="meta-label">Kurir / Ekspedisi:</span>${selectedShipment.courier_name || '-'}</div>
            <div class="meta-row"><span class="meta-label">Supir & Plat No:</span>${selectedShipment.driver_name || '-'} (${selectedShipment.vehicle_number || '-'})</div>
          </div>
          <div>
            <div class="meta-row"><span class="meta-label">Tujuan Kiriman:</span><strong>${selectedShipment.store?.store_name || '-'} (${selectedShipment.store?.store_code || '-'})</strong></div>
            <div class="meta-row"><span class="meta-label">Channel Retail:</span>${selectedShipment.store?.retail_channels?.channel_name || '-'}</div>
            <div class="meta-row"><span class="meta-label">Alamat Cabang:</span>${selectedShipment.store?.address || '-'}</div>
            <div class="meta-row"><span class="meta-label">Status:</span><strong>${selectedShipment.status === 'approved' ? 'DITERIMA / APPROVED' : 'DALAM PENGIRIMAN'}</strong></div>
          </div>
        </div>

        ${selectedShipment.notes ? `<p style="margin-bottom:14px;font-size:11.5px;"><strong>Catatan:</strong> ${selectedShipment.notes}</p>` : ''}

        <table>
          <thead>
            <tr>
              <th style="width:36px;text-align:center;">No</th>
              <th style="width:130px;">SKU</th>
              <th>Nama Produk & Varian</th>
              <th style="width:95px;text-align:right;">Qty Dikirim</th>
              <th style="width:110px;text-align:center;">Cek Fisik Cabang</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="summary">
          Total Jenis Barang: ${selectedShipment.total_items} SKU &nbsp;&nbsp;|&nbsp;&nbsp; Total Quantity Dikirim: ${selectedShipment.total_qty} pcs
        </div>

        <div class="signs">
          <div>
            <div>Pengirim (DC)</div>
            <div class="sign-line">${selectedShipment.created_by_name || 'Petugas DC'}</div>
          </div>
          <div>
            <div>Kurir / Supir</div>
            <div class="sign-line">${selectedShipment.driver_name || selectedShipment.courier_name || '( ........................ )'}</div>
          </div>
          <div>
            <div>Penerima (Sales Cabang)</div>
            <div class="sign-line">${selectedShipment.approved_by_name || '( ........................ )'}</div>
          </div>
        </div>

        <script>
          window.onload = function() { setTimeout(function() { window.print(); }, 250); };
        </script>
      </body>
      </html>
    `);
    win.document.close();
  };

  const handleDeleteShipment = async (s: DcShipment) => {
    if (!canDelete) return;
    if (s.status === 'approved') {
      setErrorMsg('Surat jalan yang sudah di-approve oleh cabang tidak dapat dihapus.');
      return;
    }
    if (!window.confirm(`Hapus surat jalan ${s.shipment_number}?`)) return;
    try {
      const { error } = await supabase.from('dc_shipments').delete().eq('id', s.id);
      if (error) throw error;
      setSuccessMsg(`Surat jalan ${s.shipment_number} berhasil dihapus.`);
      await fetchShipments();
    } catch (err: any) {
      setErrorMsg('Gagal menghapus surat jalan: ' + (err.message || 'Unknown error'));
    }
  };

  const filteredShipments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return shipments.filter((s) => {
      if (selectedPlacement !== 'ALL') {
        const p = s.store ? getStorePlacementName(s.store) : '';
        if (p !== selectedPlacement) return false;
      }
      if (selectedChannelId !== 'ALL' && s.store?.channel_id !== selectedChannelId) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (q) {
        const matchNum = s.shipment_number.toLowerCase().includes(q);
        const matchStore = (s.store?.store_name || '').toLowerCase().includes(q);
        const matchDc = (s.source_location || '').toLowerCase().includes(q);
        const matchDriver = (s.driver_name || '').toLowerCase().includes(q);
        if (!matchNum && !matchStore && !matchDc && !matchDriver) return false;
      }
      return true;
    });
  }, [shipments, selectedPlacement, selectedChannelId, statusFilter, searchTerm]);

  if (loading) {
    return (
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-12 text-center text-slate-400">
        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-3 text-emerald-400" />
        <p className="text-sm">Memuat modul Distribution Center (DC)...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Navigation Bar */}
      <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Warehouse className="w-5 h-5 text-emerald-400" />
              <span>Distribution Center (DC) - Surat Jalan & Pengiriman</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Kelola daftar surat jalan pengiriman barang dari Distribution Center per area kota ke cabang penempatan serta setup master DC.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-0.5 bg-slate-950 border border-slate-800 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setActiveTab('list');
                }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-medium transition ${
                  activeTab === 'list'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                <span>Daftar Surat Jalan</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setActiveTab('master_dc');
                }}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-medium transition ${
                  activeTab === 'master_dc'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Setup Master DC</span>
              </button>
            </div>

            {activeTab === 'list' && canCreate && (
              <button
                onClick={() => {
                  setSearchTerm('');
                  setActiveTab('create');
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shadow-md shadow-emerald-600/20 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat Surat Jalan</span>
              </button>
            )}

            {activeTab === 'master_dc' && canCreate && (
              <button
                onClick={openAddDcModal}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white shadow-md shadow-emerald-600/20 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah DC Baru</span>
              </button>
            )}

            {activeTab === 'create' && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('list')}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-medium text-slate-200 transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Daftar</span>
                </button>
                {canCreate && (
                  <button
                    onClick={handleCreateShipment}
                    disabled={submitting || createSummary.totalQty === 0}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white shadow-md shadow-emerald-600/20 transition"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {submitting
                        ? 'Menerbitkan...'
                        : `Terbitkan Surat Jalan (${createSummary.totalQty} pcs)`}
                    </span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Filters for LIST tab */}
        {activeTab === 'list' && (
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
                {channels.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.channel_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Status Pengiriman
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="ALL">Semua Status</option>
                <option value="in_transit">Dalam Pengiriman (Menunggu Approve)</option>
                <option value="approved">Sudah Diterima (Approved)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Cari Surat Jalan / Toko / DC
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari SJ-DC / toko / DC / supir..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* Form Header for CREATE SURAT JALAN tab */}
        {activeTab === 'create' && (
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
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
                  {channels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.channel_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Tujuan Kiriman (Cabang Penempatan) ({scopedStores.length})
                </label>
                <div className="relative">
                  <Store className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={selectedStoreId}
                    onChange={(e) => setSelectedStoreId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    {scopedStores.length === 0 ? (
                      <option value="">Tidak ada cabang cocok</option>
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
                  Asal Gudang / DC
                </label>
                <div className="relative">
                  <Warehouse className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <select
                    value={selectedDcId}
                    onChange={(e) => setSelectedDcId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    {activeDcs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.dc_name} ({d.dc_code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Tanggal Kirim
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="date"
                    value={shipmentDate}
                    onChange={(e) => setShipmentDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Nama Supir
                </label>
                <input
                  type="text"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  placeholder="Nama supir pengantar"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Kurir / Ekspedisi
                </label>
                <input
                  type="text"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="Armada DC / JNE / Lalamove"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Plat No. Kendaraan
                </label>
                <input
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  placeholder="Misal: B 1234 XYZ"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Cari Barang di Katalog
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Filter SKU / nama produk..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Catatan Pengiriman
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Misal: Pengiriman restock rutin cabang minggu 1"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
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

      {/* VIEW 1: DAFTAR SURAT JALAN (DEFAULT) */}
      {activeTab === 'list' && (
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">No. Surat Jalan & Tanggal</th>
                  <th className="py-3 px-4">Asal Gudang / DC</th>
                  <th className="py-3 px-4">Tujuan Cabang Penempatan</th>
                  <th className="py-3 px-4">Supir / Kurir / Plat</th>
                  <th className="py-3 px-3 text-right">Total Dikirim</th>
                  <th className="py-3 px-3 text-center">Status Approval</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs">
                {loadingList ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-400" />
                      Memuat daftar surat jalan...
                    </td>
                  </tr>
                ) : filteredShipments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 space-y-2">
                      <p>Belum ada surat jalan yang dibuat.</p>
                      {canCreate && (
                        <button
                          onClick={() => setActiveTab('create')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Buat Surat Jalan Pertama</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredShipments.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-mono font-semibold text-white flex items-center gap-1.5">
                          <QrCode className="w-3.5 h-3.5 text-cyan-400" />
                          <span>{s.shipment_number}</span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {s.shipment_date} • {s.created_by_name || 'DC'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-200 font-medium">{s.source_location}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-white">{s.store?.store_name || '-'}</div>
                        <div className="text-[11px] text-cyan-400 font-mono">
                          {s.store?.store_code || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        <div>
                          {s.driver_name || '-'} {s.courier_name ? `(${s.courier_name})` : ''}
                        </div>
                        <div className="text-[11px] text-slate-500">{s.vehicle_number || '-'}</div>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">
                        <div className="font-bold text-white">{s.total_qty} pcs</div>
                        <div className="text-[11px] text-slate-400">{s.total_items} SKU</div>
                      </td>
                      <td className="py-3 px-3 text-center">
                        {s.status === 'approved' ? (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold text-[10px]">
                              <CheckCircle2 className="w-3 h-3" />
                              Approved ({s.total_received_qty} pcs)
                            </span>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              oleh {s.approved_by_name || 'Sales'}
                            </div>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 font-semibold text-[10px]">
                            <Truck className="w-3 h-3" />
                            Dikirim (Menunggu Approve)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => openDetailModal(s)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-xs font-medium text-white transition"
                        >
                          <FileText className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Surat Jalan / PDF</span>
                        </button>
                        {canDelete && s.status !== 'approved' && (
                          <button
                            onClick={() => handleDeleteShipment(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs text-rose-400 transition"
                            title="Hapus surat jalan"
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

      {/* VIEW 2: BUAT SURAT JALAN (DETAIL BARANG DARI KATALOG MASTER PRODUK) */}
      {activeTab === 'create' && (
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl shadow-lg overflow-hidden">
          <div className="px-4 py-3 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">
              Detail Barang dari Katalog Master Produk ({filteredVariants.length} item)
            </span>
            <span className="text-xs text-emerald-400 font-semibold">
              Dipilih: {createSummary.totalSku} SKU ({createSummary.totalQty} pcs)
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">SKU & Produk (Katalog Master)</th>
                  <th className="py-3 px-4 text-right">Harga Master</th>
                  <th className="py-3 px-4 text-center w-36">Qty Dikirim (pcs)</th>
                  <th className="py-3 px-4">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs">
                {filteredVariants.map((v) => {
                  const qty = qtyInputs[v.id] || 0;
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
                          disabled={!canCreate}
                          value={qty === 0 ? '' : qty}
                          placeholder="0"
                          onChange={(e) => {
                            const val = parseCleanIntInput(e.target.value);
                            setQtyInputs((prev) => ({ ...prev, [v.id]: val }));
                          }}
                          className="w-24 bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-lg px-2.5 py-1.5 text-center text-xs font-bold text-emerald-300 tabular-nums focus:outline-none disabled:opacity-60"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          disabled={!canCreate}
                          value={itemNotes[v.id] || ''}
                          onChange={(e) =>
                            setItemNotes((prev) => ({ ...prev, [v.id]: e.target.value }))
                          }
                          placeholder="Nomor dus / catatan..."
                          className="w-full min-w-[160px] bg-slate-950 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 disabled:opacity-60"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: SETUP MASTER DC (CRUD) */}
      {activeTab === 'master_dc' && (
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Kode & Nama DC</th>
                  <th className="py-3 px-4">Kota / Provinsi</th>
                  <th className="py-3 px-4">Alamat Gudang</th>
                  <th className="py-3 px-4">PIC & Telepon</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs">
                {dcs.map((dc) => (
                  <tr key={dc.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-mono text-[11px] text-cyan-400">{dc.dc_code}</div>
                      <div className="font-semibold text-white">{dc.dc_name}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-200">
                      <div className="font-medium">{dc.city}</div>
                      <div className="text-[11px] text-slate-400">{dc.province || '-'}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-300 max-w-xs truncate">
                      {dc.address || '-'}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      <div>{dc.pic_name || '-'}</div>
                      <div className="text-[11px] text-slate-400">{dc.phone || '-'}</div>
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                          dc.is_active
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {dc.is_active ? 'Aktif' : 'Non-Aktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      {canEdit && (
                        <button
                          onClick={() => openEditDcModal(dc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs text-white transition"
                        >
                          <Pencil className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Edit</span>
                        </button>
                      )}
                      {canDelete && (
                        <button
                          onClick={() => handleDeleteDc(dc)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs text-rose-400 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Master DC */}
      {showDcModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                {editingDc ? `Edit Master DC (${editingDc.dc_code})` : 'Tambah Distribution Center Baru'}
              </h3>
              <button
                onClick={() => setShowDcModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveDc} className="p-6 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">Kode DC *</label>
                  <input
                    type="text"
                    required
                    value={dcCode}
                    onChange={(e) => setDcCode(e.target.value)}
                    placeholder="DC-SMG"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">Kota DC *</label>
                  <input
                    type="text"
                    required
                    value={dcCity}
                    onChange={(e) => setDcCity(e.target.value)}
                    placeholder="Semarang"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Nama Distribution Center *</label>
                <input
                  type="text"
                  required
                  value={dcName}
                  onChange={(e) => setDcName(e.target.value)}
                  placeholder="Distribution Center - Semarang"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">Provinsi</label>
                  <input
                    type="text"
                    value={dcProvince}
                    onChange={(e) => setDcProvince(e.target.value)}
                    placeholder="Jawa Tengah"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">No. Telepon DC</label>
                  <input
                    type="text"
                    value={dcPhone}
                    onChange={(e) => setDcPhone(e.target.value)}
                    placeholder="024-..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">PIC / Kepala Gudang DC</label>
                <input
                  type="text"
                  value={dcPic}
                  onChange={(e) => setDcPic(e.target.value)}
                  placeholder="Nama penanggung jawab DC"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Alamat Lengkap Gudang</label>
                <textarea
                  rows={2}
                  value={dcAddress}
                  onChange={(e) => setDcAddress(e.target.value)}
                  placeholder="Alamat gudang DC..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={dcActive}
                  onChange={(e) => setDcActive(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-950 text-emerald-500"
                />
                <span>Status DC Aktif</span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowDcModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingDc}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50"
                >
                  {savingDc ? 'Menyimpan...' : 'Simpan Master DC'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Surat Jalan & Barcode Preview + Print PDF Modal */}
      {selectedShipment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  Faktur / Surat Jalan: {selectedShipment.shipment_number}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selectedShipment.source_location} → {selectedShipment.store?.store_name} (
                  {selectedShipment.store?.store_code}) • {selectedShipment.shipment_date}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrintPdfSuratJalan}
                  disabled={loadingDetail}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Surat Jalan / PDF</span>
                </button>
                <button
                  onClick={() => setSelectedShipment(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              <div className="bg-white text-slate-900 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-300">
                <div className="space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    {selectedShipment.source_location}
                  </div>
                  <div className="text-lg font-extrabold font-mono text-slate-900">
                    {selectedShipment.shipment_number}
                  </div>
                  <div className="text-xs text-slate-600">
                    Tujuan: <b>{selectedShipment.store?.store_name}</b> ({selectedShipment.store?.store_code})
                  </div>
                  <div className="text-xs text-slate-600">
                    Supir/Kurir: {selectedShipment.driver_name || '-'} / {selectedShipment.courier_name || '-'} ({selectedShipment.vehicle_number || '-'})
                  </div>
                </div>
                <div ref={printBarcodeRef} className="bg-white p-2 rounded-lg border border-slate-200 self-start sm:self-center">
                  <BarcodeSvg value={selectedShipment.shipment_number} height={52} width={1.7} />
                </div>
              </div>

              {loadingDetail ? (
                <div className="py-10 text-center text-slate-400 text-xs">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-400" />
                  Memuat detail barang dikirim...
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-800 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-950 border-b border-slate-800 text-[11px] uppercase text-slate-400">
                        <th className="py-2.5 px-3">SKU & Produk</th>
                        <th className="py-2.5 px-3 text-right">Qty Dikirim</th>
                        <th className="py-2.5 px-3 text-right">Qty Diterima</th>
                        <th className="py-2.5 px-3">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {shipmentItems.map((it) => (
                        <tr key={it.id || it.variant_id}>
                          <td className="py-2.5 px-3">
                            <div className="font-mono text-[11px] text-cyan-400">
                              {it.variant?.sku}
                            </div>
                            <div className="font-medium text-white">
                              {it.variant?.product?.name} - {it.variant?.variant_name}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-white tabular-nums">
                            {it.qty_sent} pcs
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-emerald-400 tabular-nums">
                            {selectedShipment.status === 'approved' ? `${it.qty_received} pcs` : '-'}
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
