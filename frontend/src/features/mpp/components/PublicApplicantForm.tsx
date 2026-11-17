import React, { useState, useEffect } from 'react';
import { 
  Briefcase, 
  User, 
  Mail, 
  Phone, 
  FileText, 
  Home, 
  CreditCard, 
  HeartPulse, 
  CheckCircle2, 
  AlertCircle, 
  Calendar, 
  Building2, 
  ShieldCheck, 
  Send,
  Loader2,
  Sparkles,
  Upload,
  Camera,
  Trash2,
  Paperclip,
  Eye,
  FileCheck,
  Lock
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { Applicant, JobOpening } from '../types';

interface PublicApplicantFormProps {
  token: string;
}

export function PublicApplicantForm({ token }: PublicApplicantFormProps) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [isAlreadyUsed, setIsAlreadyUsed] = useState(false);

  const [applicant, setApplicant] = useState<Applicant | null>(null);
  const [job, setJob] = useState<JobOpening | null>(null);

  // Form State
  const [activeTab, setActiveTab] = useState<'identity' | 'address' | 'payroll' | 'documents'>('identity');

  // Contact & Basic
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // 1. Identitas KTP
  const [nik, setNik] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<'laki_laki' | 'perempuan'>('laki_laki');
  const [religion, setReligion] = useState('islam');
  const [maritalStatus, setMaritalStatus] = useState('belum_menikah');
  const [bloodType, setBloodType] = useState('O');
  const [lastEducation, setLastEducation] = useState('SMA / SMK');
  const [major, setMajor] = useState('');

  // 2. Alamat & Kontak Darurat
  const [ktpAddress, setKtpAddress] = useState('');
  const [domicileSameAsKtp, setDomicileSameAsKtp] = useState(true);
  const [domicileAddress, setDomicileAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [emergencyContactRelation, setEmergencyContactRelation] = useState('Orang Tua');

  // 3. Payroll, Bank & BPJS
  const [bankName, setBankName] = useState('BCA');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankAccountHolder, setBankAccountHolder] = useState('');
  const [npwp, setNpwp] = useState('');
  const [bpjsKetenagakerjaan, setBpjsKetenagakerjaan] = useState('');
  const [bpjsKesehatan, setBpjsKesehatan] = useState('');

  // 4. Berkas & Dokumen Unggahan
  const [ktpPhotoUrl, setKtpPhotoUrl] = useState('');
  const [ktpFileName, setKtpFileName] = useState('');
  const [selfiePhotoUrl, setSelfiePhotoUrl] = useState('');
  const [selfieFileName, setSelfieFileName] = useState('');
  const [cvResumeUrl, setCvResumeUrl] = useState('');
  const [cvFileName, setCvFileName] = useState('');
  const [educationCertUrl, setEducationCertUrl] = useState('');
  const [educationCertFileName, setEducationCertFileName] = useState('');

  useEffect(() => {
    loadApplicantByToken();
  }, [token]);

  const loadApplicantByToken = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data, error: fetchErr } = await supabase
        .from('mpp_applicants')
        .select('*')
        .eq('invitation_token', token)
        .maybeSingle();

      if (fetchErr) throw fetchErr;

      if (!data) {
        setError('Tautan undangan pelamar tidak valid atau telah kedaluwarsa. Silakan hubungi tim HRD.');
        setLoading(false);
        return;
      }

      // Check if invitation link has already been used / submitted (One-Time Link enforcement)
      if (data.invitation_status === 'submitted' || data.invitation_used_at || data.status !== 'invited') {
        setIsAlreadyUsed(true);
        setApplicant(data);
        if (data.job_id) {
          const { data: jobData } = await supabase
            .from('mpp_job_openings')
            .select('*')
            .eq('id', data.job_id)
            .maybeSingle();

          if (jobData) {
            setJob(jobData);
          }
        }
        setLoading(false);
        return;
      }

      setApplicant(data);
      setFullName(data.full_name || '');
      setEmail(data.email || '');
      setPhone(data.phone || '');
      setNik(data.nik || '');
      setBirthPlace(data.birth_place || '');
      setBirthDate(data.birth_date || '');
      setGender(data.gender || 'laki_laki');
      setReligion(data.religion || 'islam');
      setMaritalStatus(data.marital_status || 'belum_menikah');
      setBloodType(data.blood_type || 'O');
      setLastEducation(data.last_education || 'SMA / SMK');
      setMajor(data.major || '');
      setKtpAddress(data.ktp_address || '');
      setDomicileAddress(data.domicile_address || data.ktp_address || '');
      setPostalCode(data.postal_code || '');
      setEmergencyContactName(data.emergency_contact_name || '');
      setEmergencyContactPhone(data.emergency_contact_phone || '');
      setEmergencyContactRelation(data.emergency_contact_relation || 'Orang Tua');
      setBankName(data.bank_name || 'BCA');
      setBankAccountNumber(data.bank_account_number || '');
      setBankAccountHolder(data.bank_account_holder || data.full_name || '');
      setNpwp(data.npwp || '');
      setBpjsKetenagakerjaan(data.bpjs_ketenagakerjaan || '');
      setBpjsKesehatan(data.bpjs_kesehatan || '');
      setKtpPhotoUrl(data.ktp_photo_url || '');
      setSelfiePhotoUrl(data.selfie_photo_url || '');
      setCvResumeUrl(data.cv_resume_url || '');
      setEducationCertUrl(data.education_certificate_url || '');

      // Load Job Opening
      if (data.job_id) {
        const { data: jobData } = await supabase
          .from('mpp_job_openings')
          .select('*')
          .eq('id', data.job_id)
          .maybeSingle();

        if (jobData) {
          setJob(jobData);
        }
      }

      setLoading(false);
    } catch (err: any) {
      console.error('Load applicant error:', err);
      setError(err.message || 'Gagal memuat data formulir undangan pelamar.');
      setLoading(false);
    }
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setUrl: (url: string) => void,
    setFileName: (name: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert('Ukuran file maksimal adalah 10 MB.');
      return;
    }

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applicant) return;

    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      alert('Nama lengkap, email, dan nomor telepon wajib diisi.');
      return;
    }

    try {
      setSubmitting(true);

      let finalKtpUrl = ktpPhotoUrl;
      let finalSelfieUrl = selfiePhotoUrl;
      let finalCvUrl = cvResumeUrl;
      let finalEducationUrl = educationCertUrl;
      let gdriveFolderUrl = (applicant as any).gdrive_folder_url || null;
      let gdriveKtpUrl = (applicant as any).gdrive_ktp_url || null;
      let gdriveSelfieUrl = (applicant as any).gdrive_selfie_url || null;
      let gdriveCvUrl = (applicant as any).gdrive_cv_url || null;
      let gdriveEducationUrl = (applicant as any).gdrive_education_url || null;

      // Upload base64 files to backend (and GDrive sync)
      const filesToUpload: Array<{ key: string; name: string; mime_type: string; base64: string }> = [];
      const parseDataUrl = (dataUrl: string) => {
        const matches = dataUrl.match(/^data:(.+?);base64,(.+)$/);
        if (matches) {
          return { mime_type: matches[1], base64: matches[2] };
        }
        return null;
      };

      if (ktpPhotoUrl && ktpPhotoUrl.startsWith('data:')) {
        const parsed = parseDataUrl(ktpPhotoUrl);
        if (parsed) {
          filesToUpload.push({
            key: 'ktp',
            name: ktpFileName || 'Foto_KTP.png',
            mime_type: parsed.mime_type,
            base64: parsed.base64,
          });
        }
      }

      if (selfiePhotoUrl && selfiePhotoUrl.startsWith('data:')) {
        const parsed = parseDataUrl(selfiePhotoUrl);
        if (parsed) {
          filesToUpload.push({
            key: 'selfie',
            name: selfieFileName || 'Pas_Foto.png',
            mime_type: parsed.mime_type,
            base64: parsed.base64,
          });
        }
      }

      if (cvResumeUrl && cvResumeUrl.startsWith('data:')) {
        const parsed = parseDataUrl(cvResumeUrl);
        if (parsed) {
          filesToUpload.push({
            key: 'cv',
            name: cvFileName || 'CV_Resume.pdf',
            mime_type: parsed.mime_type,
            base64: parsed.base64,
          });
        }
      }

      if (educationCertUrl && educationCertUrl.startsWith('data:')) {
        const parsed = parseDataUrl(educationCertUrl);
        if (parsed) {
          filesToUpload.push({
            key: 'education',
            name: educationCertFileName || 'Ijazah.pdf',
            mime_type: parsed.mime_type,
            base64: parsed.base64,
          });
        }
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
              applicant_name: fullName.trim(),
              phone: phone.trim(),
              files: filesToUpload,
            }),
          });

          if (uploadRes.ok) {
            const uploadData = await uploadRes.json();
            if (uploadData.success && uploadData.files) {
              if (uploadData.folder_url) {
                gdriveFolderUrl = uploadData.folder_url;
              }
              if (uploadData.files.ktp) {
                finalKtpUrl = uploadData.files.ktp.url;
                if (uploadData.files.ktp.source === 'gdrive' || uploadData.files.ktp.url.includes('drive.google.com')) {
                  gdriveKtpUrl = uploadData.files.ktp.url;
                }
              }
              if (uploadData.files.selfie) {
                finalSelfieUrl = uploadData.files.selfie.url;
                if (uploadData.files.selfie.source === 'gdrive' || uploadData.files.selfie.url.includes('drive.google.com')) {
                  gdriveSelfieUrl = uploadData.files.selfie.url;
                }
              }
              if (uploadData.files.cv) {
                finalCvUrl = uploadData.files.cv.url;
                if (uploadData.files.cv.source === 'gdrive' || uploadData.files.cv.url.includes('drive.google.com')) {
                  gdriveCvUrl = uploadData.files.cv.url;
                }
              }
              if (uploadData.files.education) {
                finalEducationUrl = uploadData.files.education.url;
                if (uploadData.files.education.source === 'gdrive' || uploadData.files.education.url.includes('drive.google.com')) {
                  gdriveEducationUrl = uploadData.files.education.url;
                }
              }
            }
          }
        } catch (uploadErr) {
          console.warn('Backend file upload fallback:', uploadErr);
        }
      }

      const updatePayload = {
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        nik: nik.trim() || null,
        birth_place: birthPlace.trim() || null,
        birth_date: birthDate || null,
        gender: gender || null,
        religion: religion || null,
        marital_status: maritalStatus || null,
        blood_type: bloodType || null,
        last_education: lastEducation || null,
        major: major.trim() || null,
        ktp_address: ktpAddress.trim() || null,
        domicile_address: (domicileSameAsKtp ? ktpAddress.trim() : domicileAddress.trim()) || null,
        postal_code: postalCode.trim() || null,
        emergency_contact_name: emergencyContactName.trim() || null,
        emergency_contact_phone: emergencyContactPhone.trim() || null,
        emergency_contact_relation: emergencyContactRelation.trim() || null,
        bank_name: bankName || null,
        bank_account_number: bankAccountNumber.trim() || null,
        bank_account_holder: bankAccountHolder.trim() || null,
        npwp: npwp.trim() || null,
        bpjs_ketenagakerjaan: bpjsKetenagakerjaan.trim() || null,
        bpjs_kesehatan: bpjsKesehatan.trim() || null,
        ktp_photo_url: finalKtpUrl || null,
        selfie_photo_url: finalSelfieUrl || null,
        cv_resume_url: finalCvUrl || null,
        education_certificate_url: finalEducationUrl || null,
        gdrive_folder_url: gdriveFolderUrl,
        gdrive_ktp_url: gdriveKtpUrl,
        gdrive_selfie_url: gdriveSelfieUrl,
        gdrive_cv_url: gdriveCvUrl,
        gdrive_education_url: gdriveEducationUrl,
        invitation_status: 'submitted',
        invitation_used_at: new Date().toISOString(),
        status: applicant.status === 'invited' ? 'submitted' : applicant.status,
        updated_at: new Date().toISOString(),
      };

      const { data: updatedRows, error: updateErr } = await supabase
        .from('mpp_applicants')
        .update(updatePayload)
        .eq('id', applicant.id)
        .eq('invitation_status', 'invited')
        .select();

      if (updateErr) throw updateErr;

      if (!updatedRows || updatedRows.length === 0) {
        setIsAlreadyUsed(true);
        setSubmitting(false);
        return;
      }

      setSubmitting(false);
      setSubmittedSuccess(true);
    } catch (err: any) {
      console.error('Submit form error:', err);
      alert('Terjadi kesalahan saat menyimpan formulir: ' + (err.message || 'Silakan coba lagi.'));
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-white">
        <div className="w-12 h-12 rounded-2xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center animate-pulse mb-3">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
        </div>
        <p className="text-xs text-slate-400 font-mono">Memuat formulir pendaftaran pelamar...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full glass-panel p-6 rounded-3xl border border-rose-500/40 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-500/20 border border-rose-500/40 flex items-center justify-center mx-auto text-rose-400">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-white">Tautan Tidak Ditemukan</h2>
          <p className="text-xs text-slate-400 leading-relaxed">{error}</p>
          <a
            href="/"
            className="inline-block px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-colors"
          >
            Kembali ke Beranda
          </a>
        </div>
      </div>
    );
  }

  // Guard: One-Time Link already used/submitted
  if (isAlreadyUsed && applicant) {
    const formattedUsedTime = applicant.invitation_used_at
      ? new Date(applicant.invitation_used_at).toLocaleString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : applicant.updated_at
      ? new Date(applicant.updated_at).toLocaleString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : null;

    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-white">
        <div className="max-w-lg w-full glass-panel p-8 rounded-3xl border border-sky-500/40 text-center space-y-5 animate-scale-up shadow-2xl">
          <div className="w-16 h-16 rounded-3xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center mx-auto text-sky-400">
            <Lock className="w-8 h-8" />
          </div>

          <div>
            <div className="inline-flex items-center space-x-1.5 text-[10px] font-mono uppercase tracking-wider text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/30">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>Tautan Sekali Pakai (One-Time Link)</span>
            </div>
            <h2 className="text-lg font-bold text-white mt-3">Formulir Sudah Pernah Diisi</h2>
            <p className="text-xs text-slate-300 mt-2 leading-relaxed">
              Halo <strong className="text-sky-300">{applicant.full_name}</strong>, formulir biodata dan berkas pendaftaran Anda untuk posisi <span className="text-emerald-400 font-semibold">{job?.job_title || 'Lowongan Kerja'}</span> sudah berhasil dikirim dan tersimpan di sistem kami.
            </p>
          </div>

          <div className="p-4 bg-slate-900/80 rounded-2xl border border-slate-800 text-left text-xs space-y-2">
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <span className="text-slate-400">Status Formulir:</span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">
                ✓ Berhasil Disubmit
              </span>
            </div>
            {formattedUsedTime && (
              <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                <span className="text-slate-400">Waktu Pengisian:</span>
                <span className="text-slate-200 font-mono text-[11px]">{formattedUsedTime} WIB</span>
              </div>
            )}
            <div className="flex justify-between items-center border-b border-slate-800 pb-2">
              <span className="text-slate-400">Email Kandidat:</span>
              <span className="text-slate-200 font-mono text-[11px]">{applicant.email}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Posisi Lowongan:</span>
              <span className="text-slate-200 font-semibold text-[11px]">{job?.job_title || '-'}</span>
            </div>
          </div>

          <div className="p-3 bg-sky-950/30 rounded-xl border border-sky-500/20 text-xs text-sky-200/90 leading-relaxed text-left flex items-start space-x-2.5">
            <AlertCircle className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <div className="text-[11px] text-slate-300 space-y-1">
              <p>
                Demi alasan <strong>keamanan data dan integritas rekrutmen</strong>, setiap tautan undangan hanya dapat dibuka dan digunakan satu kali.
              </p>
              <p className="text-slate-400 text-[10.5px]">
                Jika terdapat kesalahan input data pribadi atau ada dokumen revisi yang ingin diperbarui, silakan langsung menghubungi Tim HRD & Rekrutmen perusahaan kami.
              </p>
            </div>
          </div>

          <div className="pt-2">
            <a
              href="/"
              className="inline-block px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              Kembali ke Beranda
            </a>
          </div>
        </div>
      </div>
    );
  }

  if (submittedSuccess) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-white">
        <div className="max-w-lg w-full glass-panel p-8 rounded-3xl border border-emerald-500/40 text-center space-y-5 animate-scale-up shadow-2xl">
          <div className="w-16 h-16 rounded-3xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto text-emerald-400">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
              Biodata Berhasil Disimpan
            </span>
            <h2 className="text-lg font-bold text-white mt-2">Terima Kasih, {fullName}!</h2>
            <p className="text-xs text-slate-300 mt-2 leading-relaxed">
              Formulir data diri dan berkas lamaran Anda untuk posisi <span className="text-emerald-400 font-semibold">{job?.job_title || 'Lowongan Kerja'}</span> telah berhasil diterima oleh tim HRD.
            </p>
          </div>

          <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800 text-left text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-400">Email:</span>
              <span className="text-slate-200 font-mono">{email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">No. WhatsApp:</span>
              <span className="text-slate-200 font-mono">{phone}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Status Proses:</span>
              <span className="text-emerald-400 font-semibold">Dalam Tinjauan Tim Rekrutmen</span>
            </div>
          </div>

          <p className="text-[11px] text-slate-400">
            Tim HRD kami akan menghubungi Anda melalui WhatsApp atau Email untuk jadwal tahapan seleksi berikutnya.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-4 flex flex-col items-center">
      <div className="max-w-3xl w-full space-y-6">
        
        {/* Header Banner */}
        <div className="glass-panel p-6 rounded-3xl border border-slate-800 shadow-xl relative overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20 shrink-0">
                <Briefcase className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                    Formulir Biodata Kandidat
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Man Power Planning (MPP)
                  </span>
                </div>
                <h1 className="text-lg font-bold text-white mt-1">
                  {job?.job_title || 'Pendaftaran Pelamar Kerja'}
                </h1>
                <p className="text-xs text-slate-400">
                  {job?.department || 'Sales & Operasional'} • Hierarki: {job?.hierarchy_level || 'Staff / Pelaksana'}
                </p>
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <span className="text-[11px] text-slate-400 block">Kandidat:</span>
              <span className="text-xs font-semibold text-emerald-400">{fullName}</span>
            </div>
          </div>

          {/* Job Requirements Banner if any */}
          {job?.requirements && (
            <div className="mt-4 p-3 bg-slate-900/60 rounded-xl border border-slate-800/80 text-xs text-slate-300">
              <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider block mb-1">
                Kualifikasi & Persyaratan:
              </span>
              <p className="text-[11px] text-slate-400 leading-relaxed whitespace-pre-line">
                {job.requirements}
              </p>
            </div>
          )}
        </div>

        {/* Tab Navigation */}
        <div className="glass-panel p-2 rounded-2xl border border-slate-800 flex flex-wrap sm:flex-nowrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('identity')}
            className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
              activeTab === 'identity'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>1. Data Diri & KTP</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('address')}
            className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
              activeTab === 'address'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>2. Alamat & Kontak</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payroll')}
            className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
              activeTab === 'payroll'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>3. Payroll & BPJS</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('documents')}
            className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
              activeTab === 'documents'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>4. Upload Dokumen</span>
          </button>
        </div>

        {/* Form Container */}
        <form onSubmit={handleSubmit} className="glass-panel p-6 rounded-3xl border border-slate-800 shadow-xl space-y-5">
          
          {/* TAB 1: DATA DIRI & IDENTITAS KTP */}
          {activeTab === 'identity' && (
            <div className="space-y-4">
              <div className="border-b border-slate-800 pb-2">
                <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                  <User className="w-4 h-4 text-emerald-400" />
                  <span>Identitas Lengkap Pelamar</span>
                </h3>
                <p className="text-[11px] text-slate-400">Pastikan data sesuai dengan kartu identitas resmi (e-KTP)</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nama Lengkap Sesuai KTP <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nama Lengkap Anda"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Alamat Email Aktif <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="email@example.com"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Nomor WhatsApp / Telepon <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="081234567890"
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nomor Induk Kependudukan (NIK 16 Digit)
                </label>
                <div className="relative">
                  <FileText className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                  <input
                    type="text"
                    maxLength={16}
                    value={nik}
                    onChange={(e) => setNik(e.target.value.replace(/\D/g, ''))}
                    placeholder="3201234567890001 (16 digit angka)"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white font-mono tracking-wider focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Tempat Lahir</label>
                  <input
                    type="text"
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    placeholder="Kota / Kabupaten Kelahiran"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Jenis Kelamin</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as any)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="laki_laki">Laki-laki</option>
                    <option value="perempuan">Perempuan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Agama</label>
                  <select
                    value={religion}
                    onChange={(e) => setReligion(e.target.value)}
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
                    value={maritalStatus}
                    onChange={(e) => setMaritalStatus(e.target.value)}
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
                    value={bloodType}
                    onChange={(e) => setBloodType(e.target.value)}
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
                    value={lastEducation}
                    onChange={(e) => setLastEducation(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="SMA / SMK">SMA / SMK Sederajat</option>
                    <option value="D3">Diploma 3 (D3)</option>
                    <option value="D4 / S1">Sarjana (S1 / D4)</option>
                    <option value="S2">Magister (S2)</option>
                    <option value="S3">Doktor (S3)</option>
                    <option value="SMP">SMP / Lainnya</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Jurusan / Bidang Studi</label>
                  <input
                    type="text"
                    value={major}
                    onChange={(e) => setMajor(e.target.value)}
                    placeholder="Contoh: Manajemen / IPA"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveTab('address')}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer"
                >
                  <span>Lanjut: Alamat & Kontak Darurat</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: ALAMAT & KONTAK DARURAT */}
          {activeTab === 'address' && (
            <div className="space-y-4">
              <div className="border-b border-slate-800 pb-2">
                <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                  <Home className="w-4 h-4 text-emerald-400" />
                  <span>Alamat Tinggal & Kontak Darurat</span>
                </h3>
                <p className="text-[11px] text-slate-400">Informasi alamat domisili dan kerabat yang dapat dihubungi saat darurat</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Alamat Lengkap Sesuai e-KTP
                </label>
                <textarea
                  rows={2}
                  value={ktpAddress}
                  onChange={(e) => {
                    setKtpAddress(e.target.value);
                    if (domicileSameAsKtp) setDomicileAddress(e.target.value);
                  }}
                  placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota/Kabupaten, Provinsi"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 leading-relaxed"
                />
              </div>

              <div className="flex items-center space-x-2 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800">
                <input
                  type="checkbox"
                  id="domicile_same"
                  checked={domicileSameAsKtp}
                  onChange={(e) => {
                    setDomicileSameAsKtp(e.target.checked);
                    if (e.target.checked) setDomicileAddress(ktpAddress);
                  }}
                  className="w-4 h-4 text-emerald-600 rounded bg-slate-950 border-slate-700 focus:ring-emerald-500 cursor-pointer"
                />
                <label htmlFor="domicile_same" className="text-xs text-slate-300 cursor-pointer select-none">
                  Alamat tempat tinggal (domisili) saat ini sama persis dengan e-KTP
                </label>
              </div>

              {!domicileSameAsKtp && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Alamat Domisili Tempat Tinggal Sekarang
                  </label>
                  <textarea
                    rows={2}
                    value={domicileAddress}
                    onChange={(e) => setDomicileAddress(e.target.value)}
                    placeholder="Alamat kost / kontrakan / rumah tinggal sekarang..."
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 leading-relaxed"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Kode Pos</label>
                <input
                  type="text"
                  maxLength={10}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="Contoh: 40264"
                  className="w-40 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="p-3.5 bg-slate-900/60 rounded-2xl border border-slate-800/80 space-y-3">
                <div className="flex items-center space-x-2">
                  <HeartPulse className="w-4 h-4 text-rose-400" />
                  <h4 className="text-xs font-semibold text-slate-200">Kontak Darurat (Emergency Contact)</h4>
                </div>
                <p className="text-[11px] text-slate-400">
                  Kerabat keluarga terdekat yang dapat dihubungi segera oleh perusahaan jika terjadi keadaan mendesak.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Nama Lengkap Kerabat</label>
                    <input
                      type="text"
                      value={emergencyContactName}
                      onChange={(e) => setEmergencyContactName(e.target.value)}
                      placeholder="Nama Kontak Darurat"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Nomor Telepon / HP</label>
                    <input
                      type="tel"
                      value={emergencyContactPhone}
                      onChange={(e) => setEmergencyContactPhone(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="081xxxxxxx"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Hubungan Keluarga</label>
                    <select
                      value={emergencyContactRelation}
                      onChange={(e) => setEmergencyContactRelation(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="Orang Tua">Orang Tua (Ayah / Ibu)</option>
                      <option value="Pasangan">Pasangan (Suami / Istri)</option>
                      <option value="Saudara Kandung">Saudara Kandung (Kakak / Adik)</option>
                      <option value="Wali / Keluarga">Wali / Paman / Bibi</option>
                      <option value="Teman Dekat">Teman Dekat / Lainnya</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-between">
                <button
                  type="button"
                  onClick={() => setActiveTab('identity')}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-colors"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('payroll')}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer"
                >
                  <span>Lanjut: Rekening & Jaminan Sosial</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: PAYROLL, BANK & BPJS */}
          {activeTab === 'payroll' && (
            <div className="space-y-4">
              <div className="border-b border-slate-800 pb-2">
                <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                  <CreditCard className="w-4 h-4 text-emerald-400" />
                  <span>Rekening Payroll & Jaminan Sosial (Opsional)</span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  Data rekening bank untuk penyaluran gaji serta nomor kepesertaan jaminan sosial jika telah dimiliki
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Nama Bank</label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="BCA">Bank Central Asia (BCA)</option>
                    <option value="Mandiri">Bank Mandiri</option>
                    <option value="BRI">Bank Rakyat Indonesia (BRI)</option>
                    <option value="BNI">Bank Negara Indonesia (BNI)</option>
                    <option value="BSI">Bank Syariah Indonesia (BSI)</option>
                    <option value="CIMB Niaga">CIMB Niaga</option>
                    <option value="Permata">Bank Permata</option>
                    <option value="Danamon">Bank Danamon</option>
                    <option value="Lainnya">Bank Lainnya</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Nomor Rekening</label>
                  <input
                    type="text"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, ''))}
                    placeholder="Contoh: 1234567890"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Nama Pemilik Rekening</label>
                  <input
                    type="text"
                    value={bankAccountHolder}
                    onChange={(e) => setBankAccountHolder(e.target.value)}
                    placeholder="Sesuai buku tabungan"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Nomor NPWP</label>
                  <input
                    type="text"
                    value={npwp}
                    onChange={(e) => setNpwp(e.target.value)}
                    placeholder="15 atau 16 digit NPWP"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">BPJS Ketenagakerjaan</label>
                  <input
                    type="text"
                    value={bpjsKetenagakerjaan}
                    onChange={(e) => setBpjsKetenagakerjaan(e.target.value)}
                    placeholder="11 digit KPJ (bila ada)"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">BPJS Kesehatan</label>
                  <input
                    type="text"
                    value={bpjsKesehatan}
                    onChange={(e) => setBpjsKesehatan(e.target.value)}
                    placeholder="13 digit kartu BPJS"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => setActiveTab('address')}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-colors cursor-pointer"
                >
                  Kembali
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('documents')}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all shadow-md shadow-emerald-600/25 cursor-pointer"
                >
                  <span>Lanjut: Upload Berkas Dokumen</span>
                  <Upload className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: UPLOAD BERKAS DOKUMEN (KTP, SELFIE, CV, IJAZAH) */}
          {activeTab === 'documents' && (
            <div className="space-y-5">
              <div className="border-b border-slate-800 pb-2">
                <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                  <Upload className="w-4 h-4 text-emerald-400" />
                  <span>Upload Berkas & Dokumen Persyaratan</span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  Unggah berkas resmi untuk verifikasi data pelamar. Format yang didukung: JPG, PNG, atau PDF (Maks. 10 MB per file).
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1. Foto e-KTP */}
                <div className="p-4 bg-slate-900/60 rounded-2xl border border-slate-800 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-slate-200 flex items-center space-x-1.5">
                        <FileText className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Foto Kartu Tanda Penduduk (e-KTP)</span>
                      </span>
                      <span className="text-[10px] text-rose-400 font-semibold">*Wajib</span>
                    </div>
                    <p className="text-[10px] text-slate-400 mb-3">Foto e-KTP jelas, terbaca, dan tidak terpotong.</p>

                    {ktpPhotoUrl ? (
                      <div className="relative rounded-xl overflow-hidden border border-emerald-500/30 bg-slate-950 p-2 text-center group">
                        <img 
                          src={ktpPhotoUrl} 
                          alt="Preview KTP" 
                          className="h-32 w-full object-contain rounded-lg mx-auto"
                        />
                        <div className="mt-2 flex items-center justify-center space-x-2">
                          <span className="text-[10px] text-emerald-400 font-medium truncate max-w-[180px]">
                            {ktpFileName || 'Foto KTP Terunggah'}
                          </span>
                          <button
                            type="button"
                            onClick={() => { setKtpPhotoUrl(''); setKtpFileName(''); }}
                            className="p-1 text-rose-400 hover:bg-rose-500/10 rounded transition-colors cursor-pointer"
                            title="Hapus / Ganti"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="border-2 border-dashed border-slate-700 hover:border-emerald-500/50 rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer bg-slate-950/40 hover:bg-emerald-500/5 transition-all text-center">
                        <Camera className="w-7 h-7 text-slate-500 mb-1.5" />
                        <span className="text-xs font-semibold text-slate-300">Pilih / Ambil Foto e-KTP</span>
                        <span className="text-[10px] text-slate-500 mt-0.5">JPG / PNG hingga 10MB</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e, setKtpPhotoUrl, setKtpFileName)}
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* 2. Foto Pas Foto / Selfie Pelamar */}
                <div className="p-4 bg-slate-900/60 rounded-2xl border border-slate-800 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-slate-200 flex items-center space-x-1.5">
                        <User className="w-3.5 h-3.5 text-sky-400" />
                        <span>Pas Foto / Foto Selfie Terbaru</span>
                      </span>
                      <span className="text-[10px] text-rose-400 font-semibold">*Wajib</span>
                    </div>
                    <p className="text-[10px] text-slate-400 mb-3">Foto wajah tampak depan, latar polos, pencahayaan cukup.</p>

                    {selfiePhotoUrl ? (
                      <div className="relative rounded-xl overflow-hidden border border-sky-500/30 bg-slate-950 p-2 text-center group">
                        <img 
                          src={selfiePhotoUrl} 
                          alt="Preview Selfie" 
                          className="h-32 w-full object-contain rounded-lg mx-auto"
                        />
                        <div className="mt-2 flex items-center justify-center space-x-2">
                          <span className="text-[10px] text-sky-400 font-medium truncate max-w-[180px]">
                            {selfieFileName || 'Foto Selfie Terunggah'}
                          </span>
                          <button
                            type="button"
                            onClick={() => { setSelfiePhotoUrl(''); setSelfieFileName(''); }}
                            className="p-1 text-rose-400 hover:bg-rose-500/10 rounded transition-colors cursor-pointer"
                            title="Hapus / Ganti"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="border-2 border-dashed border-slate-700 hover:border-sky-500/50 rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer bg-slate-950/40 hover:bg-sky-500/5 transition-all text-center">
                        <Camera className="w-7 h-7 text-slate-500 mb-1.5" />
                        <span className="text-xs font-semibold text-slate-300">Pilih Pas Foto / Selfie</span>
                        <span className="text-[10px] text-slate-500 mt-0.5">JPG / PNG hingga 10MB</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e, setSelfiePhotoUrl, setSelfieFileName)}
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* 3. Berkas CV / Resume */}
                <div className="p-4 bg-slate-900/60 rounded-2xl border border-slate-800 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-slate-200 flex items-center space-x-1.5">
                        <Paperclip className="w-3.5 h-3.5 text-purple-400" />
                        <span>Curriculum Vitae (CV) / Resume</span>
                      </span>
                      <span className="text-[10px] text-rose-400 font-semibold">*Wajib</span>
                    </div>
                    <p className="text-[10px] text-slate-400 mb-3">Dokumen riwayat hidup dan pengalaman kerja (PDF atau Foto).</p>

                    {cvResumeUrl ? (
                      <div className="rounded-xl border border-purple-500/30 bg-slate-950 p-4 text-center">
                        {cvResumeUrl.startsWith('data:image') ? (
                          <img 
                            src={cvResumeUrl} 
                            alt="Preview CV" 
                            className="h-28 w-full object-contain rounded-lg mx-auto mb-2"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-500/30 flex items-center justify-center mx-auto mb-2 text-purple-400">
                            <FileCheck className="w-6 h-6" />
                          </div>
                        )}
                        <span className="text-xs text-purple-300 font-semibold block truncate">
                          {cvFileName || 'Dokumen CV Terunggah'}
                        </span>
                        <div className="mt-2 flex items-center justify-center space-x-2">
                          <a
                            href={cvResumeUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 text-[10px] font-semibold rounded-lg transition-colors inline-flex items-center space-x-1"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Lihat Berkas</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => { setCvResumeUrl(''); setCvFileName(''); }}
                            className="px-2 py-1 text-rose-400 hover:bg-rose-500/10 rounded-lg text-[10px] transition-colors cursor-pointer"
                          >
                            Hapus / Ganti
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="border-2 border-dashed border-slate-700 hover:border-purple-500/50 rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer bg-slate-950/40 hover:bg-purple-500/5 transition-all text-center">
                        <Upload className="w-7 h-7 text-slate-500 mb-1.5" />
                        <span className="text-xs font-semibold text-slate-300">Unggah Dokumen CV</span>
                        <span className="text-[10px] text-slate-500 mt-0.5">PDF, DOC, DOCX, JPG (Maks 10MB)</span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,image/*"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e, setCvResumeUrl, setCvFileName)}
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* 4. Ijazah / Sertifikat Pendidikan */}
                <div className="p-4 bg-slate-900/60 rounded-2xl border border-slate-800 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-bold text-slate-200 flex items-center space-x-1.5">
                        <FileCheck className="w-3.5 h-3.5 text-amber-400" />
                        <span>Ijazah / Sertifikat Terakhir</span>
                      </span>
                      <span className="text-[10px] text-slate-400 font-normal">(Opsional)</span>
                    </div>
                    <p className="text-[10px] text-slate-400 mb-3">Scan ijazah atau sertifikat pelatihan yang relevan.</p>

                    {educationCertUrl ? (
                      <div className="rounded-xl border border-amber-500/30 bg-slate-950 p-4 text-center">
                        {educationCertUrl.startsWith('data:image') ? (
                          <img 
                            src={educationCertUrl} 
                            alt="Preview Ijazah" 
                            className="h-28 w-full object-contain rounded-lg mx-auto mb-2"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center mx-auto mb-2 text-amber-400">
                            <FileCheck className="w-6 h-6" />
                          </div>
                        )}
                        <span className="text-xs text-amber-300 font-semibold block truncate">
                          {educationCertFileName || 'Dokumen Ijazah Terunggah'}
                        </span>
                        <div className="mt-2 flex items-center justify-center space-x-2">
                          <a
                            href={educationCertUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[10px] font-semibold rounded-lg transition-colors inline-flex items-center space-x-1"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Lihat Berkas</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => { setEducationCertUrl(''); setEducationCertFileName(''); }}
                            className="px-2 py-1 text-rose-400 hover:bg-rose-500/10 rounded-lg text-[10px] transition-colors cursor-pointer"
                          >
                            Hapus / Ganti
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="border-2 border-dashed border-slate-700 hover:border-amber-500/50 rounded-xl p-4 flex flex-col items-center justify-center cursor-pointer bg-slate-950/40 hover:bg-amber-500/5 transition-all text-center">
                        <Upload className="w-7 h-7 text-slate-500 mb-1.5" />
                        <span className="text-xs font-semibold text-slate-300">Unggah Ijazah / Sertifikat</span>
                        <span className="text-[10px] text-slate-500 mt-0.5">PDF atau Gambar (Maks 10MB)</span>
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e, setEducationCertUrl, setEducationCertFileName)}
                        />
                      </label>
                    )}
                  </div>
                </div>
              </div>

              {/* Submit Final Button */}
              <div className="pt-4 border-t border-slate-800 flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => setActiveTab('payroll')}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-colors cursor-pointer"
                >
                  Kembali
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white rounded-xl text-xs font-bold flex items-center space-x-2 transition-all shadow-lg shadow-emerald-500/25 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Mengirimkan Berkas & Biodata...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Kirim Formulir Pendaftaran</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </form>

        {/* Footer */}
        <p className="text-center text-[10px] text-slate-500">
          Data pribadi Anda dilindungi dan dienkripsi untuk keperluan proses seleksi rekrutmen perusahaan.
        </p>
      </div>
    </div>
  );
}

