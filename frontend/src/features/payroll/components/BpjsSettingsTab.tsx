import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Save, 
  Loader2, 
  AlertCircle, 
  CheckCircle2, 
  HeartHandshake, 
  Info,
  Building2,
  UserCheck,
  Calculator
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { BpjsSetting } from '../types';

interface BpjsSettingsTabProps {
  canEdit?: boolean;
}

export const BpjsSettingsTab: React.FC<BpjsSettingsTabProps> = ({ canEdit = true }) => {
  const [setting, setSetting] = useState<BpjsSetting | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form states
  const [settingName, setSettingName] = useState('');
  const [jhtEmpPct, setJhtEmpPct] = useState<number | string>(2.0);
  const [jhtCompPct, setJhtCompPct] = useState<number | string>(3.7);
  const [jpEmpPct, setJpEmpPct] = useState<number | string>(1.0);
  const [jpCompPct, setJpCompPct] = useState<number | string>(2.0);
  const [jkkCompPct, setJkkCompPct] = useState<number | string>(0.24);
  const [jkmCompPct, setJkmCompPct] = useState<number | string>(0.3);
  const [kesEmpPct, setKesEmpPct] = useState<number | string>(1.0);
  const [kesCompPct, setKesCompPct] = useState<number | string>(4.0);
  const [maxSalaryKes, setMaxSalaryKes] = useState<number | string>(12000000);
  const [maxSalaryJp, setMaxSalaryJp] = useState<number | string>(10042300);

  // Simulation State
  const [sampleSalary, setSampleSalary] = useState<number>(5000000);

  const triggerSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const fetchBpjsSetting = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const { data, error } = await supabase
        .from('payroll_bpjs_settings')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      if (data) {
        setSetting(data as BpjsSetting);
        setSettingName(data.setting_name || 'Konfigurasi Standar BPJS Nasional');
        setJhtEmpPct(data.bpjs_tk_jht_employee_pct);
        setJhtCompPct(data.bpjs_tk_jht_company_pct);
        setJpEmpPct(data.bpjs_tk_jp_employee_pct);
        setJpCompPct(data.bpjs_tk_jp_company_pct);
        setJkkCompPct(data.bpjs_tk_jkk_company_pct);
        setJkmCompPct(data.bpjs_tk_jkm_company_pct);
        setKesEmpPct(data.bpjs_kes_employee_pct);
        setKesCompPct(data.bpjs_kes_company_pct);
        setMaxSalaryKes(data.max_salary_bpjs_kes);
        setMaxSalaryJp(data.max_salary_bpjs_tk_jp);
      }
    } catch (err: any) {
      console.error('Error fetching BPJS settings:', err);
      setErrorMsg(err.message || 'Gagal memuat konfigurasi BPJS');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBpjsSetting();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setErrorMsg(null);

      const payload = {
        setting_name: settingName.trim() || 'Konfigurasi Standar BPJS Nasional',
        bpjs_tk_jht_employee_pct: Number(jhtEmpPct) || 0,
        bpjs_tk_jht_company_pct: Number(jhtCompPct) || 0,
        bpjs_tk_jp_employee_pct: Number(jpEmpPct) || 0,
        bpjs_tk_jp_company_pct: Number(jpCompPct) || 0,
        bpjs_tk_jkk_company_pct: Number(jkkCompPct) || 0,
        bpjs_tk_jkm_company_pct: Number(jkmCompPct) || 0,
        bpjs_kes_employee_pct: Number(kesEmpPct) || 0,
        bpjs_kes_company_pct: Number(kesCompPct) || 0,
        max_salary_bpjs_kes: Number(maxSalaryKes) || 12000000,
        max_salary_bpjs_tk_jp: Number(maxSalaryJp) || 10042300,
        is_active: true,
        updated_at: new Date().toISOString(),
      };

      if (setting?.id) {
        const { error } = await supabase
          .from('payroll_bpjs_settings')
          .update(payload)
          .eq('id', setting.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('payroll_bpjs_settings')
          .insert([payload]);
        if (error) throw error;
      }

      triggerSuccess('Konfigurasi potongan BPJS berhasil disimpan dan diterapkan pada kalkulasi payroll.');
      await fetchBpjsSetting();
    } catch (err: any) {
      console.error('Error saving BPJS setting:', err);
      setErrorMsg(err.message || 'Gagal menyimpan pengaturan BPJS');
    } finally {
      setSaving(false);
    }
  };

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Live simulation calculations
  const simBaseKes = Math.min(sampleSalary, Number(maxSalaryKes) || 12000000);
  const simBaseJp = Math.min(sampleSalary, Number(maxSalaryJp) || 10042300);

  const simJhtEmp = (sampleSalary * Number(jhtEmpPct)) / 100;
  const simJpEmp = (simBaseJp * Number(jpEmpPct)) / 100;
  const simTotalTkEmp = simJhtEmp + simJpEmp;

  const simKesEmp = (simBaseKes * Number(kesEmpPct)) / 100;
  const simTotalDeductionEmp = simTotalTkEmp + simKesEmp;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Alert Notices */}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center space-x-2 text-xs text-emerald-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center space-x-2 text-xs text-rose-300">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Header Info */}
      <div className="glass-panel p-4.5 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-5 h-5 text-teal-400" />
            <h3 className="text-base font-bold text-white">Setting Potongan BPJS Ketenagakerjaan & Kesehatan</h3>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
            Aturan persentase potongan iuran BPJS yang ditanggung oleh karyawan (memotong gaji) dan iuran yang ditanggung oleh perusahaan sesuai ketetapan regulasi ketenagakerjaan RI.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="glass-panel p-12 text-center text-xs text-slate-400 flex flex-col items-center justify-center space-y-2 rounded-2xl border border-slate-800">
          <Loader2 className="w-6 h-6 animate-spin text-teal-400" />
          <span>Memuat konfigurasi BPJS...</span>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* CARD 1: BPJS KETENAGAKERJAAN */}
            <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">BPJS Ketenagakerjaan (BPJSTK)</h4>
                    <span className="text-[10px] text-slate-400">JHT, JP, JKK, dan JKM</span>
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300">
                  PP 44/2015
                </span>
              </div>

              {/* JHT Inputs */}
              <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800/80 space-y-2.5">
                <span className="text-xs font-bold text-slate-200 block">1. Jaminan Hari Tua (JHT)</span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Tanggungan Karyawan (%)</label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="10"
                        disabled={!canEdit}
                        value={jhtEmpPct}
                        onChange={(e) => setJhtEmpPct(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                      />
                      <span className="absolute right-3 top-1.5 text-xs text-slate-400">%</span>
                    </div>
                    <span className="text-[10px] text-teal-400 mt-0.5 block">Memotong Gaji Karyawan</span>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Tanggungan Perusahaan (%)</label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="10"
                        disabled={!canEdit}
                        value={jhtCompPct}
                        onChange={(e) => setJhtCompPct(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                      />
                      <span className="absolute right-3 top-1.5 text-xs text-slate-400">%</span>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-0.5 block">Biaya Perusahaan</span>
                  </div>
                </div>
              </div>

              {/* JP Inputs */}
              <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200">2. Jaminan Pensiun (JP)</span>
                  <span className="text-[10px] text-slate-400 font-mono">Cap: {formatIDR(Number(maxSalaryJp))}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Tanggungan Karyawan (%)</label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="10"
                        disabled={!canEdit}
                        value={jpEmpPct}
                        onChange={(e) => setJpEmpPct(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                      />
                      <span className="absolute right-3 top-1.5 text-xs text-slate-400">%</span>
                    </div>
                    <span className="text-[10px] text-teal-400 mt-0.5 block">Memotong Gaji Karyawan</span>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Tanggungan Perusahaan (%)</label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="10"
                        disabled={!canEdit}
                        value={jpCompPct}
                        onChange={(e) => setJpCompPct(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                      />
                      <span className="absolute right-3 top-1.5 text-xs text-slate-400">%</span>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-0.5 block">Biaya Perusahaan</span>
                  </div>
                </div>

                <div className="pt-1">
                  <label className="block text-[10px] text-slate-400 mb-1">Batas Maksimal Gaji JP (Rp)</label>
                  <input
                    type="number"
                    step="1000"
                    disabled={!canEdit}
                    value={maxSalaryJp}
                    onChange={(e) => setMaxSalaryJp(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              {/* JKK & JKM */}
              <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800/80 space-y-2">
                <span className="text-xs font-bold text-slate-200 block">3. JKK & JKM (Tanggungan Perusahaan 100%)</span>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 block">JKK: {jkkCompPct}%</span>
                    <span className="text-[10px] text-slate-500">Kecelakaan Kerja</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">JKM: {jkmCompPct}%</span>
                    <span className="text-[10px] text-slate-500">Kematian</span>
                  </div>
                </div>
              </div>
            </div>

            {/* CARD 2: BPJS KESEHATAN */}
            <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                      <HeartHandshake className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">BPJS Kesehatan</h4>
                      <span className="text-[10px] text-slate-400">Total Iuran 5% (1% Pekerja, 4% Pemberi Kerja)</span>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                    Perpres 64/2020
                  </span>
                </div>

                <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800/80 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Tanggungan Karyawan (%)</label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="10"
                          disabled={!canEdit}
                          value={kesEmpPct}
                          onChange={(e) => setKesEmpPct(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                        />
                        <span className="absolute right-3 top-1.5 text-xs text-slate-400">%</span>
                      </div>
                      <span className="text-[10px] text-emerald-400 mt-0.5 block">Memotong Gaji Karyawan</span>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Tanggungan Perusahaan (%)</label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          max="10"
                          disabled={!canEdit}
                          value={kesCompPct}
                          onChange={(e) => setKesCompPct(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                        />
                        <span className="absolute right-3 top-1.5 text-xs text-slate-400">%</span>
                      </div>
                      <span className="text-[10px] text-slate-500 mt-0.5 block">Biaya Perusahaan</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Batas Maksimal Gaji BPJS Kesehatan (Cap Rp)</label>
                    <input
                      type="number"
                      step="1000"
                      disabled={!canEdit}
                      value={maxSalaryKes}
                      onChange={(e) => setMaxSalaryKes(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">Standar nasional: Rp 12.000.000 / bulan.</span>
                  </div>
                </div>

                {/* Simulation Breakdown Box */}
                <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300 flex items-center gap-1.5">
                      <Calculator className="w-3.5 h-3.5 text-amber-400" />
                      Simulasi Potongan Gaji Karyawan:
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">Gaji Pokok: {formatIDR(sampleSalary)}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center font-mono">
                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block">JHT (2%)</span>
                      <span className="text-xs font-bold text-teal-300">{formatIDR(simJhtEmp)}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block">JP (1%)</span>
                      <span className="text-xs font-bold text-teal-300">{formatIDR(simJpEmp)}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block">Kes (1%)</span>
                      <span className="text-xs font-bold text-emerald-300">{formatIDR(simKesEmp)}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-slate-850 text-xs">
                    <span className="text-slate-400 font-medium">Total Potongan BPJS Karyawan:</span>
                    <span className="font-bold text-rose-400 font-mono">-{formatIDR(simTotalDeductionEmp)} / bln</span>
                  </div>
                </div>
              </div>

              {canEdit && (
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-2.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center space-x-1.5 transition-colors cursor-pointer shadow-lg shadow-teal-500/20 disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>{saving ? 'Menyimpan Pengaturan...' : 'Simpan Konfigurasi BPJS'}</span>
                  </button>
                </div>
              )}
            </div>

          </div>
        </form>
      )}
    </div>
  );
};

