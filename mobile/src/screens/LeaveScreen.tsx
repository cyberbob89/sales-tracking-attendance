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
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { supabase } from '../services/supabase';
import { UserProfile, LeaveRequest } from '../types';
import { 
  resolveHierarchyApprover, 
  createNotification, 
  ApproverResolution 
} from '../services/approval';

interface LeaveScreenProps {
  user: UserProfile;
}

export const LeaveScreen: React.FC<LeaveScreenProps> = ({ user }) => {
  const isApprover = user.role === 'admin' || user.role === 'team_leader';

  // Screen Sub-tab: 'inbox' (Persetujuan Masuk) or 'my_leaves' (Pengajuan Saya)
  const [subTab, setSubTab] = useState<'inbox' | 'my_leaves'>(isApprover ? 'inbox' : 'my_leaves');

  // Hierarchy Resolution Info for current user's own submissions
  const [hierarchyInfo, setHierarchyInfo] = useState<ApproverResolution | null>(null);

  // Personal leaves state
  const [myLeaves, setMyLeaves] = useState<LeaveRequest[]>([]);
  const [balance, setBalance] = useState<number>(user.leave_balance || 12);

  // Inbox requests state (for Team Leader / Admin)
  const [inboxRequests, setInboxRequests] = useState<any[]>([]);
  const [teamMemberIds, setTeamMemberIds] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Form State
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [leaveType, setLeaveType] = useState<'annual' | 'sick' | 'permit'>('annual');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Date Picker States
  const [pickerMode, setPickerMode] = useState<'start' | 'end' | null>(null);
  const [tempDate, setTempDate] = useState<Date>(new Date());

  const formatDateToYMD = (d: Date): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const calculateDays = (s: string, e: string): number => {
    if (!s || !e) return 0;
    const d1 = new Date(s);
    const d2 = new Date(e);
    if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 0;
    const diffMs = d2.getTime() - d1.getTime();
    if (diffMs < 0) return 0;
    return Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1;
  };

  const openStartDatePicker = () => {
    const initial = startDate ? new Date(startDate) : new Date();
    setTempDate(isNaN(initial.getTime()) ? new Date() : initial);
    setPickerMode('start');
  };

  const openEndDatePicker = () => {
    const initial = endDate ? new Date(endDate) : (startDate ? new Date(startDate) : new Date());
    setTempDate(isNaN(initial.getTime()) ? new Date() : initial);
    setPickerMode('end');
  };

  const handleDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setPickerMode(null);
    }
    if (event.type === 'set' && selectedDate) {
      const formatted = formatDateToYMD(selectedDate);
      if (pickerMode === 'start') {
        setStartDate(formatted);
        if (!endDate || new Date(formatted) > new Date(endDate)) {
          setEndDate(formatted);
        }
      } else {
        setEndDate(formatted);
      }
    }
  };

  // Reject Modal State
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [rejectingRequest, setRejectingRequest] = useState<any | null>(null);
  const [rejectionNotes, setRejectionNotes] = useState('');
  const [processingAction, setProcessingAction] = useState(false);

  // 1. Load Hierarchy Approver for Current User
  useEffect(() => {
    resolveHierarchyApprover(user.id, user.role).then(setHierarchyInfo);
  }, [user.id, user.role]);

  // 2. Load Leave Data & Inbox
  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      // A. Fetch current user profile (leave balance)
      const { data: prof } = await supabase
        .from('profiles')
        .select('leave_balance, full_name')
        .eq('id', user.id)
        .maybeSingle();

      if (prof) setBalance(prof.leave_balance ?? 12);

      // B. Fetch personal leave history
      const { data: personalList } = await supabase
        .from('leave_requests')
        .select(`
          *,
          approver:approved_by (full_name, role),
          designated_approver:designated_approver_id (full_name, role)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      const mappedPersonal: LeaveRequest[] = (personalList || []).map((l: any) => ({
        id: l.id,
        user_id: l.user_id,
        leave_type:
          l.leave_type === 'cuti_tahunan' || l.leave_type === 'annual'
            ? 'annual'
            : l.leave_type === 'izin_sakit' || l.leave_type === 'sick'
            ? 'sick'
            : 'permit',
        start_date: l.start_date,
        end_date: l.end_date,
        duration_days: l.total_days || l.duration_days || 1,
        reason: l.reason,
        status: l.status,
        designated_approver_id: l.designated_approver_id,
        designated_approver_name: l.designated_approver?.full_name,
        approved_by_name: l.approver?.full_name,
        rejection_reason: l.rejection_reason,
        created_at: l.created_at,
      }));
      setMyLeaves(mappedPersonal);

      // C. If user is Approver (Team Leader or Admin), load Inbox Requests
      if (isApprover) {
        let members: string[] = [];

        // If Team Leader, fetch subordinate sales members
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

        // Fetch all leave requests
        const { data: allReqs, error: reqErr } = await supabase
          .from('leave_requests')
          .select(`
            *,
            user:profiles!leave_requests_user_id_fkey(id, full_name, role, email),
            approver:profiles!leave_requests_approved_by_fkey(full_name, role)
          `)
          .order('created_at', { ascending: false });

        if (reqErr) throw reqErr;

        // Filter based on Hierarchy Rules:
        // - Admin: sees all pending requests from team_leaders and sales (except own)
        // - Team Leader: sees requests where designated_approver_id === user.id OR user_id in team members
        const filteredInbox = (allReqs || []).filter((r: any) => {
          if (r.user_id === user.id) return false; // Own requests go to My Leaves

          if (user.role === 'admin') {
            return true;
          }
          if (user.role === 'team_leader') {
            return r.designated_approver_id === user.id || members.includes(r.user_id);
          }
          return false;
        });

        setInboxRequests(filteredInbox);
      }
    } catch (err: any) {
      console.error('Error loading leave data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user.id, user.role, isApprover]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Submit Leave Request following hierarchy
  const handleSubmitLeave = async () => {
    if (!startDate.trim() || !endDate.trim() || !reason.trim()) {
      Alert.alert('Perhatian', 'Harap isi tanggal mulai, tanggal selesai, dan alasan cuti.');
      return;
    }

    let estimatedDays = 1;
    const d1 = new Date(startDate.trim());
    const d2 = new Date(endDate.trim());
    if (!isNaN(d1.getTime()) && !isNaN(d2.getTime())) {
      const diffMs = d2.getTime() - d1.getTime();
      estimatedDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)) + 1);
    }

    const dbLeaveType =
      leaveType === 'annual'
        ? 'cuti_tahunan'
        : leaveType === 'sick'
        ? 'izin_sakit'
        : 'izin_khusus';

    try {
      setSubmitting(true);

      // 1. Resolve designated approver following hierarchy
      const targetApprover = hierarchyInfo || (await resolveHierarchyApprover(user.id, user.role));

      // 2. Insert into leave_requests
      const { data: newRecord, error } = await supabase
        .from('leave_requests')
        .insert([
          {
            user_id: user.id,
            leave_type: dbLeaveType,
            start_date: startDate.trim(),
            end_date: endDate.trim(),
            total_days: estimatedDays,
            duration_days: estimatedDays,
            reason: reason.trim(),
            status: 'pending',
            designated_approver_id: targetApprover.approverId || null,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      // 3. Create Notification for designated approver!
      if (targetApprover.approverId) {
        await createNotification({
          userId: targetApprover.approverId,
          title:
            user.role === 'team_leader'
              ? 'Permohonan Cuti Team Leader'
              : 'Permohonan Cuti Sales Staf',
          message: `${user.full_name} (${user.role.toUpperCase()}) mengajukan permohonan cuti selama ${estimatedDays} hari (${startDate} s/d ${endDate}). Menunggu persetujuan Anda.`,
          type: 'leave_request',
          referenceId: newRecord?.id,
        });
      }

      Alert.alert(
        'Pengajuan Berhasil Dikirim 🎉',
        `Permohonan cuti (${estimatedDays} hari) telah diteruskan 1 tingkat ke atas ke ${targetApprover.approverName} (${targetApprover.approverRole.toUpperCase()}).`
      );

      setReason('');
      setStartDate('');
      setEndDate('');
      loadData();
    } catch (err: any) {
      Alert.alert('Gagal Mengajukan Cuti', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Approve Request
  const handleApprove = (item: any) => {
    Alert.alert(
      'Setujui Permohonan Cuti',
      `Setujui permohonan cuti untuk ${item.user?.full_name || 'Karyawan'} (${item.total_days || 1} hari)?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Setujui',
          onPress: async () => {
            try {
              setProcessingAction(true);

              // 1. Update leave_requests status
              const { error } = await supabase
                .from('leave_requests')
                .update({
                  status: 'approved',
                  approved_by: user.id,
                  approved_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                })
                .eq('id', item.id);

              if (error) throw error;

              // 2. Deduct leave balance if cuti_tahunan
              if (item.leave_type === 'cuti_tahunan' || item.leave_type === 'annual') {
                const { data: prof } = await supabase
                  .from('profiles')
                  .select('leave_balance')
                  .eq('id', item.user_id)
                  .single();

                const curBal = prof?.leave_balance ?? 12;
                const newBal = Math.max(0, curBal - (item.total_days || 1));

                await supabase
                  .from('profiles')
                  .update({ leave_balance: newBal, updated_at: new Date().toISOString() })
                  .eq('id', item.user_id);
              }

              // 3. Create Notification for Requester
              await createNotification({
                userId: item.user_id,
                title: 'Permohonan Cuti Disetujui ✅',
                message: `Permohonan cuti Anda (${item.start_date} s/d ${item.end_date}) telah disetujui oleh ${user.full_name} (${user.role.toUpperCase()}).`,
                type: 'leave_approved',
                referenceId: item.id,
              });

              Alert.alert('Sukses', `Permohonan cuti ${item.user?.full_name} telah disetujui.`);
              loadData();
            } catch (err: any) {
              Alert.alert('Gagal Menyetujui', err.message || 'Terjadi kesalahan.');
            } finally {
              setProcessingAction(false);
            }
          },
        },
      ]
    );
  };

  // Open Reject Modal
  const handleOpenReject = (item: any) => {
    setRejectingRequest(item);
    setRejectionNotes('');
    setRejectModalVisible(true);
  };

  // Confirm Reject Request
  const handleConfirmReject = async () => {
    if (!rejectingRequest) return;

    try {
      setProcessingAction(true);

      const { error } = await supabase
        .from('leave_requests')
        .update({
          status: 'rejected',
          approved_by: user.id,
          approved_at: new Date().toISOString(),
          rejection_reason: rejectionNotes.trim() || 'Tidak memenuhi kualifikasi kuota izin.',
          updated_at: new Date().toISOString(),
        })
        .eq('id', rejectingRequest.id);

      if (error) throw error;

      // Create Notification for Requester
      await createNotification({
        userId: rejectingRequest.user_id,
        title: 'Permohonan Cuti Ditolak ❌',
        message: `Permohonan cuti Anda (${rejectingRequest.start_date} s/d ${rejectingRequest.end_date}) ditolak oleh ${user.full_name}. Alasan: ${rejectionNotes.trim() || 'Tidak memenuhi kualifikasi izin.'}`,
        type: 'leave_rejected',
        referenceId: rejectingRequest.id,
      });

      setRejectModalVisible(false);
      setRejectingRequest(null);
      Alert.alert('Selesai', `Permohonan ${rejectingRequest.user?.full_name} telah ditolak.`);
      loadData();
    } catch (err: any) {
      Alert.alert('Gagal Menolak', err.message || 'Terjadi kesalahan.');
    } finally {
      setProcessingAction(false);
    }
  };

  const pendingInboxCount = inboxRequests.filter((r) => r.status === 'pending').length;

  return (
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
      {/* Approver Segmented Tabs (For Team Leader & Admin) */}
      {isApprover && (
        <View style={styles.segmentContainer}>
          <TouchableOpacity
            style={[styles.segmentBtn, subTab === 'inbox' && styles.segmentBtnActive]}
            onPress={() => setSubTab('inbox')}
          >
            <Ionicons
              name="file-tray-full-outline"
              size={15}
              color={subTab === 'inbox' ? '#10b981' : '#64748b'}
            />
            <Text style={[styles.segmentText, subTab === 'inbox' && styles.segmentTextActive]}>
              Persetujuan Masuk
            </Text>
            {pendingInboxCount > 0 && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>{pendingInboxCount}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.segmentBtn, subTab === 'my_leaves' && styles.segmentBtnActive]}
            onPress={() => setSubTab('my_leaves')}
          >
            <Ionicons
              name="person-outline"
              size={15}
              color={subTab === 'my_leaves' ? '#10b981' : '#64748b'}
            />
            <Text style={[styles.segmentText, subTab === 'my_leaves' && styles.segmentTextActive]}>
              Pengajuan Saya
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ============================================================ */}
      {/* VIEW A: INBOX PERSETUJUAN (TEAM LEADER & ADMIN)              */}
      {/* ============================================================ */}
      {isApprover && subTab === 'inbox' && (
        <View style={styles.inboxSection}>
          <View style={styles.sectionHeaderRow}>
            <View>
              <Text style={styles.sectionTitle}>
                {user.role === 'admin'
                  ? 'ANTREAN PERSETUJUAN ADMINISTRATOR'
                  : 'PERSETUJUAN TIM SALES SAYA'}
              </Text>
              <Text style={styles.sectionSub}>
                Hierarki: Permohonan bawahan 1 tingkat di bawah Anda yang menunggu evaluasi
              </Text>
            </View>
          </View>

          {loading ? (
            <ActivityIndicator color="#10b981" style={{ marginVertical: 30 }} />
          ) : inboxRequests.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="checkmark-done-circle-outline" size={38} color="#10b981" />
              <Text style={styles.emptyText}>Tidak Ada Antrean Persetujuan</Text>
              <Text style={styles.emptySub}>
                Seluruh pengajuan cuti anggota tim Anda telah selesai diproses.
              </Text>
            </View>
          ) : (
            inboxRequests.map((item) => {
              const isPending = item.status === 'pending';
              const reqUser = item.user || {};
              const userRole = (reqUser.role || 'sales').toUpperCase();

              return (
                <View key={item.id} style={styles.inboxCard}>
                  {/* Card Header: Subordinate Name & Role */}
                  <View style={styles.inboxHeader}>
                    <View style={styles.avatarBox}>
                      <Text style={styles.avatarText}>
                        {(reqUser.full_name || 'U').substring(0, 2).toUpperCase()}
                      </Text>
                    </View>

                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.reqName}>{reqUser.full_name || 'Tanpa Nama'}</Text>
                      <Text style={styles.reqEmail}>{reqUser.email}</Text>
                    </View>

                    <View style={styles.subordinateRoleBadge}>
                      <Text style={styles.subordinateRoleText}>{userRole}</Text>
                    </View>
                  </View>

                  {/* Detail Info */}
                  <View style={styles.inboxDetailBox}>
                    <View style={styles.inboxRow}>
                      <Text style={styles.inboxLbl}>Tipe Permohonan:</Text>
                      <Text style={styles.inboxVal}>
                        {item.leave_type === 'cuti_tahunan'
                          ? 'Cuti Tahunan (Potong Kuota)'
                          : item.leave_type === 'izin_sakit'
                          ? 'Izin Sakit'
                          : 'Izin Khusus'}
                      </Text>
                    </View>
                    <View style={styles.inboxRow}>
                      <Text style={styles.inboxLbl}>Periode & Durasi:</Text>
                      <Text style={[styles.inboxVal, { color: '#38bdf8', fontWeight: '700' }]}>
                        {item.start_date} s/d {item.end_date} ({item.total_days || 1} Hari)
                      </Text>
                    </View>
                    <View style={{ marginTop: 6 }}>
                      <Text style={styles.inboxLbl}>Alasan:</Text>
                      <Text style={styles.inboxReasonText}>"{item.reason}"</Text>
                    </View>
                  </View>

                  {/* Status / Action Footer */}
                  {isPending ? (
                    <View style={styles.actionFooter}>
                      <TouchableOpacity
                        style={styles.approveBtn}
                        disabled={processingAction}
                        onPress={() => handleApprove(item)}
                      >
                        <Ionicons name="checkmark-circle" size={15} color="#fff" />
                        <Text style={styles.approveBtnText}>Setujui</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.rejectBtn}
                        disabled={processingAction}
                        onPress={() => handleOpenReject(item)}
                      >
                        <Ionicons name="close-circle" size={15} color="#f43f5e" />
                        <Text style={styles.rejectBtnText}>Tolak</Text>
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
                        {item.approver?.full_name ? ` oleh ${item.approver.full_name}` : ''}
                        {item.approved_at ? ` (${new Date(item.approved_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })})` : ''}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      )}

      {/* ============================================================ */}
      {/* VIEW B: PENGAJUAN SAYA (SALES, TEAM LEADER, ADMIN)           */}
      {/* ============================================================ */}
      {(!isApprover || subTab === 'my_leaves') && (
        <View>
          {/* Balance & Hierarchy Banner */}
          <View style={styles.balanceCard}>
            <View>
              <Text style={styles.balanceLbl}>SISA KUOTA CUTI: {user.full_name.toUpperCase()}</Text>
              <Text style={styles.balanceVal}>{balance} Hari</Text>
              <Text style={styles.balanceSub}>Akun: {user.email}</Text>
            </View>
            <Ionicons name="calendar" size={32} color="#10b981" />
          </View>

          {/* Hierarchy Approver Info Banner */}
          {hierarchyInfo && (
            <View style={styles.hierarchyCard}>
              <Ionicons name="git-network-outline" size={16} color="#38bdf8" />
              <View style={{ flex: 1 }}>
                <Text style={styles.hierarchyTitle}>
                  Hierarki Persetujuan:{' '}
                  <Text style={{ color: '#fff', fontWeight: 'bold' }}>
                    {hierarchyInfo.approverRole.toUpperCase()}
                  </Text>
                </Text>
                <Text style={styles.hierarchySub}>
                  Permohonan Anda akan diteruskan 1 tingkat ke atas ke{' '}
                  <Text style={{ color: '#38bdf8', fontWeight: '700' }}>
                    {hierarchyInfo.approverName}
                  </Text>{' '}
                  ({hierarchyInfo.teamName}).
                </Text>
              </View>
            </View>
          )}

          {/* Form Ajukan Cuti */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Form Pengajuan Cuti / Izin</Text>

            {/* Leave Type Selector */}
            <Text style={styles.label}>Tipe Permohonan</Text>
            <View style={styles.typeRow}>
              {[
                { id: 'annual', label: 'Cuti Tahunan' },
                { id: 'sick', label: 'Sakit' },
                { id: 'permit', label: 'Izin Khusus' },
              ].map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.typeBtn, leaveType === t.id && styles.typeBtnActive]}
                  onPress={() => setLeaveType(t.id as any)}
                >
                  <Text style={[styles.typeText, leaveType === t.id && styles.typeTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.grid2}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Tanggal Mulai</Text>
                <TouchableOpacity
                  style={styles.datePickerBtn}
                  onPress={openStartDatePicker}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={16}
                    color={startDate ? '#10b981' : '#64748b'}
                  />
                  <Text style={[styles.datePickerText, !startDate && styles.placeholderText]}>
                    {startDate || 'Pilih Tanggal'}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Tanggal Selesai</Text>
                <TouchableOpacity
                  style={styles.datePickerBtn}
                  onPress={openEndDatePicker}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name="calendar-outline"
                    size={16}
                    color={endDate ? '#10b981' : '#64748b'}
                  />
                  <Text style={[styles.datePickerText, !endDate && styles.placeholderText]}>
                    {endDate || 'Pilih Tanggal'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Estimated Days & Quota Impact Banner */}
            {startDate && endDate && (
              <View style={styles.estimatedDaysBanner}>
                <Ionicons name="time-outline" size={16} color="#38bdf8" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.estimatedDaysText}>
                    Durasi Pengajuan:{' '}
                    <Text style={{ color: '#38bdf8', fontWeight: 'bold' }}>
                      {calculateDays(startDate, endDate)} Hari
                    </Text>
                    {leaveType === 'annual' && (
                      <Text style={{ color: '#94a3b8' }}>
                        {' '}(Estimasi sisa kuota: {Math.max(0, balance - calculateDays(startDate, endDate))} hari)
                      </Text>
                    )}
                  </Text>
                </View>
              </View>
            )}

            <Text style={styles.label}>Alasan / Keterangan</Text>
            <TextInput
              style={[styles.input, { height: 60 }]}
              multiline
              value={reason}
              onChangeText={setReason}
              placeholder="Tuliskan alasan pengajuan..."
              placeholderTextColor="#64748b"
            />

            <TouchableOpacity
              style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
              disabled={submitting}
              onPress={handleSubmitLeave}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.submitText}>KIRIM PENGAJUAN CUTI</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Leave History */}
          <View style={styles.historySectionHeader}>
            <Text style={styles.sectionTitle}>RIWAYAT PENGAJUAN CUTI PRIBADI</Text>
            <Text style={styles.historyUserBadge}>{user.full_name}</Text>
          </View>

          {loading ? (
            <ActivityIndicator color="#10b981" style={{ marginVertical: 20 }} />
          ) : myLeaves.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="document-text-outline" size={32} color="#64748b" />
              <Text style={styles.emptyText}>
                Belum ada riwayat pengajuan cuti untuk akun {user.full_name}.
              </Text>
              <Text style={styles.emptySub}>
                Ajukan permohonan melalui form di atas jika Anda memerlukan izin atau cuti.
              </Text>
            </View>
          ) : (
            myLeaves.map((l) => (
              <View key={l.id} style={styles.historyCard}>
                <View style={styles.histTop}>
                  <Text style={styles.histType}>
                    {l.leave_type === 'annual'
                      ? 'Cuti Tahunan'
                      : l.leave_type === 'sick'
                      ? 'Sakit'
                      : 'Izin Khusus'}
                  </Text>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor:
                          l.status === 'approved'
                            ? 'rgba(16, 185, 129, 0.15)'
                            : l.status === 'rejected'
                            ? 'rgba(239, 68, 68, 0.15)'
                            : 'rgba(245, 158, 11, 0.15)',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        {
                          color:
                            l.status === 'approved'
                              ? '#34d399'
                              : l.status === 'rejected'
                              ? '#f87171'
                              : '#fbbf24',
                        },
                      ]}
                    >
                      {l.status.toUpperCase()}
                    </Text>
                  </View>
                </View>

                <Text style={styles.histDates}>
                  {l.start_date} s/d {l.end_date} ({l.duration_days} Hari)
                </Text>
                <Text style={styles.histReason}>"{l.reason}"</Text>

                {/* Approver / Evaluation status */}
                {l.status === 'pending' ? (
                  <View style={styles.evaluationRow}>
                    <Ionicons name="hourglass-outline" size={13} color="#fbbf24" />
                    <Text style={styles.evaluationText}>
                      Menunggu evaluasi:{' '}
                      <Text style={{ color: '#fff', fontWeight: 'bold' }}>
                        {l.designated_approver_name || 'Atasan Langsung'}
                      </Text>
                    </Text>
                  </View>
                ) : l.status === 'approved' ? (
                  <View style={styles.approvalRow}>
                    <Ionicons name="checkmark-done" size={13} color="#10b981" />
                    <Text style={styles.approvalText}>
                      Disetujui oleh: {l.approved_by_name || 'Atasan'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.rejectedRow}>
                    <Ionicons name="alert-circle-outline" size={13} color="#f43f5e" />
                    <Text style={styles.rejectedText}>
                      Ditolak: {l.rejection_reason || 'Tidak memenuhi kualifikasi.'}
                    </Text>
                  </View>
                )}
              </View>
            ))
          )}
        </View>
      )}

      {/* ============================================================ */}
      {/* MODAL REJECT REASON                                         */}
      {/* ============================================================ */}
      <Modal visible={rejectModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Alasan Penolakan Permohonan</Text>
              <TouchableOpacity onPress={() => setRejectModalVisible(false)}>
                <Ionicons name="close" size={22} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSub}>
              Tuliskan alasan penolakan permohonan cuti untuk{' '}
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>
                {rejectingRequest?.user?.full_name}
              </Text>
              . Karyawan akan menerima notifikasi penjelasan ini.
            </Text>

            <TextInput
              style={[styles.input, { height: 70, textAlignVertical: 'top' }]}
              multiline
              value={rejectionNotes}
              onChangeText={setRejectionNotes}
              placeholder="Contoh: Jadwal operasional toko sedang padat pekan ini..."
              placeholderTextColor="#64748b"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setRejectModalVisible(false)}
              >
                <Text style={styles.cancelModalText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.confirmRejectBtn, processingAction && { opacity: 0.6 }]}
                disabled={processingAction}
                onPress={handleConfirmReject}
              >
                {processingAction ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.confirmRejectText}>Konfirmasi Tolak</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ============================================================ */}
      {/* DATE PICKER COMPONENT (ANDROID, IOS, WEB)                    */}
      {/* ============================================================ */}
      {Platform.OS === 'android' && pickerMode && (
        <DateTimePicker
          value={tempDate}
          mode="date"
          display="default"
          onChange={handleDateChange}
        />
      )}

      {Platform.OS === 'ios' && (
        <Modal
          visible={pickerMode !== null}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setPickerMode(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.iosPickerContainer}>
              <View style={styles.iosPickerHeader}>
                <TouchableOpacity onPress={() => setPickerMode(null)} style={styles.iosPickerHeaderBtn}>
                  <Text style={styles.iosCancelText}>Batal</Text>
                </TouchableOpacity>
                <Text style={styles.iosPickerTitle}>
                  {pickerMode === 'start' ? 'Pilih Tanggal Mulai' : 'Pilih Tanggal Selesai'}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    const formatted = formatDateToYMD(tempDate);
                    if (pickerMode === 'start') {
                      setStartDate(formatted);
                      if (!endDate || new Date(formatted) > new Date(endDate)) {
                        setEndDate(formatted);
                      }
                    } else {
                      setEndDate(formatted);
                    }
                    setPickerMode(null);
                  }}
                  style={styles.iosPickerHeaderBtn}
                >
                  <Text style={styles.iosDoneText}>Selesai</Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={tempDate}
                mode="date"
                display="spinner"
                themeVariant="dark"
                textColor="#ffffff"
                onChange={(_, selectedDate) => {
                  if (selectedDate) setTempDate(selectedDate);
                }}
              />
            </View>
          </View>
        </Modal>
      )}

      {Platform.OS === 'web' && pickerMode && (
        <Modal
          visible={pickerMode !== null}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setPickerMode(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.webDatePickerCard}>
              <Text style={styles.webPickerTitle}>
                {pickerMode === 'start' ? 'Pilih Tanggal Mulai' : 'Pilih Tanggal Selesai'}
              </Text>
              <input
                type="date"
                value={formatDateToYMD(tempDate)}
                onChange={(e) => {
                  if (e.target.value) {
                    setTempDate(new Date(e.target.value));
                  }
                }}
                style={{
                  backgroundColor: '#0f172a',
                  color: '#ffffff',
                  padding: '12px',
                  borderRadius: '10px',
                  border: '1px solid #334155',
                  width: '100%',
                  fontSize: '14px',
                  marginBottom: '16px',
                  boxSizing: 'border-box',
                }}
              />
              <View style={{ flexDirection: 'row', gap: 10, justifyContent: 'flex-end' }}>
                <TouchableOpacity
                  style={styles.cancelModalBtn}
                  onPress={() => setPickerMode(null)}
                >
                  <Text style={styles.cancelModalText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmRejectBtn, { backgroundColor: '#059669' }]}
                  onPress={() => {
                    const formatted = formatDateToYMD(tempDate);
                    if (pickerMode === 'start') {
                      setStartDate(formatted);
                      if (!endDate || new Date(formatted) > new Date(endDate)) {
                        setEndDate(formatted);
                      }
                    } else {
                      setEndDate(formatted);
                    }
                    setPickerMode(null);
                  }}
                >
                  <Text style={styles.confirmRejectText}>Pilih</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 40 },

  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  segmentBtnActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  segmentText: { color: '#64748b', fontSize: 11, fontWeight: '700' },
  segmentTextActive: { color: '#10b981' },
  tabBadge: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 10,
  },
  tabBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },

  inboxSection: { marginBottom: 20 },
  sectionHeaderRow: { marginBottom: 12 },
  sectionTitle: { fontSize: 11, fontWeight: '800', color: '#64748b', letterSpacing: 0.8 },
  sectionSub: { fontSize: 10, color: '#94a3b8', marginTop: 2 },

  inboxCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 12,
  },
  inboxHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  avatarBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#10b981', fontWeight: '800', fontSize: 12 },
  reqName: { color: '#fff', fontSize: 13, fontWeight: '700' },
  reqEmail: { color: '#64748b', fontSize: 10, marginTop: 1 },
  subordinateRoleBadge: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  subordinateRoleText: { color: '#38bdf8', fontSize: 9, fontWeight: '800' },

  inboxDetailBox: {
    backgroundColor: '#020617',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 10,
  },
  inboxRow: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 2 },
  inboxLbl: { color: '#64748b', fontSize: 10 },
  inboxVal: { color: '#cbd5e1', fontSize: 11, fontWeight: '600' },
  inboxReasonText: { color: '#e2e8f0', fontSize: 11, fontStyle: 'italic', marginTop: 2, lineHeight: 16 },

  actionFooter: { flexDirection: 'row', gap: 10 },
  approveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingVertical: 9,
    borderRadius: 8,
  },
  approveBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
    paddingVertical: 9,
    borderRadius: 8,
  },
  rejectBtnText: { color: '#f43f5e', fontSize: 11, fontWeight: '700' },

  processedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  processedText: { fontSize: 10, fontWeight: '700' },

  balanceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    marginBottom: 10,
  },
  balanceLbl: { fontSize: 10, fontWeight: '800', color: '#10b981', letterSpacing: 0.5 },
  balanceVal: { fontSize: 24, fontWeight: '800', color: '#fff', marginTop: 2 },
  balanceSub: { fontSize: 10, color: '#64748b', marginTop: 2 },

  hierarchyCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: 'rgba(56, 189, 248, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  hierarchyTitle: { color: '#38bdf8', fontSize: 11, fontWeight: '700' },
  hierarchySub: { color: '#94a3b8', fontSize: 10, marginTop: 2, lineHeight: 14 },

  card: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 16,
  },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#fff', marginBottom: 12 },
  label: { fontSize: 11, color: '#94a3b8', marginBottom: 6 },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  typeBtn: {
    flex: 1,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  typeBtnActive: { borderColor: '#10b981', backgroundColor: 'rgba(16, 185, 129, 0.15)' },
  typeText: { fontSize: 10, color: '#64748b', fontWeight: '600' },
  typeTextActive: { color: '#10b981', fontWeight: '800' },
  grid2: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  input: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    color: '#fff',
    fontSize: 12,
  },
  submitBtn: {
    backgroundColor: '#059669',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  submitText: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },

  historySectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  historyUserBadge: { fontSize: 10, color: '#10b981', fontWeight: '700' },
  emptyCard: {
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1e293b',
    marginTop: 8,
  },
  emptyText: { color: '#fff', fontSize: 12, fontWeight: '700', marginTop: 8 },
  emptySub: { color: '#64748b', fontSize: 10, textAlign: 'center', marginTop: 4 },
  historyCard: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 8,
  },
  histTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  histType: { fontSize: 12, fontWeight: '700', color: '#fff' },
  statusBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  statusText: { fontSize: 9, fontWeight: '800' },
  histDates: { fontSize: 10, color: '#38bdf8', fontFamily: 'monospace', marginTop: 4 },
  histReason: { fontSize: 11, color: '#94a3b8', marginTop: 4, fontStyle: 'italic' },
  evaluationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  evaluationText: { fontSize: 10, color: '#fbbf24' },
  approvalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  approvalText: { fontSize: 10, color: '#10b981', fontWeight: '600' },
  rejectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
  },
  rejectedText: { fontSize: 10, color: '#f87171' },

  // Modal Reject
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: { fontSize: 14, fontWeight: '800', color: '#fff' },
  modalSub: { fontSize: 11, color: '#94a3b8', marginBottom: 12, lineHeight: 16 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancelModalBtn: {
    flex: 1,
    backgroundColor: '#1e293b',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelModalText: { color: '#94a3b8', fontSize: 11, fontWeight: '700' },
  confirmRejectBtn: {
    flex: 1,
    backgroundColor: '#e11d48',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  confirmRejectText: { color: '#fff', fontSize: 11, fontWeight: '700' },

  // Date Picker Components & Estimated Days Styles
  datePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  datePickerText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  placeholderText: {
    color: '#64748b',
    fontWeight: 'normal',
  },
  estimatedDaysBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  estimatedDaysText: {
    fontSize: 11,
    color: '#e2e8f0',
  },

  // iOS Picker Modal
  iosPickerContainer: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  iosPickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    marginBottom: 10,
  },
  iosPickerHeaderBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  iosPickerTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  iosCancelText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '600',
  },
  iosDoneText: {
    color: '#10b981',
    fontSize: 13,
    fontWeight: '700',
  },

  // Web Picker Modal
  webDatePickerCard: {
    backgroundColor: '#0f172a',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#334155',
    maxWidth: 320,
    width: '100%',
    alignSelf: 'center',
  },
  webPickerTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 14,
  },
});
