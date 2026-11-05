import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../services/supabase';
import { UserProfile, StoreItem, MonthlyOmsetHistory, RolePermissionsMap } from '../types';
import { formatIDR, getMonthName } from '../services/api';
import { canAccessMenu } from '../services/rbac';

interface DashboardScreenProps {
  user: UserProfile;
  onNavigate: (tab: string) => void;
  permissions?: RolePermissionsMap;
  onRefreshPermissions?: () => void;
  unreadNotifCount?: number;
  onOpenNotifications?: () => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  user,
  onNavigate,
  permissions,
  onRefreshPermissions,
  unreadNotifCount = 0,
  onOpenNotifications,
}) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [totalTarget, setTotalTarget] = useState(0);
  const [totalOmset, setTotalOmset] = useState(0);
  const [todayAttStatus, setTodayAttStatus] = useState<string | null>(null);

  // History State
  const [historyList, setHistoryList] = useState<MonthlyOmsetHistory[]>([]);
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [selectedHistoryMonth, setSelectedHistoryMonth] = useState<MonthlyOmsetHistory | null>(null);

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const currentMonthName = getMonthName(currentMonth);

  const loadDashboardData = async () => {
    try {
      setLoading(true);

      // 1. Fetch user assigned stores from user_store_assignments
      let assignedStoreIds: string[] = [];

      if (user.role === 'sales') {
        const { data: assignData } = await supabase
          .from('user_store_assignments')
          .select('store_id')
          .eq('user_id', user.id)
          .eq('is_active', true);

        assignedStoreIds = (assignData || []).map((a: any) => a.store_id);
      } else {
        const { data: assignData } = await supabase
          .from('user_store_assignments')
          .select('store_id')
          .eq('user_id', user.id)
          .eq('is_active', true);

        assignedStoreIds = (assignData || []).map((a: any) => a.store_id);

        if (assignedStoreIds.length === 0) {
          const { data: allActive } = await supabase
            .from('stores')
            .select('id')
            .eq('is_active', true);
          assignedStoreIds = (allActive || []).map((s: any) => s.id);
        }
      }

      // If user has no active assigned stores
      if (assignedStoreIds.length === 0) {
        setStores([]);
        setTotalTarget(0);
        setTotalOmset(0);
        setHistoryList([]);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      // 2. Fetch Store Details for the assigned stores
      const { data: storesData } = await supabase
        .from('stores')
        .select('*')
        .in('id', assignedStoreIds)
        .eq('is_active', true)
        .order('store_code', { ascending: true });

      const rawStores: StoreItem[] = storesData || [];
      const storeMap: Record<string, StoreItem> = {};
      rawStores.forEach((s) => {
        storeMap[s.id] = s;
      });

      // 3. Fetch Targets from sales_targets
      const { data: allTargets } = await supabase
        .from('sales_targets')
        .select('store_id, target_nominal, month, year')
        .eq('target_type', 'store')
        .in('store_id', assignedStoreIds)
        .order('year', { ascending: false })
        .order('month', { ascending: false });

      // Target lookup helper per store & month/year (fallback to latest recorded target for that store)
      const getStoreTarget = (storeId: string, m: number, y: number): number => {
        const exact = (allTargets || []).find(
          (t: any) => t.store_id === storeId && t.month === m && t.year === y
        );
        if (exact) return Number(exact.target_nominal) || 0;

        // Fallback to latest target for that store
        const latest = (allTargets || []).find((t: any) => t.store_id === storeId);
        return latest ? Number(latest.target_nominal) || 0 : 0;
      };

      // 4. Fetch All Transactions for assigned stores (Sesuai Laporan Konsolidasi FR-17)
      const { data: allTxData } = await supabase
        .from('daily_transactions')
        .select('id, user_id, store_id, total_omset, transaction_date, updated_by_name')
        .in('store_id', assignedStoreIds)
        .order('transaction_date', { ascending: false });

      // 5. Calculate Data for BULAN BERJALAN (RANGE: 1st of current month s/d last of current month)
      const startOfCurrentMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
      const lastDayCurrentMonth = new Date(currentYear, currentMonth, 0).getDate();
      const endOfCurrentMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(
        lastDayCurrentMonth
      ).padStart(2, '0')}`;

      // Sum transactions for current active month (Matching Laporan Konsolidasi)
      const currentMonthTx = (allTxData || []).filter(
        (tx: any) =>
          tx.transaction_date >= startOfCurrentMonth &&
          tx.transaction_date <= endOfCurrentMonth &&
          (user.role === 'admin'
            ? assignedStoreIds.includes(tx.store_id)
            : tx.user_id === user.id && assignedStoreIds.includes(tx.store_id))
      );

      const currentOmsetMap: Record<string, number> = {};
      currentMonthTx.forEach((tx: any) => {
        if (tx.store_id) {
          currentOmsetMap[tx.store_id] =
            (currentOmsetMap[tx.store_id] || 0) + (Number(tx.total_omset) || 0);
        }
      });

      let currentSumTarget = 0;
      let currentSumOmset = 0;

      const currentEnrichedStores: StoreItem[] = rawStores.map((st) => {
        const stTarget = getStoreTarget(st.id, currentMonth, currentYear);
        const stOmset = currentOmsetMap[st.id] || 0;
        currentSumTarget += stTarget;
        currentSumOmset += stOmset;

        return {
          ...st,
          current_target: stTarget,
          current_omset: stOmset,
        };
      });

      setStores(currentEnrichedStores);
      setTotalTarget(currentSumTarget);
      setTotalOmset(currentSumOmset);

      // 6. Build Monthly History Data (Bulan Berjalan + Bulan-Bulan Sebelumnya)
      // Buat daftar bulan unik dari rentang tahun berjalan (misal: Nov, Okt, Sep, Agust, dst)
      const distinctMonths: { year: number; month: number }[] = [];
      for (let m = currentMonth; m >= 1; m--) {
        distinctMonths.push({ year: currentYear, month: m });
      }

      const generatedHistory: MonthlyOmsetHistory[] = distinctMonths.map(({ year, month }) => {
        const startStr = `${year}-${String(month).padStart(2, '0')}-01`;
        const lastDay = new Date(year, month, 0).getDate();
        const endStr = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(
          2,
          '0'
        )}`;

        const monthTxs = (allTxData || []).filter(
          (tx: any) =>
            tx.transaction_date >= startStr &&
            tx.transaction_date <= endStr &&
            (user.role === 'admin'
              ? assignedStoreIds.includes(tx.store_id)
              : tx.user_id === user.id && assignedStoreIds.includes(tx.store_id))
        );

        let mTarget = 0;
        let mOmset = 0;

        const storeBreakdowns = rawStores.map((st) => {
          const sTarget = getStoreTarget(st.id, month, year);
          const sOmset = monthTxs
            .filter((tx: any) => tx.store_id === st.id)
            .reduce((acc: number, tx: any) => acc + (Number(tx.total_omset) || 0), 0);

          mTarget += sTarget;
          mOmset += sOmset;

          const pct = sTarget > 0 ? Math.round((sOmset / sTarget) * 100) : 0;

          return {
            store_id: st.id,
            store_name: st.store_name,
            store_code: st.store_code,
            target: sTarget,
            omset: sOmset,
            pct,
            radius_meters: st.radius_meters || 100,
            latitude: st.latitude,
            longitude: st.longitude,
          };
        });

        const achievementPct = mTarget > 0 ? Math.round((mOmset / mTarget) * 100) : 0;

        return {
          year,
          month,
          monthLabel: `${getMonthName(month)} ${year}`,
          isCurrentMonth: year === currentYear && month === currentMonth,
          totalTarget: mTarget,
          totalOmset: mOmset,
          achievementPct,
          storeBreakdowns,
          transactions: monthTxs.map((tx: any) => ({
            id: tx.id,
            store_id: tx.store_id,
            store_name: storeMap[tx.store_id]?.store_name || 'Cabang Toko',
            transaction_date: tx.transaction_date,
            total_omset: Number(tx.total_omset) || 0,
            updated_by_name: tx.updated_by_name || 'Sales Staff',
          })),
        };
      });

      setHistoryList(generatedHistory);

      // 7. Today's Attendance status
      const todayStr = new Date().toISOString().split('T')[0];
      const { data: attData } = await supabase
        .from('attendances')
        .select('id, status, check_in_time')
        .eq('user_id', user.id)
        .eq('date', todayStr)
        .maybeSingle();

      if (attData) {
        const timeStr = new Date(attData.check_in_time).toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        });
        setTodayAttStatus(`Hadir (${timeStr})`);
      } else {
        setTodayAttStatus('Belum Absen');
      }
    } catch (err) {
      console.error('Error loading dashboard data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const progressPct =
    totalTarget > 0 ? Math.min(999, Math.round((totalOmset / totalTarget) * 100)) : 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadDashboardData();
            onRefreshPermissions?.();
          }}
          tintColor="#10b981"
        />
      }
    >
      {/* Welcome Banner */}
      <View style={styles.banner}>
        <View style={styles.bannerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerGreeting}>Halo, {user.full_name} 👋</Text>
            <Text style={styles.bannerRole}>
              Penempatan:{' '}
              <Text style={styles.roleHighlight}>
                {stores.length > 0
                  ? stores.map((s) => s.store_name).join(', ')
                  : 'Belum Ada Penempatan'}
              </Text>
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {/* Prominent Notification Bell on Dashboard */}
            {onOpenNotifications && (
              <TouchableOpacity
                style={[
                  styles.bannerNotifBtn,
                  unreadNotifCount > 0 && styles.bannerNotifBtnActive,
                ]}
                onPress={onOpenNotifications}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={unreadNotifCount > 0 ? 'notifications' : 'notifications-outline'}
                  size={16}
                  color={unreadNotifCount > 0 ? '#10b981' : '#cbd5e1'}
                />
                {unreadNotifCount > 0 && (
                  <View style={styles.bannerNotifBadge}>
                    <Text style={styles.bannerNotifBadgeText}>
                      {unreadNotifCount > 9 ? '9+' : unreadNotifCount}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            )}

            <View style={styles.roleBadge}>
              <Ionicons name="person" size={13} color="#10b981" />
              <Text style={styles.roleBadgeText}>{user.role.toUpperCase()}</Text>
            </View>
            {canAccessMenu(permissions, 'users') && (
              <View
                style={[
                  styles.roleBadge,
                  {
                    backgroundColor: 'rgba(139, 92, 246, 0.15)',
                    borderColor: 'rgba(139, 92, 246, 0.3)',
                    marginLeft: 6,
                  },
                ]}
              >
                <Ionicons name="shield-checkmark" size={12} color="#a78bfa" />
                <Text style={[styles.roleBadgeText, { color: '#a78bfa' }]}>RBAC: USER</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* KPI Konsolidasi Card (BULAN BERJALAN) */}
      <View style={styles.kpiCard}>
        <View style={styles.kpiHeaderRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.kpiPeriodBadge}>
              BULAN BERJALAN: {currentMonthName.toUpperCase()} {currentYear}
            </Text>
            <Text style={styles.kpiTitle}>
              PENCAPAIAN OMSET KONSOLIDASI ({stores.length} CABANG)
            </Text>
          </View>

          {progressPct >= 100 && (
            <View style={styles.achievedBadge}>
              <Ionicons name="trophy" size={12} color="#fbbf24" />
              <Text style={styles.achievedText}>TERCAPAI</Text>
            </View>
          )}
        </View>

        <Text style={styles.kpiValue}>{formatIDR(totalOmset)}</Text>

        <View style={styles.kpiSubRow}>
          <Text style={styles.kpiSubText}>Target Konsolidasi: {formatIDR(totalTarget)}</Text>
          <Text style={[styles.kpiPct, progressPct >= 100 && { color: '#34d399' }]}>
            {progressPct}%
          </Text>
        </View>

        {/* Progress Bar Konsolidasi */}
        <View style={styles.progressBarBg}>
          <View
            style={[
              styles.progressBarFill,
              {
                width: `${Math.min(100, progressPct)}%`,
                backgroundColor: progressPct >= 100 ? '#10b981' : '#3b82f6',
              },
            ]}
          />
        </View>

        {/* Button Akses Riwayat Bulan Sebelumnya */}
        <TouchableOpacity
          style={styles.historyTriggerBtn}
          onPress={() => {
            setSelectedHistoryMonth(null);
            setHistoryModalVisible(true);
          }}
        >
          <Ionicons name="calendar-outline" size={14} color="#6ee7b7" />
          <Text style={styles.historyTriggerText}>Lihat History Pencapaian Bulan Sebelumnya →</Text>
        </TouchableOpacity>

        <Text style={styles.kpiFootnote}>
          *Data konsolidasi terintegrasi langsung dari Laporan Konsolidasi & Rekapitulasi Omset (FR-17) Web Admin
        </Text>
      </View>

      {/* Metric Cards Grid */}
      <View style={styles.grid}>
        <View style={styles.metricCard}>
          <View style={[styles.metricIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.1)' }]}>
            <Ionicons name="storefront" size={20} color="#10b981" />
          </View>
          <Text style={styles.metricVal}>{stores.length}</Text>
          <Text style={styles.metricLbl}>Cabang Penempatan</Text>
        </View>

        <View style={styles.metricCard}>
          <View style={[styles.metricIconBox, { backgroundColor: 'rgba(59, 130, 246, 0.1)' }]}>
            <Ionicons name="finger-print" size={20} color="#3b82f6" />
          </View>
          <Text
            style={[
              styles.metricVal,
              { fontSize: 14, color: todayAttStatus?.includes('Hadir') ? '#34d399' : '#f59e0b' },
            ]}
          >
            {todayAttStatus || 'Memuat...'}
          </Text>
          <Text style={styles.metricLbl}>Presensi Hari Ini</Text>
        </View>
      </View>

      {/* Quick Action Shortcuts */}
      <Text style={styles.sectionTitle}>AKSES CEPAT MENU (RBAC)</Text>
      <View style={styles.actionGrid}>
        {/* Input Penjualan / Laporan Konsolidasi */}
        {canAccessMenu(permissions, 'reports') && (
          <TouchableOpacity style={styles.actionBtn} onPress={() => onNavigate('sales')}>
            <View style={[styles.actionIcon, { backgroundColor: '#0284c7' }]}>
              <Ionicons name="trending-up" size={20} color="#fff" />
            </View>
            <Text style={styles.actionBtnTitle}>Input Penjualan</Text>
            <Text style={styles.actionBtnDesc}>Manual & Excel</Text>
          </TouchableOpacity>
        )}

        {/* Absensi Multi-Toko */}
        {canAccessMenu(permissions, 'attendance') && (
          <TouchableOpacity style={styles.actionBtn} onPress={() => onNavigate('attendance')}>
            <View style={[styles.actionIcon, { backgroundColor: '#059669' }]}>
              <Ionicons name="finger-print" size={20} color="#fff" />
            </View>
            <Text style={styles.actionBtnTitle}>Absensi GPS</Text>
            <Text style={styles.actionBtnDesc}>Clock In & Geofence</Text>
          </TouchableOpacity>
        )}

        {/* Pengajuan Cuti & Izin */}
        {canAccessMenu(permissions, 'leave') && (
          <TouchableOpacity style={styles.actionBtn} onPress={() => onNavigate('leaves')}>
            <View style={[styles.actionIcon, { backgroundColor: '#f59e0b' }]}>
              <Ionicons name="calendar" size={20} color="#fff" />
            </View>
            <Text style={styles.actionBtnTitle}>Ajukan Cuti</Text>
            <Text style={styles.actionBtnDesc}>Cuti & Saldo Mandiri</Text>
          </TouchableOpacity>
        )}

        {/* Benefit & Reimbursement */}
        {canAccessMenu(permissions, 'benefits') && (
          <TouchableOpacity style={styles.actionBtn} onPress={() => onNavigate('benefits')}>
            <View style={[styles.actionIcon, { backgroundColor: '#10b981' }]}>
              <Ionicons name="wallet" size={20} color="#fff" />
            </View>
            <Text style={styles.actionBtnTitle}>Reimbursement</Text>
            <Text style={styles.actionBtnDesc}>Benefit & Klaim Biaya</Text>
          </TouchableOpacity>
        )}

        {/* Manajemen User (Dinamis sesuai RBAC Web Admin) */}
        {canAccessMenu(permissions, 'users') && (
          <TouchableOpacity style={styles.actionBtn} onPress={() => onNavigate('users')}>
            <View style={[styles.actionIcon, { backgroundColor: '#8b5cf6' }]}>
              <Ionicons name="people" size={20} color="#fff" />
            </View>
            <Text style={styles.actionBtnTitle}>Manajemen User</Text>
            <Text style={styles.actionBtnDesc}>Kelola Akun & Cuti</Text>
          </TouchableOpacity>
        )}

        {/* Master Toko & Cabang (Dinamis sesuai RBAC Web Admin) */}
        {canAccessMenu(permissions, 'stores') && (
          <TouchableOpacity style={styles.actionBtn} onPress={() => onNavigate('stores')}>
            <View style={[styles.actionIcon, { backgroundColor: '#0d9488' }]}>
              <Ionicons name="storefront" size={20} color="#fff" />
            </View>
            <Text style={styles.actionBtnTitle}>Master Toko</Text>
            <Text style={styles.actionBtnDesc}>Cabang & Radius GPS</Text>
          </TouchableOpacity>
        )}

        {/* Pengaturan Sistem (Dinamis sesuai RBAC Web Admin) */}
        {canAccessMenu(permissions, 'settings') && (
          <TouchableOpacity style={styles.actionBtn} onPress={() => onNavigate('settings')}>
            <View style={[styles.actionIcon, { backgroundColor: '#d97706' }]}>
              <Ionicons name="settings" size={20} color="#fff" />
            </View>
            <Text style={styles.actionBtnTitle}>Pengaturan Sistem</Text>
            <Text style={styles.actionBtnDesc}>Koneksi & Host API</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => {
            setSelectedHistoryMonth(null);
            setHistoryModalVisible(true);
          }}
        >
          <View style={[styles.actionIcon, { backgroundColor: '#6366f1' }]}>
            <Ionicons name="time" size={20} color="#fff" />
          </View>
          <Text style={styles.actionBtnTitle}>History Omset</Text>
          <Text style={styles.actionBtnDesc}>Rekap Bulanan</Text>
        </TouchableOpacity>
      </View>

      {/* Store Branch Target List (BULAN BERJALAN) */}
      <View style={styles.storeSectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>
            PENCAPAIAN PER CABANG PENEMPATAN ({stores.length} CABANG)
          </Text>
          <Text style={styles.sectionSubTitle}>
            Periode Bulan Berjalan: {currentMonthName} {currentYear}
          </Text>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color="#10b981" style={{ marginVertical: 20 }} />
      ) : stores.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="alert-circle-outline" size={32} color="#f59e0b" />
          <Text style={styles.emptyTitle}>Belum Ada Penempatan Cabang Aktif</Text>
          <Text style={styles.emptyDesc}>
            Akun Anda ({user.full_name}) belum ditugaskan ke cabang toko mana pun. Silakan hubungi
            Administrator melalui Web Admin untuk mengatur penempatan toko cabang Anda.
          </Text>
        </View>
      ) : (
        stores.map((st) => {
          const storeTarget = st.current_target || 0;
          const storeOmset = st.current_omset || 0;
          const storePct =
            storeTarget > 0 ? Math.round((storeOmset / storeTarget) * 100) : 0;

          return (
            <View key={st.id} style={styles.storeCard}>
              <View style={styles.storeHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.storeName}>{st.store_name}</Text>
                  <Text style={styles.storeCode}>{st.store_code}</Text>
                </View>
                <View style={styles.radiusPill}>
                  <Ionicons name="locate" size={12} color="#10b981" />
                  <Text style={styles.radiusPillText}>{st.radius_meters || 100}m radius</Text>
                </View>
              </View>

              {/* Performa Omset Toko Cabang Ini */}
              <View style={styles.storeTargetContainer}>
                <View style={styles.storeTargetRow}>
                  <Text style={styles.storeTargetLbl}>Realisasi ({currentMonthName}):</Text>
                  <Text style={styles.storeOmsetVal}>{formatIDR(storeOmset)}</Text>
                </View>

                <View style={styles.storeTargetRow}>
                  <Text style={styles.storeTargetLbl}>Target Cabang:</Text>
                  <Text style={styles.storeTargetVal}>{formatIDR(storeTarget)}</Text>
                </View>

                <View style={styles.storeTargetRow}>
                  <Text style={styles.storeTargetLbl}>Capaian Bulan Ini:</Text>
                  <Text
                    style={[
                      styles.storePctVal,
                      { color: storePct >= 100 ? '#34d399' : '#38bdf8' },
                    ]}
                  >
                    {storePct}% {storePct >= 100 ? '🎉 (Tercapai)' : ''}
                  </Text>
                </View>

                {/* Mini Progress Bar Per Store */}
                <View style={styles.storeProgressBg}>
                  <View
                    style={[
                      styles.storeProgressFill,
                      {
                        width: `${Math.min(100, storePct)}%`,
                        backgroundColor: storePct >= 100 ? '#10b981' : '#0284c7',
                      },
                    ]}
                  />
                </View>
              </View>

              {st.address && <Text style={styles.storeAddress}>📍 {st.address}</Text>}

              {st.latitude && st.longitude && (
                <View style={styles.coordRow}>
                  <Ionicons name="pin-outline" size={12} color="#94a3b8" />
                  <Text style={styles.coordText}>
                    GPS: {Number(st.latitude).toFixed(5)}, {Number(st.longitude).toFixed(5)}
                  </Text>
                </View>
              )}
            </View>
          );
        })
      )}

      {/* MODAL HISTORY PENCAPAIAN BULANAN & DETAIL BULAN */}
      <Modal
        visible={historyModalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={() => {
          if (selectedHistoryMonth) {
            setSelectedHistoryMonth(null);
          } else {
            setHistoryModalVisible(false);
          }
        }}
      >
        <View style={styles.modalContainer}>
          {/* Modal Header */}
          <View style={styles.modalHeader}>
            <TouchableOpacity
              style={styles.modalBackBtn}
              onPress={() => {
                if (selectedHistoryMonth) {
                  setSelectedHistoryMonth(null);
                } else {
                  setHistoryModalVisible(false);
                }
              }}
            >
              <Ionicons
                name={selectedHistoryMonth ? 'arrow-back' : 'close'}
                size={22}
                color="#fff"
              />
            </TouchableOpacity>

            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.modalHeaderTitle}>
                {selectedHistoryMonth
                  ? `Detail: ${selectedHistoryMonth.monthLabel}`
                  : 'History Pencapaian Bulanan'}
              </Text>
              <Text style={styles.modalHeaderSub}>
                {selectedHistoryMonth
                  ? 'Rincian Per Cabang & Transaksi Harian'
                  : 'Pilih bulan untuk melihat rincian detail'}
              </Text>
            </View>
          </View>

          {/* Modal Body */}
          <ScrollView contentContainerStyle={styles.modalScroll}>
            {!selectedHistoryMonth ? (
              // DAFTAR BULAN BULANAN (History List)
              <View>
                <Text style={styles.historyListTitle}>
                  RIWAYAT BULANAN ({historyList.length} PERIODE)
                </Text>

                {historyList.map((m) => (
                  <TouchableOpacity
                    key={`${m.year}-${m.month}`}
                    style={[
                      styles.historyMonthCard,
                      m.isCurrentMonth && styles.historyMonthCardCurrent,
                    ]}
                    onPress={() => setSelectedHistoryMonth(m)}
                  >
                    <View style={styles.historyMonthHeader}>
                      <View>
                        <Text style={styles.historyMonthName}>{m.monthLabel}</Text>
                        <Text style={styles.historyMonthStatus}>
                          {m.isCurrentMonth ? '🟢 Bulan Berjalan' : '📁 Arsip Bulan Sebelumnya'}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.pctBadge,
                          {
                            backgroundColor:
                              m.achievementPct >= 100
                                ? 'rgba(16, 185, 129, 0.2)'
                                : 'rgba(56, 189, 248, 0.2)',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.pctBadgeText,
                            { color: m.achievementPct >= 100 ? '#34d399' : '#38bdf8' },
                          ]}
                        >
                          {m.achievementPct}% Capaian
                        </Text>
                      </View>
                    </View>

                    {/* Nominal Row */}
                    <View style={styles.historyMonthValues}>
                      <View>
                        <Text style={styles.histValLbl}>Total Realisasi Omset</Text>
                        <Text style={styles.histValOmset}>{formatIDR(m.totalOmset)}</Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.histValLbl}>Target Konsolidasi</Text>
                        <Text style={styles.histValTarget}>{formatIDR(m.totalTarget)}</Text>
                      </View>
                    </View>

                    {/* Progress Bar */}
                    <View style={styles.histProgressBg}>
                      <View
                        style={[
                          styles.histProgressFill,
                          {
                            width: `${Math.min(100, m.achievementPct)}%`,
                            backgroundColor: m.achievementPct >= 100 ? '#10b981' : '#3b82f6',
                          },
                        ]}
                      />
                    </View>

                    <View style={styles.clickDetailRow}>
                      <Text style={styles.clickDetailText}>
                        Ketuk untuk melihat detail breakdown cabang & transaksi
                      </Text>
                      <Ionicons name="chevron-forward" size={14} color="#10b981" />
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              // DETAIL BULAN YANG DIPILIH
              <View>
                {/* Ringkasan Konsolidasi Bulan Ini */}
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiPeriodBadge}>REKAPITULASI OMSET KONSOLIDASI</Text>
                  <Text style={styles.kpiTitle}>
                    PERIODE {selectedHistoryMonth.monthLabel.toUpperCase()}
                  </Text>
                  <Text style={styles.kpiValue}>
                    {formatIDR(selectedHistoryMonth.totalOmset)}
                  </Text>
                  <View style={styles.kpiSubRow}>
                    <Text style={styles.kpiSubText}>
                      Target: {formatIDR(selectedHistoryMonth.totalTarget)}
                    </Text>
                    <Text style={styles.kpiPct}>{selectedHistoryMonth.achievementPct}%</Text>
                  </View>
                  <View style={styles.progressBarBg}>
                    <View
                      style={[
                        styles.progressBarFill,
                        {
                          width: `${Math.min(100, selectedHistoryMonth.achievementPct)}%`,
                          backgroundColor:
                            selectedHistoryMonth.achievementPct >= 100 ? '#10b981' : '#3b82f6',
                        },
                      ]}
                    />
                  </View>
                </View>

                {/* Breakdown Per Cabang Penempatan Pada Bulan Tersebut */}
                <Text style={styles.sectionTitle}>
                  PENCAPAIAN PER CABANG ({selectedHistoryMonth.storeBreakdowns.length} CABANG)
                </Text>

                {selectedHistoryMonth.storeBreakdowns.map((sb) => (
                  <View key={sb.store_id} style={styles.storeCard}>
                    <View style={styles.storeHeader}>
                      <View>
                        <Text style={styles.storeName}>{sb.store_name}</Text>
                        <Text style={styles.storeCode}>{sb.store_code}</Text>
                      </View>
                      <View style={styles.radiusPill}>
                        <Ionicons name="locate" size={12} color="#10b981" />
                        <Text style={styles.radiusPillText}>{sb.radius_meters}m</Text>
                      </View>
                    </View>

                    <View style={styles.storeTargetContainer}>
                      <View style={styles.storeTargetRow}>
                        <Text style={styles.storeTargetLbl}>Realisasi Omset:</Text>
                        <Text style={styles.storeOmsetVal}>{formatIDR(sb.omset)}</Text>
                      </View>
                      <View style={styles.storeTargetRow}>
                        <Text style={styles.storeTargetLbl}>Target Toko:</Text>
                        <Text style={styles.storeTargetVal}>{formatIDR(sb.target)}</Text>
                      </View>
                      <View style={styles.storeTargetRow}>
                        <Text style={styles.storeTargetLbl}>Persentase Capaian:</Text>
                        <Text
                          style={[
                            styles.storePctVal,
                            { color: sb.pct >= 100 ? '#34d399' : '#38bdf8' },
                          ]}
                        >
                          {sb.pct}% {sb.pct >= 100 ? '🎉 (Tercapai)' : ''}
                        </Text>
                      </View>

                      <View style={styles.storeProgressBg}>
                        <View
                          style={[
                            styles.storeProgressFill,
                            {
                              width: `${Math.min(100, sb.pct)}%`,
                              backgroundColor: sb.pct >= 100 ? '#10b981' : '#0284c7',
                            },
                          ]}
                        />
                      </View>
                    </View>
                  </View>
                ))}

                {/* Transaksi Harian Cabang pada Bulan Tersebut */}
                <Text style={[styles.sectionTitle, { marginTop: 16 }]}>
                  TRANSAKSI HARIAN ({selectedHistoryMonth.transactions.length} TRANSAKSI)
                </Text>

                {selectedHistoryMonth.transactions.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyDesc}>
                      Tidak ada catatan transaksi harian pada periode{' '}
                      {selectedHistoryMonth.monthLabel}.
                    </Text>
                  </View>
                ) : (
                  selectedHistoryMonth.transactions.map((tx) => (
                    <View key={tx.id} style={styles.txCard}>
                      <View style={styles.txTop}>
                        <Text style={styles.txDate}>📅 {tx.transaction_date}</Text>
                        <Text style={styles.txOmset}>{formatIDR(tx.total_omset)}</Text>
                      </View>
                      <Text style={styles.txStore}>Toko: {tx.store_name}</Text>
                      <Text style={styles.txUser}>Penginput: {tx.updated_by_name}</Text>
                    </View>
                  ))
                )}

                <TouchableOpacity
                  style={styles.backToListBtn}
                  onPress={() => setSelectedHistoryMonth(null)}
                >
                  <Ionicons name="arrow-back" size={16} color="#fff" />
                  <Text style={styles.backToListText}>KEMBALI KE DAFTAR BULAN</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 30 },
  banner: {
    backgroundColor: '#0f172a',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 16,
  },
  bannerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bannerGreeting: { fontSize: 16, fontWeight: '700', color: '#fff' },
  bannerRole: { fontSize: 11, color: '#94a3b8', marginTop: 4 },
  roleHighlight: { color: '#10b981', fontWeight: 'bold' },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  roleBadgeText: { fontSize: 10, fontWeight: '700', color: '#10b981' },
  kpiCard: {
    backgroundColor: 'rgba(5, 150, 105, 0.15)',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    marginBottom: 16,
  },
  kpiPeriodBadge: {
    fontSize: 9,
    fontWeight: '800',
    color: '#34d399',
    letterSpacing: 0.8,
    marginBottom: 3,
  },
  kpiHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  kpiTitle: { fontSize: 11, fontWeight: '800', color: '#6ee7b7', letterSpacing: 0.8 },
  achievedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(251, 191, 36, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  achievedText: { fontSize: 9, fontWeight: '800', color: '#fbbf24' },
  kpiValue: { fontSize: 26, fontWeight: '800', color: '#fff', marginVertical: 6 },
  kpiSubRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kpiSubText: { fontSize: 11, color: '#a7f3d0' },
  kpiPct: { fontSize: 13, fontWeight: '800', color: '#38bdf8' },
  progressBarBg: {
    height: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 10,
  },
  progressBarFill: { height: '100%', borderRadius: 4 },
  kpiFootnote: { fontSize: 9, color: '#6ee7b7', fontStyle: 'italic', marginTop: 8 },
  historyTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderRadius: 8,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  historyTriggerText: { fontSize: 11, color: '#6ee7b7', fontWeight: '600' },
  grid: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  metricCard: {
    flex: 1,
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  metricIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  metricVal: { fontSize: 18, fontWeight: '800', color: '#fff' },
  metricLbl: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 1,
    marginBottom: 4,
  },
  sectionSubTitle: {
    fontSize: 10,
    color: '#10b981',
    fontWeight: '600',
    marginBottom: 10,
  },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  actionBtn: {
    flexBasis: '30%',
    flexGrow: 1,
    minWidth: 95,
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    alignItems: 'center',
  },
  actionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionBtnTitle: { fontSize: 11, fontWeight: '700', color: '#fff', textAlign: 'center' },
  actionBtnDesc: { fontSize: 9, color: '#64748b', marginTop: 2, textAlign: 'center' },
  storeSectionHeader: { marginBottom: 10 },
  storeCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 12,
  },
  storeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  storeName: { fontSize: 15, fontWeight: '700', color: '#fff' },
  storeCode: { fontSize: 11, color: '#64748b', fontFamily: 'monospace', marginTop: 2 },
  radiusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  radiusPillText: { fontSize: 10, fontWeight: '700', color: '#10b981' },
  storeTargetContainer: {
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#334155',
    marginVertical: 6,
  },
  storeTargetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 2,
  },
  storeTargetLbl: { fontSize: 11, color: '#94a3b8' },
  storeTargetVal: { fontSize: 12, fontWeight: '700', color: '#cbd5e1' },
  storeOmsetVal: { fontSize: 13, fontWeight: '800', color: '#fff' },
  storePctVal: { fontSize: 12, fontWeight: '800' },
  storeProgressBg: {
    height: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 8,
  },
  storeProgressFill: { height: '100%', borderRadius: 3 },
  storeAddress: { fontSize: 11, color: '#94a3b8', marginTop: 8 },
  coordRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  coordText: { fontSize: 10, color: '#64748b', fontFamily: 'monospace' },
  emptyCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1e293b',
    marginTop: 8,
  },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#fff', marginTop: 10 },
  emptyDesc: { fontSize: 11, color: '#94a3b8', textAlign: 'center', marginTop: 6, lineHeight: 16 },

  // Modal History Styles
  modalContainer: { flex: 1, backgroundColor: '#020617' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  modalBackBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#1e293b',
  },
  modalHeaderTitle: { fontSize: 15, fontWeight: '700', color: '#fff' },
  modalHeaderSub: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  modalScroll: { padding: 16, paddingBottom: 40 },
  historyListTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 1,
    marginBottom: 12,
  },
  historyMonthCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 12,
  },
  historyMonthCardCurrent: {
    borderColor: 'rgba(16, 185, 129, 0.4)',
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
  },
  historyMonthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  historyMonthName: { fontSize: 16, fontWeight: '700', color: '#fff' },
  historyMonthStatus: { fontSize: 10, color: '#94a3b8', marginTop: 2 },
  pctBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  pctBadgeText: { fontSize: 11, fontWeight: '800' },
  historyMonthValues: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  histValLbl: { fontSize: 10, color: '#64748b' },
  histValOmset: { fontSize: 14, fontWeight: '800', color: '#fff', marginTop: 2 },
  histValTarget: { fontSize: 13, fontWeight: '700', color: '#cbd5e1', marginTop: 2 },
  histProgressBg: {
    height: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 10,
  },
  histProgressFill: { height: '100%', borderRadius: 3 },
  clickDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  clickDetailText: { fontSize: 10, color: '#10b981', fontWeight: '600' },
  txCard: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 8,
  },
  txTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  txDate: { fontSize: 12, color: '#cbd5e1', fontWeight: '600' },
  txOmset: { fontSize: 13, fontWeight: '800', color: '#34d399' },
  txStore: { fontSize: 11, color: '#94a3b8', marginTop: 4 },
  txUser: { fontSize: 10, color: '#64748b', marginTop: 2 },
  backToListBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 20,
  },
  backToListText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  bannerNotifBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginRight: 8,
  },
  bannerNotifBtnActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  bannerNotifBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#ef4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
    borderWidth: 1,
    borderColor: '#0f172a',
  },
  bannerNotifBadgeText: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '800',
  },
});
