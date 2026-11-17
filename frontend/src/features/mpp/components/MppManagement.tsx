import React, { useState, useEffect, useMemo } from 'react';
import { 
  Briefcase, 
  Users, 
  UserPlus, 
  Plus, 
  Search, 
  Filter, 
  Pencil, 
  Trash2, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Calendar, 
  Building2, 
  ShieldCheck, 
  Home,
  CreditCard,
  Mail, 
  Phone, 
  Copy, 
  ExternalLink, 
  FileText, 
  Eye, 
  X, 
  Check, 
  Send, 
  Store, 
  AlertCircle,
  HelpCircle,
  Sparkles,
  ArrowRight,
  TrendingUp,
  UserCheck,
  RefreshCw,
  Paperclip,
  Camera,
  Loader2,
  Download,
  Upload,
  Folder,
  QrCode,
  Smartphone,
  Globe
} from 'lucide-react';
import { supabase, createSalesOrAdminUser } from '../../../lib/supabase';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import { 
  JobOpening, 
  Applicant, 
  HIERARCHY_LEVELS, 
  DEPARTMENTS, 
  APPLICANT_STATUSES 
} from '../types';

interface StoreItem {
  id: string;
  store_name: string;
  store_code: string;
  address: string;
}

interface MppManagementProps {
  activeSubTab?: 'jobs' | 'applicants';
  onSubTabChange?: (tab: 'jobs' | 'applicants') => void;
}

