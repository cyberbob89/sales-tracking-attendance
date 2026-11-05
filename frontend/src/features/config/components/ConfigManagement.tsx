import React, { useState, useEffect, useRef } from 'react';
import { 
  Lock, 
  Unlock, 
  Phone, 
  Mail, 
  Globe, 
  Calendar, 
  Clock, 
  Check, 
  AlertCircle, 
  Loader2, 
  X,
  Headphones,
  Save,
  RefreshCw
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';

export const ConfigManagement: React.FC = () => {
  // Cut-off period state
  const [cutOffDate, setCutOffDate] = useState('2026-10-31');
  const [isClosed, setIsClosed] = useState(false);
  const [savingCutOff, setSavingCutOff] = useState(false);

  // Helpdesk configuration state
  const [phone, setPhone] = useState('+6281234567890');
  const [email, setEmail] = useState('helpdesk@company.com');
  const [portalUrl, setPortalUrl] = useState('https://helpdesk.company.com');
  const [workHours, setWorkHours] = useState('08:00 - 20:00 WIB');
  const [savingHelpdesk, setSavingHelpdesk] = useState(false);

  // Loading & Alerts
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Annual Leave Renewal & Dynamic Scheduler State
  const [renewingLeave, setRenewingLeave] = useState(false);
  const [schedulerDate, setSchedulerDate] = useState('2026-12-31');
  const [schedulerTime, setSchedulerTime] = useState('23:59:59');
  const [schedulerMinTenure, setSchedulerMinTenure] = useState(1);
  const [schedulerQuota, setSchedulerQuota] = useState(12);
  const [schedulerActive, setSchedulerActive] = useState(true);
  const [schedulerLastRun, setSchedulerLastRun] = useState<string | null>(null);
  const [savingSchedulerConfig, setSavingSchedulerConfig] = useState(false);

  // Date input refs for direct picker trigger
  const dateInputRef = useRef<HTMLInputElement>(null);
  const schedulerDateInputRef = useRef<HTMLInputElement>(null);

  // 1. Load All Configurations from Supabase
  const loadConfigurations = async () => {
    try {
      setLoadingInitial(true);
      setErrorMessage(null);

      // A. Load Cut-off from period_cutoffs
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;

      const { data: cutOffData, error: cutOffErr } = await supabase
        .from('period_cutoffs')
        .select('*')
        .order('year', { ascending: false })
        .order('month', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (cutOffErr) {
        console.warn('Warning loading period_cutoffs:', cutOffErr.message);
      } else if (cutOffData) {
        setCutOffDate(cutOffData.cut_off_date);
        setIsClosed(cutOffData.is_closed);
      }

      // B. Load Helpdesk Contact from app_configurations
      const { data: helpdeskData, error: helpdeskErr } = await supabase
        .from('app_configurations')
        .select('*')
        .eq('config_key', 'helpdesk_contact')
        .maybeSingle();

      if (helpdeskErr) {
        console.warn('Warning loading helpdesk app_configurations:', helpdeskErr.message);
      } else if (helpdeskData && helpdeskData.config_value) {
        const val = helpdeskData.config_value as Record<string, any>;
        if (val.phone) setPhone(String(val.phone));
        if (val.email) setEmail(String(val.email));
        if (val.url || val.portalUrl) setPortalUrl(String(val.url || val.portalUrl));
        if (val.hours || val.workHours) setWorkHours(String(val.hours || val.workHours));
      }

      // C. Load Annual Leave Scheduler Config from app_configurations
      const { data: schedulerData, error: schedulerErr } = await supabase
        .from('app_configurations')
        .select('*')
        .eq('config_key', 'annual_leave_scheduler')
        .maybeSingle();

      if (schedulerErr) {
        console.warn('Warning loading annual_leave_scheduler config:', schedulerErr.message);
      } else if (schedulerData && schedulerData.config_value) {
        const sVal = schedulerData.config_value as Record<string, any>;
        if (sVal.scheduled_date) setSchedulerDate(String(sVal.scheduled_date));
        if (sVal.scheduled_time) setSchedulerTime(String(sVal.scheduled_time));
        if (sVal.min_tenure_years !== undefined) setSchedulerMinTenure(Number(sVal.min_tenure_years));
        if (sVal.default_quota_days !== undefined) setSchedulerQuota(Number(sVal.default_quota_days));
        if (sVal.is_active !== undefined) setSchedulerActive(Boolean(sVal.is_active));
        if (sVal.last_run_at) setSchedulerLastRun(String(sVal.last_run_at));
      }
    } catch (err: any) {
      console.error('Error loading config:', err);
      setErrorMessage('Gagal memuat konfigurasi dari database: ' + (err.message || 'Koneksi terputus'));
    } finally {
      setLoadingInitial(false);
    }
  };

  useEffect(() => {
    loadConfigurations();
  }, []);

  // 2. Open Native Date Picker on click
  const handleOpenDatePicker = () => {
    if (dateInputRef.current) {
      try {
        if (typeof dateInputRef.current.showPicker === 'function') {
          dateInputRef.current.showPicker();
        } else {
          dateInputRef.current.focus();
        }
      } catch (err) {
        dateInputRef.current.focus();
      }
    }
  };

  // 2b. Open Native Date Picker for Annual Leave Scheduler
  const handleOpenSchedulerDatePicker = () => {
    if (schedulerDateInputRef.current) {
      try {
        if (typeof schedulerDateInputRef.current.showPicker === 'function') {
          schedulerDateInputRef.current.showPicker();
        } else {
          schedulerDateInputRef.current.focus();
        }
      } catch (err) {
        schedulerDateInputRef.current.focus();
      }
    }
  };

  // 2c. Save Annual Leave Scheduler Configuration to Supabase
  const handleSaveSchedulerConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setSavingSchedulerConfig(true);
      setErrorMessage(null);

      const payload = {
        scheduled_date: schedulerDate,
        scheduled_time: schedulerTime || '23:59:59',
        min_tenure_years: Number(schedulerMinTenure) || 1,
        default_quota_days: Number(schedulerQuota) || 12,
        is_active: schedulerActive,
        last_run_at: schedulerLastRun,
      };

      const { error } = await supabase
        .from('app_configurations')
        .upsert({
          config_key: 'annual_leave_scheduler',
          config_value: payload,
          description: 'Jadwal dan konfigurasi otomatisasi pembaruan kuota cuti tahunan karyawan',
          updated_at: new Date().toISOString(),
        }, { onConflict: 'config_key' });

      if (error) throw error;

      setSavedSuccess(`Jadwal scheduler otomatis pembaruan cuti (${schedulerDate} ${schedulerTime} WIB) berhasil disimpan ke database. Worker backend akan berjalan sesuai konfigurasi.`);
      setTimeout(() => setSavedSuccess(null), 4500);
    } catch (err: any) {
      console.error('Error saving scheduler config:', err);
      setErrorMessage('Gagal menyimpan jadwal scheduler: ' + (err.message || 'Error database'));
    } finally {
      setSavingSchedulerConfig(false);
    }
  };

  // 2d. Trigger Manual Execution
  const handleManualLeaveRenewal = async () => {
    if (!window.confirm(`Jalankan pembaruan kuota cuti sekarang? Sistem akan mereset kuota cuti menjadi ${schedulerQuota} hari bagi seluruh karyawan yang telah bekerja minimal ${schedulerMinTenure} tahun.`)) {
      return;
    }
    try {
      setRenewingLeave(true);
      const { data, error } = await supabase.rpc('renew_annual_leave_balance', {
        p_min_years: Number(schedulerMinTenure) || 1,
        p_quota: Number(schedulerQuota) || 12,
      });
      if (error) throw error;
      const count = data && data[0] ? data[0].affected_count : 0;
      setSavedSuccess(`Pembaruan kuota cuti berhasil diterapkan untuk ${count} karyawan (masa kerja ≥ ${schedulerMinTenure} tahun, kuota ${schedulerQuota} hari).`);
      setTimeout(() => setSavedSuccess(null), 4000);
    } catch (err: any) {
      setErrorMessage('Gagal menjalankan pembaruan: ' + (err.message || ''));
    } finally {
      setRenewingLeave(false);
    }
  };

  // 3. Save Cut-Off Date to Supabase
  const handleCutOffDateChange = async (newDate: string) => {
    setCutOffDate(newDate);
    if (!newDate) return;

    try {
      setSavingCutOff(true);
      setErrorMessage(null);

      const parts = newDate.split('-');
      const year = parseInt(parts[0], 10) || 2026;
      const month = parseInt(parts[1], 10) || 10;

      const { error } = await supabase
        .from('period_cutoffs')
        .upsert({
          year,
          month,
          cut_off_date: newDate,
          is_closed: isClosed,
        }, { onConflict: 'year,month' });

      if (error) throw error;

      setSavedSuccess(`Tanggal cut-off buku periode ${month}/${year} berhasil disimpan (${newDate}).`);
      setTimeout(() => setSavedSuccess(null), 3500);
    } catch (err: any) {
      console.error('Error saving cut-off date:', err);
      setErrorMessage('Gagal menyimpan tanggal cut-off: ' + (err.message || 'Error database'));
    } finally {
      setSavingCutOff(false);
    }
  };

  // 4. Toggle Cut-Off Status (Lock / Unlock Period)
  const toggleCutOffStatus = async () => {
    try {
      setSavingCutOff(true);
      setErrorMessage(null);
      const newStatus = !isClosed;

      const parts = cutOffDate.split('-');
      const year = parseInt(parts[0], 10) || 2026;
      const month = parseInt(parts[1], 10) || 10;

      const { error } = await supabase
        .from('period_cutoffs')
        .upsert({
          year,
          month,
          cut_off_date: cutOffDate,
          is_closed: newStatus,
          closed_at: newStatus ? new Date().toISOString() : null,
        }, { onConflict: 'year,month' });

      if (error) throw error;

      setIsClosed(newStatus);
      setSavedSuccess(
        newStatus 
          ? `Buku transaksi periode ${month}/${year} berhasil DIKUNCI (CLOSED). Sales tidak dapat mengubah transaksi pada periode ini.` 
          : `Buku transaksi periode ${month}/${year} berhasil DIBUKA (OPEN). Sales dapat menginput dan memperbarui transaksi.`
      );
      setTimeout(() => setSavedSuccess(null), 4000);
    } catch (err: any) {
      console.error('Error toggling cut-off status:', err);
      setErrorMessage('Gagal mengubah status cut-off: ' + (err.message || 'Error database'));
    } finally {
      setSavingCutOff(false);
    }
  };

  // 5. Save IT Helpdesk & Support Hotline to Supabase
  const handleSaveHelpdesk = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingHelpdesk(true);
      setErrorMessage(null);

      const payload = {
        phone: phone.trim(),
        email: email.trim(),
        url: portalUrl.trim(),
        hours: workHours.trim() || '08:00 - 20:00 WIB',
      };

      const { error } = await supabase
        .from('app_configurations')
        .upsert({
          config_key: 'helpdesk_contact',
          config_value: payload,
          description: 'Pusat bantuan dan kontak helpdesk IT lapangan',
          updated_at: new Date().toISOString(),
        }, { onConflict: 'config_key' });

      if (error) throw error;

      setSavedSuccess('Informasi Pusat Bantuan & Kontak Helpdesk IT berhasil diperbarui dan tersimpan di database.');
      setTimeout(() => setSavedSuccess(null), 3500);
    } catch (err: any) {
      console.error('Error saving helpdesk info:', err);
      setErrorMessage('Gagal menyimpan data bantuan IT: ' + (err.message || 'Error database'));
    } finally {
      setSavingHelpdesk(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">Master Konfigurasi Global & Cut-Off (FR-17)</h2>
          <p className="text-xs text-slate-400 mt-1">
            Atur parameter operasional: penutupan tanggal cut-off buku bulanan, pusat bantuan IT, dan kalender libur.
          </p>
        </div>
        <button
          onClick={loadConfigurations}
          disabled={loadingInitial}
          className="self-start sm:self-auto p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition-all cursor-pointer disabled:opacity-50 flex items-center space-x-1.5 text-xs"
          title="Muat ulang konfigurasi dari server"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingInitial ? 'animate-spin text-emerald-400' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Alert Banners */}
      {savedSuccess && (
        <div className="p-3.5 bg-emerald-950/60 border border-emerald-500/50 rounded-2xl flex items-center justify-between text-xs text-emerald-300 animate-fade-in shadow-lg">
          <div className="flex items-center space-x-2">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-medium">{savedSuccess}</span>
          </div>
          <button onClick={() => setSavedSuccess(null)} className="text-emerald-400 hover:text-white p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 bg-rose-950/60 border border-rose-500/50 rounded-2xl flex items-center justify-between text-xs text-rose-300 animate-fade-in shadow-lg">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="font-medium">{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-rose-400 hover:text-white p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section 1: Period Cut-Off Control */}
        <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Jadwal & Status Cut-Off Buku (BR-03)</h3>
                <p className="text-xs text-slate-400">Kunci entri transaksi sales pada periode buku yang telah selesai.</p>
              </div>
            </div>
            {savingCutOff && (
              <span className="flex items-center space-x-1 text-[11px] font-mono text-amber-400 animate-pulse">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Menyimpan...</span>
              </span>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-300">Tanggal Cut-Off Periode Ini</label>
                <span className="text-[10px] text-emerald-400 font-mono">Klik untuk pilih tanggal</span>
              </div>
              
              {/* Clickable Date Picker Input Container */}
              <div 
                onClick={handleOpenDatePicker}
                className="relative group cursor-pointer"
                title="Klik untuk membuka Date Picker kalender"
              >
                <input 
                  ref={dateInputRef}
                  type="date"
                  value={cutOffDate}
                  onChange={(e) => handleCutOffDateChange(e.target.value)}
                  onClick={handleOpenDatePicker}
                  className="w-full bg-slate-900 group-hover:bg-slate-850 border border-slate-800 group-hover:border-emerald-500/50 rounded-xl pl-3 pr-10 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono cursor-pointer transition-all"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenDatePicker();
                  }}
                  className="absolute right-3 top-2.5 text-slate-400 group-hover:text-emerald-400 transition-colors cursor-pointer"
                  title="Buka Date Picker Kalender"
                >
                  <Calendar className="w-4 h-4 text-emerald-400" />
                </button>
              </div>
              <p className="text-[10px] text-slate-500 mt-1">
                Tanggal cut-off akan otomatis tersimpan ke server database begitu dipilih.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-white">
                  Status Buku Transaksi: {isClosed ? (
                    <span className="text-rose-400 font-bold ml-1">TERKUNCI (CLOSED)</span>
                  ) : (
                    <span className="text-emerald-400 font-bold ml-1">TERBUKA (OPEN)</span>
                  )}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isClosed 
                    ? 'Sales tidak dapat menginput atau memperbarui transaksi pada periode ini.'
                    : 'Sales bebas melaporkan transaksi omset per toko penempatan.'
                  }
                </p>
              </div>
              <button 
                onClick={toggleCutOffStatus}
                disabled={savingCutOff}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center space-x-1.5 shrink-0 cursor-pointer disabled:opacity-50 ${
                  isClosed
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20'
                    : 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/20'
                }`}
              >
                {savingCutOff ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : isClosed ? (
                  <Unlock className="w-3.5 h-3.5" />
                ) : (
                  <Lock className="w-3.5 h-3.5" />
                )}
                <span>{isClosed ? 'Buka Kunci' : 'Kunci Periode Sekarang'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Section 2: IT Helpdesk & Support Hotline */}
        <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400">
                <Headphones className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Pusat Bantuan & Kontak Helpdesk IT</h3>
                <p className="text-xs text-slate-400">Informasi ini otomatis tampil pada menu profil mobile sales.</p>
              </div>
            </div>
            {savingHelpdesk && (
              <span className="flex items-center space-x-1 text-[11px] font-mono text-emerald-400 animate-pulse">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Menyimpan...</span>
              </span>
            )}
          </div>

          <form onSubmit={handleSaveHelpdesk} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Nomor WhatsApp / Telepon IT</label>
              <div className="relative">
                <Phone className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-3" />
                <input 
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: +6281234567890"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Alamat Email Dukungan</label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-3" />
                <input 
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Contoh: helpdesk@company.com"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">URL Pusat Bantuan / Panduan</label>
              <div className="relative">
                <Globe className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-3" />
                <input 
                  type="url"
                  required
                  value={portalUrl}
                  onChange={(e) => setPortalUrl(e.target.value)}
                  placeholder="Contoh: https://helpdesk.company.com"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Jam Operasional Helpdesk IT</label>
              <div className="relative">
                <Clock className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-3" />
                <input 
                  type="text"
                  required
                  value={workHours}
                  onChange={(e) => setWorkHours(e.target.value)}
                  placeholder="Contoh: 08:00 - 20:00 WIB"
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <button 
              type="submit"
              disabled={savingHelpdesk}
              className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/20 transition-all mt-2 cursor-pointer disabled:opacity-60 flex items-center justify-center space-x-2"
            >
              {savingHelpdesk ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Menyimpan ke Database...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Perbarui Informasi Bantuan</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Section 3: Dynamic Annual Leave Renewal Scheduler */}
        <div className="glass-panel p-5 rounded-2xl border border-slate-800/80 space-y-4 lg:col-span-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-xl bg-teal-500/10 flex items-center justify-center text-teal-400">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                  <span>Scheduler & Pembaruan Kuota Cuti Tahunan</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                    schedulerActive 
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' 
                      : 'bg-slate-500/20 text-slate-400 border-slate-500/30'
                  }`}>
                    {schedulerActive ? 'Otomasi Aktif' : 'Otomasi Non-Aktif'}
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  Reset kuota cuti tahunan menjadi {schedulerQuota} hari untuk seluruh karyawan yang telah mencapai masa kerja minimal {schedulerMinTenure} tahun.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleManualLeaveRenewal}
              disabled={renewingLeave}
              className="px-4 py-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-teal-600/20 transition-all flex items-center space-x-2 cursor-pointer disabled:opacity-50 self-start sm:self-auto"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${renewingLeave ? 'animate-spin' : ''}`} />
              <span>{renewingLeave ? 'Memperbarui...' : 'Jalankan Reset Cuti Manual Sekarang'}</span>
            </button>
          </div>

          <form onSubmit={handleSaveSchedulerConfig} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Card 1: Interactive Date & Time Picker */}
              <div 
                onClick={handleOpenSchedulerDatePicker}
                className="bg-slate-900/60 hover:bg-slate-900/90 p-4 rounded-xl border border-slate-800 hover:border-teal-500/50 transition-all space-y-2 cursor-pointer group relative"
                title="Klik untuk membuka Date Picker dan ubah jadwal scheduler"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-slate-400 block font-semibold">
                    Jadwal Scheduler Otomatis
                  </span>
                  <span className="text-[9px] font-mono text-teal-400 bg-teal-500/10 px-1.5 py-0.5 rounded border border-teal-500/20">
                    Klik Date Picker
                  </span>
                </div>

                <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                  {/* Native Date Input with direct click picker */}
                  <div className="relative">
                    <input 
                      ref={schedulerDateInputRef}
                      type="date"
                      value={schedulerDate}
                      onChange={(e) => setSchedulerDate(e.target.value)}
                      onClick={handleOpenSchedulerDatePicker}
                      className="w-full bg-slate-950 border border-slate-800 group-hover:border-teal-500/50 rounded-lg pl-3 pr-9 py-2 text-xs text-white focus:outline-none focus:border-teal-500 font-mono cursor-pointer transition-all"
                    />
                    <button
                      type="button"
                      onClick={handleOpenSchedulerDatePicker}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-teal-400 cursor-pointer transition-colors"
                      title="Buka Date Picker Kalender"
                    >
                      <Calendar className="w-4 h-4 text-teal-400" />
                    </button>
                  </div>

                  {/* Time Input */}
                  <div className="flex items-center space-x-2">
                    <div className="relative flex-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                      <input 
                        type="time"
                        step="1"
                        value={schedulerTime}
                        onChange={(e) => setSchedulerTime(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-2 py-1.5 text-xs text-white focus:outline-none focus:border-teal-500 font-mono"
                        placeholder="23:59:59"
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">WIB</span>
                  </div>
                </div>

                <p className="text-[10px] text-slate-500 pt-0.5">
                  Berjalan otomatis di background backend sesuai tanggal & jam yang ditentukan admin.
                </p>
              </div>

              {/* Card 2: Kriteria Masa Kerja */}
              <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 space-y-2">
                <span className="text-[10px] font-mono uppercase text-slate-400 block font-semibold">
                  Kriteria Masa Kerja
                </span>
                <div className="flex items-center space-x-2">
                  <input 
                    type="number"
                    min="0"
                    max="10"
                    value={schedulerMinTenure}
                    onChange={(e) => setSchedulerMinTenure(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-20 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono font-bold"
                  />
                  <span className="text-xs text-slate-300 font-medium">Tahun Kerja (Minimal)</span>
                </div>
                <p className="text-[10px] text-slate-500">
                  Dihitung otomatis dari tanggal bergabung staf (<span className="font-mono text-slate-400">joined_at</span>).
                </p>
              </div>

              {/* Card 3: Penambahan Kuota Cuti */}
              <div className="bg-slate-900/60 p-4 rounded-xl border border-slate-800 space-y-2">
                <span className="text-[10px] font-mono uppercase text-slate-400 block font-semibold">
                  Kuota Cuti Diperbarui
                </span>
                <div className="flex items-center space-x-2">
                  <input 
                    type="number"
                    min="1"
                    max="60"
                    value={schedulerQuota}
                    onChange={(e) => setSchedulerQuota(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-20 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 font-mono font-bold"
                  />
                  <span className="text-xs text-slate-300 font-medium">Hari Cuti Tahunan</span>
                </div>
                <p className="text-[10px] text-slate-500">
                  Saldo cuti staf yang memenuhi syarat diatur ke jumlah ini saat scheduler berjalan.
                </p>
              </div>
            </div>

            {/* Bottom Controls / Info Bar */}
            <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2 text-xs text-slate-400">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span>
                  Eksekusi Terakhir: <strong className="text-slate-200">{schedulerLastRun ? new Date(schedulerLastRun).toLocaleString('id-ID') : 'Belum Pernah'}</strong>
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="submit"
                  disabled={savingSchedulerConfig}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
                >
                  {savingSchedulerConfig ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan Jadwal...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Simpan Jadwal Scheduler</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
