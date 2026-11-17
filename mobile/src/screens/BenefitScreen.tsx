import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Alert,
  RefreshControl,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../services/supabase';
import { UserProfile, BenefitType, ReimbursementClaim } from '../types';
import { 
  fetchEligibleBenefitTypes, 
  fetchUserReimbursements, 
  fetchInboxReimbursements, 
  submitReimbursementClaim, 
  approveReimbursement, 
  rejectReimbursement, 
  deleteReimbursement 
} from '../services/benefit';

interface BenefitScreenProps {
  user: UserProfile;
  onNavigateHome?: () => void;
}

export const BenefitScreen: React.FC<BenefitScreenProps> = ({ user, onNavigateHome }) => {
  const isApprover = user.role === 'admin' || user.role === 'team_leader';

  const [subTab, setSubTab] = useState<'my_claims' | 'inbox' | 'catalog'>('my_claims');
  const [eligibleBenefits, setEligibleBenefits] = useState<BenefitType[]>([]);
  const [myClaims, setMyClaims] = useState<ReimbursementClaim[]>([]);
  const [inboxClaims, setInboxClaims] = useState<ReimbursementClaim[]>([]);
  const [teamMemberIds, setTeamMemberIds] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Form State
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedBenefit, setSelectedBenefit] = useState<BenefitType | null>(null);
  const [amountStr, setAmountStr] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Reject Modal State
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [rejectingClaim, setRejectingClaim] = useState<ReimbursementClaim | null>(null);
  const [rejectionNotes, setRejectionNotes] = useState('');
  const [processingAction, setProcessingAction] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      // 1. Load eligible benefit types
      const bTypes = await fetchEligibleBenefitTypes(user.role);
      setEligibleBenefits(bTypes);
      if (bTypes.length > 0 && !selectedBenefit) {
        setSelectedBenefit(bTypes[0]);
      }

      // 2. Load my personal claims
      const my = await fetchUserReimbursements(user.id);
      setMyClaims(my);

      // 3. If approver, load team members and inbox claims
      if (isApprover) {
        let members: string[] = [];
        if (user.role === 'team_leader') {
          const { data: teamsData } = await supabase
            .from('teams')
            .select('id, team_members(user_id)')
            .eq('leader_id', user.id)
            .eq('is_active', true);

          (teamsData || []).forEach((t: any) => {
            (t.team_members || []).forEach((m: any) => {
              if (m.user_id) members.push(m.user_id);
            });
          });
          setTeamMemberIds(members);
        }

        const inbox = await fetchInboxReimbursements(user.id, members, user.role === 'admin');
        setInboxClaims(inbox);
      }
    } catch (err) {
      console.warn('Error loading benefit screen data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user.id, user.role, isApprover]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const formatIDR = (val: number) => {
    return 'Rp ' + (val || 0).toLocaleString('id-ID');
  };

  const handleSubmitClaim = async () => {
    if (!selectedBenefit) {
      Alert.alert('Perhatian', 'Pilih jenis benefit terlebih dahulu.');
      return;
    }
    const cleanAmount = parseInt(amountStr.replace(/[^0-9]/g, ''), 10);
    if (!cleanAmount || cleanAmount <= 0) {
      Alert.alert('Perhatian', 'Masukkan nominal reimbursement yang valid.');
      return;
    }
    if (!description.trim()) {
      Alert.alert('Perhatian', 'Masukkan keterangan pengeluaran reimbursement.');
      return;
    }

    if (selectedBenefit.min_tenure_years && selectedBenefit.min_tenure_years > 0) {
      const joinStr = user.joined_at || user.created_at;
      if (joinStr) {
        const joinDate = new Date(joinStr);
        const now = new Date();
        const diffMs = now.getTime() - joinDate.getTime();
        const tenureYears = diffMs / (1000 * 60 * 60 * 24 * 365.25);
        if (tenureYears < selectedBenefit.min_tenure_years) {
          const years = Math.floor(tenureYears);
          const months = Math.floor((tenureYears - years) * 12);
          Alert.alert(
            'Masa Kerja Belum Memenuhi Syarat',
            `Pengajuan ${selectedBenefit.name} memerlukan masa kerja minimal ${selectedBenefit.min_tenure_years} tahun. Masa kerja Anda saat ini baru ${years} tahun ${months} bulan.`
          );
          return;
        }
      }
    }

    // Validasi pembatasan kuota dinamis & siklus kelipatan masa kerja
    const maxClaims = selectedBenefit.max_claims_per_user ?? (selectedBenefit.period_type === 'once' ? 1 : 0);
    const isRecurring = !!selectedBenefit.is_recurring_tenure;
    const minTenure = selectedBenefit.min_tenure_years || 0;

    if (maxClaims > 0 || isRecurring || selectedBenefit.period_type === 'once' || selectedBenefit.code === 'UMR-01') {
      const { data: existingClaims } = await supabase
        .from('reimbursements')
        .select('id, status, claim_date')
        .eq('user_id', user.id)
        .eq('benefit_type_id', selectedBenefit.id)
        .neq('status', 'rejected');

      const claimCount = existingClaims ? existingClaims.length : 0;

      let allowedQuota = maxClaims > 0 ? maxClaims : 1;
      let nextCycleTenureYears = minTenure;

      if (isRecurring && minTenure > 0) {
        let tenureYears = 0;
        const rawJoin = user.joined_at || (user as any).created_at;
        if (rawJoin) {
          const joinTime = new Date(rawJoin).getTime();
          tenureYears = Math.max(0, (Date.now() - joinTime) / (1000 * 60 * 60 * 24 * 365.25));
        }
        const cyclesEarned = Math.floor(tenureYears / minTenure);
        allowedQuota = maxClaims > 0 ? Math.min(cyclesEarned, maxClaims) : cyclesEarned;
        nextCycleTenureYears = (claimCount + 1) * minTenure;
      }

      if (claimCount >= allowedQuota) {
        if (isRecurring && minTenure > 0) {
          Alert.alert(
            'Batas Siklus Tercapai',
            `Benefit "${selectedBenefit.name}" memiliki siklus perulangan setiap kelipatan ${minTenure} tahun. Anda telah mengajukan ${claimCount} kali. Kuota berikutnya terbuka setelah masa kerja mencapai ${nextCycleTenureYears} tahun.`
          );
        } else {
          Alert.alert(
            'Batas Kuota Tercapai',
            `Benefit "${selectedBenefit.name}" dibatasi maksimal ${allowedQuota} kali per karyawan. Anda sudah mengajukan ${claimCount} kali (Status: Tercatat aktif / disetujui).`
          );
        }
        return;
      }
    }

    try {
      setSubmitting(true);
      const res = await submitReimbursementClaim({
        userId: user.id,
        userRole: user.role,
        userName: user.full_name,
        benefitTypeId: selectedBenefit.id,
        benefitName: selectedBenefit.name,
        claimDate: new Date().toISOString().split('T')[0],
        amount: cleanAmount,
        description: description.trim(),
      });

      if (res.success) {
        Alert.alert('Berhasil', res.message);
        setModalVisible(false);
        setAmountStr('');
        setDescription('');
        loadData();
      } else {
        Alert.alert('Gagal Mengajukan', res.message);
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = (item: ReimbursementClaim) => {
    Alert.alert(
      'Konfirmasi Persetujuan',
      `Setujui pengajuan reimbursement ${item.user_name} sebesar ${formatIDR(item.amount)} (${item.benefit_type_name})?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Setujui',
          onPress: async () => {
            setProcessingAction(true);
            const ok = await approveReimbursement({
              claimId: item.id,
              requesterId: item.user_id,
              approverId: user.id,
              approverName: user.full_name,
              benefitName: item.benefit_type_name || 'Benefit',
              amount: item.amount,
            });
            setProcessingAction(false);
            if (ok) {
              Alert.alert('Sukses', `Klaim reimbursement ${item.user_name} berhasil disetujui.`);
              loadData();
            } else {
              Alert.alert('Error', 'Gagal menyetujui klaim.');
            }
          },
        },
      ]
    );
  };

  const handleConfirmReject = async () => {
    if (!rejectingClaim) return;
    try {
      setProcessingAction(true);
      const note = rejectionNotes.trim() || 'Kwitansi/nota tidak memenuhi persyaratan klaim.';
      const ok = await rejectReimbursement({
        claimId: rejectingClaim.id,
        requesterId: rejectingClaim.user_id,
        approverId: user.id,
        approverName: user.full_name,
        amount: rejectingClaim.amount,
        reason: note,
      });
      setProcessingAction(false);
      if (ok) {
        Alert.alert('Sukses', `Pengajuan reimbursement ${rejectingClaim.user_name} telah ditolak.`);
        setRejectModalVisible(false);
        setRejectingClaim(null);
        setRejectionNotes('');
        loadData();
      } else {
        Alert.alert('Error', 'Gagal memproses penolakan klaim.');
      }
    } catch (err: any) {
      setProcessingAction(false);
      Alert.alert('Error', err.message || 'Gagal menolak klaim.');
    }
  };

  const handleDelete = (item: ReimbursementClaim) => {
    Alert.alert(
      'Batalkan Pengajuan',
      'Apakah Anda yakin ingin membatalkan pengajuan reimbursement ini?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            const ok = await deleteReimbursement(item.id);
            if (ok) {
              Alert.alert('Sukses', 'Pengajuan reimbursement berhasil dibatalkan.');
              loadData();
            } else {
              Alert.alert('Error', 'Gagal membatalkan pengajuan.');
            }
          },
        },
      ]
    );
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return (
          <View style={[styles.badge, { backgroundColor: 'rgba(16, 185, 129, 0.15)', borderColor: 'rgba(16, 185, 129, 0.3)' }]}>
            <Ionicons name="checkmark-circle" size={12} color="#10b981" />
            <Text style={[styles.badgeText, { color: '#10b981' }]}>Disetujui</Text>
          </View>
        );
      case 'rejected':
        return (
          <View style={[styles.badge, { backgroundColor: 'rgba(239, 68, 68, 0.15)', borderColor: 'rgba(239, 68, 68, 0.3)' }]}>
            <Ionicons name="close-circle" size={12} color="#f87171" />
            <Text style={[styles.badgeText, { color: '#f87171' }]}>Ditolak</Text>
          </View>
        );
      default:
        return (
          <View style={[styles.badge, { backgroundColor: 'rgba(245, 158, 11, 0.15)', borderColor: 'rgba(245, 158, 11, 0.3)' }]}>
            <Ionicons name="time" size={12} color="#fbbf24" />
            <Text style={[styles.badgeText, { color: '#fbbf24' }]}>Menunggu</Text>
          </View>
        );
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Bar with Back and Action */}
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {onNavigateHome && (
            <TouchableOpacity onPress={onNavigateHome} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={18} color="#fff" />
            </TouchableOpacity>
          )}
          <View>
            <Text style={styles.headerTitle}>BENEFIT & REIMBURSEMENT</Text>
            <Text style={styles.headerSub}>Program Tunjangan & Penggantian Biaya</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => {
            if (eligibleBenefits.length === 0) {
              Alert.alert('Perhatian', 'Belum ada jenis benefit yang dialokasikan untuk role Anda.');
              return;
            }
            setSelectedBenefit(eligibleBenefits[0]);
            setModalVisible(true);
          }}
        >
          <Ionicons name="add" size={16} color="#fff" />
          <Text style={styles.addBtnText}>Ajukan Klaim</Text>
        </TouchableOpacity>
      </View>

      {/* Segmented Sub Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, subTab === 'my_claims' && styles.tabItemActive]}
          onPress={() => setSubTab('my_claims')}
        >
          <Text style={[styles.tabText, subTab === 'my_claims' && styles.tabTextActive]}>
            Klaim Saya ({myClaims.length})
          </Text>
        </TouchableOpacity>

        {isApprover && (
          <TouchableOpacity
            style={[styles.tabItem, subTab === 'inbox' && styles.tabItemActive]}
            onPress={() => setSubTab('inbox')}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={[styles.tabText, subTab === 'inbox' && styles.tabTextActive]}>
                Persetujuan Masuk
              </Text>
              {inboxClaims.filter((c) => c.status === 'pending').length > 0 && (
                <View style={styles.inboxDot}>
                  <Text style={styles.inboxDotText}>
                    {inboxClaims.filter((c) => c.status === 'pending').length}
                  </Text>
                </View>
              )}
            </View>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.tabItem, subTab === 'catalog' && styles.tabItemActive]}
          onPress={() => setSubTab('catalog')}
        >
          <Text style={[styles.tabText, subTab === 'catalog' && styles.tabTextActive]}>
            Plafon ({eligibleBenefits.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Main Content Area */}
      <ScrollView
        style={styles.contentScroll}
        contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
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
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#10b981" />
            <Text style={styles.centerText}>Memuat data benefit...</Text>
          </View>
        ) : subTab === 'my_claims' ? (
          /* TAB 1: KLAIM SAYA */
          <View>
            {myClaims.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="receipt-outline" size={44} color="#475569" />
                <Text style={styles.emptyTitle}>Belum Ada Pengajuan Klaim</Text>
                <Text style={styles.emptySub}>
                  Tekan tombol "Ajukan Klaim" di atas untuk mengajukan reimbursement biaya medis, transport, atau pulsa.
                </Text>
              </View>
            ) : (
              myClaims.map((item) => (
                <View key={item.id} style={styles.claimCard}>
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.benefitCode}>{item.benefit_type_code}</Text>
                      <Text style={styles.benefitName}>{item.benefit_type_name}</Text>
                    </View>
                    {getStatusBadge(item.status)}
                  </View>

                  <Text style={styles.claimAmount}>{formatIDR(item.amount)}</Text>
                  <Text style={styles.claimDate}>Tanggal: {item.claim_date}</Text>
                  <Text style={styles.claimDesc}>"{item.description}"</Text>

                  {item.rejection_reason && (
                    <View style={styles.rejectNoteBox}>
                      <Text style={styles.rejectNoteText}>Alasan Penolakan: {item.rejection_reason}</Text>
                    </View>
                  )}

                  <View style={styles.cardFooter}>
                    <Text style={styles.footerInfo}>
                      {item.status === 'approved'
                        ? `Disetujui oleh: ${item.approved_by_name || 'Approver'}`
                        : item.status === 'rejected'
                        ? `Ditolak oleh: ${item.approved_by_name || 'Approver'}`
                        : `Menunggu: ${item.designated_approver_name || 'Team Leader / Admin'}`}
                    </Text>

                    {item.status === 'pending' && (
                      <TouchableOpacity
                        onPress={() => handleDelete(item)}
                        style={styles.cancelBtn}
                      >
                        <Ionicons name="trash-outline" size={14} color="#f87171" />
                        <Text style={styles.cancelBtnText}>Batal</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>
        ) : subTab === 'inbox' ? (
          /* TAB 2: INBOX EVALUASI APPROVER */
          <View>
            {inboxClaims.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="checkmark-done-circle-outline" size={44} color="#475569" />
                <Text style={styles.emptyTitle}>Kotak Persetujuan Kosong</Text>
                <Text style={styles.emptySub}>
                  Tidak ada pengajuan reimbursement pending dari anggota tim yang membutuhkan tindakan Anda.
                </Text>
              </View>
            ) : (
              inboxClaims.map((item) => (
                <View key={item.id} style={styles.claimCard}>
                  <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.employeeName}>{item.user_name}</Text>
                      <Text style={styles.benefitName}>{item.benefit_type_name}</Text>
                    </View>
                    {getStatusBadge(item.status)}
                  </View>

                  <Text style={styles.claimAmount}>{formatIDR(item.amount)}</Text>
                  <Text style={styles.claimDate}>Pengajuan: {item.claim_date}</Text>
                  <Text style={styles.claimDesc}>"{item.description}"</Text>

                  {item.status === 'pending' ? (
                    <View style={styles.actionRow}>
                      <TouchableOpacity
                        style={styles.approveBtn}
                        onPress={() => handleApprove(item)}
                        disabled={processingAction}
                      >
                        <Ionicons name="checkmark" size={16} color="#fff" />
                        <Text style={styles.actionBtnText}>Setujui</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.rejectBtn}
                        onPress={() => {
                          setRejectingClaim(item);
                          setRejectionNotes('');
                          setRejectModalVisible(true);
                        }}
                        disabled={processingAction}
                      >
                        <Ionicons name="close" size={16} color="#fff" />
                        <Text style={styles.actionBtnText}>Tolak</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View style={styles.processedBadge}>
                      <Ionicons
                        name={item.status === 'approved' ? 'checkmark-circle' : 'close-circle'}
                        size={14}
                        color={item.status === 'approved' ? '#34d399' : '#f87171'}
                      />
                      <Text
                        style={[
                          styles.processedText,
                          { color: item.status === 'approved' ? '#34d399' : '#f87171' },
                        ]}
                      >
                        {item.status === 'approved' ? 'TELAH DISETUJUI' : 'TELAH DITOLAK'}
                        {item.approved_by_name ? ` oleh ${item.approved_by_name}` : ''}
                        {item.approved_at ? ` (${new Date(item.approved_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })})` : ''}
                      </Text>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>
        ) : (
          /* TAB 3: KATALOG PLAFON */
          <View>
            {eligibleBenefits.map((item) => (
              <View key={item.id} style={styles.catalogCard}>
                <View style={styles.catalogTop}>
                  <Text style={styles.catalogCode}>{item.code}</Text>
                  <Text style={styles.catalogPeriod}>
                    {item.period_type === 'once'
                      ? item.is_recurring_tenure
                        ? `Siklus ${item.min_tenure_years || 7} Thn`
                        : `Maks ${item.max_claims_per_user || 1}x`
                      : item.period_type === 'yearly'
                      ? 'Per Tahun'
                      : item.period_type === 'per_claim'
                      ? 'Per Kasus'
                      : 'Per Bulan'}
                  </Text>
                </View>
                <Text style={styles.catalogName}>{item.name}</Text>
                <Text style={styles.catalogPlafon}>{formatIDR(item.max_amount)}</Text>
                {item.description && (
                  <Text style={styles.catalogDesc}>{item.description}</Text>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Modal Ajukan Reimbursement */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Form Pengajuan Reimbursement</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ padding: 16 }}>
              {/* Hierarchy Notice */}
              <View style={styles.hierarchyBanner}>
                <Ionicons name="shield-checkmark" size={16} color="#10b981" />
                <Text style={styles.hierarchyText}>
                  {user.role === 'sales'
                    ? 'Klaim Anda akan diteruskan ke Team Leader untuk disetujui.'
                    : 'Klaim Anda akan diteruskan ke Administrator.'}
                </Text>
              </View>

              {/* Benefit Selection */}
              <Text style={styles.inputLabel}>PILIH PROGRAM BENEFIT:</Text>
              <View style={styles.benefitChips}>
                {eligibleBenefits.map((b) => {
                  const isSelected = selectedBenefit?.id === b.id;
                  return (
                    <TouchableOpacity
                      key={b.id}
                      style={[styles.chip, isSelected && styles.chipActive]}
                      onPress={() => setSelectedBenefit(b)}
                    >
                      <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                        {b.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Nominal Input */}
              <Text style={[styles.inputLabel, { marginTop: 14 }]}>NOMINAL KLAIM (RUPIAH):</Text>
              <TextInput
                style={styles.textInput}
                keyboardType="numeric"
                placeholder="Contoh: 150000"
                placeholderTextColor="#64748b"
                value={amountStr}
                onChangeText={setAmountStr}
              />

              {/* Keterangan */}
              <Text style={[styles.inputLabel, { marginTop: 14 }]}>KETERANGAN KEPERLUAN:</Text>
              <TextInput
                style={[styles.textInput, { height: 70, textAlignVertical: 'top' }]}
                multiline
                placeholder="Jelaskan kebutuhan pengeluaran atau alasan klaim ini..."
                placeholderTextColor="#64748b"
                value={description}
                onChangeText={setDescription}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.cancelModalText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.submitModalBtn}
                onPress={handleSubmitClaim}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.submitModalText}>Kirim Klaim</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Reject Notes */}
      <Modal
        visible={rejectModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Tolak Pengajuan Reimbursement</Text>
              <TouchableOpacity onPress={() => setRejectModalVisible(false)}>
                <Ionicons name="close" size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <View style={{ padding: 16 }}>
              <Text style={{ fontSize: 12, color: '#cbd5e1', marginBottom: 10 }}>
                Berikan catatan penolakan untuk klaim reimbursement staf:
              </Text>
              <TextInput
                style={[styles.textInput, { height: 80, textAlignVertical: 'top' }]}
                multiline
                placeholder="Contoh: Bukti struk tidak jelas atau di luar batas ketentuan..."
                placeholderTextColor="#64748b"
                value={rejectionNotes}
                onChangeText={setRejectionNotes}
              />
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setRejectModalVisible(false)}
              >
                <Text style={styles.cancelModalText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitModalBtn, { backgroundColor: '#e11d48' }]}
                onPress={handleConfirmReject}
                disabled={processingAction}
              >
                {processingAction ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.submitModalText}>Konfirmasi Tolak</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  backBtn: { padding: 4, marginRight: 4 },
  headerTitle: { fontSize: 13, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
  headerSub: { fontSize: 10, color: '#94a3b8', marginTop: 1 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  addBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  tabItem: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  tabItemActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  tabText: { fontSize: 11, color: '#64748b', fontWeight: '600' },
  tabTextActive: { color: '#10b981', fontWeight: '700' },
  inboxDot: {
    backgroundColor: '#ef4444',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  inboxDotText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  contentScroll: { flex: 1 },
  centerBox: { paddingVertical: 40, alignItems: 'center', justifyContent: 'center' },
  centerText: { color: '#94a3b8', fontSize: 12, marginTop: 8 },
  emptyBox: {
    paddingVertical: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderStyle: 'dashed',
    borderRadius: 16,
    backgroundColor: '#0f172a',
    paddingHorizontal: 20,
  },
  emptyTitle: { color: '#fff', fontSize: 13, fontWeight: '700', marginTop: 10 },
  emptySub: { color: '#64748b', fontSize: 11, textAlign: 'center', marginTop: 4 },
  claimCard: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 14,
    marginBottom: 10,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  benefitCode: { fontSize: 10, color: '#10b981', fontWeight: '800', fontFamily: 'monospace' },
  benefitName: { fontSize: 13, fontWeight: '700', color: '#fff', marginTop: 2 },
  employeeName: { fontSize: 13, fontWeight: '700', color: '#fff' },
  claimAmount: { fontSize: 15, fontWeight: '800', color: '#34d399', marginTop: 6, fontFamily: 'monospace' },
  claimDate: { fontSize: 10, color: '#64748b', marginTop: 2 },
  claimDesc: { fontSize: 11, color: '#cbd5e1', marginTop: 4, fontStyle: 'italic' },
  rejectNoteBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderLeftWidth: 3,
    borderLeftColor: '#ef4444',
    padding: 6,
    marginTop: 6,
    borderRadius: 4,
  },
  rejectNoteText: { color: '#fca5a5', fontSize: 10 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  footerInfo: { fontSize: 10, color: '#94a3b8' },
  cancelBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 4 },
  cancelBtnText: { color: '#f87171', fontSize: 11, fontWeight: '600' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  badgeText: { fontSize: 10, fontWeight: '700' },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  approveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingVertical: 8,
    borderRadius: 8,
  },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#e11d48',
    paddingVertical: 8,
    borderRadius: 8,
  },
  actionBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  processedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  processedText: { fontSize: 10, fontWeight: '700' },
  catalogCard: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 14,
    marginBottom: 10,
  },
  catalogTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  catalogCode: { fontSize: 10, color: '#10b981', fontWeight: '800', fontFamily: 'monospace' },
  catalogPeriod: { fontSize: 10, color: '#94a3b8' },
  catalogName: { fontSize: 13, fontWeight: '700', color: '#fff', marginTop: 4 },
  catalogPlafon: { fontSize: 14, fontWeight: '800', color: '#34d399', marginTop: 4, fontFamily: 'monospace' },
  catalogDesc: { fontSize: 11, color: '#64748b', marginTop: 4 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    padding: 16,
  },
  modalContainer: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    backgroundColor: '#1e293b',
  },
  modalTitle: { fontSize: 13, fontWeight: '800', color: '#fff' },
  hierarchyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  hierarchyText: { color: '#6ee7b7', fontSize: 10.5, flex: 1 },
  inputLabel: { fontSize: 10, fontWeight: '700', color: '#94a3b8', letterSpacing: 0.5 },
  benefitChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
  },
  chipActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    borderColor: '#10b981',
  },
  chipText: { color: '#94a3b8', fontSize: 10.5 },
  chipTextActive: { color: '#10b981', fontWeight: '700' },
  textInput: {
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#fff',
    fontSize: 12,
    marginTop: 6,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  cancelModalBtn: { paddingHorizontal: 12, paddingVertical: 8 },
  cancelModalText: { color: '#94a3b8', fontSize: 11 },
  submitModalBtn: {
    backgroundColor: '#059669',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 90,
    alignItems: 'center',
  },
  submitModalText: { color: '#fff', fontSize: 11, fontWeight: '700' },
});

