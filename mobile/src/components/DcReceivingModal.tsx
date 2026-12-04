import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  SafeAreaView
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../services/supabase';
import { UserProfile } from '../types';

interface DcReceivingModalProps {
  visible: boolean;
  user: UserProfile;
  onClose: () => void;
}

interface PendingShipment {
  id: string;
  shipment_number: string;
  store_id: string;
  shipment_date: string;
  source_location: string;
  driver_name?: string | null;
  vehicle_number?: string | null;
  status: string;
  total_items: number;
  total_qty: number;
  notes?: string | null;
  store?: {
    store_code: string;
    store_name: string;
  };
}

interface ShipmentItem {
  id: string;
  variant_id: string;
  qty_sent: number;
  notes?: string | null;
  variant?: {
    sku: string;
    variant_name: string;
    product?: {
      name: string;
    };
  };
}

export const DcReceivingModal: React.FC<DcReceivingModalProps> = ({
  visible,
  user,
  onClose
}) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannedOnce, setScannedOnce] = useState(false);

  const [manualNumber, setManualNumber] = useState('');
  const [pendingList, setPendingList] = useState<PendingShipment[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const [activeShipment, setActiveShipment] = useState<PendingShipment | null>(null);
  const [items, setItems] = useState<ShipmentItem[]>([]);
  const [receivedMap, setReceivedMap] = useState<Record<string, number>>({});
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [approving, setApproving] = useState(false);

  const loadPendingShipments = useCallback(async () => {
    setLoadingList(true);
    try {
      const { data: assignRows } = await supabase
        .from('user_store_assignments')
        .select('store_id')
        .eq('user_id', user.id)
        .eq('is_active', true);

      const storeIds = (assignRows || []).map((a: any) => a.store_id);

      let query = supabase
        .from('dc_shipments')
        .select('*, store:stores(store_code, store_name)')
        .eq('status', 'in_transit')
        .order('shipment_date', { ascending: false });

      if (user.role === 'sales' && storeIds.length > 0) {
        query = query.in('store_id', storeIds);
      }

      const { data, error } = await query;
      if (error) throw error;

      const normalized = (data || []).map((r: any) => ({
        ...r,
        store: Array.isArray(r.store) ? r.store[0] : r.store
      }));
      setPendingList(normalized);
    } catch (err: any) {
      Alert.alert('Gagal Memuat', err.message || 'Tidak dapat memuat daftar kiriman DC.');
    } finally {
      setLoadingList(false);
    }
  }, [user.id, user.role]);

  useEffect(() => {
    if (visible) {
      setActiveShipment(null);
      setItems([]);
      setScannerOpen(false);
      loadPendingShipments();
    }
  }, [visible, loadPendingShipments]);

  const loadShipmentDetail = async (shipmentIdOrNumber: string) => {
    const key = shipmentIdOrNumber.trim();
    if (!key) return;
    setLoadingDetail(true);
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key);
      const q = supabase
        .from('dc_shipments')
        .select('*, store:stores(store_code, store_name)')
        .limit(1);

      const { data: shData, error: shErr } = isUuid
        ? await q.eq('id', key).maybeSingle()
        : await q.ilike('shipment_number', key).maybeSingle();

      if (shErr) throw shErr;
      if (!shData) {
        Alert.alert('Tidak Ditemukan', `Surat Jalan "${key}" tidak ditemukan di sistem.`);
        return;
      }
      if (shData.status === 'approved') {
        Alert.alert('Sudah Di-Approve', `Surat Jalan ${shData.shipment_number} sudah diterima sebelumnya.`);
        return;
      }

      const { data: itRows, error: itErr } = await supabase
        .from('dc_shipment_items')
        .select('*, variant:product_variants(sku, variant_name, product:products(name))')
        .eq('shipment_id', shData.id);
      if (itErr) throw itErr;

      const normalizedItems: ShipmentItem[] = (itRows || []).map((it: any) => {
        const v = Array.isArray(it.variant) ? it.variant[0] : it.variant;
        if (v && Array.isArray(v.product)) v.product = v.product[0];
        return { ...it, variant: v };
      });

      const initQty: Record<string, number> = {};
      normalizedItems.forEach((it) => {
        initQty[it.variant_id] = it.qty_sent;
      });

      setActiveShipment({
        ...shData,
        store: Array.isArray(shData.store) ? shData.store[0] : shData.store
      });
      setItems(normalizedItems);
      setReceivedMap(initQty);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Gagal memuat detail faktur DC.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleOpenScanner = async () => {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        Alert.alert('Izin Kamera Diperlukan', 'Aktifkan izin kamera untuk scan barcode Surat Jalan DC.');
        return;
      }
    }
    setScannedOnce(false);
    setScannerOpen(true);
  };

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (scannedOnce || !data) return;
    setScannedOnce(true);
    setScannerOpen(false);
    setManualNumber(data);
    loadShipmentDetail(data);
  };

  const handleApproveShipment = async () => {
    if (!activeShipment) return;
    Alert.alert(
      'Konfirmasi Terima Barang DC',
      `Approve Surat Jalan ${activeShipment.shipment_number} untuk ${activeShipment.store?.store_name}? Stok toko akan otomatis bertambah sesuai quantity yang dicek.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Approve & Tambah Stok',
          onPress: async () => {
            try {
              setApproving(true);
              const { error } = await supabase.rpc('approve_dc_shipment', {
                p_shipment_id: activeShipment.id,
                p_approved_by: user.id,
                p_approved_by_name: user.full_name || user.email,
                p_received_items: receivedMap,
                p_notes: `Diterima & di-approve via Mobile oleh ${user.full_name}`
              });
              if (error) throw error;

              Alert.alert(
                'Berhasil Di-Approve!',
                `Kiriman ${activeShipment.shipment_number} telah diterima dan stok toko otomatis bertambah.`
              );
              setActiveShipment(null);
              setItems([]);
              loadPendingShipments();
            } catch (err: any) {
              Alert.alert('Gagal Approve', err.message || 'Terjadi kesalahan sistem.');
            } finally {
              setApproving(false);
            }
          }
        }
      ]
    );
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Ionicons name="cube-outline" size={22} color="#10b981" />
            <Text style={styles.headerTitle}>Penerimaan Barang DC</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color="#94a3b8" />
          </TouchableOpacity>
        </View>

        {scannerOpen ? (
          <View style={styles.scannerBox}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{
                barcodeTypes: ['code128', 'code39', 'qr', 'ean13']
              }}
              onBarcodeScanned={handleBarcodeScanned}
            />
            <View style={styles.scannerOverlay}>
              <Text style={styles.scannerHint}>Arahkan kamera ke Barcode Surat Jalan DC</Text>
              <View style={styles.scanFrame} />
              <TouchableOpacity style={styles.cancelScanBtn} onPress={() => setScannerOpen(false)}>
                <Text style={styles.cancelScanText}>Batal Scan</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : activeShipment ? (
          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 40 }}>
            <TouchableOpacity
              style={styles.backLink}
              onPress={() => {
                setActiveShipment(null);
                setItems([]);
              }}
            >
              <Ionicons name="arrow-back" size={16} color="#38bdf8" />
              <Text style={styles.backLinkText}>Kembali ke Daftar Kiriman DC</Text>
            </TouchableOpacity>

            <View style={styles.shipmentBanner}>
              <Text style={styles.bannerCode}>{activeShipment.shipment_number}</Text>
              <Text style={styles.bannerStore}>
                {activeShipment.store?.store_name} ({activeShipment.store?.store_code})
              </Text>
              <Text style={styles.bannerMeta}>
                Tgl Kirim: {activeShipment.shipment_date} • Driver: {activeShipment.driver_name || '-'}
              </Text>
            </View>

            <Text style={styles.sectionLabel}>Cek Fisik Quantity Barang Sampai:</Text>
            {items.map((it) => {
              const recQty = receivedMap[it.variant_id] ?? it.qty_sent;
              return (
                <View key={it.id} style={styles.itemCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemSku}>{it.variant?.sku}</Text>
                    <Text style={styles.itemName}>
                      {it.variant?.product?.name} - {it.variant?.variant_name}
                    </Text>
                    <Text style={styles.itemSent}>Dikirim DC: {it.qty_sent} pcs</Text>
                  </View>
                  <View style={styles.qtyControl}>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() =>
                        setReceivedMap((prev) => ({
                          ...prev,
                          [it.variant_id]: Math.max(0, recQty - 1)
                        }))
                      }
                    >
                      <Ionicons name="remove" size={16} color="#fff" />
                    </TouchableOpacity>
                    <TextInput
                      style={styles.qtyInput}
                      keyboardType="number-pad"
                      value={String(recQty)}
                      onChangeText={(txt) => {
                        const clean = txt.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '');
                        setReceivedMap((prev) => ({
                          ...prev,
                          [it.variant_id]: clean === '' ? 0 : parseInt(clean, 10)
                        }));
                      }}
                    />
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() =>
                        setReceivedMap((prev) => ({ ...prev, [it.variant_id]: recQty + 1 }))
                      }
                    >
                      <Ionicons name="add" size={16} color="#fff" />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}

            <TouchableOpacity
              style={[styles.approveBtn, approving && { opacity: 0.6 }]}
              onPress={handleApproveShipment}
              disabled={approving}
            >
              {approving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color="#fff" />
                  <Text style={styles.approveBtnText}>Approve & Tambah Stok Toko</Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        ) : (
          <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 40 }}>
            {/* Scan Barcode & Manual Input Card */}
            <View style={styles.scanCard}>
              <TouchableOpacity style={styles.scanBtn} onPress={handleOpenScanner}>
                <Ionicons name="barcode-outline" size={22} color="#fff" />
                <Text style={styles.scanBtnText}>Scan Barcode Surat Jalan DC</Text>
              </TouchableOpacity>

              <View style={styles.manualRow}>
                <TextInput
                  style={styles.manualInput}
                  placeholder="Atau ketik No. Surat Jalan (SJ-DC-...)"
                  placeholderTextColor="#64748b"
                  value={manualNumber}
                  onChangeText={setManualNumber}
                  autoCapitalize="characters"
                />
                <TouchableOpacity
                  style={styles.loadBtn}
                  onPress={() => loadShipmentDetail(manualNumber)}
                  disabled={loadingDetail || !manualNumber.trim()}
                >
                  <Text style={styles.loadBtnText}>Muat</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.sectionLabel}>
              Kiriman DC Menunggu Penerimaan ({pendingList.length})
            </Text>

            {loadingList || loadingDetail ? (
              <ActivityIndicator size="large" color="#10b981" style={{ marginTop: 24 }} />
            ) : pendingList.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="checkmark-done-circle-outline" size={36} color="#64748b" />
                <Text style={styles.emptyText}>
                  Tidak ada kiriman DC yang menunggu penerimaan saat ini.
                </Text>
              </View>
            ) : (
              pendingList.map((sh) => (
                <TouchableOpacity
                  key={sh.id}
                  style={styles.listCard}
                  onPress={() => loadShipmentDetail(sh.id)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listCode}>{sh.shipment_number}</Text>
                    <Text style={styles.listStore}>
                      {sh.store?.store_name} ({sh.store?.store_code})
                    </Text>
                    <Text style={styles.listMeta}>
                      Tgl: {sh.shipment_date} • {sh.total_items} SKU ({sh.total_qty} pcs)
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#10b981" />
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b'
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#fff' },
  closeBtn: { padding: 6, backgroundColor: '#1e293b', borderRadius: 10 },
  body: { flex: 1, padding: 16 },
  scanCard: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
    gap: 12
  },
  scanBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8
  },
  scanBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  manualRow: { flexDirection: 'row', gap: 8 },
  manualInput: {
    flex: 1,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#fff',
    fontSize: 12
  },
  loadBtn: {
    backgroundColor: '#10b981',
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center'
  },
  loadBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  sectionLabel: { color: '#94a3b8', fontSize: 12, fontWeight: '700', marginBottom: 10 },
  listCard: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center'
  },
  listCode: { color: '#38bdf8', fontWeight: '700', fontSize: 13 },
  listStore: { color: '#fff', fontWeight: '600', fontSize: 13, marginTop: 2 },
  listMeta: { color: '#94a3b8', fontSize: 11, marginTop: 3 },
  emptyBox: { alignItems: 'center', paddingVertical: 36, gap: 8 },
  emptyText: { color: '#64748b', fontSize: 12, textAlign: 'center' },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  backLinkText: { color: '#38bdf8', fontSize: 13, fontWeight: '600' },
  shipmentBanner: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#0284c7',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16
  },
  bannerCode: { color: '#38bdf8', fontWeight: '800', fontSize: 15 },
  bannerStore: { color: '#fff', fontWeight: '700', fontSize: 14, marginTop: 2 },
  bannerMeta: { color: '#94a3b8', fontSize: 12, marginTop: 4 },
  itemCard: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  itemSku: { color: '#38bdf8', fontSize: 11, fontWeight: '700' },
  itemName: { color: '#fff', fontSize: 12, fontWeight: '600', marginTop: 2 },
  itemSent: { color: '#f59e0b', fontSize: 11, marginTop: 2 },
  qtyControl: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center'
  },
  qtyInput: {
    width: 46,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    textAlign: 'center',
    color: '#10b981',
    fontWeight: '700',
    fontSize: 13,
    paddingVertical: 4
  },
  approveBtn: {
    backgroundColor: '#059669',
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12
  },
  approveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  scannerBox: { flex: 1, position: 'relative' },
  scannerOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    padding: 20
  },
  scannerHint: { color: '#fff', fontWeight: '700', fontSize: 14, marginBottom: 20 },
  scanFrame: {
    width: 260,
    height: 150,
    borderWidth: 2,
    borderColor: '#10b981',
    borderRadius: 14,
    backgroundColor: 'transparent'
  },
  cancelScanBtn: {
    marginTop: 28,
    backgroundColor: '#ef4444',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 12
  },
  cancelScanText: { color: '#fff', fontWeight: '700', fontSize: 13 }
});