export function MppManagement({ activeSubTab = 'jobs', onSubTabChange }: MppManagementProps) {
  const { user } = useAuthStore();
  const { hasOperationAccess, hasMenuAccess } = useRbacStore();

  const userRole = user?.role;
  const canViewJobs = hasMenuAccess(userRole, 'mpp_jobs');
  const canViewApplicants = hasMenuAccess(userRole, 'mpp_applicants');

  const canCreateJob = hasOperationAccess(userRole, 'mpp_jobs', 'create');
  const canEditJob = hasOperationAccess(userRole, 'mpp_jobs', 'edit');
  const canDeleteJob = hasOperationAccess(userRole, 'mpp_jobs', 'delete');

  const canCreateApplicant = hasOperationAccess(userRole, 'mpp_applicants', 'create');
  const canEditApplicant = hasOperationAccess(userRole, 'mpp_applicants', 'edit');
  const canDeleteApplicant = hasOperationAccess(userRole, 'mpp_applicants', 'delete');

  const defaultSubTab: 'jobs' | 'applicants' = canViewJobs ? 'jobs' : (canViewApplicants ? 'applicants' : 'jobs');
  const [internalSubTab, setInternalSubTab] = useState<'jobs' | 'applicants'>(defaultSubTab);

  const currentSubTab = useMemo(() => {
    const candidate = activeSubTab || internalSubTab;
    if (candidate === 'jobs' && canViewJobs) return 'jobs';
    if (candidate === 'applicants' && canViewApplicants) return 'applicants';
    return defaultSubTab;
  }, [activeSubTab, internalSubTab, canViewJobs, canViewApplicants, defaultSubTab]);

  const handleTabSwitch = (tab: 'jobs' | 'applicants') => {
    setInternalSubTab(tab);
    if (onSubTabChange) onSubTabChange(tab);
  };

  // Data States
  const [jobs, setJobs] = useState<JobOpening[]>([]);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filters
  const [jobSearch, setJobSearch] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState<string>('all');
  const [applicantSearch, setApplicantSearch] = useState('');
  const [applicantJobFilter, setApplicantJobFilter] = useState<string>('all');
  const [applicantStatusFilter, setApplicantStatusFilter] = useState<string>('all');

  // Modals
  const [showJobModal, setShowJobModal] = useState(false);
  const [editingJob, setEditingJob] = useState<JobOpening | null>(null);

  const [showApplicantModal, setShowApplicantModal] = useState(false);
  const [editingApplicant, setEditingApplicant] = useState<Applicant | null>(null);

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteJobId, setInviteJobId] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [generatedInviteLink, setGeneratedInviteLink] = useState<string | null>(null);
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [detectedLanIp, setDetectedLanIp] = useState<string>('192.168.88.178');
  const [detectedAppUrl, setDetectedAppUrl] = useState<string>('http://192.168.88.178:5173');
  const [inviteBaseUrl, setInviteBaseUrl] = useState<string>(() => {
    const saved = localStorage.getItem('mpp_invite_base_url');
    if (saved && !saved.includes('localhost') && !saved.includes('127.0.0.1') && !saved.includes('192.168.0.108')) {
      return saved;
    }
    if (typeof window !== 'undefined' && window.location.hostname && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return `${window.location.protocol}//${window.location.hostname}:${window.location.port || '5173'}`;
    }
    return import.meta.env.VITE_PUBLIC_APP_URL || 'http://192.168.88.178:5173';
  });
  const [customBaseUrlInput, setCustomBaseUrlInput] = useState<string>('');
  const [showCustomUrlInput, setShowCustomUrlInput] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [isSendingAutoEmail, setIsSendingAutoEmail] = useState(false);
  const [autoEmailResult, setAutoEmailResult] = useState<{
    success: boolean;
    message: string;
    needsAppPassword?: boolean;
    helpUrl?: string;
  } | null>(null);

  const handleUpdateBaseUrl = (newBaseUrl: string) => {
    const cleanBase = newBaseUrl.trim().replace(/\/$/, '');
    setInviteBaseUrl(cleanBase);
    localStorage.setItem('mpp_invite_base_url', cleanBase);
    if (generatedToken) {
      setGeneratedInviteLink(`${cleanBase}/?apply=${generatedToken}`);
    }
  };

  // Automatically fetch active LAN IP & network information on load
  useEffect(() => {
    fetch('/api/v1/mpp/network-info')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.app_url) {
          setDetectedLanIp(data.lan_ip);
          setDetectedAppUrl(data.app_url);
          setInviteBaseUrl((prev) => {
            if (!prev || prev.includes('localhost') || prev.includes('127.0.0.1') || prev.includes('192.168.0.108')) {
              localStorage.setItem('mpp_invite_base_url', data.app_url);
              return data.app_url;
            }
            return prev;
          });
        }
      })
      .catch((err) => console.warn('Network info fetch error:', err));
  }, []);

  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedApplicant, setSelectedApplicant] = useState<Applicant | null>(null);

  // Document / Lightbox Preview Modal State
  const [filePreview, setFilePreview] = useState<{
    isOpen: boolean;
    title: string;
    url: string;
    type: 'image' | 'pdf' | 'other';
    fileName: string;
  } | null>(null);

  const [showHireModal, setShowHireModal] = useState(false);
  const [hiringApplicant, setHiringApplicant] = useState<Applicant | null>(null);
  const [hireRole, setHireRole] = useState<'sales' | 'team_leader' | 'admin'>('sales');
  const [hireStoreIds, setHireStoreIds] = useState<string[]>([]);
  const [hireStoreFilter, setHireStoreFilter] = useState('');
  const [hirePassword, setHirePassword] = useState('Sales123!');
  const [submittingHire, setSubmittingHire] = useState(false);
  const [hireError, setHireError] = useState<string | null>(null);
  const [hireSuccessInfo, setHireSuccessInfo] = useState<{ email: string; pwd: string; name: string } | null>(null);

  // Job Form State
  const [jobTitle, setJobTitle] = useState('');
  const [jobHierarchy, setJobHierarchy] = useState<string>('Staff / Pelaksana');
  const [jobQuota, setJobQuota] = useState(1);
  const [jobStartDate, setJobStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [jobEndDate, setJobEndDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [jobStatus, setJobStatus] = useState<'open' | 'closed' | 'draft'>('open');
  const [jobDepartment, setJobDepartment] = useState('Sales & Operasional Toko');
  const [jobDescription, setJobDescription] = useState('');
  const [jobRequirements, setJobRequirements] = useState('');

  // Applicant Manual Form State
  const [applicantModalTab, setApplicantModalTab] = useState<'account' | 'identity' | 'address' | 'payroll' | 'documents'>('account');
  const [appFullName, setAppFullName] = useState('');
  const [appEmail, setAppEmail] = useState('');
  const [appPhone, setAppPhone] = useState('');
  const [appJobId, setAppJobId] = useState('');
  const [appStatus, setAppStatus] = useState<Applicant['status']>('submitted');
  const [appNotes, setAppNotes] = useState('');
  // 21 personal fields
  const [appNik, setAppNik] = useState('');
  const [appBirthPlace, setAppBirthPlace] = useState('');
  const [appBirthDate, setAppBirthDate] = useState('');
  const [appGender, setAppGender] = useState<'laki_laki' | 'perempuan'>('laki_laki');
  const [appReligion, setAppReligion] = useState('islam');
  const [appMaritalStatus, setAppMaritalStatus] = useState('belum_menikah');
  const [appBloodType, setAppBloodType] = useState('O');
  const [appLastEducation, setAppLastEducation] = useState('SMA / SMK');
  const [appMajor, setAppMajor] = useState('');
  const [appKtpAddress, setAppKtpAddress] = useState('');
  const [appDomicileAddress, setAppDomicileAddress] = useState('');
  const [appPostalCode, setAppPostalCode] = useState('');
  const [appEmergName, setAppEmergName] = useState('');
  const [appEmergPhone, setAppEmergPhone] = useState('');
  const [appEmergRelation, setAppEmergRelation] = useState('Orang Tua');
  const [appBankName, setAppBankName] = useState('BCA');
  const [appBankAccountNumber, setAppBankAccountNumber] = useState('');
  const [appBankAccountHolder, setAppBankAccountHolder] = useState('');
  const [appNpwp, setAppNpwp] = useState('');
  const [appBpjsTk, setAppBpjsTk] = useState('');
  const [appBpjsKes, setAppBpjsKes] = useState('');
  // Uploaded files
  const [appKtpPhotoUrl, setAppKtpPhotoUrl] = useState('');
  const [appSelfiePhotoUrl, setAppSelfiePhotoUrl] = useState('');
  const [appCvResumeUrl, setAppCvResumeUrl] = useState('');
  const [appEducationCertUrl, setAppEducationCertUrl] = useState('');

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);

      // 1. Fetch Stores
      const { data: storeData } = await supabase
        .from('stores')
        .select('id, store_name, store_code, address')
        .order('store_name', { ascending: true });
      if (storeData) setStores(storeData);

      // 2. Fetch Jobs
      const { data: jobData, error: jobErr } = await supabase
        .from('mpp_job_openings')
        .select('*')
        .order('created_at', { ascending: false });
      if (jobErr) console.warn('Fetch jobs error:', jobErr.message);

      // 3. Fetch Applicants
      const { data: appData, error: appErr } = await supabase
        .from('mpp_applicants')
        .select('*')
        .order('created_at', { ascending: false });
      if (appErr) console.warn('Fetch applicants error:', appErr.message);

      // Aggregate counts
      const applicantsList: Applicant[] = appData || [];
      const jobsList: JobOpening[] = (jobData || []).map(j => {
        const appForThisJob = applicantsList.filter(a => a.job_id === j.id);
        const acceptedForThisJob = appForThisJob.filter(a => a.status === 'accepted');
        return {
          ...j,
          applicant_count: appForThisJob.length,
          accepted_count: acceptedForThisJob.length,
        };
      });

      setJobs(jobsList);
      setApplicants(applicantsList);
      setLoading(false);
    } catch (err: any) {
      console.error('fetchInitialData error:', err);
      setLoading(false);
    }
  };

  // JOB CRUD HANDLERS
  const handleOpenAddJob = () => {
    setEditingJob(null);
    setJobTitle('');
    setJobHierarchy('Staff / Pelaksana');
    setJobQuota(1);
    setJobStartDate(new Date().toISOString().split('T')[0]);
    setJobEndDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    setJobStatus('open');
    setJobDepartment('Sales & Operasional Toko');
    setJobDescription('');
    setJobRequirements('');
    setShowJobModal(true);
  };

  const handleOpenEditJob = (job: JobOpening) => {
    setEditingJob(job);
    setJobTitle(job.job_title);
    setJobHierarchy(job.hierarchy_level);
    setJobQuota(job.quota);
    setJobStartDate(job.start_date);
    setJobEndDate(job.end_date);
    setJobStatus(job.status);
    setJobDepartment(job.department);
    setJobDescription(job.description || '');
    setJobRequirements(job.requirements || '');
    setShowJobModal(true);
  };

  const handleSaveJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobTitle.trim()) {
      alert('Nama lowongan pekerjaan wajib diisi.');
      return;
    }

    try {
      const payload = {
        job_title: jobTitle.trim(),
        hierarchy_level: jobHierarchy,
        quota: Number(jobQuota) || 1,
        start_date: jobStartDate,
        end_date: jobEndDate,
        status: jobStatus,
        department: jobDepartment,
        description: jobDescription.trim() || null,
        requirements: jobRequirements.trim() || null,
        updated_at: new Date().toISOString(),
      };

      if (editingJob) {
        const { error } = await supabase
          .from('mpp_job_openings')
          .update(payload)
          .eq('id', editingJob.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('mpp_job_openings')
          .insert([payload]);
        if (error) throw error;
      }

      setShowJobModal(false);
      fetchInitialData();
    } catch (err: any) {
      alert('Gagal menyimpan lowongan: ' + err.message);
    }
  };

  const handleDeleteJob = async (id: string, title: string) => {
    if (!window.confirm(`Yakin ingin menghapus lowongan pekerjaan "${title}"? Data pelamar yang terhubung akan dilepas asosiasinya.`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('mpp_job_openings')
        .delete()
        .eq('id', id);
      if (error) throw error;
      fetchInitialData();
    } catch (err: any) {
      alert('Gagal menghapus lowongan: ' + err.message);
    }
  };

  // APPLICANT INVITATION HANDLER
  const handleOpenInviteModal = (defaultJobId?: string) => {
    setInviteJobId(defaultJobId || (jobs.length > 0 ? jobs[0].id : ''));
    setInviteName('');
    setInviteEmail('');
    setInvitePhone('');
    setGeneratedInviteLink(null);
    setGeneratedToken(null);
    setCopyFeedback(false);
    setAutoEmailResult(null);
    setIsSendingAutoEmail(false);
    setShowInviteModal(true);
  };

  const handleSendAutoEmail = async (overrideLink?: string) => {
    let link = overrideLink || generatedInviteLink;
    if (!link || !inviteEmail) return;

    // Sanitize link so that candidate never receives an unroutable localhost or obsolete IP address
    if (link.includes('localhost') || link.includes('127.0.0.1') || link.includes('192.168.0.108')) {
      const activeBase = detectedAppUrl || 'http://192.168.88.178:5173';
      link = link.replace(/https?:\/\/(localhost|127\.0\.0\.1|192\.168\.0\.108)(:\d+)?/, activeBase);
    }

    try {
      setIsSendingAutoEmail(true);
      setAutoEmailResult(null);

      const job = jobs.find((j) => j.id === inviteJobId);
      const getApiUrl = () => {
        // Use Vite proxy directly when available
        return '/api/v1';
      };
      const apiUrl = getApiUrl();

      const res = await fetch(`${apiUrl}/mpp/send-invite-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to_email: inviteEmail.trim(),
          applicant_name: inviteName.trim(),
          job_title: job?.job_title || 'Kandidat',
          invite_link: link,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setAutoEmailResult({
          success: false,
          message: data.error || 'Gagal mengirim email via server Gmail.',
          needsAppPassword: data.needs_app_password,
          helpUrl: data.help_url,
        });
      } else {
        setAutoEmailResult({
          success: true,
          message: data.message || `Email undangan resmi berhasil dikirimkan ke ${inviteEmail}!`,
        });
      }
    } catch (err: any) {
      const errMsg = err?.message || '';
      let friendlyMsg = errMsg || 'Gagal menghubungi server API.';
      if (errMsg.toLowerCase().includes('failed to fetch')) {
        friendlyMsg = 'Gagal terhubung ke Server API backend (Port 8080). Pastikan backend Go sedang aktif di terminal (go run cmd/api/main.go).';
      }
      setAutoEmailResult({
        success: false,
        message: friendlyMsg,
      });
    } finally {
      setIsSendingAutoEmail(false);
    }
  };

  const handleCreateInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim() || !inviteJobId) {
      alert('Nama, Email, dan Lowongan Pekerjaan wajib ditentukan.');
      return;
    }

    try {
      // Generate a unique token
      const token = 'mpp_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
      setGeneratedToken(token);
      
      let origin = (inviteBaseUrl || '').trim().replace(/\/$/, '');
      if (!origin || origin.includes('localhost') || origin.includes('127.0.0.1') || origin.includes('192.168.0.108')) {
        origin = detectedAppUrl || 'http://192.168.88.178:5173';
      }
      const inviteUrl = `${origin}/?apply=${token}`;

      const payload = {
        job_id: inviteJobId,
        full_name: inviteName.trim(),
        email: inviteEmail.trim().toLowerCase(),
        phone: invitePhone.trim() || '08',
        invitation_token: token,
        invitation_status: 'invited',
        invitation_sent_at: new Date().toISOString(),
        status: 'invited',
        notes: `Undangan formulir biodata dikirimkan pada ${new Date().toLocaleString('id-ID')}`,
      };

      const { error } = await supabase
        .from('mpp_applicants')
        .insert([payload]);

      if (error) throw error;

      setGeneratedInviteLink(inviteUrl);
      fetchInitialData();
      handleSendAutoEmail(inviteUrl);
    } catch (err: any) {
      alert('Gagal membuat undangan: ' + err.message);
    }
  };

  const handleCopyLink = () => {
    if (!generatedInviteLink) return;
    navigator.clipboard.writeText(generatedInviteLink);
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2500);
  };

  // Convert Data URL (Base64) to Object Blob URL to bypass browser top-level navigation blocks
  const convertDataUrlToBlobUrl = (dataUrl: string): { blobUrl: string; mimeType: string } => {
    if (!dataUrl || !dataUrl.startsWith('data:')) {
      return { blobUrl: dataUrl || '', mimeType: '' };
    }
    try {
      const parts = dataUrl.split(';base64,');
      const mimeType = parts[0].split(':')[1] || 'application/octet-stream';
      const byteCharacters = atob(parts[1]);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: mimeType });
      return { blobUrl: URL.createObjectURL(blob), mimeType };
    } catch (err) {
      console.error('Error converting Data URL to Blob:', err);
      return { blobUrl: dataUrl, mimeType: '' };
    }
  };

  const handlePreviewApplicantFile = (dataUrl: string, title: string, fileName: string) => {
    if (!dataUrl) return;
    const isPdf = dataUrl.startsWith('data:application/pdf') || dataUrl.toLowerCase().includes('.pdf');
    const isImage = dataUrl.startsWith('data:image') || /\.(jpg|jpeg|png|webp|gif)$/i.test(dataUrl);

    const { blobUrl } = convertDataUrlToBlobUrl(dataUrl);
    setFilePreview({
      isOpen: true,
      title,
      url: blobUrl,
      type: isPdf ? 'pdf' : isImage ? 'image' : 'other',
      fileName,
    });
  };

  const handleOpenApplicantFileInNewTab = (dataUrl: string) => {
    if (!dataUrl) return;
    const { blobUrl } = convertDataUrlToBlobUrl(dataUrl);
    const newTab = window.open(blobUrl, '_blank');
    if (!newTab || newTab.closed || typeof newTab.closed === 'undefined') {
      alert('Popup diblokir oleh browser. Silakan izinkan pop-up di pengaturan browser Anda.');
    }
  };

  const handleDownloadApplicantFile = (dataUrl: string, fileName: string) => {
    if (!dataUrl) return;
    const { blobUrl } = convertDataUrlToBlobUrl(dataUrl);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // APPLICANT MANUAL ADD / EDIT
  const handleOpenAddApplicant = () => {
    setEditingApplicant(null);
    setApplicantModalTab('account');
    setAppFullName('');
    setAppEmail('');
    setAppPhone('');
    setAppJobId(jobs.length > 0 ? jobs[0].id : '');
    setAppStatus('submitted');
    setAppNotes('');
    setAppNik('');
    setAppBirthPlace('');
    setAppBirthDate('');
    setAppGender('laki_laki');
    setAppReligion('islam');
    setAppMaritalStatus('belum_menikah');
    setAppBloodType('O');
    setAppLastEducation('SMA / SMK');
    setAppMajor('');
    setAppKtpAddress('');
    setAppDomicileAddress('');
    setAppPostalCode('');
    setAppEmergName('');
    setAppEmergPhone('');
    setAppEmergRelation('Orang Tua');
    setAppBankName('BCA');
    setAppBankAccountNumber('');
    setAppBankAccountHolder('');
    setAppNpwp('');
    setAppBpjsTk('');
    setAppBpjsKes('');
    setAppKtpPhotoUrl('');
    setAppSelfiePhotoUrl('');
    setAppCvResumeUrl('');
    setAppEducationCertUrl('');
    setShowApplicantModal(true);
  };

  const handleOpenEditApplicant = (app: Applicant) => {
    setEditingApplicant(app);
    setApplicantModalTab('account');
    setAppFullName(app.full_name);
    setAppEmail(app.email);
    setAppPhone(app.phone);
    setAppJobId(app.job_id || '');
    setAppStatus(app.status);
    setAppNotes(app.notes || '');
    setAppNik(app.nik || '');
    setAppBirthPlace(app.birth_place || '');
    setAppBirthDate(app.birth_date || '');
    setAppGender(app.gender || 'laki_laki');
    setAppReligion(app.religion || 'islam');
    setAppMaritalStatus(app.marital_status || 'belum_menikah');
    setAppBloodType(app.blood_type || 'O');
    setAppLastEducation(app.last_education || 'SMA / SMK');
    setAppMajor(app.major || '');
    setAppKtpAddress(app.ktp_address || '');
    setAppDomicileAddress(app.domicile_address || '');
    setAppPostalCode(app.postal_code || '');
    setAppEmergName(app.emergency_contact_name || '');
    setAppEmergPhone(app.emergency_contact_phone || '');
    setAppEmergRelation(app.emergency_contact_relation || 'Orang Tua');
    setAppBankName(app.bank_name || 'BCA');
    setAppBankAccountNumber(app.bank_account_number || '');
    setAppBankAccountHolder(app.bank_account_holder || '');
    setAppNpwp(app.npwp || '');
    setAppBpjsTk(app.bpjs_ketenagakerjaan || '');
    setAppBpjsKes(app.bpjs_kesehatan || '');
    setAppKtpPhotoUrl(app.ktp_photo_url || '');
    setAppSelfiePhotoUrl(app.selfie_photo_url || '');
    setAppCvResumeUrl(app.cv_resume_url || '');
    setAppEducationCertUrl(app.education_certificate_url || '');
    setShowApplicantModal(true);
  };

  const handleModalFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('Ukuran file maksimal 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setter(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveApplicant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appFullName.trim() || !appEmail.trim()) {
      alert('Nama dan Email pelamar wajib diisi.');
      return;
    }

    try {
      let finalKtp = appKtpPhotoUrl;
      let finalSelfie = appSelfiePhotoUrl;
      let finalCv = appCvResumeUrl;
      let finalEdu = appEducationCertUrl;
      let gdriveFolder = editingApplicant?.gdrive_folder_url || null;
      let gdriveKtp = editingApplicant?.gdrive_ktp_url || null;
      let gdriveSelfie = editingApplicant?.gdrive_selfie_url || null;
      let gdriveCv = editingApplicant?.gdrive_cv_url || null;
      let gdriveEdu = editingApplicant?.gdrive_education_url || null;

      // Check if any files need uploading
      const filesToUpload: Array<{ key: string; name: string; mime_type: string; base64: string }> = [];
      const parseDataUrl = (dataUrl: string) => {
        const matches = dataUrl.match(/^data:(.+?);base64,(.+)$/);
        if (matches) {
          return { mime_type: matches[1], base64: matches[2] };
        }
        return null;
      };

      if (appKtpPhotoUrl && appKtpPhotoUrl.startsWith('data:')) {
        const parsed = parseDataUrl(appKtpPhotoUrl);
        if (parsed) filesToUpload.push({ key: 'ktp', name: 'Foto_KTP.png', mime_type: parsed.mime_type, base64: parsed.base64 });
      }
      if (appSelfiePhotoUrl && appSelfiePhotoUrl.startsWith('data:')) {
        const parsed = parseDataUrl(appSelfiePhotoUrl);
        if (parsed) filesToUpload.push({ key: 'selfie', name: 'Pas_Foto.png', mime_type: parsed.mime_type, base64: parsed.base64 });
      }
      if (appCvResumeUrl && appCvResumeUrl.startsWith('data:')) {
        const parsed = parseDataUrl(appCvResumeUrl);
        if (parsed) filesToUpload.push({ key: 'cv', name: 'CV_Resume.pdf', mime_type: parsed.mime_type, base64: parsed.base64 });
      }
      if (appEducationCertUrl && appEducationCertUrl.startsWith('data:')) {
        const parsed = parseDataUrl(appEducationCertUrl);
        if (parsed) filesToUpload.push({ key: 'education', name: 'Ijazah.pdf', mime_type: parsed.mime_type, base64: parsed.base64 });
      }

      if (filesToUpload.length > 0) {
        try {
          const getApiUrl = () => {
            return '/api/v1';
          };
          const apiUrl = getApiUrl();

          const uploadRes = await fetch(`${apiUrl}/mpp/upload-applicant-documents`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              applicant_name: appFullName.trim(),
              phone: appPhone.trim() || '08',
              files: filesToUpload,
            }),
          });

          if (uploadRes.ok) {
            const uploadData = await uploadRes.json();
            if (uploadData.success && uploadData.files) {
              if (uploadData.folder_url) gdriveFolder = uploadData.folder_url;
              if (uploadData.files.ktp) {
                finalKtp = uploadData.files.ktp.url;
                if (uploadData.files.ktp.source === 'gdrive' || uploadData.files.ktp.url.includes('drive.google.com')) gdriveKtp = uploadData.files.ktp.url;
              }
              if (uploadData.files.selfie) {
                finalSelfie = uploadData.files.selfie.url;
                if (uploadData.files.selfie.source === 'gdrive' || uploadData.files.selfie.url.includes('drive.google.com')) gdriveSelfie = uploadData.files.selfie.url;
              }
              if (uploadData.files.cv) {
                finalCv = uploadData.files.cv.url;
                if (uploadData.files.cv.source === 'gdrive' || uploadData.files.cv.url.includes('drive.google.com')) gdriveCv = uploadData.files.cv.url;
              }
              if (uploadData.files.education) {
                finalEdu = uploadData.files.education.url;
                if (uploadData.files.education.source === 'gdrive' || uploadData.files.education.url.includes('drive.google.com')) gdriveEdu = uploadData.files.education.url;
              }
            }
          }
        } catch (uploadErr) {
          console.warn('Backend file upload fallback:', uploadErr);
        }
      }

      const payload: any = {
        full_name: appFullName.trim(),
        email: appEmail.trim().toLowerCase(),
        phone: appPhone.trim(),
        job_id: appJobId || null,
        status: appStatus,
        notes: appNotes.trim() || null,
        nik: appNik.trim() || null,
        birth_place: appBirthPlace.trim() || null,
        birth_date: appBirthDate || null,
        gender: appGender,
        religion: appReligion,
        marital_status: appMaritalStatus,
        blood_type: appBloodType,
        last_education: appLastEducation,
        major: appMajor.trim() || null,
        ktp_address: appKtpAddress.trim() || null,
        domicile_address: appDomicileAddress.trim() || null,
        postal_code: appPostalCode.trim() || null,
        emergency_contact_name: appEmergName.trim() || null,
        emergency_contact_phone: appEmergPhone.trim() || null,
        emergency_contact_relation: appEmergRelation,
        bank_name: appBankName,
        bank_account_number: appBankAccountNumber.trim() || null,
        bank_account_holder: appBankAccountHolder.trim() || null,
        npwp: appNpwp.trim() || null,
        bpjs_ketenagakerjaan: appBpjsTk.trim() || null,
        bpjs_kesehatan: appBpjsKes.trim() || null,
        ktp_photo_url: finalKtp || null,
        selfie_photo_url: finalSelfie || null,
        cv_resume_url: finalCv || null,
        education_certificate_url: finalEdu || null,
        gdrive_folder_url: gdriveFolder,
        gdrive_ktp_url: gdriveKtp,
        gdrive_selfie_url: gdriveSelfie,
        gdrive_cv_url: gdriveCv,
        gdrive_education_url: gdriveEdu,
        updated_at: new Date().toISOString(),
      };

      if (editingApplicant) {
        const { error } = await supabase
          .from('mpp_applicants')
          .update(payload)
          .eq('id', editingApplicant.id);
        if (error) throw error;
      } else {
        payload.invitation_status = 'submitted';
        const { error } = await supabase
          .from('mpp_applicants')
          .insert([payload]);
        if (error) throw error;
      }

      setShowApplicantModal(false);
      fetchInitialData();
    } catch (err: any) {
      alert('Gagal menyimpan data pelamar: ' + err.message);
    }
  };

  const handleDeleteApplicant = async (id: string, name: string) => {
    if (!window.confirm(`Yakin ingin menghapus berkas pelamar "${name}"?`)) return;

    try {
      const { error } = await supabase
        .from('mpp_applicants')
        .delete()
        .eq('id', id);
      if (error) throw error;
      fetchInitialData();
    } catch (err: any) {
      alert('Gagal menghapus pelamar: ' + err.message);
    }
  };

  // HIRE APPLICANT -> AUTOMATICALLY POPULATE MANAJEMEN USER (public.profiles & auth)
  const handleOpenHireModal = (applicant: Applicant) => {
    setHiringApplicant(applicant);
    setHireRole('sales');
    setHireStoreIds(stores.length > 0 ? [stores[0].id] : []);
    setHireStoreFilter('');
    setHirePassword('Sales123!');
    setHireError(null);
    setHireSuccessInfo(null);
    setShowHireModal(true);
  };

  const toggleHireStoreSelection = (storeId: string) => {
    setHireStoreIds(prev => 
      prev.includes(storeId) ? prev.filter(id => id !== storeId) : [...prev, storeId]
    );
  };

  const handleConfirmHire = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hiringApplicant) return;

    try {
      setSubmittingHire(true);
      setHireError(null);

      const cleanEmail = hiringApplicant.email.toLowerCase().trim();
      const cleanFullName = hiringApplicant.full_name.trim();
      const defaultPassword = hirePassword.trim() || 'Sales123!';

      let finalUserId: string | null = null;

      // 1. Check if user already exists in public.profiles
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id, email')
        .eq('email', cleanEmail)
        .maybeSingle();

      if (existingProfile?.id) {
        finalUserId = existingProfile.id;
      } else {
        // Create user in Supabase Auth & public.profiles using isolated client
        try {
          const authResult = await createSalesOrAdminUser({
            email: cleanEmail,
            password: defaultPassword,
            fullName: cleanFullName,
            role: hireRole,
          });
          finalUserId = authResult.user?.id || null;
        } catch (authErr: any) {
          console.warn('Auth user creation note:', authErr.message);
          const { data: retryProfile } = await supabase
            .from('profiles')
            .select('id')
            .eq('email', cleanEmail)
            .maybeSingle();
          if (retryProfile?.id) {
            finalUserId = retryProfile.id;
          } else {
            throw authErr;
          }
        }
      }

      if (!finalUserId) {
        throw new Error('Gagal mendapatkan ID profil untuk pengguna baru.');
      }

      // 2. Transfer and update all 21 personal info fields into public.profiles
      const finalDomicile = hiringApplicant.domicile_address?.trim() || hiringApplicant.ktp_address?.trim() || null;
      const { error: profileUpdateErr } = await supabase
        .from('profiles')
        .update({
          full_name: cleanFullName,
          role: hireRole,
          plain_password: defaultPassword,
          phone: hiringApplicant.phone?.trim() || null,
          is_active: true,
          leave_balance: 12,
          joined_at: new Date().toISOString().split('T')[0],
          nik: hiringApplicant.nik?.trim() || null,
          birth_place: hiringApplicant.birth_place?.trim() || null,
          birth_date: hiringApplicant.birth_date || null,
          gender: hiringApplicant.gender || null,
          religion: hiringApplicant.religion || null,
          marital_status: hiringApplicant.marital_status || null,
          blood_type: hiringApplicant.blood_type || null,
          last_education: hiringApplicant.last_education || null,
          major: hiringApplicant.major?.trim() || null,
          ktp_address: hiringApplicant.ktp_address?.trim() || null,
          domicile_address: finalDomicile,
          postal_code: hiringApplicant.postal_code?.trim() || null,
          emergency_contact_name: hiringApplicant.emergency_contact_name?.trim() || null,
          emergency_contact_phone: hiringApplicant.emergency_contact_phone?.trim() || null,
          emergency_contact_relation: hiringApplicant.emergency_contact_relation?.trim() || null,
          npwp: hiringApplicant.npwp?.trim() || null,
          bpjs_ketenagakerjaan: hiringApplicant.bpjs_ketenagakerjaan?.trim() || null,
          bpjs_kesehatan: hiringApplicant.bpjs_kesehatan?.trim() || null,
          bank_name: hiringApplicant.bank_name?.trim() || null,
          bank_account_number: hiringApplicant.bank_account_number?.trim() || null,
          bank_account_holder: hiringApplicant.bank_account_holder?.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', finalUserId);

      if (profileUpdateErr) {
        console.error('Error updating profile:', profileUpdateErr);
        throw profileUpdateErr;
      }

      // 3. Save store assignments to user_store_assignments
      if (hireStoreIds.length > 0) {
        const assignmentsToInsert = hireStoreIds.map(stId => ({
          user_id: finalUserId,
          store_id: stId,
          is_active: true,
        }));
        await supabase.from('user_store_assignments').upsert(assignmentsToInsert);
      }

      // 4. Update applicant in public.mpp_applicants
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

      setHireSuccessInfo({
        name: cleanFullName,
        email: cleanEmail,
        pwd: defaultPassword,
      });

      fetchInitialData();
    } catch (err: any) {
      console.error('Error in handleConfirmHire:', err);
      setHireError(err.message || 'Gagal memproses penerimaan karyawan');
    } finally {
      setSubmittingHire(false);
    }
  };

  // Filtered Job Openings
  const filteredJobs = useMemo(() => {
    return jobs.filter(j => {
      const matchSearch = j.job_title.toLowerCase().includes(jobSearch.toLowerCase()) ||
        j.department.toLowerCase().includes(jobSearch.toLowerCase()) ||
        j.hierarchy_level.toLowerCase().includes(jobSearch.toLowerCase());
      const matchStatus = jobStatusFilter === 'all' || j.status === jobStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [jobs, jobSearch, jobStatusFilter]);

  // Filtered Applicants
  const filteredApplicants = useMemo(() => {
    return applicants.filter(a => {
      const matchSearch = a.full_name.toLowerCase().includes(applicantSearch.toLowerCase()) ||
        a.email.toLowerCase().includes(applicantSearch.toLowerCase()) ||
        a.phone.includes(applicantSearch) ||
        (a.nik && a.nik.includes(applicantSearch));
      const matchJob = applicantJobFilter === 'all' || a.job_id === applicantJobFilter;
      const matchStatus = applicantStatusFilter === 'all' || a.status === applicantStatusFilter;
      return matchSearch && matchJob && matchStatus;
    });
  }, [applicants, applicantSearch, applicantJobFilter, applicantStatusFilter]);

  // Filtered Stores for Hire Modal
  const filteredHireStores = useMemo(() => {
    return stores.filter(s => 
      s.store_name.toLowerCase().includes(hireStoreFilter.toLowerCase()) ||
      s.store_code.toLowerCase().includes(hireStoreFilter.toLowerCase()) ||
      s.address.toLowerCase().includes(hireStoreFilter.toLowerCase())
    );
  }, [stores, hireStoreFilter]);

  // Metrics
  const totalOpenJobs = jobs.filter(j => j.status === 'open').length;
  const totalQuota = jobs.filter(j => j.status === 'open').reduce((acc, curr) => acc + curr.quota, 0);
  const totalApplicants = applicants.length;
  const totalHired = applicants.filter(a => a.status === 'accepted').length;

  if (!canViewJobs && !canViewApplicants) {
    return (
      <div className="glass-panel p-8 rounded-2xl border border-slate-800 text-center space-y-3">
        <ShieldCheck className="w-12 h-12 text-rose-500 mx-auto opacity-80" />
        <h3 className="text-base font-bold text-white">Akses Modul MPP Dibatasi</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Role Anda ({userRole}) tidak memiliki hak akses RBAC untuk modul Lowongan Kerja maupun Daftar Pelamar (MPP). Hubungi Administrator untuk konfigurasi hak akses pada menu RBAC.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white tracking-tight flex items-center space-x-2">
                <span>Man Power Planning (MPP)</span>
                <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  HR RECRUITMENT
                </span>
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Perencanaan alokasi headcount, publikasi lowongan kerja, formulir mandiri pelamar, dan konversi otomatis ke Manajemen User.
              </p>
            </div>
          </div>
        </div>

        {/* Sub-tab Switcher Pill */}
        <div className="flex items-center bg-slate-900/80 p-1.5 rounded-2xl border border-slate-800 self-start md:self-auto shadow-sm">
          {canViewJobs && (
            <button
              onClick={() => handleTabSwitch('jobs')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all cursor-pointer ${
                currentSubTab === 'jobs'
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25 keep-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>1. Lowongan Kerja ({jobs.length})</span>
            </button>
          )}

          {canViewApplicants && (
            <button
              onClick={() => handleTabSwitch('applicants')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center space-x-2 transition-all cursor-pointer ${
                currentSubTab === 'applicants'
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25 keep-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>2. Daftar Pelamar ({applicants.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* MPP KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Lowongan Dibuka</span>
            <Briefcase className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-2xl font-black text-white">{totalOpenJobs}</span>
            <span className="text-[11px] text-slate-500 font-mono">/ {jobs.length} total</span>
          </div>
          <div className="text-[10px] text-emerald-400">Status Aktif Berjalan</div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Target Kuota Headcount</span>
            <TrendingUp className="w-4 h-4 text-sky-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-2xl font-black text-white">{totalQuota}</span>
            <span className="text-[11px] text-slate-500">orang</span>
          </div>
          <div className="text-[10px] text-sky-400">Dibutuhkan Cabang</div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Kandidat Pelamar</span>
            <Users className="w-4 h-4 text-purple-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-2xl font-black text-white">{totalApplicants}</span>
            <span className="text-[11px] text-slate-500">berkas</span>
          </div>
          <div className="text-[10px] text-purple-400">Masuk & Diproses</div>
        </div>

        <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Karyawan Diterima</span>
            <UserCheck className="w-4 h-4 text-teal-400" />
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-2xl font-black text-emerald-400">{totalHired}</span>
            <span className="text-[11px] text-slate-500">staf</span>
          </div>
          <div className="text-[10px] text-teal-400">Masuk Manajemen User</div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SUB-TAB 1: LOWONGAN KERJA (JOB OPENINGS)                                  */}
      {/* ========================================================================= */}
      {currentSubTab === 'jobs' && canViewJobs && (
        <div className="space-y-4 animate-fade-in">
          
          {/* Action & Filter Bar */}
          <div className="glass-panel p-4 rounded-2xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-1 items-center space-x-2 max-w-md">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-500" />
                <input
                  type="text"
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  placeholder="Cari lowongan berdasarkan posisi, divisi, hierarki..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <select
                value={jobStatusFilter}
                onChange={(e) => setJobStatusFilter(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                <option value="all">Semua Status</option>
                <option value="open">Aktif / Buka</option>
                <option value="closed">Ditutup</option>
                <option value="draft">Draft</option>
              </select>
            </div>

            <div className="flex items-center space-x-2">
              {canCreateJob && (
                <button
                  onClick={handleOpenAddJob}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl flex items-center space-x-1.5 transition-colors cursor-pointer shadow-md shadow-emerald-600/20"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah Lowongan Baru</span>
                </button>
              )}
            </div>
          </div>

          {/* Job Openings Table */}
          <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/60 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Posisi & Hierarki</th>
                    <th className="py-3 px-4">Divisi / Departemen</th>
                    <th className="py-3 px-4 text-center">Kuota Penerimaan</th>
                    <th className="py-3 px-4">Masa Berlaku Lowongan</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {filteredJobs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-500">
                        Belum ada lowongan pekerjaan yang cocok dengan pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredJobs.map(j => {
                      const isExpired = new Date(j.end_date) < new Date();
                      return (
                        <tr key={j.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-white block text-sm">{j.job_title}</span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-emerald-400 border border-emerald-500/20 inline-block mt-1">
                              {j.hierarchy_level}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-slate-300">
                            <div className="flex items-center space-x-1.5">
                              <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              <span>{j.department}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            <div className="inline-flex flex-col items-center">
                              <span className="font-bold text-white font-mono text-xs">
                                {j.accepted_count || 0} / {j.quota} Orang
                              </span>
                              <div className="w-20 bg-slate-800 rounded-full h-1.5 mt-1 overflow-hidden">
                                <div 
                                  className="bg-emerald-500 h-full rounded-full transition-all"
                                  style={{ width: `${Math.min(100, ((j.accepted_count || 0) / j.quota) * 100)}%` }}
                                />
                              </div>
                              <span className="text-[9px] text-slate-500 mt-0.5">
                                {j.applicant_count || 0} pelamar masuk
                              </span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="space-y-0.5">
                              <div className="flex items-center space-x-1 text-slate-300 font-mono text-[11px]">
                                <Calendar className="w-3 h-3 text-slate-500" />
                                <span>{j.start_date} s/d {j.end_date}</span>
                              </div>
                              {isExpired ? (
                                <span className="text-[10px] text-rose-400 font-medium">Masa berlaku habis</span>
                              ) : (
                                <span className="text-[10px] text-emerald-400 font-medium">Masih aktif</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border font-mono uppercase ${
                              j.status === 'open'
                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                : j.status === 'draft'
                                ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                                : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                            }`}>
                              {j.status === 'open' ? 'Buka' : j.status === 'draft' ? 'Draft' : 'Ditutup'}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end space-x-1.5">
                              <button
                                onClick={() => handleOpenInviteModal(j.id)}
                                title="Undang Pelamar untuk posisi ini"
                                className="p-1.5 text-slate-400 hover:text-sky-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </button>

                              {canEditJob && (
                                <button
                                  onClick={() => handleOpenEditJob(j)}
                                  title="Edit Lowongan"
                                  className="p-1.5 text-slate-400 hover:text-emerald-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {canDeleteJob && (
                                <button
                                  onClick={() => handleDeleteJob(j.id, j.job_title)}
                                  title="Hapus Lowongan"
                                  className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-TAB 2: DAFTAR PELAMAR (APPLICANTS)                                    */}
      {/* ========================================================================= */}
      {currentSubTab === 'applicants' && canViewApplicants && (
        <div className="space-y-4 animate-fade-in">
          
          {/* Action & Filter Bar */}
          <div className="glass-panel p-4 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1 max-w-2xl">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-500" />
                <input
                  type="text"
                  value={applicantSearch}
                  onChange={(e) => setApplicantSearch(e.target.value)}
                  placeholder="Cari nama, email, phone, NIK..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <select
                value={applicantJobFilter}
                onChange={(e) => setApplicantJobFilter(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-emerald-500 cursor-pointer truncate"
              >
                <option value="all">Semua Lowongan</option>
                {jobs.map(j => (
                  <option key={j.id} value={j.id}>{j.job_title}</option>
                ))}
              </select>

              <select
                value={applicantStatusFilter}
                onChange={(e) => setApplicantStatusFilter(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                <option value="all">Semua Status Pelamar</option>
                <option value="invited">Undangan Terkirim</option>
                <option value="submitted">Form Terisi</option>
                <option value="screening">Screening CV</option>
                <option value="interview">Interview</option>
                <option value="accepted">Diterima Bekerja</option>
                <option value="rejected">Belum Sesuai</option>
              </select>
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              <button
                onClick={() => handleOpenInviteModal()}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 border border-sky-500/40 text-sky-400 text-xs font-semibold rounded-xl flex items-center space-x-1.5 transition-colors cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Undang via Email</span>
              </button>

              {canCreateApplicant && (
                <button
                  onClick={handleOpenAddApplicant}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl flex items-center space-x-1.5 transition-colors cursor-pointer shadow-md shadow-emerald-600/20"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Input Pelamar Manual</span>
                </button>
              )}
            </div>
          </div>

          {/* Applicants Table */}
          <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900/60 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Nama Pelamar</th>
                    <th className="py-3 px-4">Kontak & NIK</th>
                    <th className="py-3 px-4">Lowongan Dilamar</th>
                    <th className="py-3 px-4">Pendidikan & Asal</th>
                    <th className="py-3 px-4 text-center">Status Tahapan</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {filteredApplicants.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-500">
                        Tidak ada berkas pelamar yang cocok dengan kriteria pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredApplicants.map(app => {
                      const matchedJob = jobs.find(j => j.id === app.job_id);
                      const statusMeta = APPLICANT_STATUSES[app.status] || APPLICANT_STATUSES.submitted;

                      return (
                        <tr key={app.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="flex items-center space-x-2.5">
                              <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-emerald-400 text-xs shrink-0">
                                {app.full_name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <span className="font-bold text-white block text-sm">{app.full_name}</span>
                                {app.hired_user_id ? (
                                  <span className="text-[9px] font-mono text-teal-300 bg-teal-500/10 px-1.5 py-0.5 rounded border border-teal-500/20 inline-block mt-0.5">
                                    Aktif di Manajemen User ({app.hired_role || 'sales'})
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-500">
                                    Terdaftar: {new Date(app.created_at || Date.now()).toLocaleDateString('id-ID')}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="space-y-0.5">
                              <div className="flex items-center space-x-1.5 text-slate-200 font-mono text-[11px]">
                                <Mail className="w-3 h-3 text-slate-500" />
                                <span>{app.email}</span>
                              </div>
                              <div className="flex items-center space-x-1.5 text-emerald-400 font-mono text-[11px]">
                                <Phone className="w-3 h-3" />
                                <span>{app.phone}</span>
                              </div>
                              {app.nik && (
                                <span className="text-[10px] text-slate-400 font-mono block">NIK: {app.nik}</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            {matchedJob ? (
                              <div>
                                <span className="font-semibold text-white block truncate max-w-xs">{matchedJob.job_title}</span>
                                <span className="text-[10px] text-slate-400 block">{matchedJob.hierarchy_level}</span>
                              </div>
                            ) : (
                              <span className="text-slate-500 italic">Posisi Umum</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-slate-300">
                            <div>
                              <span className="block font-medium">{app.last_education || '-'} {app.major ? `(${app.major})` : ''}</span>
                              <span className="text-[10px] text-slate-500 block truncate max-w-xs">{app.birth_place ? `Asal: ${app.birth_place}` : app.ktp_address || '-'}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border font-mono uppercase inline-block ${statusMeta.bg} ${statusMeta.text} ${statusMeta.border}`}>
                              {statusMeta.label}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end space-x-1.5">
                              {/* Dossier Detail */}
                              <button
                                onClick={() => {
                                  setSelectedApplicant(app);
                                  setShowDetailModal(true);
                                }}
                                title="Lihat Berkas Lengkap Pelamar"
                                className="p-1.5 text-slate-400 hover:text-emerald-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {/* Terima Bekerja Button */}
                              {(!app.hired_user_id || app.status !== 'accepted') && canEditApplicant && (
                                <button
                                  onClick={() => handleOpenHireModal(app)}
                                  title="Terima Bekerja & Masukkan ke Manajemen User"
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold rounded-lg flex items-center space-x-1 transition-colors cursor-pointer shadow-xs"
                                >
                                  <UserCheck className="w-3 h-3" />
                                  <span>Terima</span>
                                </button>
                              )}
                              {app.hired_user_id && (
                                <span className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold rounded-md whitespace-nowrap">
                                  User Aktif
                                </span>
                              )}

                              {canEditApplicant && (
                                <button
                                  onClick={() => handleOpenEditApplicant(app)}
                                  title="Edit Biodata Pelamar"
                                  className="p-1.5 text-slate-400 hover:text-sky-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {canDeleteApplicant && (
                                <button
                                  onClick={() => handleDeleteApplicant(app.id, app.full_name)}
                                  title="Hapus Berkas Pelamar"
                                  className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: TAMBAH / EDIT LOWONGAN PEKERJAAN                                 */}
      {/* ========================================================================= */}
      {showJobModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-xl p-6 rounded-3xl border border-slate-700 shadow-2xl relative max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {editingJob ? 'Edit Lowongan Pekerjaan' : 'Tambah Lowongan Pekerjaan Baru'}
                  </h3>
                  <p className="text-xs text-slate-400">Parameter kuota, hierarki jabatan, dan batas waktu rekrutmen</p>
                </div>
              </div>
              <button
                onClick={() => setShowJobModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveJob} className="flex-1 overflow-y-auto mt-4 pr-1 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nama Posisi Lowongan <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Contoh: Sales Promotor Retail Bandung"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Hierarki Pekerjaan</label>
                  <select
                    value={jobHierarchy}
                    onChange={(e) => setJobHierarchy(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {HIERARCHY_LEVELS.map(hl => (
                      <option key={hl} value={hl}>{hl}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Divisi / Departemen</label>
                  <select
                    value={jobDepartment}
                    onChange={(e) => setJobDepartment(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    {DEPARTMENTS.map(dept => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Jumlah Kuota (Orang)</label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    required
                    value={jobQuota}
                    onChange={(e) => setJobQuota(parseInt(e.target.value) || 1)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Tanggal Mulai</label>
                  <input
                    type="date"
                    required
                    value={jobStartDate}
                    onChange={(e) => setJobStartDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Tanggal Berakhir</label>
                  <input
                    type="date"
                    required
                    value={jobEndDate}
                    onChange={(e) => setJobEndDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Status Publikasi Lowongan</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setJobStatus('open')}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      jobStatus === 'open'
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Buka (Open)
                  </button>

                  <button
                    type="button"
                    onClick={() => setJobStatus('closed')}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      jobStatus === 'closed'
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Tutup (Closed)
                  </button>

                  <button
                    type="button"
                    onClick={() => setJobStatus('draft')}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      jobStatus === 'draft'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Draft
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Deskripsi & Tugas Pokok</label>
                <textarea
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Ringkasan tanggung jawab dan tugas pekerjaan..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Kualifikasi & Persyaratan</label>
                <textarea
                  rows={3}
                  value={jobRequirements}
                  onChange={(e) => setJobRequirements(e.target.value)}
                  placeholder="Kriteria usia, pendidikan minimal, keterampilan teknis, dll..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 leading-relaxed"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowJobModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-md shadow-emerald-600/25"
                >
                  {editingJob ? 'Simpan Perubahan' : 'Buat Lowongan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: UNDANG PELAMAR VIA EMAIL (FORMULIR MANDIRI LINK)                 */}
      {/* ========================================================================= */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-lg p-6 rounded-3xl border border-slate-700 shadow-2xl relative flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-400">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Undang Pelamar via Tautan Email</h3>
                  <p className="text-xs text-slate-400">Kirim tautan formulir mandiri untuk pengisian biodata lengkap</p>
                </div>
              </div>
              <button
                onClick={() => setShowInviteModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!generatedInviteLink ? (
              <form onSubmit={handleCreateInvitation} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Pilih Lowongan Pekerjaan <span className="text-rose-400">*</span>
                  </label>
                  <select
                    required
                    value={inviteJobId}
                    onChange={(e) => setInviteJobId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500 cursor-pointer"
                  >
                    <option value="">Pilih Posisi Lowongan...</option>
                    {jobs.map(j => (
                      <option key={j.id} value={j.id}>{j.job_title} ({j.hierarchy_level})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Nama Lengkap Kandidat <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="Contoh: Rian Hidayat"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Alamat Email Kandidat <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="kandidat@example.com"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">No. WhatsApp (Opsional)</label>
                    <input
                      type="tel"
                      value={invitePhone}
                      onChange={(e) => setInvitePhone(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="081234567890"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                {/* Domain & URL Target Setting */}
                <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-slate-300 flex items-center space-x-1.5">
                      <Globe className="w-3.5 h-3.5 text-sky-400" />
                      <span>Alamat Server / Domain Formulir</span>
                    </label>
                    <span className="text-[10px] text-emerald-400 font-mono">Bisa dibuka dari HP</span>
                  </div>
                  <input
                    type="text"
                    value={inviteBaseUrl}
                    onChange={(e) => handleUpdateBaseUrl(e.target.value)}
                    placeholder="http://192.168.0.108:5173"
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-sky-500"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleUpdateBaseUrl('http://192.168.0.108:5173')}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                        inviteBaseUrl.includes('192.168.0.108')
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      📱 Wi-Fi Lokal (192.168.0.108:5173)
                    </button>
                    {import.meta.env.VITE_PUBLIC_APP_URL && (
                      <button
                        type="button"
                        onClick={() => handleUpdateBaseUrl(import.meta.env.VITE_PUBLIC_APP_URL)}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                          inviteBaseUrl === import.meta.env.VITE_PUBLIC_APP_URL
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        🌐 Domain Publik (.env)
                      </button>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-md shadow-sky-600/25 flex items-center space-x-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Buat Tautan Undangan</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="p-4 bg-sky-950/40 rounded-2xl border border-sky-500/40 text-center space-y-2">
                  <div className="w-10 h-10 rounded-full bg-sky-500/20 border border-sky-500/40 flex items-center justify-center mx-auto text-sky-400">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-white">Tautan Undangan Berhasil Dibuat!</h4>
                  <p className="text-xs text-slate-300">
                    Kandidat <span className="font-semibold text-sky-400">{inviteName}</span> ({inviteEmail}) dapat mengisi formulir dan mengunggah berkas melalui tautan resmi berikut:
                  </p>
                </div>

                {/* QR Code and Mobile Direct Access */}
                <div className="flex flex-col sm:flex-row items-center gap-4 bg-slate-900/80 p-4 rounded-2xl border border-slate-800">
                  <div className="bg-white p-2.5 rounded-xl shrink-0 shadow-lg">
                    <img 
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(generatedInviteLink || '')}`}
                      alt="Scan QR Formulir Pelamar"
                      className="w-24 h-24"
                    />
                  </div>
                  <div className="text-left space-y-1.5 flex-1">
                    <div className="flex items-center space-x-1.5 text-xs font-bold text-white">
                      <QrCode className="w-4 h-4 text-emerald-400" />
                      <span>Scan Langsung dari Kamera Smartphone</span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      Buka kamera di smartphone Anda dan arahkan ke QR Code di samping untuk membuka formulir biodata pelamar secara instan.
                    </p>
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[10.5px] text-amber-300 space-y-1">
                      <div className="flex items-center space-x-1.5 font-bold">
                        <Smartphone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Akses Smartphone Pelamar (Anti Connection Refused):</span>
                      </div>
                      <p className="text-slate-300 leading-relaxed pl-5">
                        Alamat <code className="text-amber-300 font-bold">localhost</code> hanya dapat dibuka di komputer pengembang ini. Pada smartphone pelamar, gunakan IP Wi-Fi lokal <code className="text-emerald-400 font-bold">{detectedLanIp}:5173</code> (satu jaringan Wi-Fi) atau gunakan Domain Publik / Cloudflare Tunnel jika pelamar mengakses dari luar kantor via kuota 4G/5G.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 bg-slate-900 rounded-xl border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 block font-mono">Tautan Formulir Pelamar Mandiri:</span>
                    <span className="text-[10px] text-emerald-400 font-mono font-semibold">● Siap Diakses</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      readOnly
                      value={generatedInviteLink || ''}
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-emerald-400 font-mono truncate focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center space-x-1 transition-colors cursor-pointer shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copyFeedback ? 'Tersalin!' : 'Salin'}</span>
                    </button>
                  </div>
                  
                  {/* Quick Domain Switcher */}
                  <div className="pt-2 border-t border-slate-800/80 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-1.5">
                      <span className="text-[10px] text-slate-400 font-semibold">Pilih Basis URL Tautan:</span>
                      <div className="flex items-center space-x-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleUpdateBaseUrl(`http://${detectedLanIp}:5173`)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-mono transition-colors cursor-pointer flex items-center space-x-1 ${
                            inviteBaseUrl.includes(detectedLanIp) ? 'bg-sky-600 text-white font-bold shadow' : 'bg-slate-800 text-slate-300 hover:text-white'
                          }`}
                        >
                          <span>📶 Wi-Fi LAN ({detectedLanIp}:5173)</span>
                        </button>
                        {detectedAppUrl && detectedAppUrl !== `http://${detectedLanIp}:5173` && (
                          <button
                            type="button"
                            onClick={() => handleUpdateBaseUrl(detectedAppUrl)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-mono transition-colors cursor-pointer ${
                              inviteBaseUrl === detectedAppUrl ? 'bg-emerald-600 text-white font-bold' : 'bg-slate-800 text-slate-300 hover:text-white'
                            }`}
                          >
                            <span>🌐 Domain Terdaftar</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowCustomUrlInput(!showCustomUrlInput)}
                          className="px-2 py-1 rounded-lg text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                        >
                          ✏️ Kustom / Tunnel
                        </button>
                      </div>
                    </div>

                    {showCustomUrlInput && (
                      <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 flex items-center space-x-2">
                        <input
                          type="text"
                          placeholder="Contoh: https://domain-anda.com atau https://xxxx.trycloudflare.com"
                          value={customBaseUrlInput}
                          onChange={(e) => setCustomBaseUrlInput(e.target.value)}
                          className="flex-1 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-mono focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (customBaseUrlInput.trim()) {
                              handleUpdateBaseUrl(customBaseUrlInput.trim());
                              setShowCustomUrlInput(false);
                            }
                          }}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded cursor-pointer"
                        >
                          Terapkan
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Status Pengiriman Email Otomatis via Gmail SMTP */}
                {isSendingAutoEmail && (
                  <div className="p-3 bg-sky-950/40 rounded-xl border border-sky-500/30 flex items-center space-x-2 text-xs text-sky-300">
                    <Loader2 className="w-4 h-4 animate-spin text-sky-400 shrink-0" />
                    <span>Sedang mengirim email otomatis via Gmail SMTP ke {inviteEmail}...</span>
                  </div>
                )}

                {!isSendingAutoEmail && autoEmailResult?.success && (
                  <div className="p-3 bg-emerald-950/40 rounded-xl border border-emerald-500/40 text-xs text-emerald-300 space-y-1">
                    <div className="flex items-center space-x-1.5 font-bold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Email Undangan Berhasil Terkirim Otomatis!</span>
                    </div>
                    <p className="text-[11px] text-slate-300">
                      Email surat undangan resmi dengan template HTML telah dikirimkan ke <strong>{inviteEmail}</strong> via Gmail SMTP.
                    </p>
                  </div>
                )}

                {!isSendingAutoEmail && autoEmailResult && !autoEmailResult.success && (
                  <div className="p-3 bg-amber-950/40 rounded-xl border border-amber-500/40 text-xs text-amber-200 space-y-2">
                    <div className="flex items-center space-x-1.5 font-bold text-amber-400">
                      <AlertCircle className="w-4 h-4" />
                      <span>Status Pengiriman Gmail SMTP</span>
                    </div>
                    <div className="text-[11px] text-slate-300 leading-relaxed">
                      {autoEmailResult.needsAppPassword ? (
                        <>
                          Akun Google Anda menggunakan Verifikasi 2 Langkah sehingga memerlukan <strong>Sandi Aplikasi (App Password 16 digit)</strong>:
                          <ol className="list-decimal pl-4 mt-1.5 space-y-1 text-[11px] text-amber-200">
                            <li>Buka <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" className="underline font-bold text-amber-300 hover:text-white">myaccount.google.com/apppasswords</a></li>
                            <li>Buat nama aplikasi "Sales Tracking"</li>
                            <li>Salin 16 karakter sandi dan perbarui <code>SMTP_PASSWORD</code> di file <code>.env</code></li>
                          </ol>
                          <span className="block mt-2 text-[10.5px] text-slate-400">
                            💡 <em>Sementara itu, klik tombol <strong>"Kirim via Gmail (Web)"</strong> di bawah untuk langsung membuka Gmail kandidat dengan 1-klik!</em>
                          </span>
                        </>
                      ) : (
                        <span>{autoEmailResult.message}</span>
                      )}
                    </div>
                    <div className="flex items-center space-x-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleSendAutoEmail()}
                        disabled={isSendingAutoEmail}
                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-[10.5px] font-bold flex items-center space-x-1 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Kirim Ulang SMTP</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <span className="text-[10px] text-slate-400 block font-semibold uppercase tracking-wider">Aksi Pengiriman Email Cepat:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <a
                      href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(inviteEmail)}&su=${encodeURIComponent(`Undangan Pengisian Formulir Pelamar - ${jobs.find(j => j.id === inviteJobId)?.job_title || 'PT Company'}`)}&body=${encodeURIComponent(`Halo ${inviteName},\n\nTerima kasih atas minat Anda melamar di perusahaan kami untuk posisi ${jobs.find(j => j.id === inviteJobId)?.job_title || 'Kandidat'}.\n\nSilakan mengisi biodata lengkap serta mengunggah berkas persyaratan (Foto KTP, Selfie, CV, Ijazah) melalui tautan resmi berikut:\n${generatedInviteLink}\n\n*Catatan: Tautan ini bersifat satu kali pakai (one-time link) dan akan otomatis terkunci setelah formulir berhasil dikirim.*\n\nSalam hangat,\nTim Rekrutmen & HRD`)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="py-2.5 px-3 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold text-center flex items-center justify-center space-x-1.5 transition-colors cursor-pointer shadow-md shadow-red-600/20"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Kirim via Gmail (Web)</span>
                    </a>

                    <a
                      href={`mailto:${inviteEmail}?subject=${encodeURIComponent(`Undangan Pengisian Formulir Pelamar - ${jobs.find(j => j.id === inviteJobId)?.job_title || 'PT Company'}`)}&body=${encodeURIComponent(`Halo ${inviteName},\n\nTerima kasih atas minat Anda melamar di perusahaan kami untuk posisi ${jobs.find(j => j.id === inviteJobId)?.job_title || 'Kandidat'}.\n\nSilakan mengisi biodata lengkap serta mengunggah berkas persyaratan (Foto KTP, Selfie, CV, Ijazah) melalui tautan resmi berikut:\n${generatedInviteLink}\n\n*Catatan: Tautan ini bersifat satu kali pakai (one-time link) dan akan otomatis terkunci setelah formulir berhasil dikirim.*\n\nSalam hangat,\nTim Rekrutmen & HRD`)}`}
                      className="py-2.5 px-3 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-semibold text-center flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Aplikasi Email (Mailto)</span>
                    </a>
                  </div>

                  <div className="flex space-x-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const fullMsg = `Halo ${inviteName},\n\nTerima kasih atas minat Anda melamar di perusahaan kami untuk posisi ${jobs.find(j => j.id === inviteJobId)?.job_title || 'Kandidat'}.\n\nSilakan mengisi biodata lengkap serta mengunggah berkas persyaratan (Foto KTP, Selfie, CV, Ijazah) melalui tautan resmi berikut:\n${generatedInviteLink}\n\n*Catatan: Tautan ini bersifat satu kali pakai (one-time link) dan akan otomatis terkunci setelah formulir berhasil dikirim.*\n\nSalam hangat,\nTim Rekrutmen & HRD`;
                        navigator.clipboard.writeText(fullMsg);
                        alert('Format pesan undangan dan tautan berhasil disalin ke clipboard! Anda dapat langsung menempelkannya ke WhatsApp pelamar.');
                      }}
                      className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Pesan Email / WhatsApp Lengkap</span>
                    </button>

                    <a
                      href={generatedInviteLink}
                      target="_blank"
                      rel="noreferrer"
                      className="py-2 px-3 bg-slate-800 hover:bg-slate-700 text-emerald-400 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Buka Form</span>
                    </a>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowInviteModal(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: TERIMA BEKERJA (HIRE -> PINDAH KE MANAJEMEN USER)                 */}
      {/* ========================================================================= */}
      {showHireModal && hiringApplicant && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-xl p-6 rounded-3xl border border-emerald-500/40 shadow-2xl relative flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Terima Pelamar & Aktifkan Karyawan</h3>
                  <p className="text-xs text-slate-400">
                    Otomatis membuat user akun dan memindahkan seluruh 21 data pribadi ke Manajemen User
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowHireModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!hireSuccessInfo ? (
              <form onSubmit={handleConfirmHire} className="flex-1 overflow-y-auto mt-4 pr-1 space-y-4">
                
                {/* Applicant Summary */}
                <div className="p-3 bg-slate-900/80 rounded-2xl border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-sm">{hiringApplicant.full_name}</span>
                    <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                      Pelamar Siap Diterima
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-slate-500 block text-[10px]">Email:</span>
                      <span className="text-slate-200 font-mono">{hiringApplicant.email}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">Nomor WhatsApp:</span>
                      <span className="text-slate-200 font-mono">{hiringApplicant.phone}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">NIK:</span>
                      <span className="text-slate-200 font-mono">{hiringApplicant.nik || '-'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">Pendidikan Terakhir:</span>
                      <span className="text-slate-200">{hiringApplicant.last_education || '-'}</span>
                    </div>
                  </div>
                </div>

                {/* Role Placement */}
                <div>
                  <label className="block text-xs font-semibold text-slate-200 mb-1">
                    Tentukan Hak Akses / Jabatan Karyawan (Role)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setHireRole('sales')}
                      className={`p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                        hireRole === 'sales'
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>Sales Lapangan</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setHireRole('team_leader')}
                      className={`p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                        hireRole === 'team_leader'
                          ? 'bg-teal-500/20 border-teal-500 text-teal-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>Team Leader</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setHireRole('admin')}
                      className={`p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer text-center ${
                        hireRole === 'admin'
                          ? 'bg-purple-500/20 border-purple-500 text-purple-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span>Admin Web</span>
                    </button>
                  </div>
                </div>

                {/* Store Placement Multi-select */}
                <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-1.5">
                      <Store className="w-3.5 h-3.5 text-emerald-400" />
                      <label className="text-xs font-semibold text-slate-200">
                        Alokasi Penempatan Toko Cabang
                      </label>
                    </div>
                    <span className="text-[11px] font-mono text-emerald-400">
                      {hireStoreIds.length} Toko Dipilih
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2 text-slate-500" />
                    <input
                      type="text"
                      value={hireStoreFilter}
                      onChange={(e) => setHireStoreFilter(e.target.value)}
                      placeholder="Cari toko cabang..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                    {filteredHireStores.map(st => {
                      const isChecked = hireStoreIds.includes(st.id);
                      return (
                        <div
                          key={st.id}
                          onClick={() => toggleHireStoreSelection(st.id)}
                          className={`store-select-card ${isChecked ? 'is-selected' : ''}`}
                        >
                          <div className="store-card-checkbox">
                            {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <div className="truncate flex-1 min-w-0">
                            <span className="store-card-code">{st.store_code}</span>
                            <span className="store-card-name truncate">{st.store_name}</span>
                            <span className="store-card-address truncate">{st.address}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Initial Password */}
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Kata Sandi Awal Akun Karyawan
                  </label>
                  <input
                    type="text"
                    required
                    value={hirePassword}
                    onChange={(e) => setHirePassword(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Default password akun login baru: <span className="text-emerald-400 font-mono font-bold">Sales123!</span>. Karyawan dapat langsung login atau memperbarui kata sandi mandiri di aplikasi mobile dan web.
                  </p>
                </div>

                {hireError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs">
                    {hireError}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowHireModal(false)}
                    disabled={submittingHire}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submittingHire}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-md shadow-emerald-600/25 flex items-center space-x-1.5"
                  >
                    {submittingHire ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserCheck className="w-4 h-4" />
                    )}
                    <span>{submittingHire ? 'Memproses ke Manajemen User...' : 'Konfirmasi Penerimaan Karyawan'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 space-y-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h4 className="text-base font-bold text-white">
                  Karyawan Baru Berhasil Terdaftar!
                </h4>
                <p className="text-xs text-slate-300 max-w-sm mx-auto">
                  Data pelamar <span className="text-emerald-400 font-bold">{hireSuccessInfo.name}</span> telah otomatis masuk ke Manajemen User dan siap bertugas.
                </p>

                <div className="p-3.5 bg-slate-900 rounded-2xl border border-slate-800 text-left font-mono text-xs space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Email Login:</span>
                    <span className="text-slate-200">{hireSuccessInfo.email}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Password Awal:</span>
                    <span className="text-emerald-400 font-bold">{hireSuccessInfo.pwd}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Jabatan:</span>
                    <span className="text-slate-200 uppercase">{hireRole}</span>
                  </div>
                </div>

                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowHireModal(false);
                      setHireSuccessInfo(null);
                    }}
                    className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                  >
                    Selesai & Tutup
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: DOSSIER DETAIL PELAMAR LENGKAP                                   */}
      {/* ========================================================================= */}
      {showDetailModal && selectedApplicant && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-3xl p-6 rounded-3xl border border-slate-700 shadow-2xl relative flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold">
                  {selectedApplicant.full_name.charAt(0)}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <span>{selectedApplicant.full_name}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 uppercase">
                      {selectedApplicant.status}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    {selectedApplicant.email} • {selectedApplicant.phone}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowDetailModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto mt-4 pr-1 space-y-4">
              
              {/* Section 1: Identitas KTP */}
              <div className="p-4 bg-slate-900/60 rounded-2xl border border-slate-800 space-y-2.5">
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">
                  1. Identitas Diri (e-KTP)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px]">NIK:</span>
                    <span className="text-slate-200 font-mono font-bold">{selectedApplicant.nik || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Tempat, Tgl Lahir:</span>
                    <span className="text-slate-200">
                      {(selectedApplicant.birth_place || '-') + (selectedApplicant.birth_date ? `, ${selectedApplicant.birth_date}` : '')}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Jenis Kelamin:</span>
                    <span className="text-slate-200">
                      {selectedApplicant.gender === 'perempuan' ? 'Perempuan' : 'Laki-laki'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Agama / Nikah:</span>
                    <span className="text-slate-200 capitalize">
                      {selectedApplicant.religion || '-'} / {selectedApplicant.marital_status?.replace(/_/g, ' ') || '-'}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-1 border-t border-slate-800/80">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Golongan Darah:</span>
                    <span className="text-slate-200 font-mono">{selectedApplicant.blood_type || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Pendidikan Terakhir:</span>
                    <span className="text-slate-200">{selectedApplicant.last_education || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Jurusan:</span>
                    <span className="text-slate-200">{selectedApplicant.major || '-'}</span>
                  </div>
                </div>
              </div>

              {/* Section 2: Alamat & Kontak Darurat */}
              <div className="p-4 bg-slate-900/60 rounded-2xl border border-slate-800 space-y-2.5">
                <span className="text-xs font-bold text-sky-400 uppercase tracking-wider block">
                  2. Alamat & Kontak Darurat
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Alamat e-KTP:</span>
                    <span className="text-slate-200">{selectedApplicant.ktp_address || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Alamat Domisili:</span>
                    <span className="text-slate-200">{selectedApplicant.domicile_address || 'Sama dengan e-KTP'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 text-xs pt-1 border-t border-slate-800/80">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Kontak Darurat:</span>
                    <span className="text-slate-200">{selectedApplicant.emergency_contact_name || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">No. Telepon Darurat:</span>
                    <span className="text-emerald-400 font-mono">{selectedApplicant.emergency_contact_phone || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Hubungan:</span>
                    <span className="text-slate-200">{selectedApplicant.emergency_contact_relation || '-'}</span>
                  </div>
                </div>
              </div>

              {/* Section 3: Payroll & Jaminan Sosial */}
              <div className="p-4 bg-slate-900/60 rounded-2xl border border-slate-800 space-y-2.5">
                <span className="text-xs font-bold text-amber-400 uppercase tracking-wider block">
                  3. Payroll & BPJS
                </span>
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Bank / No. Rekening:</span>
                    <span className="text-slate-200 font-mono">
                      {selectedApplicant.bank_name || '-'} {selectedApplicant.bank_account_number ? `• ${selectedApplicant.bank_account_number}` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Atas Nama Rekening:</span>
                    <span className="text-slate-200">{selectedApplicant.bank_account_holder || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">NPWP:</span>
                    <span className="text-slate-200 font-mono">{selectedApplicant.npwp || '-'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs pt-1 border-t border-slate-800/80">
                  <div>
                    <span className="text-slate-500 block text-[10px]">BPJS Ketenagakerjaan:</span>
                    <span className="text-slate-200 font-mono">{selectedApplicant.bpjs_ketenagakerjaan || '-'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">BPJS Kesehatan:</span>
                    <span className="text-slate-200 font-mono">{selectedApplicant.bpjs_kesehatan || '-'}</span>
                  </div>
                </div>
              </div>

              {/* Section 4: Berkas & Dokumen Unggahan Pelamar */}
              <div className="p-4 bg-slate-900/60 rounded-2xl border border-slate-800 space-y-3">
                <span className="text-xs font-bold text-purple-400 uppercase tracking-wider block">
                  4. Berkas & Dokumen Pelamar (Unggahan)
                </span>

                {/* Google Drive Folder Banner */}
                {selectedApplicant.gdrive_folder_url && (
                  <div className="p-3 bg-gradient-to-r from-emerald-950/40 via-sky-950/40 to-slate-900 rounded-xl border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                        <Folder className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-white flex items-center space-x-1.5">
                          <span>Folder Google Drive Pelamar</span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Tersinkron
                          </span>
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          Sales Tracking &gt; Recruitment &gt; {selectedApplicant.full_name}
                        </span>
                      </div>
                    </div>
                    <a
                      href={selectedApplicant.gdrive_folder_url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center justify-center space-x-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Buka Folder di GDrive</span>
                    </a>
                  </div>
                )}
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Foto e-KTP */}
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-300 flex items-center space-x-1">
                        <FileText className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Foto Kartu e-KTP</span>
                      </span>
                      {selectedApplicant.ktp_photo_url ? (
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                          Tersedia
                        </span>
                      ) : (
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded font-mono bg-slate-800 text-slate-500">
                          Belum Diunggah
                        </span>
                      )}
                    </div>
                    {selectedApplicant.ktp_photo_url ? (
                      <div className="space-y-2">
                        <div 
                          onClick={() => handlePreviewApplicantFile(selectedApplicant.ktp_photo_url!, 'Foto Kartu e-KTP', `eKTP_${selectedApplicant.full_name || 'Pelamar'}.png`)}
                          className="relative group cursor-pointer overflow-hidden rounded-lg bg-black/40 border border-slate-800 hover:border-emerald-500/50 transition-all"
                        >
                          <img 
                            src={selectedApplicant.ktp_photo_url} 
                            alt="e-KTP" 
                            className="h-28 w-full object-contain rounded-lg transition-transform group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-1.5 text-white text-xs font-semibold">
                            <Eye className="w-4 h-4 text-emerald-400" />
                            <span>Perbesar Foto</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handlePreviewApplicantFile(selectedApplicant.ktp_photo_url!, 'Foto Kartu e-KTP', `eKTP_${selectedApplicant.full_name || 'Pelamar'}.png`)}
                            className="w-full py-1.5 px-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-lg text-[10px] font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Lihat / Perbesar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadApplicantFile(selectedApplicant.ktp_photo_url!, `eKTP_${selectedApplicant.full_name || 'Pelamar'}.png`)}
                            className="w-full py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-[10px] font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                          >
                            <Download className="w-3 h-3 text-emerald-400" />
                            <span>Unduh File</span>
                          </button>
                          {selectedApplicant.gdrive_ktp_url && (
                            <a
                              href={selectedApplicant.gdrive_ktp_url}
                              target="_blank"
                              rel="noreferrer"
                              className="col-span-2 py-1 px-2 bg-emerald-950/50 hover:bg-emerald-900/50 text-emerald-300 border border-emerald-500/30 rounded-lg text-[9.5px] font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                            >
                              <ExternalLink className="w-2.5 h-2.5 text-emerald-400" />
                              <span>Buka File di Google Drive</span>
                            </a>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-500 italic py-3 text-center">Pelamar belum mengunggah foto e-KTP</p>
                    )}
                  </div>

                  {/* Foto Pas Foto / Selfie */}
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-300 flex items-center space-x-1">
                        <Camera className="w-3.5 h-3.5 text-sky-400" />
                        <span>Pas Foto / Selfie</span>
                      </span>
                      {selectedApplicant.selfie_photo_url ? (
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded font-mono bg-sky-500/10 text-sky-400 border border-sky-500/30">
                          Tersedia
                        </span>
                      ) : (
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded font-mono bg-slate-800 text-slate-500">
                          Belum Diunggah
                        </span>
                      )}
                    </div>
                    {selectedApplicant.selfie_photo_url ? (
                      <div className="space-y-2">
                        <div 
                          onClick={() => handlePreviewApplicantFile(selectedApplicant.selfie_photo_url!, 'Pas Foto / Selfie', `Selfie_${selectedApplicant.full_name || 'Pelamar'}.png`)}
                          className="relative group cursor-pointer overflow-hidden rounded-lg bg-black/40 border border-slate-800 hover:border-sky-500/50 transition-all"
                        >
                          <img 
                            src={selectedApplicant.selfie_photo_url} 
                            alt="Pas Foto" 
                            className="h-28 w-full object-contain rounded-lg transition-transform group-hover:scale-105"
                          />
                          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-1.5 text-white text-xs font-semibold">
                            <Eye className="w-4 h-4 text-sky-400" />
                            <span>Perbesar Foto</span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handlePreviewApplicantFile(selectedApplicant.selfie_photo_url!, 'Pas Foto / Selfie', `Selfie_${selectedApplicant.full_name || 'Pelamar'}.png`)}
                            className="w-full py-1.5 px-2 bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/30 rounded-lg text-[10px] font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Lihat / Perbesar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadApplicantFile(selectedApplicant.selfie_photo_url!, `Selfie_${selectedApplicant.full_name || 'Pelamar'}.png`)}
                            className="w-full py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-[10px] font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                          >
                            <Download className="w-3 h-3 text-sky-400" />
                            <span>Unduh File</span>
                          </button>
                          {selectedApplicant.gdrive_selfie_url && (
                            <a
                              href={selectedApplicant.gdrive_selfie_url}
                              target="_blank"
                              rel="noreferrer"
                              className="col-span-2 py-1 px-2 bg-sky-950/50 hover:bg-sky-900/50 text-sky-300 border border-sky-500/30 rounded-lg text-[9.5px] font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                            >
                              <ExternalLink className="w-2.5 h-2.5 text-sky-400" />
                              <span>Buka File di Google Drive</span>
                            </a>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-500 italic py-3 text-center">Pelamar belum mengunggah pas foto</p>
                    )}
                  </div>

                  {/* CV / Resume */}
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-300 flex items-center space-x-1">
                        <Paperclip className="w-3.5 h-3.5 text-purple-400" />
                        <span>Curriculum Vitae (CV)</span>
                      </span>
                      {selectedApplicant.cv_resume_url ? (
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded font-mono bg-purple-500/10 text-purple-400 border border-purple-500/30">
                          Tersedia
                        </span>
                      ) : (
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded font-mono bg-slate-800 text-slate-500">
                          Belum Diunggah
                        </span>
                      )}
                    </div>
                    {selectedApplicant.cv_resume_url ? (
                      <div className="space-y-2">
                        {selectedApplicant.cv_resume_url.startsWith('data:image') ? (
                          <div 
                            onClick={() => handlePreviewApplicantFile(selectedApplicant.cv_resume_url!, 'Dokumen CV / Resume', `CV_${selectedApplicant.full_name || 'Pelamar'}.png`)}
                            className="relative group cursor-pointer overflow-hidden rounded-lg bg-black/40 border border-slate-800 hover:border-purple-500/50 transition-all"
                          >
                            <img 
                              src={selectedApplicant.cv_resume_url} 
                              alt="CV Preview" 
                              className="h-28 w-full object-contain rounded-lg transition-transform group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-1.5 text-white text-xs font-semibold">
                              <Eye className="w-4 h-4 text-purple-400" />
                              <span>Klik untuk Membaca CV</span>
                            </div>
                          </div>
                        ) : (
                          <div 
                            onClick={() => handlePreviewApplicantFile(selectedApplicant.cv_resume_url!, 'Dokumen CV / Resume (PDF)', `CV_${selectedApplicant.full_name || 'Pelamar'}.pdf`)}
                            className="h-28 w-full rounded-lg bg-purple-950/20 border border-purple-500/30 flex flex-col items-center justify-center p-3 text-center cursor-pointer hover:bg-purple-950/30 transition-all group"
                          >
                            <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-300 mb-1.5 group-hover:scale-110 transition-transform">
                              <FileText className="w-5 h-5" />
                            </div>
                            <span className="text-xs font-bold text-white">Dokumen PDF Terunggah</span>
                            <span className="text-[10px] text-purple-300">Klik untuk membaca langsung</span>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handlePreviewApplicantFile(
                              selectedApplicant.cv_resume_url!,
                              'Dokumen CV / Resume',
                              selectedApplicant.cv_resume_url!.includes('pdf') ? `CV_${selectedApplicant.full_name || 'Pelamar'}.pdf` : `CV_${selectedApplicant.full_name || 'Pelamar'}.png`
                            )}
                            className="w-full py-1.5 px-2 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 rounded-lg text-[10px] font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Buka / Baca CV</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadApplicantFile(
                              selectedApplicant.cv_resume_url!,
                              selectedApplicant.cv_resume_url!.includes('pdf') ? `CV_${selectedApplicant.full_name || 'Pelamar'}.pdf` : `CV_${selectedApplicant.full_name || 'Pelamar'}.png`
                            )}
                            className="w-full py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-[10px] font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                          >
                            <Download className="w-3 h-3 text-purple-400" />
                            <span>Unduh PDF</span>
                          </button>
                          {selectedApplicant.gdrive_cv_url && (
                            <a
                              href={selectedApplicant.gdrive_cv_url}
                              target="_blank"
                              rel="noreferrer"
                              className="col-span-2 py-1 px-2 bg-purple-950/50 hover:bg-purple-900/50 text-purple-300 border border-purple-500/30 rounded-lg text-[9.5px] font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                            >
                              <ExternalLink className="w-2.5 h-2.5 text-purple-400" />
                              <span>Buka File di Google Drive</span>
                            </a>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-500 italic py-3 text-center">Pelamar belum mengunggah dokumen CV</p>
                    )}
                  </div>

                  {/* Ijazah / Sertifikat */}
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-300 flex items-center space-x-1">
                        <Briefcase className="w-3.5 h-3.5 text-amber-400" />
                        <span>Ijazah / Sertifikat</span>
                      </span>
                      {selectedApplicant.education_certificate_url ? (
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded font-mono bg-amber-500/10 text-amber-400 border border-amber-500/30">
                          Tersedia
                        </span>
                      ) : (
                        <span className="text-[9.5px] px-1.5 py-0.5 rounded font-mono bg-slate-800 text-slate-500">
                          Belum Diunggah
                        </span>
                      )}
                    </div>
                    {selectedApplicant.education_certificate_url ? (
                      <div className="space-y-2">
                        {selectedApplicant.education_certificate_url.startsWith('data:image') ? (
                          <div 
                            onClick={() => handlePreviewApplicantFile(selectedApplicant.education_certificate_url!, 'Dokumen Ijazah / Sertifikat', `Ijazah_${selectedApplicant.full_name || 'Pelamar'}.png`)}
                            className="relative group cursor-pointer overflow-hidden rounded-lg bg-black/40 border border-slate-800 hover:border-amber-500/50 transition-all"
                          >
                            <img 
                              src={selectedApplicant.education_certificate_url} 
                              alt="Ijazah Preview" 
                              className="h-28 w-full object-contain rounded-lg transition-transform group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-1.5 text-white text-xs font-semibold">
                              <Eye className="w-4 h-4 text-amber-400" />
                              <span>Klik untuk Membaca Ijazah</span>
                            </div>
                          </div>
                        ) : (
                          <div 
                            onClick={() => handlePreviewApplicantFile(selectedApplicant.education_certificate_url!, 'Dokumen Ijazah (PDF)', `Ijazah_${selectedApplicant.full_name || 'Pelamar'}.pdf`)}
                            className="h-28 w-full rounded-lg bg-amber-950/20 border border-amber-500/30 flex flex-col items-center justify-center p-3 text-center cursor-pointer hover:bg-amber-950/30 transition-all group"
                          >
                            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 mb-1.5 group-hover:scale-110 transition-transform">
                              <FileText className="w-5 h-5" />
                            </div>
                            <span className="text-xs font-bold text-white">Dokumen Ijazah Terunggah</span>
                            <span className="text-[10px] text-amber-300">Klik untuk membaca langsung</span>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handlePreviewApplicantFile(
                              selectedApplicant.education_certificate_url!,
                              'Dokumen Ijazah / Sertifikat',
                              selectedApplicant.education_certificate_url!.includes('pdf') ? `Ijazah_${selectedApplicant.full_name || 'Pelamar'}.pdf` : `Ijazah_${selectedApplicant.full_name || 'Pelamar'}.png`
                            )}
                            className="w-full py-1.5 px-2 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/30 rounded-lg text-[10px] font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Buka / Baca Ijazah</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadApplicantFile(
                              selectedApplicant.education_certificate_url!,
                              selectedApplicant.education_certificate_url!.includes('pdf') ? `Ijazah_${selectedApplicant.full_name || 'Pelamar'}.pdf` : `Ijazah_${selectedApplicant.full_name || 'Pelamar'}.png`
                            )}
                            className="w-full py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-[10px] font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                          >
                            <Download className="w-3 h-3 text-amber-400" />
                            <span>Unduh Berkas</span>
                          </button>
                          {selectedApplicant.gdrive_education_url && (
                            <a
                              href={selectedApplicant.gdrive_education_url}
                              target="_blank"
                              rel="noreferrer"
                              className="col-span-2 py-1 px-2 bg-amber-950/50 hover:bg-amber-900/50 text-amber-300 border border-amber-500/30 rounded-lg text-[9.5px] font-semibold flex items-center justify-center space-x-1 transition-colors cursor-pointer"
                            >
                              <ExternalLink className="w-2.5 h-2.5 text-amber-400" />
                              <span>Buka File di Google Drive</span>
                            </a>
                          )}
                        </div>
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-500 italic py-3 text-center">Pelamar belum mengunggah ijazah</p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex justify-between items-center">
              <button
                type="button"
                onClick={() => setShowDetailModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              >
                Tutup Berkas
              </button>

              {(!selectedApplicant.hired_user_id || selectedApplicant.status !== 'accepted') && canEditApplicant && (
                <button
                  type="button"
                  onClick={() => {
                    setShowDetailModal(false);
                    handleOpenHireModal(selectedApplicant);
                  }}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-md shadow-emerald-600/25 flex items-center space-x-1.5"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Proses Terima Bekerja</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: INPUT PELAMAR MANUAL                                             */}
      {/* ========================================================================= */}
      {showApplicantModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-3xl p-6 rounded-3xl border border-slate-700 shadow-2xl relative max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {editingApplicant ? 'Edit Biodata Pelamar' : 'Input Pelamar Manual'}
                  </h3>
                  <p className="text-xs text-slate-400">Pengisian berkas lengkap kandidat oleh Admin / HRD</p>
                </div>
              </div>
              <button
                onClick={() => setShowApplicantModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sub-tab Navigation inside Applicant Modal */}
            <div className="flex border-b border-slate-800 mt-3 pb-2 space-x-2 overflow-x-auto shrink-0">
              <button
                type="button"
                onClick={() => setApplicantModalTab('account')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  applicantModalTab === 'account'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>1. Posisi & Kontak</span>
              </button>
              <button
                type="button"
                onClick={() => setApplicantModalTab('identity')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  applicantModalTab === 'identity'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>2. Identitas KTP</span>
              </button>
              <button
                type="button"
                onClick={() => setApplicantModalTab('address')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  applicantModalTab === 'address'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>3. Alamat & Kontak Darurat</span>
              </button>
              <button
                type="button"
                onClick={() => setApplicantModalTab('payroll')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  applicantModalTab === 'payroll'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>4. Payroll & BPJS</span>
              </button>
              <button
                type="button"
                onClick={() => setApplicantModalTab('documents')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  applicantModalTab === 'documents'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>5. Berkas & Dokumen</span>
              </button>
            </div>

            <form onSubmit={handleSaveApplicant} className="flex-1 overflow-y-auto mt-4 pr-1 space-y-4">
              
              {/* TAB 1: POSISI & KONTAK */}
              {applicantModalTab === 'account' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Pilih Lowongan Pekerjaan <span className="text-rose-400">*</span>
                      </label>
                      <select
                        required
                        value={appJobId}
                        onChange={(e) => setAppJobId(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="">Pilih Lowongan...</option>
                        {jobs.map(j => (
                          <option key={j.id} value={j.id}>{j.job_title} ({j.hierarchy_level})</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Status Tahapan Pelamar</label>
                      <select
                        value={appStatus}
                        onChange={(e) => setAppStatus(e.target.value as any)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="invited">Undangan Terkirim</option>
                        <option value="submitted">Form Terisi</option>
                        <option value="screening">Screening CV</option>
                        <option value="interview">Interview</option>
                        <option value="accepted">Diterima Bekerja</option>
                        <option value="rejected">Belum Sesuai</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Nama Lengkap Pelamar <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={appFullName}
                      onChange={(e) => setAppFullName(e.target.value)}
                      placeholder="Nama Lengkap Sesuai KTP"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-medium"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Alamat Email <span className="text-rose-400">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        value={appEmail}
                        onChange={(e) => setAppEmail(e.target.value)}
                        placeholder="pelamar@example.com"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Nomor WhatsApp / Telepon <span className="text-rose-400">*</span>
                      </label>
                      <input
                        type="tel"
                        required
                        value={appPhone}
                        onChange={(e) => setAppPhone(e.target.value.replace(/[^0-9]/g, ''))}
                        placeholder="081234567890"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Catatan HRD / Catatan Interview</label>
                    <textarea
                      rows={2}
                      value={appNotes}
                      onChange={(e) => setAppNotes(e.target.value)}
                      placeholder="Catatan hasil wawancara atau riwayat seleksi..."
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: IDENTITAS KTP */}
              {applicantModalTab === 'identity' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">NIK (16 Digit Angka)</label>
                    <input
                      type="text"
                      maxLength={16}
                      value={appNik}
                      onChange={(e) => setAppNik(e.target.value.replace(/\D/g, ''))}
                      placeholder="Contoh: 3273011505980002"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono tracking-wider focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Tempat Lahir</label>
                      <input
                        type="text"
                        value={appBirthPlace}
                        onChange={(e) => setAppBirthPlace(e.target.value)}
                        placeholder="Kota / Kabupaten"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Tanggal Lahir</label>
                      <input
                        type="date"
                        value={appBirthDate}
                        onChange={(e) => setAppBirthDate(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Jenis Kelamin</label>
                      <select
                        value={appGender}
                        onChange={(e) => setAppGender(e.target.value as any)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="laki_laki">Laki-laki</option>
                        <option value="perempuan">Perempuan</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Agama</label>
                      <select
                        value={appReligion}
                        onChange={(e) => setAppReligion(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="islam">Islam</option>
                        <option value="kristen_protestan">Kristen Protestan</option>
                        <option value="katolik">Katolik</option>
                        <option value="hindu">Hindu</option>
                        <option value="buddha">Buddha</option>
                        <option value="konghucu">Konghucu</option>
                        <option value="lainnya">Lainnya</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Status Pernikahan</label>
                      <select
                        value={appMaritalStatus}
                        onChange={(e) => setAppMaritalStatus(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="belum_menikah">Belum Menikah</option>
                        <option value="menikah">Menikah</option>
                        <option value="cerai_hidup">Cerai Hidup</option>
                        <option value="cerai_mati">Cerai Mati</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Golongan Darah</label>
                      <select
                        value={appBloodType}
                        onChange={(e) => setAppBloodType(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="A">A</option>
                        <option value="B">B</option>
                        <option value="AB">AB</option>
                        <option value="O">O</option>
                        <option value="-">Tidak Tahu</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Pendidikan Terakhir</label>
                      <select
                        value={appLastEducation}
                        onChange={(e) => setAppLastEducation(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="SMA / SMK">SMA / SMK Sederajat</option>
                        <option value="D3">Diploma 3 (D3)</option>
                        <option value="D4 / S1">Sarjana (S1 / D4)</option>
                        <option value="S2">Magister (S2)</option>
                        <option value="S3">Doktor (S3)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Jurusan / Keahlian</label>
                      <input
                        type="text"
                        value={appMajor}
                        onChange={(e) => setAppMajor(e.target.value)}
                        placeholder="Contoh: Manajemen Pemasaran"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: ALAMAT & KONTAK DARURAT */}
              {applicantModalTab === 'address' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Alamat e-KTP</label>
                    <textarea
                      rows={2}
                      value={appKtpAddress}
                      onChange={(e) => setAppKtpAddress(e.target.value)}
                      placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota, Provinsi"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 leading-relaxed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Alamat Domisili Sekarang</label>
                    <textarea
                      rows={2}
                      value={appDomicileAddress}
                      onChange={(e) => setAppDomicileAddress(e.target.value)}
                      placeholder="Alamat tempat tinggal / kost saat ini..."
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 leading-relaxed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">Kode Pos</label>
                    <input
                      type="text"
                      maxLength={10}
                      value={appPostalCode}
                      onChange={(e) => setAppPostalCode(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="40264"
                      className="w-40 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800 space-y-3">
                    <span className="text-xs font-bold text-slate-200 block">Kontak Darurat</span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Nama Kerabat</label>
                        <input
                          type="text"
                          value={appEmergName}
                          onChange={(e) => setAppEmergName(e.target.value)}
                          placeholder="Nama Kontak"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">No. Telepon</label>
                        <input
                          type="tel"
                          value={appEmergPhone}
                          onChange={(e) => setAppEmergPhone(e.target.value.replace(/[^0-9]/g, ''))}
                          placeholder="081xxxxxxx"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Hubungan</label>
                        <select
                          value={appEmergRelation}
                          onChange={(e) => setAppEmergRelation(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                        >
                          <option value="Orang Tua">Orang Tua</option>
                          <option value="Pasangan">Pasangan</option>
                          <option value="Saudara Kandung">Saudara Kandung</option>
                          <option value="Wali / Lainnya">Wali / Lainnya</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: PAYROLL & BPJS */}
              {applicantModalTab === 'payroll' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Nama Bank</label>
                      <select
                        value={appBankName}
                        onChange={(e) => setAppBankName(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        <option value="BCA">BCA</option>
                        <option value="Mandiri">Mandiri</option>
                        <option value="BRI">BRI</option>
                        <option value="BNI">BNI</option>
                        <option value="BSI">BSI</option>
                        <option value="CIMB Niaga">CIMB Niaga</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Nomor Rekening</label>
                      <input
                        type="text"
                        value={appBankAccountNumber}
                        onChange={(e) => setAppBankAccountNumber(e.target.value.replace(/\D/g, ''))}
                        placeholder="Contoh: 1234567890"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Atas Nama Rekening</label>
                      <input
                        type="text"
                        value={appBankAccountHolder}
                        onChange={(e) => setAppBankAccountHolder(e.target.value)}
                        placeholder="Nama pemilik buku tabungan"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Nomor NPWP</label>
                      <input
                        type="text"
                        value={appNpwp}
                        onChange={(e) => setAppNpwp(e.target.value)}
                        placeholder="NPWP 15/16 digit"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">BPJS Ketenagakerjaan</label>
                      <input
                        type="text"
                        value={appBpjsTk}
                        onChange={(e) => setAppBpjsTk(e.target.value)}
                        placeholder="11 digit KPJ"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">BPJS Kesehatan</label>
                      <input
                        type="text"
                        value={appBpjsKes}
                        onChange={(e) => setAppBpjsKes(e.target.value)}
                        placeholder="13 digit kartu BPJS"
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: BERKAS & DOKUMEN UNGGAHAN */}
              {applicantModalTab === 'documents' && (
                <div className="space-y-4">
                  <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-purple-300 text-xs">
                    💡 Anda dapat mengunggah berkas kandidat (JPG, PNG, atau PDF). Berkas ini akan tersimpan rapi dan dapat ditinjau oleh HRD kapan saja.
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* 1. Foto Kartu e-KTP */}
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200 flex items-center space-x-1.5">
                          <FileText className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Foto Kartu e-KTP</span>
                        </span>
                        {appKtpPhotoUrl && (
                          <button
                            type="button"
                            onClick={() => setAppKtpPhotoUrl('')}
                            className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                      {appKtpPhotoUrl ? (
                        <div className="space-y-2">
                          <img src={appKtpPhotoUrl} alt="e-KTP" className="h-28 w-full object-contain rounded-lg bg-black/40 border border-slate-800" />
                          <button
                            type="button"
                            onClick={() => handlePreviewApplicantFile(appKtpPhotoUrl, 'Foto e-KTP', 'eKTP.png')}
                            className="w-full py-1 text-center bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[10px] font-semibold cursor-pointer"
                          >
                            Lihat Fullsize
                          </button>
                        </div>
                      ) : (
                        <label className="border-2 border-dashed border-slate-800 hover:border-emerald-500/50 rounded-xl p-3 flex flex-col items-center justify-center cursor-pointer bg-slate-950/40 text-center">
                          <Upload className="w-5 h-5 text-slate-500 mb-1" />
                          <span className="text-[11px] font-semibold text-slate-300">Unggah Foto e-KTP</span>
                          <span className="text-[9.5px] text-slate-500">Maksimal 10MB (JPG/PNG)</span>
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => handleModalFileUpload(e, setAppKtpPhotoUrl)} />
                        </label>
                      )}
                    </div>

                    {/* 2. Pas Foto / Selfie */}
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200 flex items-center space-x-1.5">
                          <Camera className="w-3.5 h-3.5 text-sky-400" />
                          <span>Pas Foto / Selfie</span>
                        </span>
                        {appSelfiePhotoUrl && (
                          <button
                            type="button"
                            onClick={() => setAppSelfiePhotoUrl('')}
                            className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                      {appSelfiePhotoUrl ? (
                        <div className="space-y-2">
                          <img src={appSelfiePhotoUrl} alt="Selfie" className="h-28 w-full object-contain rounded-lg bg-black/40 border border-slate-800" />
                          <button
                            type="button"
                            onClick={() => handlePreviewApplicantFile(appSelfiePhotoUrl, 'Pas Foto', 'Selfie.png')}
                            className="w-full py-1 text-center bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[10px] font-semibold cursor-pointer"
                          >
                            Lihat Fullsize
                          </button>
                        </div>
                      ) : (
                        <label className="border-2 border-dashed border-slate-800 hover:border-sky-500/50 rounded-xl p-3 flex flex-col items-center justify-center cursor-pointer bg-slate-950/40 text-center">
                          <Camera className="w-5 h-5 text-slate-500 mb-1" />
                          <span className="text-[11px] font-semibold text-slate-300">Unggah Pas Foto</span>
                          <span className="text-[9.5px] text-slate-500">Maksimal 10MB (JPG/PNG)</span>
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => handleModalFileUpload(e, setAppSelfiePhotoUrl)} />
                        </label>
                      )}
                    </div>

                    {/* 3. CV / Resume */}
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200 flex items-center space-x-1.5">
                          <Paperclip className="w-3.5 h-3.5 text-purple-400" />
                          <span>Dokumen CV (PDF/Gambar)</span>
                        </span>
                        {appCvResumeUrl && (
                          <button
                            type="button"
                            onClick={() => setAppCvResumeUrl('')}
                            className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                      {appCvResumeUrl ? (
                        <div className="space-y-2">
                          <div className="p-3 bg-purple-950/30 rounded-lg text-center border border-purple-500/30">
                            <span className="text-xs text-purple-300 font-semibold block">Dokumen CV Terunggah</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handlePreviewApplicantFile(appCvResumeUrl, 'CV Resume', 'CV.pdf')}
                            className="w-full py-1 text-center bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[10px] font-semibold cursor-pointer"
                          >
                            Buka / Baca CV
                          </button>
                        </div>
                      ) : (
                        <label className="border-2 border-dashed border-slate-800 hover:border-purple-500/50 rounded-xl p-3 flex flex-col items-center justify-center cursor-pointer bg-slate-950/40 text-center">
                          <Paperclip className="w-5 h-5 text-slate-500 mb-1" />
                          <span className="text-[11px] font-semibold text-slate-300">Pilih Berkas CV</span>
                          <span className="text-[9.5px] text-slate-500">PDF atau Gambar (Maks 10MB)</span>
                          <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => handleModalFileUpload(e, setAppCvResumeUrl)} />
                        </label>
                      )}
                    </div>

                    {/* 4. Ijazah / Sertifikat */}
                    <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-200 flex items-center space-x-1.5">
                          <Briefcase className="w-3.5 h-3.5 text-amber-400" />
                          <span>Ijazah / Sertifikat</span>
                        </span>
                        {appEducationCertUrl && (
                          <button
                            type="button"
                            onClick={() => setAppEducationCertUrl('')}
                            className="text-[10px] text-rose-400 hover:underline cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                      {appEducationCertUrl ? (
                        <div className="space-y-2">
                          <div className="p-3 bg-amber-950/30 rounded-lg text-center border border-amber-500/30">
                            <span className="text-xs text-amber-300 font-semibold block">Ijazah Terunggah</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handlePreviewApplicantFile(appEducationCertUrl, 'Ijazah', 'Ijazah.pdf')}
                            className="w-full py-1 text-center bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-[10px] font-semibold cursor-pointer"
                          >
                            Buka Ijazah
                          </button>
                        </div>
                      ) : (
                        <label className="border-2 border-dashed border-slate-800 hover:border-amber-500/50 rounded-xl p-3 flex flex-col items-center justify-center cursor-pointer bg-slate-950/40 text-center">
                          <Upload className="w-5 h-5 text-slate-500 mb-1" />
                          <span className="text-[11px] font-semibold text-slate-300">Pilih Berkas Ijazah</span>
                          <span className="text-[9.5px] text-slate-500">PDF atau Gambar (Maks 10MB)</span>
                          <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(e) => handleModalFileUpload(e, setAppEducationCertUrl)} />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowApplicantModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-md shadow-emerald-600/25"
                >
                  {editingApplicant ? 'Simpan Perubahan' : 'Daftarkan Pelamar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: PREVIEW BERKAS / LIGHTBOX VIEWER UNTUK BERKAS PELAMAR            */}
      {/* ========================================================================= */}
      {filePreview?.isOpen && (
        <div className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-4xl p-5 rounded-3xl border border-slate-700 shadow-2xl flex flex-col max-h-[94vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-purple-500/20 border border-purple-500/40 flex items-center justify-center text-purple-400">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{filePreview.title}</h3>
                  <p className="text-xs text-slate-400 font-mono truncate max-w-sm">{filePreview.fileName}</p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => handleOpenApplicantFileInNewTab(filePreview.url)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center space-x-1.5"
                  title="Buka di Tab Baru"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Tab Baru</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadApplicantFile(filePreview.url, filePreview.fileName)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center space-x-1.5 shadow-md shadow-emerald-600/20"
                  title="Unduh Berkas"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilePreview(null)}
                  className="text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 flex items-center justify-center min-h-[50vh]">
              {filePreview.type === 'image' && (
                <img 
                  src={filePreview.url} 
                  alt={filePreview.title} 
                  className="max-w-full max-h-[75vh] object-contain rounded-xl shadow-2xl bg-black/40 border border-slate-800"
                />
              )}

              {filePreview.type === 'pdf' && (
                <div className="w-full h-[75vh] rounded-xl overflow-hidden bg-slate-900 border border-slate-800">
                  <iframe 
                    src={filePreview.url} 
                    title={filePreview.title} 
                    className="w-full h-full border-none"
                  />
                </div>
              )}

              {filePreview.type === 'other' && (
                <div className="text-center p-8 space-y-3">
                  <FileText className="w-12 h-12 text-slate-500 mx-auto" />
                  <p className="text-sm text-slate-300">Format berkas dapat langsung diunduh ke komputer.</p>
                  <button
                    type="button"
                    onClick={() => handleDownloadApplicantFile(filePreview.url, filePreview.fileName)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl"
                  >
                    Unduh Berkas Sekarang
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
