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
  Sparkles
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

  const [applicant, setApplicant] = useState<Applicant | null>(null);
  const [job, setJob] = useState<JobOpening | null>(null);

  // Form State
  const [activeTab, setActiveTab] = useState<'identity' | 'address' | 'payroll'>('identity');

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applicant) return;

    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      alert('Nama lengkap, email, dan nomor telepon wajib diisi.');
      return;
    }

    try {
      setSubmitting(true);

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
        invitation_status: 'submitted',
        status: applicant.status === 'invited' ? 'submitted' : applicant.status,
        updated_at: new Date().toISOString(),
      };

      const { error: updateErr } = await supabase
        .from('mpp_applicants')
        .update(updatePayload)
        .eq('id', applicant.id);

      if (updateErr) throw updateErr;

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
        <div className="glass-panel p-2 rounded-2xl border border-slate-800 flex space-x-2">
          <button
            type="button"
            onClick={() => setActiveTab('identity')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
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
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
              activeTab === 'address'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>2. Alamat & Kontak Darurat</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payroll')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
              activeTab === 'payroll'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-xs'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>3. Payroll & BPJS</span>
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
                      onChange={(e) => setPhone(e.target.value)}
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
                  onChange={(e) => setPostalCode(e.target.value)}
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
                      onChange={(e) => setEmergencyContactPhone(e.target.value)}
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
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white rounded-xl text-xs font-bold flex items-center space-x-2 transition-all shadow-lg shadow-emerald-500/25 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Mengirimkan Biodata...</span>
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

