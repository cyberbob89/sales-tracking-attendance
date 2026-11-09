import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Linking,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase, createSalesOrAdminUser } from '../services/supabase';
import { JobOpeningItem, ApplicantItem, StoreItem } from '../types';

interface MPPScreenProps {
  user: {
    id: string;
    email: string;
    full_name: string;
    role: string;
  };
  onBack?: () => void;
}

const HIERARCHY_OPTIONS = [
  'Staff / Pelaksana',
  'Senior Staff',
  'Supervisor / Team Leader',
  'Assistant Manager',
  'Manager',
  'General Manager',
  'Direktur',
];

const DEPARTMENT_OPTIONS = [
  'Sales & Operasional Toko',
  'Logistik & Supply Chain',
  'Finance & Accounting',
  'HRD & General Affairs',
  'Marketing & Promosi',
  'IT & Sistem Informasi',
];

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  invited: { label: 'Undangan Terkirim', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.15)' },
  submitted: { label: 'Form Terisi', color: '#818cf8', bg: 'rgba(129, 140, 248, 0.15)' },
  screening: { label: 'Screening CV', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.15)' },
  interview: { label: 'Interview', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.15)' },
  accepted: { label: 'Diterima Bekerja', color: '#34d399', bg: 'rgba(52, 211, 153, 0.15)' },
  rejected: { label: 'Belum Sesuai', color: '#f43f5e', bg: 'rgba(244, 63, 94, 0.15)' },
};

