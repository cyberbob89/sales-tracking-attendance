import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  RefreshControl,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
import { supabase } from '../services/supabase';
import { UserProfile, StoreItem } from '../types';

export interface ProductVariantItem {
  id: string;
  sku: string;
  variant_name: string;
  price: number;
  is_active: boolean;
  products?: {
    id: string;
    name: string;
    brand?: string;
  };
}

export interface DailyTxRecord {
  id: string;
  user_id: string;
  store_id: string;
  transaction_date: string;
  total_omset: number;
  updated_at?: string;
  updated_by_name?: string;
  stores?: {
    id: string;
    store_code: string;
    store_name: string;
  };
  daily_transaction_items?: Array<{
    id: string;
    variant_id: string;
    quantity: number;
    unit_price: number;
    subtotal: number;
    product_variants?: {
      id: string;
      sku: string;
      variant_name: string;
      price: number;
      products?: {
        id: string;
        name: string;
        brand?: string;
      };
    };
  }>;
}

interface SalesConsolidationScreenProps {
  user: UserProfile;
  onNavigateHome?: () => void;
}

export const SalesConsolidationScreen: React.FC<SalesConsolidationScreenProps> = ({
  user,
  onNavigateHome,
}) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingManual, setSavingManual] = useState(false);
  const [uploadingExcel, setUploadingExcel] = useState(false);

  // Stores & Variants
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [variants, setVariants] = useState<ProductVariantItem[]>([]);

  // Current Period (Bulan Berjalan)
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();
  const currentMonthName = new Date().toLocaleString('id-ID', { month: 'long' });

  // Store Target & Transactions
  const [targetNominal, setTargetNominal] = useState<number>(0);
  const [transactions, setTransactions] = useState<DailyTxRecord[]>([]);

  // Modal: Manual Input State
  const [manualModalVisible, setManualModalVisible] = useState(false);
  const [manualDate, setManualDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [itemQuantities, setItemQuantities] = useState<Record<string, number>>({});
  const [searchVariant, setSearchVariant] = useState('');
  const [manualItemTab, setManualItemTab] = useState<'all' | 'sold'>('all');
  const [editingTxId, setEditingTxId] = useState<string | null>(null);

  // Manual Mode: 'add' (Akumulasi / Tambah ke Omset Akhir) vs 'replace' (Koreksi / Ganti Total)
  const [manualMode, setManualMode] = useState<'add' | 'replace'>('add');
  const [existingDayTx, setExistingDayTx] = useState<{
    id: string;
    total_omset: number;
    items: Record<string, number>;
  } | null>(null);

  // Modal: Excel Upload Preview State
  const [uploadModalVisible, setUploadModalVisible] = useState(false);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadExistingOmset, setUploadExistingOmset] = useState(0);
  const [uploadPreviewGroups, setUploadPreviewGroups] = useState<
    Array<{
      date: string;
      storeId: string;
      storeName: string;
      storeCode: string;
      items: Array<{
        variantId: string;
        sku: string;
        name: string;
        quantity: number;
        unitPrice: number;
        subtotal: number;
      }>;
      totalQty: number;
      totalOmset: number;
    }>
  >([]);

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val || 0);
  };

  // 1. Load Stores, Variants, Targets, and Transactions
  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      // Fetch assigned stores for user
      const { data: assignData, error: aErr } = await supabase
        .from('user_store_assignments')
        .select('store_id, is_active')
        .eq('user_id', user.id)
        .eq('is_active', true);

      if (aErr) throw aErr;

      let userStoreIds = (assignData || []).map((a: any) => a.store_id);

      // If user is Admin and has no explicit assignments, load all active stores
      if (userStoreIds.length === 0 && user.role === 'admin') {
        const { data: allSt } = await supabase
          .from('stores')
          .select('id, store_code, store_name, address, is_active')
          .eq('is_active', true)
          .order('store_code', { ascending: true });

        if (allSt && allSt.length > 0) {
          setStores(allSt);
          if (!selectedStoreId) setSelectedStoreId(allSt[0].id);
          userStoreIds = allSt.map((s: any) => s.id);
        }
      } else {
        const { data: stData } = await supabase
          .from('stores')
          .select('id, store_code, store_name, address, is_active')
          .in('id', userStoreIds.length > 0 ? userStoreIds : ['00000000-0000-0000-0000-000000000000'])
          .eq('is_active', true)
          .order('store_code', { ascending: true });

        const loadedStores = stData || [];
        setStores(loadedStores);

        if (loadedStores.length > 0 && (!selectedStoreId || !loadedStores.some((s: any) => s.id === selectedStoreId))) {
          setSelectedStoreId(loadedStores[0].id);
        }
      }

      // Fetch active product variants
      const { data: variantData, error: vErr } = await supabase
        .from('product_variants')
        .select(`
          id,
          sku,
          variant_name,
          price,
          is_active,
          products (
            id,
            name,
            brand
          )
        `)
        .eq('is_active', true)
        .order('sku', { ascending: true });

      if (vErr) throw vErr;
      setVariants((variantData as any) || []);

      // Load active store target and transactions if store is selected
      const activeStoreId = selectedStoreId || (userStoreIds.length > 0 ? userStoreIds[0] : null);
      if (activeStoreId) {
        await loadStoreTargetAndTx(activeStoreId);
      }
    } catch (err: any) {
      console.error('Error loading sales consolidation data:', err);
      Alert.alert('Gagal Memuat Data', err.message || 'Terjadi kesalahan koneksi.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user.id, user.role, selectedStoreId]);

  const loadStoreTargetAndTx = async (storeId: string) => {
    try {
      // Fetch Target for current month & year
      const { data: targetData } = await supabase
        .from('sales_targets')
        .select('target_nominal')
        .eq('store_id', storeId)
        .eq('target_type', 'store')
        .eq('month', currentMonth)
        .eq('year', currentYear)
        .maybeSingle();

      setTargetNominal(Number(targetData?.target_nominal) || 0);

      // Resolve store-specific / channel-specific variant prices via RPC
      const { data: storePrices } = await supabase.rpc('get_store_variant_prices', { p_store_id: storeId });
      if (storePrices && Array.isArray(storePrices) && storePrices.length > 0) {
        const priceMap: Record<string, number> = {};
        storePrices.forEach((sp: any) => {
          if (sp.variant_id && sp.effective_price !== undefined) {
            priceMap[sp.variant_id] = Number(sp.effective_price);
          }
        });
        setVariants((prev) =>
          prev.map((v) => ({
            ...v,
            price: priceMap[v.id] !== undefined ? priceMap[v.id] : v.price,
          }))
        );
      }

      // Fetch Daily Transactions for current active month
      const startOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
      const lastDay = new Date(currentYear, currentMonth, 0).getDate();
      const endOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(
        lastDay
      ).padStart(2, '0')}`;

      const { data: txData, error: txErr } = await supabase
        .from('daily_transactions')
        .select(`
          id,
          user_id,
          store_id,
          transaction_date,
          total_omset,
          updated_at,
          updated_by_name,
          stores (
            id,
            store_code,
            store_name
          ),
          daily_transaction_items (
            id,
            variant_id,
            quantity,
            unit_price,
            subtotal,
            product_variants (
              id,
              sku,
              variant_name,
              price,
              products (
                id,
                name,
                brand
              )
            )
          )
        `)
        .eq('store_id', storeId)
        .gte('transaction_date', startOfMonth)
        .lte('transaction_date', endOfMonth)
        .order('transaction_date', { ascending: false });

      if (txErr) throw txErr;

      // Filter: if sales role, strictly user's transactions
      const userScopedTxs = (txData as any[]) || [];
      const filtered = user.role === 'admin'
        ? userScopedTxs
        : userScopedTxs.filter((t) => t.user_id === user.id);

      setTransactions(filtered);
    } catch (err: any) {
      console.error('Error loading store target & tx:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, [loadData]);

  // When store changes
  const handleSelectStore = async (storeId: string) => {
    setSelectedStoreId(storeId);
    await loadStoreTargetAndTx(storeId);
  };

  // Active Store object
  const activeStore = useMemo(() => {
    return stores.find((s) => s.id === selectedStoreId) || stores[0] || null;
  }, [stores, selectedStoreId]);

  // Total Realisasi Omset Bulan Ini
  const totalOmsetMonth = useMemo(() => {
    return transactions.reduce((acc, t) => acc + (Number(t.total_omset) || 0), 0);
  }, [transactions]);

  // Percentage Achievement
  const achievementPct = useMemo(() => {
    return targetNominal > 0 ? Math.round((totalOmsetMonth / targetNominal) * 100) : 0;
  }, [totalOmsetMonth, targetNominal]);

  // Color config according to user criteria
  const colorBadge = useMemo(() => {
    if (achievementPct < 25) {
      return { bg: 'rgba(244, 63, 94, 0.15)', border: '#f43f5e', text: '#f43f5e', label: '< 25% (Merah)' };
    } else if (achievementPct < 50) {
      return { bg: 'rgba(251, 191, 36, 0.15)', border: '#fbbf24', text: '#fbbf24', label: '< 50% (Kuning)' };
    } else if (achievementPct < 75) {
      return { bg: 'rgba(56, 189, 248, 0.15)', border: '#38bdf8', text: '#38bdf8', label: '< 75% (Biru)' };
    } else if (achievementPct < 100) {
      return { bg: 'rgba(45, 212, 191, 0.15)', border: '#2dd4bf', text: '#2dd4bf', label: '< 100% (Teal)' };
    } else {
      return { bg: 'rgba(16, 185, 129, 0.15)', border: '#10b981', text: '#10b981', label: '≥ 100% (Hijau)' };
    }
  }, [achievementPct]);

  // ==========================================
  // 2. FEATURE: DOWNLOAD TEMPLATE EXCEL (.XLSX)
  // ==========================================
  const handleDownloadTemplate = async () => {
    if (!activeStore) {
      Alert.alert('Peringatan', 'Silakan pilih cabang toko penempatan terlebih dahulu.');
      return;
    }

    try {
      if (variants.length === 0) {
        Alert.alert('Perhatian', 'Katalog master varian produk belum dimuat atau kosong.');
        return;
      }

      const headers = [
        'No',
        'Tanggal',
        'Brand',
        'Nama Produk',
        'Kode SKU',
        'Nama Varian',
        'Harga Satuan (IDR)',
        'Jumlah Terjual (Qty)',
      ];

      const todayStr = new Date().toISOString().split('T')[0];

      const rows = variants.map((v, idx) => [
        idx + 1,
        todayStr,
        v.products?.brand || 'Brand',
        v.products?.name || 'Produk',
        v.sku,
        v.variant_name,
        v.price,
        '', // Kolom Qty dikosongkan agar diisi oleh sales
      ]);

      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      ws['!cols'] = [
        { wch: 6 },
        { wch: 14 },
        { wch: 16 },
        { wch: 32 },
        { wch: 18 },
        { wch: 25 },
        { wch: 18 },
        { wch: 20 },
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Input_Penjualan');

      // Generate base64
      const wboutBase64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });

      // Save to local cache directory
      const fileName = `Template_Penjualan_${activeStore.store_code}_${todayStr}.xlsx`;
      const fileUri = `${FileSystem.cacheDirectory}${fileName}`;

      await FileSystem.writeAsStringAsync(fileUri, wboutBase64, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Check sharing capability
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          dialogTitle: 'Unduh Template Excel Penjualan',
          UTI: 'com.microsoft.excel.xlsx',
        });
      } else {
        Alert.alert('Sukses', `Template Excel berhasil dibuat di: ${fileUri}`);
      }
    } catch (err: any) {
      console.error('Error generating template:', err);
      Alert.alert('Gagal Membuat Template', err.message || 'Terjadi kesalahan sistem.');
    }
  };

  // ==========================================
  // 3. FEATURE: UPLOAD EXCEL / CSV PENJUALAN
  // ==========================================
  const handlePickAndUploadExcel = async () => {
    if (!activeStore) {
      Alert.alert('Peringatan', 'Silakan pilih cabang toko penempatan terlebih dahulu.');
      return;
    }

    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          'text/csv',
          '*/*',
        ],
        copyToCacheDirectory: true,
      });

      if (res.canceled || !res.assets || res.assets.length === 0) {
        return;
      }

      const fileAsset = res.assets[0];
      setUploadFileName(fileAsset.name);

      // Read file content as base64
      const fileBase64 = await FileSystem.readAsStringAsync(fileAsset.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Parse Workbook
      const wb = XLSX.read(fileBase64, { type: 'base64' });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) throw new Error('File tidak memiliki worksheet.');

      const sheet = wb.Sheets[sheetName];
      const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

      if (rows.length === 0) {
        throw new Error('File spreadsheet kosong atau tidak memiliki baris data.');
      }

      // Parse rows
      const itemsList: Array<{
        variantId: string;
        sku: string;
        name: string;
        quantity: number;
        unitPrice: number;
        subtotal: number;
      }> = [];

      let detectedDate = '';
      let totalQty = 0;
      let totalOmset = 0;

      for (const row of rows) {
        let rowSku = '';
        let rowQty = NaN;
        let rowDate = '';

        for (const key of Object.keys(row)) {
          const k = key.trim().toLowerCase();
          const val = row[key];

          if ((k.includes('tanggal') || k.includes('date')) && !rowDate) {
            if (typeof val === 'number' && val > 30000 && val < 60000) {
              const d = new Date(Math.round((val - 25569) * 86400 * 1000));
              rowDate = d.toISOString().split('T')[0];
            } else {
              let s = String(val).trim();
              if (s.includes('/')) {
                const parts = s.split('/');
                if (parts[2]?.length === 4) {
                  s = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                }
              }
              rowDate = s;
            }
          } else if (k.includes('sku') && !rowSku) {
            rowSku = String(val).trim();
          } else if (
            (k.includes('kuantitas') ||
              k.includes('qty') ||
              k.includes('jumlah') ||
              k.includes('terjual')) &&
            isNaN(rowQty)
          ) {
            if (val !== '' && val !== null && val !== undefined) {
              rowQty = parseInt(String(val).replace(/[^0-9]/g, ''), 10);
            }
          }
        }

        if (rowDate && !detectedDate) {
          detectedDate = rowDate;
        }

        if (!rowSku || isNaN(rowQty) || rowQty <= 0) continue;

        const foundVariant = variants.find(
          (v) => v.sku.toLowerCase() === rowSku.toLowerCase()
        );
        if (foundVariant) {
          const subtotal = rowQty * foundVariant.price;
          itemsList.push({
            variantId: foundVariant.id,
            sku: foundVariant.sku,
            name: `${foundVariant.products?.name || 'Produk'} (${foundVariant.variant_name})`,
            quantity: rowQty,
            unitPrice: foundVariant.price,
            subtotal,
          });
          totalQty += rowQty;
          totalOmset += subtotal;
        }
      }

      if (itemsList.length === 0) {
        throw new Error(
          'Tidak ada data penjualan yang cocok. Pastikan file menyertakan kolom Kode SKU dan Jumlah Terjual (Qty).'
        );
      }

      const txDate = detectedDate || new Date().toISOString().split('T')[0];

      // Check existing transaction for this date & store to show accumulation in preview
      const { data: existingTx } = await supabase
        .from('daily_transactions')
        .select('id, total_omset')
        .eq('user_id', user.id)
        .eq('store_id', activeStore.id)
        .eq('transaction_date', txDate)
        .maybeSingle();

      setUploadExistingOmset(Number(existingTx?.total_omset) || 0);

      setUploadPreviewGroups([
        {
          date: txDate,
          storeId: activeStore.id,
          storeName: activeStore.store_name,
          storeCode: activeStore.store_code,
          items: itemsList,
          totalQty,
          totalOmset,
        },
      ]);

      setUploadModalVisible(true);
    } catch (err: any) {
      console.error('Error uploading excel:', err);
      Alert.alert('Gagal Memproses Excel', err.message || 'File tidak valid.');
    }
  };

  // Execute Upload Excel to Supabase (AKUMULASI: Ditambahkan ke Omset Sebelumnya)
  const handleExecuteUploadExcel = async () => {
    if (uploadPreviewGroups.length === 0) return;
    const group = uploadPreviewGroups[0];

    try {
      setUploadingExcel(true);

      // 1. Check existing transaction & line items for accumulation
      const { data: existingTx } = await supabase
        .from('daily_transactions')
        .select('id, total_omset')
        .eq('user_id', user.id)
        .eq('store_id', group.storeId)
        .eq('transaction_date', group.date)
        .maybeSingle();

      const existingItemMap: Record<string, number> = {};
      let existingOmset = 0;

      if (existingTx && existingTx.id) {
        existingOmset = Number(existingTx.total_omset) || 0;
        const { data: itemRows } = await supabase
          .from('daily_transaction_items')
          .select('variant_id, quantity')
          .eq('transaction_id', existingTx.id);

        (itemRows || []).forEach((row: any) => {
          if (row.variant_id) {
            existingItemMap[row.variant_id] = Number(row.quantity) || 0;
          }
        });
      }

      // Combine uploaded quantities on top of existing quantities
      const combinedMap = { ...existingItemMap };
      group.items.forEach((it) => {
        combinedMap[it.variantId] = (combinedMap[it.variantId] || 0) + it.quantity;
      });

      const finalCombinedOmset = existingOmset + group.totalOmset;

      // 2. Upsert daily_transactions with accumulated total omset
      const { data: newTx, error: txErr } = await supabase
        .from('daily_transactions')
        .upsert(
          {
            user_id: user.id,
            store_id: group.storeId,
            transaction_date: group.date,
            total_omset: finalCombinedOmset,
            updated_at: new Date().toISOString(),
            updated_by: user.id,
            updated_by_name: user.full_name,
          },
          { onConflict: 'user_id, store_id, transaction_date' }
        )
        .select('id')
        .single();

      if (txErr) throw txErr;

      // 3. Clear old items and insert combined items (WITHOUT subtotal because subtotal is a generated column)
      await supabase
        .from('daily_transaction_items')
        .delete()
        .eq('transaction_id', newTx.id);

      const itemsToInsert = Object.entries(combinedMap)
        .filter(([_, qty]) => qty > 0)
        .map(([varId, qty]) => {
          const v = variants.find((variant) => variant.id === varId);
          return {
            transaction_id: newTx.id,
            variant_id: varId,
            quantity: qty,
            unit_price: v ? v.price : 0,
          };
        });

      if (itemsToInsert.length > 0) {
        const { error: insErr } = await supabase
          .from('daily_transaction_items')
          .insert(itemsToInsert);

        if (insErr) throw insErr;
      }

      Alert.alert(
        'Upload Berhasil! 🎉',
        existingOmset > 0
          ? `Penjualan baru (${group.totalQty} unit, ${formatIDR(
              group.totalOmset
            )}) berhasil DITAMBAHKAN ke omset sebelumnya (${formatIDR(
              existingOmset
            )})! Total Omset Tanggal ${group.date}: ${formatIDR(finalCombinedOmset)}`
          : `Hasil penjualan tanggal ${group.date} (${group.totalQty} unit, total ${formatIDR(
              group.totalOmset
            )}) berhasil disimpan di Laporan Konsolidasi!`
      );

      setUploadModalVisible(false);
      setUploadPreviewGroups([]);
      await loadStoreTargetAndTx(group.storeId);
    } catch (err: any) {
      console.error('Error executing upload:', err);
      Alert.alert('Gagal Mengunggah', err.message || 'Gagal menyimpan transaksi.');
    } finally {
      setUploadingExcel(false);
    }
  };

  // Helper: Fetch existing transaction and items for target date
  const fetchExistingDayTx = async (targetDate: string, storeId: string) => {
    try {
      const { data: tx } = await supabase
        .from('daily_transactions')
        .select('id, total_omset')
        .eq('user_id', user.id)
        .eq('store_id', storeId)
        .eq('transaction_date', targetDate)
        .maybeSingle();

      if (tx && tx.id) {
        const { data: itemRows } = await supabase
          .from('daily_transaction_items')
          .select('variant_id, quantity')
          .eq('transaction_id', tx.id);

        const loadedQtys: Record<string, number> = {};
        (itemRows || []).forEach((row: any) => {
          if (row.variant_id) {
            loadedQtys[row.variant_id] = Number(row.quantity) || 0;
          }
        });

        const res = {
          id: tx.id,
          total_omset: Number(tx.total_omset) || 0,
          items: loadedQtys,
        };
        setExistingDayTx(res);
        return res;
      } else {
        setExistingDayTx(null);
        return null;
      }
    } catch (err) {
      console.warn('Error fetching existing tx:', err);
      setExistingDayTx(null);
      return null;
    }
  };

  // ==========================================
  // 4. FEATURE: MANUAL INPUT & STEPPER UPDATE
  // ==========================================
  const handleOpenManualModal = async (existingTx?: DailyTxRecord) => {
    const today = new Date().toISOString().split('T')[0];
    const targetDate = existingTx ? existingTx.transaction_date : today;
    const storeId = activeStore?.id || selectedStoreId;

    setManualDate(targetDate);
    setEditingTxId(existingTx ? existingTx.id : null);
    setSearchVariant('');

    const initialQtys: Record<string, number> = {};
    variants.forEach((v) => {
      initialQtys[v.id] = 0;
    });

    const found = await fetchExistingDayTx(targetDate, storeId);
    let hasSold = false;

    if (existingTx) {
      // User tapped 'Edit Item' on an existing transaction card: mode 'replace' (Koreksi)
      setManualMode('replace');
      if (found) {
        variants.forEach((v) => {
          const q = found.items[v.id] || 0;
          initialQtys[v.id] = q;
          if (q > 0) hasSold = true;
        });
      }
    } else {
      // User clicked 'Input Manual' button: default to 'add' (Akumulasi / Tambah Penjualan Baru)
      setManualMode('add');
    }

    setItemQuantities(initialQtys);
    setManualItemTab('all');
    setManualModalVisible(true);
  };

  const handleDateChange = async (newDate: string) => {
    setManualDate(newDate);
    const storeId = activeStore?.id || selectedStoreId;
    const found = await fetchExistingDayTx(newDate, storeId);
    if (manualMode === 'replace') {
      const updatedQtys: Record<string, number> = {};
      variants.forEach((v) => {
        updatedQtys[v.id] = found?.items[v.id] || 0;
      });
      setItemQuantities(updatedQtys);
    }
  };

  const handleToggleManualMode = (newMode: 'add' | 'replace') => {
    setManualMode(newMode);
    if (newMode === 'replace' && existingDayTx) {
      const q: Record<string, number> = {};
      variants.forEach((v) => {
        q[v.id] = existingDayTx.items[v.id] || 0;
      });
      setItemQuantities(q);
    } else if (newMode === 'add') {
      const q: Record<string, number> = {};
      variants.forEach((v) => {
        q[v.id] = 0;
      });
      setItemQuantities(q);
    }
  };

  const handleStepQty = (variantId: string, delta: number) => {
    setItemQuantities((prev) => {
      const current = prev[variantId] || 0;
      const next = Math.max(0, current + delta);
      return { ...prev, [variantId]: next };
    });
  };

  const handleSetDirectQty = (variantId: string, text: string) => {
    const cleanNum = text.replace(/[^0-9]/g, '');
    const val = cleanNum === '' ? 0 : parseInt(cleanNum, 10);
    setItemQuantities((prev) => ({
      ...prev,
      [variantId]: val,
    }));
  };

  // Filtered variants in manual modal
  const filteredVariants = useMemo(() => {
    const q = searchVariant.toLowerCase();
    const list = variants.filter(
      (v) =>
        !q ||
        v.sku.toLowerCase().includes(q) ||
        v.variant_name.toLowerCase().includes(q) ||
        v.products?.name?.toLowerCase().includes(q) ||
        v.products?.brand?.toLowerCase().includes(q)
    );

    // Prioritaskan barang yang sudah terupdate/terjual (> 0) di urutan paling atas, lalu seluruh barang terdaftar (0)
    return list.slice().sort((a, b) => {
      const qtyA = itemQuantities[a.id] || 0;
      const qtyB = itemQuantities[b.id] || 0;
      if (qtyA > 0 && qtyB === 0) return -1;
      if (qtyA === 0 && qtyB > 0) return 1;
      const nameA = `${a.products?.name || ''} ${a.variant_name || ''}`.toLowerCase();
      const nameB = `${b.products?.name || ''} ${b.variant_name || ''}`.toLowerCase();
      return nameA.localeCompare(nameB);
    });
  }, [variants, searchVariant, itemQuantities]);

  // List of variants that have been sold (> 0) on the active manual modal
  const soldVariants = useMemo(() => {
    return variants.filter((v) => (itemQuantities[v.id] || 0) > 0);
  }, [variants, itemQuantities]);

  const filteredSoldVariants = useMemo(() => {
    if (!searchVariant) return soldVariants;
    const q = searchVariant.toLowerCase();
    return soldVariants.filter(
      (v) =>
        v.sku.toLowerCase().includes(q) ||
        v.variant_name.toLowerCase().includes(q) ||
        v.products?.name?.toLowerCase().includes(q) ||
        v.products?.brand?.toLowerCase().includes(q)
    );
  }, [soldVariants, searchVariant]);

  // Computed Manual Totals (Input Form Saat Ini)
  const manualFormQty = useMemo(() => {
    return Object.values(itemQuantities).reduce((acc, qty) => acc + qty, 0);
  }, [itemQuantities]);

  const manualFormOmset = useMemo(() => {
    return variants.reduce((acc, v) => {
      const q = itemQuantities[v.id] || 0;
      return acc + q * v.price;
    }, 0);
  }, [variants, itemQuantities]);

  // Total Omset Akhir yang akan tersimpan
  const finalCalculatedOmset = useMemo(() => {
    if (manualMode === 'add') {
      const base = existingDayTx ? existingDayTx.total_omset : 0;
      return base + manualFormOmset;
    }
    return manualFormOmset;
  }, [manualMode, existingDayTx, manualFormOmset]);

  // Save Manual Sales Input (Mendukung Akumulasi / Tambah ke Total Akhir)
  const handleSaveManualSales = async () => {
    if (!activeStore) {
      Alert.alert('Peringatan', 'Silakan pilih cabang toko.');
      return;
    }

    if (!manualDate) {
      Alert.alert('Peringatan', 'Tanggal penjualan wajib diisi.');
      return;
    }

    try {
      setSavingManual(true);

      let finalTotalOmset = 0;
      const finalQtysMap: Record<string, number> = {};

      if (manualMode === 'add') {
        const prevOmset = existingDayTx ? existingDayTx.total_omset : 0;
        finalTotalOmset = prevOmset + manualFormOmset;

        variants.forEach((v) => {
          const prevQ = existingDayTx?.items[v.id] || 0;
          const addQ = itemQuantities[v.id] || 0;
          finalQtysMap[v.id] = prevQ + addQ;
        });
      } else {
        // Mode 'replace' (Koreksi / Ganti Nilai Total)
        finalTotalOmset = manualFormOmset;
        variants.forEach((v) => {
          finalQtysMap[v.id] = itemQuantities[v.id] || 0;
        });
      }

      // 1. Upsert daily_transactions with final accumulated total
      const { data: newTx, error: txErr } = await supabase
        .from('daily_transactions')
        .upsert(
          {
            user_id: user.id,
            store_id: activeStore.id,
            transaction_date: manualDate,
            total_omset: finalTotalOmset,
            updated_at: new Date().toISOString(),
            updated_by: user.id,
            updated_by_name: user.full_name,
          },
          { onConflict: 'user_id, store_id, transaction_date' }
        )
        .select('id')
        .single();

      if (txErr) throw txErr;

      // 2. Clear old line items
      await supabase
        .from('daily_transaction_items')
        .delete()
        .eq('transaction_id', newTx.id);

      // 3. Insert combined line items (WITHOUT subtotal because subtotal is a generated column)
      const itemsToInsert = Object.entries(finalQtysMap)
        .filter(([_, qty]) => qty > 0)
        .map(([varId, qty]) => {
          const v = variants.find((variant) => variant.id === varId);
          return {
            transaction_id: newTx.id,
            variant_id: varId,
            quantity: qty,
            unit_price: v ? v.price : 0,
          };
        });

      if (itemsToInsert.length > 0) {
        const { error: insErr } = await supabase
          .from('daily_transaction_items')
          .insert(itemsToInsert);

        if (insErr) throw insErr;
      }

      Alert.alert(
        'Penjualan Berhasil Disimpan! ✅',
        manualMode === 'add' && existingDayTx && existingDayTx.total_omset > 0
          ? `Penjualan baru (${manualFormQty} unit, ${formatIDR(
              manualFormOmset
            )}) berhasil DITAMBAHKAN ke omset sebelumnya (${formatIDR(
              existingDayTx.total_omset
            )})! Total Omset Akhir: ${formatIDR(finalTotalOmset)}`
          : `Hasil penjualan tanggal ${manualDate} berhasil disimpan! Total Omset: ${formatIDR(
              finalTotalOmset
            )}`
      );

      setManualModalVisible(false);
      await loadStoreTargetAndTx(activeStore.id);
    } catch (err: any) {
      console.error('Error saving manual sales:', err);
      Alert.alert('Gagal Menyimpan', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setSavingManual(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor="#10b981"
          />
        }
      >
        {/* Header Card */}
        <View style={styles.headerBanner}>
          <View style={styles.bannerTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTag}>FR-17 LAPORAN KONSOLIDASI</Text>
              <Text style={styles.bannerTitle}>Update Penjualan Toko</Text>
              <Text style={styles.bannerSub}>
                Sales: <Text style={{ color: '#fff', fontWeight: 'bold' }}>{user.full_name}</Text>{' '}
                ({user.role.toUpperCase()})
              </Text>
            </View>
            <View style={styles.headerIconBox}>
              <Ionicons name="bar-chart" size={24} color="#10b981" />
            </View>
          </View>

          {/* Store Placement Selector (Chips) */}
          <Text style={styles.storeSelectLabel}>PILIH CABANG PENEMPATAN:</Text>
          {stores.length === 0 ? (
            <Text style={styles.emptyStoreNotice}>Belum ada cabang toko penempatan aktif.</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
              {stores.map((st) => {
                const isSelected = st.id === selectedStoreId;
                return (
                  <TouchableOpacity
                    key={st.id}
                    style={[styles.storeChip, isSelected && styles.storeChipActive]}
                    onPress={() => handleSelectStore(st.id)}
                  >
                    <Ionicons
                      name="storefront"
                      size={14}
                      color={isSelected ? '#fff' : '#94a3b8'}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.storeChipText, isSelected && styles.storeChipTextActive]}>
                      {st.store_name} ({st.store_code})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* KPI Konsolidasi Bulan Berjalan */}
        {activeStore && (
          <View style={styles.kpiCard}>
            <View style={styles.kpiRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.kpiPeriod}>
                  BULAN BERJALAN: {currentMonthName.toUpperCase()} {currentYear}
                </Text>
                <Text style={styles.kpiStoreName}>{activeStore.store_name}</Text>
              </View>
              <View
                style={[
                  styles.badgePill,
                  { backgroundColor: colorBadge.bg, borderColor: colorBadge.border },
                ]}
              >
                <Text style={[styles.badgeText, { color: colorBadge.text }]}>
                  {colorBadge.label}
                </Text>
              </View>
            </View>

            <Text style={styles.omsetValue}>{formatIDR(totalOmsetMonth)}</Text>

            <View style={styles.kpiDetailRow}>
              <Text style={styles.kpiDetailLbl}>Target Cabang: {formatIDR(targetNominal)}</Text>
              <Text style={[styles.kpiDetailPct, { color: colorBadge.text }]}>
                {achievementPct}%
              </Text>
            </View>

            {/* Progress bar */}
            <View style={styles.progressBarTrack}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${Math.min(100, achievementPct)}%`,
                    backgroundColor: colorBadge.border,
                  },
                ]}
              />
            </View>
          </View>
        )}

        {/* 3 Main Action Buttons */}
        <Text style={styles.sectionHeading}>METODE UPDATE PENJUALAN</Text>
        <View style={styles.actionGrid}>
          {/* 1. Download Template */}
          <TouchableOpacity
            style={[styles.actionCard, { borderColor: '#3b82f6' }]}
            onPress={handleDownloadTemplate}
          >
            <View style={[styles.actionIconBox, { backgroundColor: 'rgba(59, 130, 246, 0.15)' }]}>
              <Ionicons name="cloud-download" size={24} color="#3b82f6" />
            </View>
            <Text style={styles.actionTitle}>Download Template</Text>
            <Text style={styles.actionDesc}>Unduh format Excel (.xlsx) dengan daftar SKU toko</Text>
            <View style={styles.actionFooter}>
              <Text style={[styles.actionBtnText, { color: '#60a5fa' }]}>Unduh XLSX</Text>
              <Ionicons name="arrow-forward" size={14} color="#60a5fa" />
            </View>
          </TouchableOpacity>

          {/* 2. Upload Excel */}
          <TouchableOpacity
            style={[styles.actionCard, { borderColor: '#f59e0b' }]}
            onPress={handlePickAndUploadExcel}
          >
            <View style={[styles.actionIconBox, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
              <Ionicons name="cloud-upload" size={24} color="#f59e0b" />
            </View>
            <Text style={styles.actionTitle}>Upload Excel</Text>
            <Text style={styles.actionDesc}>Pilih file Excel/CSV hasil penjualan terisi</Text>
            <View style={styles.actionFooter}>
              <Text style={[styles.actionBtnText, { color: '#fbbf24' }]}>Pilih File</Text>
              <Ionicons name="arrow-forward" size={14} color="#fbbf24" />
            </View>
          </TouchableOpacity>

          {/* 3. Input Manual */}
          <TouchableOpacity
            style={[styles.actionCard, { borderColor: '#10b981' }]}
            onPress={() => handleOpenManualModal()}
          >
            <View style={[styles.actionIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
              <Ionicons name="create" size={24} color="#10b981" />
            </View>
            <Text style={styles.actionTitle}>Input Manual</Text>
            <Text style={styles.actionDesc}>Input barang terjual harian dengan stepper +/-</Text>
            <View style={styles.actionFooter}>
              <Text style={[styles.actionBtnText, { color: '#34d399' }]}>Buka Form</Text>
              <Ionicons name="arrow-forward" size={14} color="#34d399" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Riwayat Penjualan Harian Bulan Ini */}
        <View style={styles.historyHeader}>
          <Text style={styles.sectionHeading}>
            REKAP PENJUALAN HARIAN ({transactions.length} TERCATAT)
          </Text>
          <Text style={styles.historySub}>
            Periode: {currentMonthName} {currentYear}
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator color="#10b981" style={{ marginVertical: 24 }} />
        ) : transactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="document-text-outline" size={32} color="#64748b" />
            <Text style={styles.emptyTitle}>Belum Ada Penjualan Tercatat</Text>
            <Text style={styles.emptyDesc}>
              Cabang {activeStore?.store_name || ''} belum memiliki transaksi pada bulan{' '}
              {currentMonthName} {currentYear}. Gunakan tombol Input Manual atau Upload Excel di atas untuk
              memperbarui realisasi penjualan.
            </Text>
          </View>
        ) : (
          transactions.map((tx) => {
            const items = tx.daily_transaction_items || [];
            const totalQty = items.reduce((s, it) => s + (it.quantity || 0), 0);

            return (
              <View key={tx.id} style={styles.txCard}>
                <View style={styles.txTop}>
                  <View style={styles.txDateBox}>
                    <Ionicons name="calendar-outline" size={14} color="#10b981" />
                    <Text style={styles.txDateText}>{tx.transaction_date}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.editBtn}
                    onPress={() => handleOpenManualModal(tx)}
                  >
                    <Ionicons name="pencil" size={12} color="#fff" />
                    <Text style={styles.editBtnText}>Edit Item</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.txBody}>
                  <Text style={styles.txOmsetLabel}>Total Realisasi Omset:</Text>
                  <Text style={styles.txOmsetValue}>{formatIDR(Number(tx.total_omset))}</Text>
                </View>

                {/* Section: Rincian Item Terjual */}
                <View style={styles.txDetailBox}>
                  <View style={styles.txDetailHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Ionicons name="cube-outline" size={13} color="#2dd4bf" style={{ marginRight: 5 }} />
                      <Text style={styles.txDetailTitle}>
                        RINCIAN BARANG TERJUAL ({items.length} ITEM • {totalQty} UNIT)
                      </Text>
                    </View>
                  </View>

                  {items.length === 0 ? (
                    <Text style={styles.txNoItems}>
                      Belum ada rincian item barang pada tanggal ini.
                    </Text>
                  ) : (
                    <View style={styles.txItemsList}>
                      {items.map((it) => (
                        <View key={it.id} style={styles.txItemRow}>
                          <View style={{ flex: 1, marginRight: 8 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                              <View style={styles.txBrandBadge}>
                                <Text style={styles.txBrandText}>
                                  {it.product_variants?.products?.brand || 'PRODUK'}
                                </Text>
                              </View>
                              <Text style={styles.txSkuText}>
                                {it.product_variants?.sku || '-'}
                              </Text>
                            </View>
                            <Text style={styles.txItemTitle}>
                              {it.product_variants?.products?.name || 'Produk'} - {it.product_variants?.variant_name || ''}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={styles.txItemQty}>
                              {it.quantity}x @ {formatIDR(it.unit_price)}
                            </Text>
                            <Text style={styles.txItemSubtotal}>
                              {formatIDR(it.subtotal || it.quantity * it.unit_price)}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Edit Action Button */}
                  <TouchableOpacity
                    style={styles.cardEditActionBtn}
                    onPress={() => handleOpenManualModal(tx)}
                  >
                    <Ionicons name="create-outline" size={14} color="#38bdf8" />
                    <Text style={styles.cardEditActionText}>Lihat Detail & Edit Jumlah Penjualan</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.txFooter}>
                  <Text style={styles.txUpdater}>
                    Diperbarui oleh: {tx.updated_by_name || user.full_name}
                  </Text>
                  <View style={styles.savedPill}>
                    <Ionicons name="checkmark-circle" size={12} color="#10b981" />
                    <Text style={styles.savedText}>Konsolidasi</Text>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* ======================================================== */}
      {/* MODAL 1: PREVIEW UPLOAD EXCEL                            */}
      {/* ======================================================== */}
      <Modal visible={uploadModalVisible} animationType="slide" transparent>
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Konfirmasi Upload Excel</Text>
                <Text style={styles.modalSub}>{uploadFileName}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setUploadModalVisible(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            {uploadPreviewGroups.length > 0 && (
              <ScrollView style={styles.modalBody}>
                {/* Summary Info */}
                <View style={styles.previewSummaryBox}>
                  <View style={styles.previewSummaryRow}>
                    <Text style={styles.previewLbl}>Toko Penempatan:</Text>
                    <Text style={styles.previewVal}>
                      {uploadPreviewGroups[0].storeName} ({uploadPreviewGroups[0].storeCode})
                    </Text>
                  </View>
                  <View style={styles.previewSummaryRow}>
                    <Text style={styles.previewLbl}>Tanggal Penjualan:</Text>
                    <Text style={styles.previewVal}>{uploadPreviewGroups[0].date}</Text>
                  </View>
                  {uploadExistingOmset > 0 && (
                    <View style={styles.previewSummaryRow}>
                      <Text style={styles.previewLbl}>Omset Tercatat Sebelumnya:</Text>
                      <Text style={[styles.previewVal, { color: '#94a3b8' }]}>
                        {formatIDR(uploadExistingOmset)}
                      </Text>
                    </View>
                  )}
                  <View style={styles.previewSummaryRow}>
                    <Text style={styles.previewLbl}>Tambahan Penjualan dari File:</Text>
                    <Text style={[styles.previewVal, { color: '#fbbf24', fontWeight: 'bold' }]}>
                      + {formatIDR(uploadPreviewGroups[0].totalOmset)} ({uploadPreviewGroups[0].totalQty} Unit)
                    </Text>
                  </View>
                  <View style={[styles.previewSummaryRow, { borderTopWidth: 1, borderTopColor: '#334155', paddingTop: 6 }]}>
                    <Text style={[styles.previewLbl, { color: '#fff', fontWeight: 'bold' }]}>Total Omset Akumulasi Akhir:</Text>
                    <Text style={[styles.previewVal, { color: '#34d399', fontWeight: 'bold', fontSize: 14 }]}>
                      {formatIDR(uploadExistingOmset + uploadPreviewGroups[0].totalOmset)}
                    </Text>
                  </View>
                </View>

                {/* Items List */}
                <Text style={styles.previewItemsHeading}>
                  RINCIAN BARANG TERJUAL ({uploadPreviewGroups[0].items.length} ITEM)
                </Text>

                {uploadPreviewGroups[0].items.map((it, idx) => (
                  <View key={idx} style={styles.previewItemCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.previewItemName}>{it.name}</Text>
                      <Text style={styles.previewItemSku}>SKU: {it.sku}</Text>
                      <Text style={styles.previewItemSub}>
                        {it.quantity} unit × {formatIDR(it.unitPrice)}
                      </Text>
                    </View>
                    <Text style={styles.previewItemTotal}>{formatIDR(it.subtotal)}</Text>
                  </View>
                ))}
              </ScrollView>
            )}

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setUploadModalVisible(false)}
                disabled={uploadingExcel}
              >
                <Text style={styles.cancelBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={handleExecuteUploadExcel}
                disabled={uploadingExcel}
              >
                {uploadingExcel ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="cloud-upload" size={16} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.confirmBtnText}>Unggah ke Konsolidasi</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </Modal>

      {/* ======================================================== */}
      {/* MODAL 2: MANUAL INPUT PENJUALAN (STEPPER +/- & QUANTITY) */}
      {/* ======================================================== */}
      <Modal visible={manualModalVisible} animationType="slide" transparent>
        <SafeAreaView style={styles.modalBackdrop}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalContainer}
          >
            {/* Header */}
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {editingTxId ? 'Edit Penjualan Harian' : 'Input Penjualan Manual'}
                </Text>
                <Text style={styles.modalSub}>
                  {activeStore?.store_name} ({activeStore?.store_code})
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setManualModalVisible(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            {/* Mode Switcher Banner: Akumulasi (+) vs Koreksi Total */}
            <View style={styles.modeToggleContainer}>
              <TouchableOpacity
                style={[styles.modeToggleBtn, manualMode === 'add' && styles.modeToggleBtnActive]}
                onPress={() => handleToggleManualMode('add')}
              >
                <Ionicons
                  name="add-circle"
                  size={14}
                  color={manualMode === 'add' ? '#fff' : '#94a3b8'}
                  style={{ marginRight: 4 }}
                />
                <Text style={[styles.modeToggleText, manualMode === 'add' && styles.modeToggleTextActive]}>
                  Tambah Baru (+ Akumulasi)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modeToggleBtn, manualMode === 'replace' && styles.modeToggleBtnActive]}
                onPress={() => handleToggleManualMode('replace')}
              >
                <Ionicons
                  name="pencil"
                  size={14}
                  color={manualMode === 'replace' ? '#fff' : '#94a3b8'}
                  style={{ marginRight: 4 }}
                />
                <Text style={[styles.modeToggleText, manualMode === 'replace' && styles.modeToggleTextActive]}>
                  Koreksi / Ganti Total
                </Text>
              </TouchableOpacity>
            </View>

            {/* Mode Description & Existing Omset Banner */}
            {manualMode === 'add' ? (
              <View style={styles.accumulationBanner}>
                <Ionicons name="information-circle" size={16} color="#38bdf8" style={{ marginRight: 6 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.accumulationBannerTitle}>
                    Mode Akumulasi: Penjualan baru akan DITAMBAHKAN ke total omset akhir
                  </Text>
                  <Text style={styles.accumulationBannerSub}>
                    Omset tercatat tanggal ini: <Text style={{ color: '#fff', fontWeight: 'bold' }}>{formatIDR(existingDayTx?.total_omset || 0)}</Text>
                  </Text>
                </View>
              </View>
            ) : (
              <View style={[styles.accumulationBanner, { backgroundColor: 'rgba(245, 158, 11, 0.1)', borderColor: 'rgba(245, 158, 11, 0.3)' }]}>
                <Ionicons name="alert-circle" size={16} color="#fbbf24" style={{ marginRight: 6 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.accumulationBannerTitle, { color: '#fbbf24' }]}>
                    Mode Koreksi: Kuantitas di bawah akan MENGGANTIKAN seluruh total tanggal ini
                  </Text>
                  <Text style={styles.accumulationBannerSub}>
                    Kuantitas item saat ini telah dimuat. Sesuaikan angka jika ada kesalahan input.
                  </Text>
                </View>
              </View>
            )}

            {/* Date Selector Row */}
            <View style={styles.dateSelectorBox}>
              <Text style={styles.inputLabel}>Tanggal Penjualan (YYYY-MM-DD):</Text>
              <View style={styles.dateInputRow}>
                <Ionicons name="calendar" size={18} color="#10b981" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.dateTextInput}
                  value={manualDate}
                  onChangeText={(txt) => handleDateChange(txt)}
                  placeholder="2026-11-04"
                  placeholderTextColor="#64748b"
                />
                <TouchableOpacity
                  style={styles.todayChip}
                  onPress={() => handleDateChange(new Date().toISOString().split('T')[0])}
                >
                  <Text style={styles.todayChipText}>Hari Ini</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* View Switcher: Semua Barang vs Item Terjual */}
            <View style={styles.modalTabContainer}>
              <TouchableOpacity
                style={[styles.modalTabBtn, manualItemTab === 'all' && styles.modalTabBtnActive]}
                onPress={() => setManualItemTab('all')}
              >
                <Ionicons
                  name="layers"
                  size={14}
                  color={manualItemTab === 'all' ? '#fff' : '#94a3b8'}
                />
                <Text
                  style={[
                    styles.modalTabBtnText,
                    manualItemTab === 'all' && styles.modalTabBtnTextActive,
                  ]}
                >
                  Semua Barang ({variants.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalTabBtn, manualItemTab === 'sold' && styles.modalTabBtnActive]}
                onPress={() => setManualItemTab('sold')}
              >
                <Ionicons
                  name="cube"
                  size={14}
                  color={manualItemTab === 'sold' ? '#fff' : '#94a3b8'}
                />
                <Text
                  style={[
                    styles.modalTabBtnText,
                    manualItemTab === 'sold' && styles.modalTabBtnTextActive,
                  ]}
                >
                  Item Terjual ({soldVariants.length})
                </Text>
              </TouchableOpacity>
            </View>

            {/* Search Variant */}
            <View style={styles.searchBox}>
              <Ionicons name="search" size={16} color="#94a3b8" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                value={searchVariant}
                onChangeText={setSearchVariant}
                placeholder={manualItemTab === 'sold' ? "Cari di item terjual..." : "Cari di seluruh barang terdaftar (SKU/Nama)..."}
                placeholderTextColor="#64748b"
              />
              {searchVariant ? (
                <TouchableOpacity onPress={() => setSearchVariant('')}>
                  <Ionicons name="close-circle" size={16} color="#94a3b8" />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Variants Stepper List */}
            <ScrollView style={styles.modalBody}>
              {manualItemTab === 'sold' && soldVariants.length === 0 ? (
                <View style={styles.modalEmptyBox}>
                  <Ionicons name="cube-outline" size={32} color="#64748b" />
                  <Text style={styles.modalEmptyTitle}>Belum Ada Item Terjual</Text>
                  <Text style={styles.modalEmptyDesc}>
                    Belum ada barang yang tercatat pada tanggal {manualDate}. Silakan ubah kuantitas barang dari daftar Semua Barang di bawah ini.
                  </Text>
                  <TouchableOpacity
                    style={styles.modalEmptyBtn}
                    onPress={() => setManualItemTab('all')}
                  >
                    <Ionicons name="layers" size={16} color="#fff" />
                    <Text style={styles.modalEmptyBtnText}>Lihat Semua Barang Terdaftar</Text>
                  </TouchableOpacity>
                </View>
              ) : (manualItemTab === 'sold' ? filteredSoldVariants : filteredVariants).length === 0 ? (
                <View style={{ padding: 20, alignItems: 'center' }}>
                  <Text style={{ color: '#94a3b8', fontSize: 13 }}>Tidak ada produk yang cocok dengan pencarian</Text>
                </View>
              ) : (
                (manualItemTab === 'sold' ? filteredSoldVariants : filteredVariants).map((v) => {
                  const qty = itemQuantities[v.id] || 0;
                  const subtotal = qty * v.price;

                  return (
                    <View key={v.id} style={styles.variantRowCard}>
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 4 }}>
                          <View style={styles.brandBadge}>
                            <Text style={styles.brandBadgeText}>
                              {v.products?.brand || 'PRODUK'}
                            </Text>
                          </View>
                          <Text style={styles.variantSku}>SKU: {v.sku}</Text>
                          {qty > 0 ? (
                            <View style={{ backgroundColor: 'rgba(16, 185, 129, 0.15)', borderWidth: 1, borderColor: '#10b981', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 }}>
                              <Text style={{ color: '#10b981', fontSize: 10, fontWeight: '700' }}>Terupdate: {qty} unit</Text>
                            </View>
                          ) : (
                            <View style={{ backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 }}>
                              <Text style={{ color: '#64748b', fontSize: 10 }}>0 unit</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.variantTitle}>
                          {v.products?.name} - {v.variant_name}
                        </Text>
                        <Text style={styles.variantPrice}>@ {formatIDR(v.price)}</Text>
                      </View>

                      {/* Stepper Controls */}
                      <View style={styles.stepperContainer}>
                        <View style={styles.stepperButtons}>
                          <TouchableOpacity
                            style={styles.stepBtn}
                            onPress={() => handleStepQty(v.id, -1)}
                          >
                            <Ionicons name="remove" size={16} color="#fff" />
                          </TouchableOpacity>

                          <TextInput
                            style={styles.stepInput}
                            keyboardType="numeric"
                            value={qty > 0 ? String(qty) : '0'}
                            onChangeText={(txt) => handleSetDirectQty(v.id, txt)}
                          />

                          <TouchableOpacity
                            style={[styles.stepBtn, { backgroundColor: '#10b981' }]}
                            onPress={() => handleStepQty(v.id, 1)}
                          >
                            <Ionicons name="add" size={16} color="#fff" />
                          </TouchableOpacity>

                          {qty > 0 && (
                            <TouchableOpacity
                              style={styles.stepTrashBtn}
                              onPress={() => handleSetDirectQty(v.id, '0')}
                            >
                              <Ionicons name="trash-outline" size={14} color="#f43f5e" />
                            </TouchableOpacity>
                          )}
                        </View>

                        <Text style={styles.stepperSubtotal}>{formatIDR(subtotal)}</Text>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>

            {/* Sticky Modal Bottom Bar */}
            <View style={styles.manualFooter}>
              <View style={styles.manualTotalsRow}>
                {manualMode === 'add' ? (
                  <>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.manualTotalLbl}>Omset Tercatat Sebelumnya:</Text>
                      <Text style={[styles.manualTotalQty, { color: '#94a3b8', fontSize: 11 }]}>
                        {formatIDR(existingDayTx?.total_omset || 0)}
                      </Text>
                      <Text style={[styles.manualTotalLbl, { marginTop: 2 }]}>
                        Tambahan Baru:{' '}
                        <Text style={{ color: '#38bdf8', fontWeight: 'bold' }}>
                          + {formatIDR(manualFormOmset)} ({manualFormQty} Unit)
                        </Text>
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.manualTotalLbl}>Total Omset Akhir:</Text>
                      <Text style={styles.manualTotalOmset}>{formatIDR(finalCalculatedOmset)}</Text>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.manualTotalLbl}>Total Kuantitas Direvisi:</Text>
                      <Text style={styles.manualTotalQty}>{manualFormQty} Unit</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.manualTotalLbl}>Total Omset Baru:</Text>
                      <Text style={styles.manualTotalOmset}>{formatIDR(manualFormOmset)}</Text>
                    </View>
                  </>
                )}
              </View>

              <TouchableOpacity
                style={styles.saveSalesBtn}
                onPress={handleSaveManualSales}
                disabled={savingManual}
              >
                {savingManual ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="save" size={18} color="#fff" style={{ marginRight: 8 }} />
                    <Text style={styles.saveSalesBtnText}>
                      {manualMode === 'add' ? 'Simpan & Tambahkan ke Omset' : 'Simpan Koreksi Omset'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#020617' },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },

  // Header Banner
  headerBanner: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 16,
  },
  bannerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  bannerTag: { fontSize: 9, fontWeight: '800', color: '#10b981', letterSpacing: 0.8 },
  bannerTitle: { fontSize: 18, fontWeight: '800', color: '#fff', marginTop: 2 },
  bannerSub: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  headerIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeSelectLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94a3b8',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  chipsScroll: { flexDirection: 'row' },
  storeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  storeChipActive: {
    backgroundColor: '#059669',
    borderColor: '#10b981',
  },
  storeChipText: { fontSize: 11, fontWeight: '600', color: '#94a3b8' },
  storeChipTextActive: { color: '#fff', fontWeight: '700' },
  emptyStoreNotice: { fontSize: 11, color: '#f59e0b', fontStyle: 'italic' },

  // KPI Card
  kpiCard: {
    backgroundColor: '#0f172a',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 20,
  },
  kpiRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  kpiPeriod: { fontSize: 9, fontWeight: '800', color: '#10b981', letterSpacing: 0.5 },
  kpiStoreName: { fontSize: 14, fontWeight: '700', color: '#fff', marginTop: 2 },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeText: { fontSize: 10, fontWeight: '700' },
  omsetValue: { fontSize: 26, fontWeight: '900', color: '#fff', marginVertical: 6 },
  kpiDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  kpiDetailLbl: { fontSize: 11, color: '#94a3b8' },
  kpiDetailPct: { fontSize: 13, fontWeight: '800' },
  progressBarTrack: {
    height: 8,
    backgroundColor: '#1e293b',
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressBarFill: { height: '100%', borderRadius: 99 },

  // Action Grid
  sectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  actionGrid: {
    flexDirection: 'column',
    gap: 10,
    marginBottom: 24,
  },
  actionCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
  actionIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionTitle: { fontSize: 14, fontWeight: '700', color: '#fff' },
  actionDesc: { fontSize: 11, color: '#94a3b8', marginTop: 2, marginBottom: 10 },
  actionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  actionBtnText: { fontSize: 12, fontWeight: '700' },

  // History Section
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  historySub: { fontSize: 10, color: '#10b981', fontWeight: '700' },
  emptyCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#fff', marginTop: 10 },
  emptyDesc: {
    fontSize: 11,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 16,
  },
  txCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 10,
  },
  txTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  txDateBox: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  txDateText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0284c7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  editBtnText: { fontSize: 10, fontWeight: '700', color: '#fff' },
  txBody: { marginBottom: 8 },
  txOmsetLabel: { fontSize: 10, color: '#94a3b8' },
  txOmsetValue: { fontSize: 18, fontWeight: '800', color: '#34d399', marginTop: 2 },
  txFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  txUpdater: { fontSize: 10, color: '#64748b' },
  savedPill: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  savedText: { fontSize: 10, color: '#10b981', fontWeight: '600' },

  // Section: Rincian Item Terjual in txCard
  txDetailBox: {
    backgroundColor: '#020617',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 8,
  },
  txDetailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  txDetailTitle: {
    fontSize: 10,
    fontWeight: '800',
    color: '#2dd4bf',
    letterSpacing: 0.5,
  },
  txNoItems: {
    fontSize: 11,
    color: '#64748b',
    fontStyle: 'italic',
    marginVertical: 4,
  },
  txItemsList: {
    gap: 6,
    marginBottom: 8,
  },
  txItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#0f172a',
  },
  txBrandBadge: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  txBrandText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#38bdf8',
  },
  txSkuText: {
    fontSize: 10,
    color: '#94a3b8',
    fontFamily: 'monospace',
  },
  txItemTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#e2e8f0',
    marginTop: 1,
  },
  txItemQty: {
    fontSize: 10,
    color: '#94a3b8',
  },
  txItemSubtotal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#34d399',
    marginTop: 1,
  },
  cardEditActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderRadius: 8,
    paddingVertical: 6,
    marginTop: 4,
  },
  cardEditActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#38bdf8',
  },

  // Modal Item Tab Switcher & Empty State
  modalTabContainer: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 10,
  },
  modalTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  modalTabBtnActive: {
    backgroundColor: '#0d9488',
    borderColor: '#14b8a6',
  },
  modalTabBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
  },
  modalTabBtnTextActive: {
    color: '#fff',
    fontWeight: '700',
  },
  modalEmptyBox: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#020617',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginVertical: 12,
  },
  modalEmptyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
    marginTop: 8,
  },
  modalEmptyDesc: {
    fontSize: 11,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 12,
    lineHeight: 16,
  },
  modalEmptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0d9488',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  modalEmptyBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
  stepTrashBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: 'rgba(244, 63, 94, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },

  // Modal Common
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.85)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    flex: 1,
    maxHeight: '90%',
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#fff' },
  modalSub: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: { flex: 1, paddingHorizontal: 16, paddingVertical: 12 },
  modalFooter: {
    flexDirection: 'row',
    padding: 16,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { color: '#94a3b8', fontWeight: '700', fontSize: 13 },
  confirmBtn: {
    flex: 2,
    flexDirection: 'row',
    backgroundColor: '#f59e0b',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },

  // Upload Preview
  previewSummaryBox: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    gap: 8,
  },
  previewSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewLbl: { fontSize: 11, color: '#94a3b8' },
  previewVal: { fontSize: 12, color: '#fff' },
  previewItemsHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  previewItemCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  previewItemName: { fontSize: 12, fontWeight: '700', color: '#fff' },
  previewItemSku: { fontSize: 10, color: '#64748b', marginTop: 1 },
  previewItemSub: { fontSize: 11, color: '#38bdf8', marginTop: 2 },
  previewItemTotal: { fontSize: 13, fontWeight: '800', color: '#34d399' },

  // Manual Modal Mode Toggle & Banner
  modeToggleContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 8,
  },
  modeToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1e293b',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modeToggleBtnActive: {
    backgroundColor: '#059669',
    borderColor: '#10b981',
  },
  modeToggleText: { fontSize: 11, fontWeight: '600', color: '#94a3b8' },
  modeToggleTextActive: { color: '#fff', fontWeight: '800' },

  accumulationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 4,
    padding: 10,
  },
  accumulationBannerTitle: { fontSize: 11, fontWeight: '700', color: '#38bdf8' },
  accumulationBannerSub: { fontSize: 10, color: '#94a3b8', marginTop: 2 },

  // Manual Modal
  dateSelectorBox: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  inputLabel: { fontSize: 10, fontWeight: '700', color: '#94a3b8', marginBottom: 6 },
  dateInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  dateTextInput: { flex: 1, color: '#fff', fontSize: 13, fontWeight: '600' },
  todayChip: {
    backgroundColor: '#059669',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  todayChipText: { color: '#fff', fontSize: 10, fontWeight: '700' },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    height: 38,
  },
  searchInput: { flex: 1, color: '#fff', fontSize: 12 },

  variantRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    padding: 12,
    borderRadius: 14,
    marginBottom: 8,
    gap: 10,
  },
  brandBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 2,
  },
  brandBadgeText: { fontSize: 8, fontWeight: '800', color: '#38bdf8' },
  variantTitle: { fontSize: 12, fontWeight: '700', color: '#fff' },
  variantSku: { fontSize: 10, color: '#64748b' },
  variantPrice: { fontSize: 11, fontWeight: '700', color: '#34d399', marginTop: 2 },

  stepperContainer: { alignItems: 'flex-end', gap: 4 },
  stepperButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
    overflow: 'hidden',
  },
  stepBtn: {
    width: 32,
    height: 32,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepInput: {
    width: 38,
    height: 32,
    textAlign: 'center',
    color: '#fff',
    fontWeight: '800',
    fontSize: 13,
  },
  stepperSubtotal: { fontSize: 10, fontWeight: '700', color: '#94a3b8' },

  manualFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    backgroundColor: '#0f172a',
  },
  manualTotalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  manualTotalLbl: { fontSize: 10, color: '#94a3b8' },
  manualTotalQty: { fontSize: 14, fontWeight: '800', color: '#38bdf8' },
  manualTotalOmset: { fontSize: 18, fontWeight: '900', color: '#34d399' },
  saveSalesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#059669',
    paddingVertical: 14,
    borderRadius: 14,
  },
  saveSalesBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