export function MPPScreen({ user, onBack }: MPPScreenProps) {
  const [activeTab, setActiveTab] = useState<'jobs' | 'applicants'>('jobs');
  const [jobs, setJobs] = useState<JobOpeningItem[]>([]);
  const [applicants, setApplicants] = useState<ApplicantItem[]>([]);
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search & Filter
  const [jobSearch, setJobSearch] = useState('');
  const [applicantSearch, setApplicantSearch] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');

  // Modals
  const [showJobModal, setShowJobModal] = useState(false);
  const [editingJob, setEditingJob] = useState<JobOpeningItem | null>(null);

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteJobId, setInviteJobId] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePhone, setInvitePhone] = useState('');

  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedApplicant, setSelectedApplicant] = useState<ApplicantItem | null>(null);

  const [showHireModal, setShowHireModal] = useState(false);
  const [hiringApplicant, setHiringApplicant] = useState<ApplicantItem | null>(null);
  const [hireRole, setHireRole] = useState<'sales' | 'team_leader' | 'admin'>('sales');
  const [hireStoreIds, setHireStoreIds] = useState<string[]>([]);
  const [hirePassword, setHirePassword] = useState('Sales123!');
  const [submittingHire, setSubmittingHire] = useState(false);

  // Form State for Job Opening
  const [jobTitle, setJobTitle] = useState('');
  const [jobHierarchy, setJobHierarchy] = useState('Staff / Pelaksana');
  const [jobQuota, setJobQuota] = useState('1');
  const [jobStartDate, setJobStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [jobEndDate, setJobEndDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [jobStatus, setJobStatus] = useState<'open' | 'closed' | 'draft'>('open');
  const [jobDept, setJobDept] = useState('Sales & Operasional Toko');
  const [jobDesc, setJobDesc] = useState('');
  const [jobReq, setJobReq] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);

      const [jobsRes, applicantsRes, storesRes] = await Promise.all([
        supabase.from('mpp_job_openings').select('*').order('created_at', { ascending: false }),
        supabase.from('mpp_applicants').select('*').order('created_at', { ascending: false }),
        supabase.from('stores').select('*').order('store_name', { ascending: true }),
      ]);

      if (jobsRes.data) setJobs(jobsRes.data as JobOpeningItem[]);
      if (applicantsRes.data) setApplicants(applicantsRes.data as ApplicantItem[]);
      if (storesRes.data) setStores(storesRes.data as StoreItem[]);
    } catch (err: any) {
      console.error('MPPScreen loadData error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  // JOB HANDLERS
  const handleOpenAddJob = () => {
    setEditingJob(null);
    setJobTitle('');
    setJobHierarchy('Staff / Pelaksana');
    setJobQuota('1');
    setJobStartDate(new Date().toISOString().split('T')[0]);
    setJobEndDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    setJobStatus('open');
    setJobDept('Sales & Operasional Toko');
    setJobDesc('');
    setJobReq('');
    setShowJobModal(true);
  };

  const handleOpenEditJob = (job: JobOpeningItem) => {
    setEditingJob(job);
    setJobTitle(job.job_title);
    setJobHierarchy(job.hierarchy_level);
    setJobQuota(String(job.quota));
    setJobStartDate(job.start_date);
    setJobEndDate(job.end_date);
    setJobStatus(job.status);
    setJobDept(job.department);
    setJobDesc(job.description || '');
    setJobReq(job.requirements || '');
    setShowJobModal(true);
  };

  const handleSaveJob = async () => {
    if (!jobTitle.trim()) {
      Alert.alert('Perhatian', 'Nama lowongan pekerjaan wajib diisi.');
      return;
    }

    try {
      const payload = {
        job_title: jobTitle.trim(),
        hierarchy_level: jobHierarchy,
        quota: parseInt(jobQuota) || 1,
        start_date: jobStartDate,
        end_date: jobEndDate,
        status: jobStatus,
        department: jobDept,
        description: jobDesc.trim() || null,
        requirements: jobReq.trim() || null,
        updated_at: new Date().toISOString(),
      };

      if (editingJob) {
        const { error } = await supabase.from('mpp_job_openings').update(payload).eq('id', editingJob.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('mpp_job_openings').insert([payload]);
        if (error) throw error;
      }

      setShowJobModal(false);
      loadData();
      Alert.alert('Sukses', `Lowongan "${jobTitle}" berhasil disimpan.`);
    } catch (err: any) {
      Alert.alert('Gagal', err.message);
    }
  };

  const handleDeleteJob = (id: string, title: string) => {
    Alert.alert('Konfirmasi Hapus', `Hapus lowongan "${title}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            const { error } = await supabase.from('mpp_job_openings').delete().eq('id', id);
            if (error) throw error;
            loadData();
          } catch (err: any) {
            Alert.alert('Gagal', err.message);
          }
        },
      },
    ]);
  };

  // INVITATION HANDLER
  const handleOpenInvite = (defaultJobId?: string) => {
    setInviteJobId(defaultJobId || (jobs.length > 0 ? jobs[0].id : ''));
    setInviteName('');
    setInviteEmail('');
    setInvitePhone('');
    setShowInviteModal(true);
  };

  const handleCreateInvite = async () => {
    if (!inviteName.trim() || !inviteEmail.trim() || !inviteJobId) {
      Alert.alert('Perhatian', 'Nama, Email, dan Lowongan Pekerjaan wajib diisi.');
      return;
    }

    try {
      const token = 'mpp_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
      const inviteUrl = `https://salestracking.app/?apply=${token}`;

      const payload = {
        job_id: inviteJobId,
        full_name: inviteName.trim(),
        email: inviteEmail.trim().toLowerCase(),
        phone: invitePhone.trim() || '08',
        invitation_token: token,
        invitation_status: 'invited',
        invitation_sent_at: new Date().toISOString(),
        status: 'invited',
        notes: `Undangan mobile dibuat pada ${new Date().toLocaleString('id-ID')}`,
      };

      const { error } = await supabase.from('mpp_applicants').insert([payload]);
      if (error) throw error;

      setShowInviteModal(false);
      loadData();

      Alert.alert(
        'Undangan Siap Dikirim',
        `Tautan pendaftaran mandiri berhasil dibuat untuk ${inviteName}.\n\nBagikan tautan ini ke kandidat?`,
        [
          { text: 'Tutup', style: 'cancel' },
          {
            text: 'Bagikan Tautan',
            onPress: () => {
              Share.share({
                message: `Halo ${inviteName}, silakan lengkapi formulir pendaftaran diri Anda untuk posisi di perusahaan kami melalui tautan berikut:\n${inviteUrl}`,
                title: 'Undangan Rekrutmen',
              });
            },
          },
        ]
      );
    } catch (err: any) {
      Alert.alert('Gagal', err.message);
    }
  };

  // HIRE APPLICANT -> PINDAH KE MANAJEMEN USER (public.profiles & auth)
  const handleOpenHire = (app: ApplicantItem) => {
    setHiringApplicant(app);
    setHireRole('sales');
    setHireStoreIds(stores.length > 0 ? [stores[0].id] : []);
    setHirePassword('Sales123!');
    setShowHireModal(true);
  };

  const toggleHireStore = (stId: string) => {
    setHireStoreIds(prev =>
      prev.includes(stId) ? prev.filter(id => id !== stId) : [...prev, stId]
    );
  };

  const handleConfirmHire = async () => {
    if (!hiringApplicant) return;

    try {
      setSubmittingHire(true);
      const cleanEmail = hiringApplicant.email.toLowerCase().trim();
      const cleanFullName = hiringApplicant.full_name.trim();
      const defaultPassword = hirePassword.trim() || 'Sales123!';

      let finalUserId: string;

      // 1. Check if user already exists in profiles
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', cleanEmail)
        .maybeSingle();

      if (existingProfile?.id) {
        finalUserId = existingProfile.id;
      } else {
        const authRes = await createSalesOrAdminUser({
          email: cleanEmail,
          password: defaultPassword,
          fullName: cleanFullName,
          role: hireRole,
        });
        if (!authRes.user?.id) {
          throw new Error('Gagal membuat akun user otentikasi.');
        }
        finalUserId = authRes.user.id;
      }

      // 2. Transfer all 21 personal data fields directly into profiles
      const finalDomicile = hiringApplicant.domicile_address || hiringApplicant.ktp_address || null;
      const { error: profileUpdateErr } = await supabase
        .from('profiles')
        .update({
          full_name: cleanFullName,
          role: hireRole,
          phone: hiringApplicant.phone || null,
          is_active: true,
          leave_balance: 12,
          joined_at: new Date().toISOString().split('T')[0],
          nik: hiringApplicant.nik || null,
          birth_place: hiringApplicant.birth_place || null,
          birth_date: hiringApplicant.birth_date || null,
          gender: hiringApplicant.gender || null,
          religion: hiringApplicant.religion || null,
          marital_status: hiringApplicant.marital_status || null,
          blood_type: hiringApplicant.blood_type || null,
          last_education: hiringApplicant.last_education || null,
          major: hiringApplicant.major || null,
          ktp_address: hiringApplicant.ktp_address || null,
          domicile_address: finalDomicile,
          postal_code: hiringApplicant.postal_code || null,
          emergency_contact_name: hiringApplicant.emergency_contact_name || null,
          emergency_contact_phone: hiringApplicant.emergency_contact_phone || null,
          emergency_contact_relation: hiringApplicant.emergency_contact_relation || null,
          npwp: hiringApplicant.npwp || null,
          bpjs_ketenagakerjaan: hiringApplicant.bpjs_ketenagakerjaan || null,
          bpjs_kesehatan: hiringApplicant.bpjs_kesehatan || null,
          bank_name: hiringApplicant.bank_name || null,
          bank_account_number: hiringApplicant.bank_account_number || null,
          bank_account_holder: hiringApplicant.bank_account_holder || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', finalUserId);

      if (profileUpdateErr) throw profileUpdateErr;

      // 3. Save store assignments into user_store_assignments
      if (hireStoreIds.length > 0) {
        const assignmentsToInsert = hireStoreIds.map(stId => ({
          user_id: finalUserId,
          store_id: stId,
          is_active: true,
        }));
        await supabase.from('user_store_assignments').upsert(assignmentsToInsert);
      }

      // 4. Update applicant status in mpp_applicants
      const { error: applicantUpdateErr } = await supabase
        .from('mpp_applicants')
        .update({
          status: 'accepted',
          hired_user_id: finalUserId,
          hired_at: new Date().toISOString(),
          hired_role: hireRole,
          updated_at: new Date().toISOString(),
        })
        .eq('id', hiringApplicant.id);

      if (applicantUpdateErr) throw applicantUpdateErr;

      setShowHireModal(false);
      loadData();

      Alert.alert(
        'Karyawan Diterima!',
        `Selamat! ${hiringApplicant.full_name} kini telah aktif di Manajemen User sebagai ${hireRole.toUpperCase()}.\n\nEmail: ${cleanEmail}\nPassword awal: ${defaultPassword}`
      );
    } catch (err: any) {
      Alert.alert('Gagal', err.message);
    } finally {
      setSubmittingHire(false);
    }
  };

  // Filtered lists
  const filteredJobs = useMemo(() => {
    return jobs.filter(j =>
      j.job_title.toLowerCase().includes(jobSearch.toLowerCase()) ||
      j.department.toLowerCase().includes(jobSearch.toLowerCase())
    );
  }, [jobs, jobSearch]);

  const filteredApplicants = useMemo(() => {
    return applicants.filter(a => {
      const matchSearch =
        a.full_name.toLowerCase().includes(applicantSearch.toLowerCase()) ||
        a.email.toLowerCase().includes(applicantSearch.toLowerCase()) ||
        a.phone.includes(applicantSearch);
      const matchStatus = selectedStatusFilter === 'all' || a.status === selectedStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [applicants, applicantSearch, selectedStatusFilter]);

  return (
    <View style={styles.container}>
      {/* Screen Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          {onBack && (
            <TouchableOpacity style={styles.backBtn} onPress={onBack}>
              <Ionicons name="arrow-back" size={20} color="#10b981" />
            </TouchableOpacity>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Man Power Planning (MPP)</Text>
            <Text style={styles.subtitle}>Rekrutmen, Kuota Lowongan & Daftar Pelamar</Text>
          </View>
        </View>

        {/* Tab Switcher */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'jobs' && styles.tabBtnActive]}
            onPress={() => setActiveTab('jobs')}
          >
            <Ionicons
              name={activeTab === 'jobs' ? 'briefcase' : 'briefcase-outline'}
              size={15}
              color={activeTab === 'jobs' ? '#10b981' : '#94a3b8'}
            />
            <Text style={[styles.tabBtnText, activeTab === 'jobs' && styles.tabBtnTextActive]}>
              Lowongan ({jobs.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'applicants' && styles.tabBtnActive]}
            onPress={() => setActiveTab('applicants')}
          >
            <Ionicons
              name={activeTab === 'applicants' ? 'people' : 'people-outline'}
              size={15}
              color={activeTab === 'applicants' ? '#10b981' : '#94a3b8'}
            />
            <Text style={[styles.tabBtnText, activeTab === 'applicants' && styles.tabBtnTextActive]}>
              Pelamar ({applicants.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#10b981" />}
      >
        {/* ===================================================================== */}
        {/* TAB 1: LOWONGAN KERJA                                                 */}
        {/* ===================================================================== */}
        {activeTab === 'jobs' && (
          <View>
            {/* Quick Action & Search */}
            <View style={styles.searchRow}>
              <View style={styles.searchInputBox}>
                <Ionicons name="search" size={16} color="#64748b" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Cari lowongan pekerjaan..."
                  placeholderTextColor="#64748b"
                  value={jobSearch}
                  onChangeText={setJobSearch}
                />
              </View>
              <TouchableOpacity style={styles.addBtn} onPress={handleOpenAddJob}>
                <Ionicons name="add" size={18} color="#fff" />
                <Text style={styles.addBtnText}>Lowongan</Text>
              </TouchableOpacity>
            </View>

            {loading ? (
              <ActivityIndicator size="small" color="#10b981" style={{ marginVertical: 20 }} />
            ) : filteredJobs.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="briefcase-outline" size={36} color="#64748b" />
                <Text style={styles.emptyTitle}>Belum Ada Lowongan Pekerjaan</Text>
                <Text style={styles.emptySub}>Tekan tombol "+ Lowongan" untuk membuka lowongan baru.</Text>
              </View>
            ) : (
              filteredJobs.map(j => {
                const isClosed = j.status === 'closed';
                return (
                  <View key={j.id} style={styles.card}>
                    <View style={styles.cardHeaderRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>{j.job_title}</Text>
                        <Text style={styles.cardDept}>{j.department} • {j.hierarchy_level}</Text>
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: isClosed ? 'rgba(244,63,94,0.15)' : 'rgba(16,185,129,0.15)' }]}>
                        <Text style={[styles.statusBadgeText, { color: isClosed ? '#f43f5e' : '#34d399' }]}>
                          {j.status.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.quotaBox}>
                      <View style={styles.quotaRow}>
                        <Text style={styles.quotaLabel}>Target Headcount (Kuota):</Text>
                        <Text style={styles.quotaVal}>{j.quota} Orang</Text>
                      </View>
                      <View style={styles.quotaRow}>
                        <Text style={styles.quotaLabel}>Masa Berlaku:</Text>
                        <Text style={styles.quotaDate}>{j.start_date} s/d {j.end_date}</Text>
                      </View>
                    </View>

                    {j.description ? (
                      <Text style={styles.descText} numberOfLines={2}>{j.description}</Text>
                    ) : null}

                    {/* Card Actions */}
                    <View style={styles.cardActionsRow}>
                      <TouchableOpacity
                        style={styles.inviteActionBtn}
                        onPress={() => handleOpenInvite(j.id)}
                      >
                        <Ionicons name="mail-outline" size={13} color="#38bdf8" />
                        <Text style={styles.inviteActionText}>Undang Pelamar</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.editActionBtn}
                        onPress={() => handleOpenEditJob(j)}
                      >
                        <Ionicons name="pencil" size={13} color="#10b981" />
                        <Text style={styles.editActionText}>Edit</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.deleteActionBtn}
                        onPress={() => handleDeleteJob(j.id, j.job_title)}
                      >
                        <Ionicons name="trash-outline" size={13} color="#f43f5e" />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* ===================================================================== */}
        {/* TAB 2: DAFTAR PELAMAR                                                 */}
        {/* ===================================================================== */}
        {activeTab === 'applicants' && (
          <View>
            <View style={styles.searchRow}>
              <View style={styles.searchInputBox}>
                <Ionicons name="search" size={16} color="#64748b" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Cari pelamar (nama, email, phone)..."
                  placeholderTextColor="#64748b"
                  value={applicantSearch}
                  onChangeText={setApplicantSearch}
                />
              </View>
              <TouchableOpacity style={[styles.addBtn, { backgroundColor: '#0284c7' }]} onPress={() => handleOpenInvite()}>
                <Ionicons name="mail" size={16} color="#fff" />
                <Text style={styles.addBtnText}>Undang</Text>
              </TouchableOpacity>
            </View>

            {/* Status Filter Chips */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
              <TouchableOpacity
                style={[styles.filterChip, selectedStatusFilter === 'all' && styles.filterChipActive]}
                onPress={() => setSelectedStatusFilter('all')}
              >
                <Text style={[styles.filterChipText, selectedStatusFilter === 'all' && styles.filterChipTextActive]}>
                  Semua ({applicants.length})
                </Text>
              </TouchableOpacity>

              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <TouchableOpacity
                  key={k}
                  style={[styles.filterChip, selectedStatusFilter === k && styles.filterChipActive]}
                  onPress={() => setSelectedStatusFilter(k)}
                >
                  <Text style={[styles.filterChipText, selectedStatusFilter === k && styles.filterChipTextActive]}>
                    {v.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {loading ? (
              <ActivityIndicator size="small" color="#10b981" style={{ marginVertical: 20 }} />
            ) : filteredApplicants.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="people-outline" size={36} color="#64748b" />
                <Text style={styles.emptyTitle}>Tidak Ada Pelamar</Text>
                <Text style={styles.emptySub}>Belum ada berkas pelamar yang cocok dengan kriteria.</Text>
              </View>
            ) : (
              filteredApplicants.map(app => {
                const statusMeta = STATUS_LABELS[app.status] || STATUS_LABELS.submitted;
                const matchedJob = jobs.find(j => j.id === app.job_id);

                return (
                  <View key={app.id} style={styles.card}>
                    <View style={styles.cardHeaderRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle}>{app.full_name}</Text>
                        <Text style={styles.cardEmail}>{app.email} • {app.phone}</Text>
                        {matchedJob ? (
                          <Text style={styles.cardJobTag}>Posisi: {matchedJob.job_title}</Text>
                        ) : null}
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: statusMeta.bg }]}>
                        <Text style={[styles.statusBadgeText, { color: statusMeta.color }]}>
                          {statusMeta.label.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    {/* Personal Highlights */}
                    <View style={styles.dossierRow}>
                      <Text style={styles.dossierMini}>
                        {app.last_education || 'Pendidikan -'} {app.major ? `(${app.major})` : ''}
                      </Text>
                      {app.birth_place ? (
                        <Text style={styles.dossierMini}>Asal: {app.birth_place}</Text>
                      ) : null}
                    </View>

                    {/* Actions */}
                    <View style={styles.cardActionsRow}>
                      <TouchableOpacity
                        style={styles.detailActionBtn}
                        onPress={() => {
                          setSelectedApplicant(app);
                          setShowDetailModal(true);
                        }}
                      >
                        <Ionicons name="eye-outline" size={13} color="#38bdf8" />
                        <Text style={styles.detailActionText}>Dossier Lengkap</Text>
                      </TouchableOpacity>

                      {(!app.hired_user_id || app.status !== 'accepted') && (
                        <TouchableOpacity
                          style={styles.hireActionBtn}
                          onPress={() => handleOpenHire(app)}
                        >
                          <Ionicons name="checkmark-circle" size={13} color="#fff" />
                          <Text style={styles.hireActionText}>Terima Bekerja</Text>
                        </TouchableOpacity>
                      )}

                      {app.hired_user_id && (
                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 6, backgroundColor: 'rgba(16, 185, 129, 0.1)', borderColor: 'rgba(16, 185, 129, 0.3)', borderWidth: 1, borderRadius: 8 }}>
                          <Ionicons name="shield-checkmark" size={13} color="#10b981" />
                          <Text style={{ color: '#10b981', fontSize: 10, fontWeight: '700' }}>User Aktif</Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* ===================================================================== */}
      {/* MODAL: DETAIL DOSSIER PELAMAR                                         */}
      {/* ===================================================================== */}
      {showDetailModal && selectedApplicant && (
        <Modal visible={showDetailModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>{selectedApplicant.full_name}</Text>
                  <Text style={styles.modalSub}>{selectedApplicant.email} • {selectedApplicant.phone}</Text>
                </View>
                <TouchableOpacity onPress={() => setShowDetailModal(false)}>
                  <Ionicons name="close" size={22} color="#94a3b8" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody}>
                {/* Contact Bar */}
                <View style={styles.quickContactBar}>
                  <TouchableOpacity
                    style={styles.waBtn}
                    onPress={() => Linking.openURL(`https://wa.me/${selectedApplicant.phone.replace(/\D/g, '')}`)}
                  >
                    <Ionicons name="logo-whatsapp" size={14} color="#25D366" />
                    <Text style={{ color: '#25D366', fontSize: 11, fontWeight: '700' }}>WhatsApp</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.phoneBtn}
                    onPress={() => Linking.openURL(`tel:${selectedApplicant.phone}`)}
                  >
                    <Ionicons name="call" size={13} color="#38bdf8" />
                    <Text style={{ color: '#38bdf8', fontSize: 11, fontWeight: '700' }}>Telepon</Text>
                  </TouchableOpacity>
                </View>

                {/* Section 1: Identitas KTP */}
                <View style={styles.dossierSectionCard}>
                  <Text style={styles.dossierSecTitle}>1. IDENTITAS DIRI (KTP)</Text>
                  <View style={styles.dossierGrid}>
                    <View style={styles.dossierItem}>
                      <Text style={styles.dossierLabel}>NIK</Text>
                      <Text style={styles.dossierVal}>{selectedApplicant.nik || '-'}</Text>
                    </View>
                    <View style={styles.dossierItem}>
                      <Text style={styles.dossierLabel}>TTL</Text>
                      <Text style={styles.dossierVal}>
                        {(selectedApplicant.birth_place || '-') + (selectedApplicant.birth_date ? `, ${selectedApplicant.birth_date}` : '')}
                      </Text>
                    </View>
                    <View style={styles.dossierItem}>
                      <Text style={styles.dossierLabel}>Gender</Text>
                      <Text style={styles.dossierVal}>{selectedApplicant.gender === 'perempuan' ? 'Perempuan' : 'Laki-laki'}</Text>
                    </View>
                    <View style={styles.dossierItem}>
                      <Text style={styles.dossierLabel}>Pendidikan</Text>
                      <Text style={styles.dossierVal}>{selectedApplicant.last_education || '-'}</Text>
                    </View>
                  </View>
                </View>

                {/* Section 2: Alamat & Kontak Darurat */}
                <View style={styles.dossierSectionCard}>
                  <Text style={styles.dossierSecTitle}>2. ALAMAT & KONTAK DARURAT</Text>
                  <Text style={styles.dossierLabel}>Alamat e-KTP</Text>
                  <Text style={[styles.dossierVal, { marginBottom: 8 }]}>{selectedApplicant.ktp_address || '-'}</Text>

                  <View style={styles.dossierGrid}>
                    <View style={styles.dossierItem}>
                      <Text style={styles.dossierLabel}>Kontak Darurat</Text>
                      <Text style={styles.dossierVal}>{selectedApplicant.emergency_contact_name || '-'}</Text>
                    </View>
                    <View style={styles.dossierItem}>
                      <Text style={styles.dossierLabel}>No. Darurat</Text>
                      <Text style={styles.dossierVal}>{selectedApplicant.emergency_contact_phone || '-'}</Text>
                    </View>
                  </View>
                </View>

                {/* Section 3: Payroll & BPJS */}
                <View style={styles.dossierSectionCard}>
                  <Text style={styles.dossierSecTitle}>3. PAYROLL & BPJS</Text>
                  <View style={styles.dossierGrid}>
                    <View style={styles.dossierItem}>
                      <Text style={styles.dossierLabel}>Bank & Rekening</Text>
                      <Text style={styles.dossierVal}>
                        {selectedApplicant.bank_name || '-'} {selectedApplicant.bank_account_number ? `(${selectedApplicant.bank_account_number})` : ''}
                      </Text>
                    </View>
                    <View style={styles.dossierItem}>
                      <Text style={styles.dossierLabel}>NPWP</Text>
                      <Text style={styles.dossierVal}>{selectedApplicant.npwp || '-'}</Text>
                    </View>
                  </View>
                </View>
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowDetailModal(false)}>
                  <Text style={styles.cancelBtnText}>Tutup</Text>
                </TouchableOpacity>

                {(!selectedApplicant.hired_user_id || selectedApplicant.status !== 'accepted') && (
                  <TouchableOpacity
                    style={styles.confirmHireBtn}
                    onPress={() => {
                      setShowDetailModal(false);
                      handleOpenHire(selectedApplicant);
                    }}
                  >
                    <Ionicons name="checkmark-circle" size={14} color="#fff" />
                    <Text style={styles.confirmHireBtnText}>Terima Bekerja</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* ===================================================================== */}
      {/* MODAL: TERIMA BEKERJA (HIRE APPLICANT)                                */}
      {/* ===================================================================== */}
      {showHireModal && hiringApplicant && (
        <Modal visible={showHireModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>Terima & Masukkan ke Manajemen User</Text>
                  <Text style={styles.modalSub}>Pelamar: {hiringApplicant.full_name}</Text>
                </View>
                <TouchableOpacity onPress={() => setShowHireModal(false)}>
                  <Ionicons name="close" size={22} color="#94a3b8" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody}>
                <Text style={styles.inputLabel}>Tentukan Jabatan / Hak Akses (Role)</Text>
                <View style={styles.rolePickerRow}>
                  <TouchableOpacity
                    style={[styles.roleBtn, hireRole === 'sales' && styles.roleBtnActive]}
                    onPress={() => setHireRole('sales')}
                  >
                    <Text style={[styles.roleBtnText, hireRole === 'sales' && styles.roleBtnTextActive]}>Sales</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.roleBtn, hireRole === 'team_leader' && styles.roleBtnActive]}
                    onPress={() => setHireRole('team_leader')}
                  >
                    <Text style={[styles.roleBtnText, hireRole === 'team_leader' && styles.roleBtnTextActive]}>Team Leader</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.roleBtn, hireRole === 'admin' && styles.roleBtnActive]}
                    onPress={() => setHireRole('admin')}
                  >
                    <Text style={[styles.roleBtnText, hireRole === 'admin' && styles.roleBtnTextActive]}>Admin</Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.inputLabel, { marginTop: 12 }]}>Penempatan Cabang Toko</Text>
                <View style={styles.storeList}>
                  {stores.map(st => {
                    const isChecked = hireStoreIds.includes(st.id);
                    return (
                      <TouchableOpacity
                        key={st.id}
                        style={[styles.storeItem, isChecked && styles.storeItemActive]}
                        onPress={() => toggleHireStore(st.id)}
                      >
                        <Ionicons
                          name={isChecked ? 'checkbox' : 'square-outline'}
                          size={18}
                          color={isChecked ? '#10b981' : '#64748b'}
                        />
                        <Text style={[styles.storeName, isChecked && styles.storeNameActive]}>{st.store_name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.inputLabel, { marginTop: 12 }]}>Kata Sandi Awal (Default: Sales123!)</Text>
                <TextInput
                  style={styles.formInput}
                  value={hirePassword}
                  onChangeText={setHirePassword}
                  placeholder="Sales123!"
                  placeholderTextColor="#64748b"
                />
                <Text style={{ fontSize: 10, color: '#94a3b8', marginTop: 4 }}>
                  Default password: <Text style={{ color: '#10b981', fontWeight: 'bold' }}>Sales123!</Text>. Karyawan dapat langsung login atau ubah sandi mandiri di profil.
                </Text>
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setShowHireModal(false)}
                  disabled={submittingHire}
                >
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmHireBtn, submittingHire && { opacity: 0.6 }]}
                  onPress={handleConfirmHire}
                  disabled={submittingHire}
                >
                  {submittingHire ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="checkmark-circle" size={14} color="#fff" />
                      <Text style={styles.confirmHireBtnText}>Konfirmasi Terima</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* ===================================================================== */}
      {/* MODAL: UNDANG PELAMAR VIA EMAIL                                       */}
      {/* ===================================================================== */}
      {showInviteModal && (
        <Modal visible={showInviteModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Undang Pelamar via Email</Text>
                <TouchableOpacity onPress={() => setShowInviteModal(false)}>
                  <Ionicons name="close" size={22} color="#94a3b8" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody}>
                <Text style={styles.inputLabel}>Nama Pelamar</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Nama Lengkap"
                  placeholderTextColor="#64748b"
                  value={inviteName}
                  onChangeText={setInviteName}
                />

                <Text style={[styles.inputLabel, { marginTop: 10 }]}>Email Pelamar</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="email@example.com"
                  placeholderTextColor="#64748b"
                  keyboardType="email-address"
                  value={inviteEmail}
                  onChangeText={setInviteEmail}
                />

                <Text style={[styles.inputLabel, { marginTop: 10 }]}>No. WhatsApp</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="081234567890"
                  placeholderTextColor="#64748b"
                  keyboardType="phone-pad"
                  value={invitePhone}
                  onChangeText={setInvitePhone}
                />
              </ScrollView>

              <View style={styles.modalFooter}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowInviteModal(false)}>
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.confirmHireBtn, { backgroundColor: '#0284c7' }]} onPress={handleCreateInvite}>
                  <Text style={styles.confirmHireBtnText}>Kirim Undangan</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  header: { padding: 14, backgroundColor: '#0f172a', borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  backBtn: { marginRight: 10, padding: 4 },
  title: { fontSize: 17, fontWeight: '800', color: '#fff' },
  subtitle: { fontSize: 11, color: '#94a3b8', marginTop: 1 },
  tabBar: { flexDirection: 'row', backgroundColor: '#020617', padding: 4, borderRadius: 12, gap: 6 },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderRadius: 8, gap: 6 },
  tabBtnActive: { backgroundColor: 'rgba(16, 185, 129, 0.15)', borderWidth: 1, borderColor: '#10b981' },
  tabBtnText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  tabBtnTextActive: { color: '#10b981', fontWeight: '800' },
  content: { padding: 14, paddingBottom: 40 },

  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  searchInputBox: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#0f172a', borderRadius: 12, paddingHorizontal: 10, borderWidth: 1, borderColor: '#1e293b' },
  searchInput: { flex: 1, color: '#fff', fontSize: 12, paddingVertical: 8, marginLeft: 6 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#059669', paddingHorizontal: 12, borderRadius: 12, justifyContent: 'center' },
  addBtnText: { color: '#fff', fontSize: 11, fontWeight: '700' },

  filterScroll: { marginBottom: 12 },
  filterChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, backgroundColor: '#0f172a', borderWidth: 1, borderColor: '#1e293b', marginRight: 6 },
  filterChipActive: { backgroundColor: 'rgba(16, 185, 129, 0.2)', borderColor: '#10b981' },
  filterChipText: { color: '#94a3b8', fontSize: 10, fontWeight: '600' },
  filterChipTextActive: { color: '#10b981', fontWeight: '700' },

  emptyCard: { backgroundColor: '#0f172a', borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 1, borderColor: '#1e293b', marginTop: 10 },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: '#fff', marginTop: 8 },
  emptySub: { fontSize: 11, color: '#94a3b8', textAlign: 'center', marginTop: 4 },

  card: { backgroundColor: '#0f172a', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#1e293b', marginBottom: 10 },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTitle: { fontSize: 13, fontWeight: '700', color: '#fff' },
  cardDept: { fontSize: 10, color: '#94a3b8', marginTop: 2 },
  cardEmail: { fontSize: 10, color: '#38bdf8', fontFamily: 'monospace', marginTop: 2 },
  cardJobTag: { fontSize: 10, color: '#a7f3d0', marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  statusBadgeText: { fontSize: 9, fontWeight: '800' },

  quotaBox: { backgroundColor: 'rgba(2,6,23,0.5)', padding: 8, borderRadius: 8, marginVertical: 8, gap: 4 },
  quotaRow: { flexDirection: 'row', justifyContent: 'space-between' },
  quotaLabel: { fontSize: 10, color: '#94a3b8' },
  quotaVal: { fontSize: 10, color: '#fff', fontWeight: '700' },
  quotaDate: { fontSize: 10, color: '#cbd5e1', fontFamily: 'monospace' },
  descText: { fontSize: 11, color: '#cbd5e1', marginBottom: 8, lineHeight: 15 },

  dossierRow: { flexDirection: 'row', gap: 10, marginVertical: 6 },
  dossierMini: { fontSize: 10, color: '#cbd5e1' },

  cardActionsRow: { flexDirection: 'row', gap: 6, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#1e293b', alignItems: 'center' },
  inviteActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 5, paddingHorizontal: 8, backgroundColor: 'rgba(56,189,248,0.1)', borderRadius: 6, borderWidth: 1, borderColor: 'rgba(56,189,248,0.3)' },
  inviteActionText: { color: '#38bdf8', fontSize: 10, fontWeight: '700' },
  editActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 5, paddingHorizontal: 8, backgroundColor: 'rgba(16,185,129,0.1)', borderRadius: 6, borderWidth: 1, borderColor: 'rgba(16,185,129,0.3)' },
  editActionText: { color: '#10b981', fontSize: 10, fontWeight: '700' },
  deleteActionBtn: { padding: 5, backgroundColor: 'rgba(244,63,94,0.1)', borderRadius: 6 },

  detailActionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 6, backgroundColor: 'rgba(56,189,248,0.1)', borderRadius: 8, borderWidth: 1, borderColor: 'rgba(56,189,248,0.3)' },
  detailActionText: { color: '#38bdf8', fontSize: 10, fontWeight: '700' },
  hireActionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 6, backgroundColor: '#059669', borderRadius: 8 },
  hireActionText: { color: '#fff', fontSize: 10, fontWeight: '700' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: 16 },
  modalContainer: { backgroundColor: '#0f172a', borderRadius: 20, borderWidth: 1, borderColor: '#1e293b', maxHeight: '88%', overflow: 'hidden' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  modalTitle: { fontSize: 14, fontWeight: '800', color: '#fff' },
  modalSub: { fontSize: 10, color: '#94a3b8', marginTop: 2 },
  modalBody: { padding: 16 },
  modalFooter: { flexDirection: 'row', gap: 10, padding: 14, borderTopWidth: 1, borderTopColor: '#1e293b', backgroundColor: '#0b1120' },
  cancelBtn: { flex: 1, backgroundColor: '#1e293b', paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  cancelBtnText: { color: '#94a3b8', fontSize: 11, fontWeight: '700' },
  confirmHireBtn: { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#059669', paddingVertical: 10, borderRadius: 8 },
  confirmHireBtnText: { color: '#fff', fontSize: 11, fontWeight: '800' },

  inputLabel: { fontSize: 11, fontWeight: '700', color: '#cbd5e1', marginBottom: 4 },
  formInput: { backgroundColor: '#020617', borderWidth: 1, borderColor: '#334155', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, color: '#fff', fontSize: 12 },

  quickContactBar: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  waBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: 'rgba(37,211,102,0.1)', paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(37,211,102,0.3)' },
  phoneBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: 'rgba(56,189,248,0.1)', paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(56,189,248,0.3)' },

  dossierSectionCard: { backgroundColor: 'rgba(2,6,23,0.6)', padding: 10, borderRadius: 10, borderWidth: 1, borderColor: '#1e293b', marginBottom: 10 },
  dossierSecTitle: { fontSize: 10, fontWeight: '800', color: '#10b981', letterSpacing: 0.5, marginBottom: 6 },
  dossierGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dossierItem: { width: '47%' },
  dossierLabel: { fontSize: 9, color: '#64748b', fontWeight: '700', textTransform: 'uppercase' },
  dossierVal: { fontSize: 11, color: '#f8fafc', fontWeight: '600' },

  rolePickerRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  roleBtn: { flex: 1, paddingVertical: 8, backgroundColor: '#020617', borderRadius: 8, borderWidth: 1, borderColor: '#334155', alignItems: 'center' },
  roleBtnActive: { backgroundColor: 'rgba(16,185,129,0.15)', borderColor: '#10b981' },
  roleBtnText: { color: '#94a3b8', fontSize: 10, fontWeight: '600' },
  roleBtnTextActive: { color: '#10b981', fontWeight: '800' },

  storeList: { maxHeight: 120, borderWidth: 1, borderColor: '#1e293b', borderRadius: 8, padding: 4, backgroundColor: '#020617' },
  storeItem: { flexDirection: 'row', alignItems: 'center', padding: 6, gap: 8, borderRadius: 6 },
  storeItemActive: { backgroundColor: 'rgba(16,185,129,0.1)' },
  storeName: { color: '#cbd5e1', fontSize: 11 },
  storeNameActive: { color: '#10b981', fontWeight: '700' },
});

