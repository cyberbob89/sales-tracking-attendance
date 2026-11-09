import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Search,
  Percent,
  Calculator,
  RefreshCw,
  Info,
  DollarSign
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { Pph21Setting } from '../types';

export const Pph21SettingsTab: React.FC = () => {
  const [settings, setSettings] = useState<Pph21Setting[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTer, setSelectedTer] = useState<'all' | 'TER A' | 'TER B' | 'TER C'>('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Pph21Setting | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    tier_name: '',
    ter_category: 'TER A' as 'TER A' | 'TER B' | 'TER C',
    ptkp_category: '',
    min_gross_income: 0,
    max_gross_income: null as number | null,
    pph21_rate_pct: 0,
    description: '',
    is_active: true
  });

  // Simulator State
  const [simGross, setSimGross] = useState<number>(7500000);
  const [simTer, setSimTer] = useState<'TER A' | 'TER B' | 'TER C'>('TER A');

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('payroll_pph21_settings')
        .select('*')
        .order('ter_category', { ascending: true })
        .order('min_gross_income', { ascending: true });

      if (error) throw error;
      setSettings(data || []);
    } catch (err: any) {
      console.error('Error fetching PPh 21 settings:', err);
      setErrorMsg('Gagal memuat settingan PPh 21.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleOpenCreateModal = () => {
    setEditingItem(null);
    setFormData({
      tier_name: `Lapisan Baru - ${selectedTer !== 'all' ? selectedTer : 'TER A'}`,
      ter_category: selectedTer !== 'all' ? selectedTer : 'TER A',
      ptkp_category: 'TK/0, TK/1, K/0',
      min_gross_income: 0,
      max_gross_income: 10000000,
      pph21_rate_pct: 0.5,
      description: 'Tarif PPh 21 berdasarkan PP 58 Tahun 2023',
      is_active: true
    });
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: Pph21Setting) => {
    setEditingItem(item);
    setFormData({
      tier_name: item.tier_name,
      ter_category: item.ter_category,
      ptkp_category: item.ptkp_category || '',
      min_gross_income: item.min_gross_income,
      max_gross_income: item.max_gross_income ?? null,
      pph21_rate_pct: item.pph21_rate_pct,
      description: item.description || '',
      is_active: item.is_active
    });
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.tier_name.trim()) {
      setErrorMsg('Nama lapisan tarif wajib diisi.');
      return;
    }
    if (formData.min_gross_income < 0 || formData.pph21_rate_pct < 0) {
      setErrorMsg('Nominal penghasilan dan tarif tidak boleh bernilai negatif.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        tier_name: formData.tier_name.trim(),
        ter_category: formData.ter_category,
        ptkp_category: formData.ptkp_category.trim() || null,
        min_gross_income: Number(formData.min_gross_income),
        max_gross_income: formData.max_gross_income ? Number(formData.max_gross_income) : null,
        pph21_rate_pct: Number(formData.pph21_rate_pct),
        description: formData.description.trim() || null,
        is_active: formData.is_active,
        updated_at: new Date().toISOString()
      };

      if (editingItem) {
        const { error } = await supabase
          .from('payroll_pph21_settings')
          .update(payload)
          .eq('id', editingItem.id);
        if (error) throw error;
        setSuccessMsg('Settingan tarif PPh 21 berhasil diperbarui.');
      } else {
        const { error } = await supabase
          .from('payroll_pph21_settings')
          .insert([payload]);
        if (error) throw error;
        setSuccessMsg('Settingan tarif PPh 21 baru berhasil ditambahkan.');
      }

      setIsModalOpen(false);
      await fetchSettings();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error('Error saving PPh 21 setting:', err);
      setErrorMsg(err.message || 'Gagal menyimpan pengaturan PPh 21.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (item: Pph21Setting) => {
    try {
      const { error } = await supabase
        .from('payroll_pph21_settings')
        .update({ is_active: !item.is_active, updated_at: new Date().toISOString() })
        .eq('id', item.id);

      if (error) throw error;
      setSettings(prev =>
        prev.map(s => (s.id === item.id ? { ...s, is_active: !s.is_active } : s))
      );
      setSuccessMsg(`Status ${item.tier_name} diubah menjadi ${!item.is_active ? 'Aktif' : 'Non-Aktif'}.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error('Error updating status:', err);
      setErrorMsg('Gagal mengubah status aktif.');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Yakin ingin menghapus tarif PPh 21 "${name}"?`)) return;

    try {
      const { error } = await supabase
        .from('payroll_pph21_settings')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setSettings(prev => prev.filter(s => s.id !== id));
      setSuccessMsg(`Settingan "${name}" berhasil dihapus.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error('Error deleting PPh 21 setting:', err);
      setErrorMsg('Gagal menghapus settingan PPh 21.');
    }
  };

  // Filtered Settings
  const filteredSettings = useMemo(() => {
    return settings.filter(s => {
      const matchSearch =
        s.tier_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.ptkp_category && s.ptkp_category.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (s.description && s.description.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchTer = selectedTer === 'all' || s.ter_category === selectedTer;
      return matchSearch && matchTer;
    });
  }, [settings, searchTerm, selectedTer]);

  // Live Tax Simulation Calculation
  const simulationResult = useMemo(() => {
    const activeTers = settings.filter(s => s.is_active && s.ter_category === simTer);
    const matchedTier = activeTers.find(s => {
      const min = Number(s.min_gross_income);
      const max = s.max_gross_income !== null ? Number(s.max_gross_income) : Infinity;
      return simGross >= min && simGross <= max;
    });

    if (!matchedTier) {
      return {
        rate: 0,
        taxAmount: 0,
        tierName: 'Tidak Ditemukan / Tarif 0%'
      };
    }

    const rate = Number(matchedTier.pph21_rate_pct);
    const taxAmount = Math.round((simGross * rate) / 100);

    return {
      rate,
      taxAmount,
      tierName: matchedTier.tier_name
    };
  }, [settings, simGross, simTer]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-800/80 backdrop-blur border border-slate-700/80 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30">
                <FileText className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-white tracking-wide">
                Setting Tarif Pajak PPh 21 (TER Bulanan PP 58/2023)
              </h2>
            </div>
            <p className="text-slate-400 text-sm max-w-3xl leading-relaxed">
              Konfigurasi tabel Tarif Efektif Rata-Rata (TER) Bulanan PPh 21 untuk Karyawan dan Staf Sales.
              Potongan pajak dihitung secara otomatis dari Penghasilan Bruto (Gaji Pokok + Lembur + Tunjangan + Insentif)
              berdasarkan batas lapis bruto masing-masing kategori TER.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchSettings}
              className="px-3.5 py-2.5 bg-slate-700/80 hover:bg-slate-700 text-slate-200 rounded-xl font-medium transition flex items-center gap-2 border border-slate-600/80 text-sm"
              title="Refresh Data"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
            <button
              onClick={handleOpenCreateModal}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-medium transition flex items-center gap-2 shadow-lg shadow-emerald-600/30 text-sm"
            >
              <Plus className="w-4 h-4" />
              Tambah Bracket PPh 21
            </button>
          </div>
        </div>
      </div>

      {/* Alert Notifications */}
      {successMsg && (
        <div className="p-4 bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 rounded-xl flex items-center gap-3 text-sm">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-4 bg-red-500/15 border border-red-500/40 text-red-400 rounded-xl flex items-center gap-3 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Simulator Box & Info */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Interactive Tax Calculator Preview */}
        <div className="lg:col-span-1 bg-gradient-to-br from-slate-800/90 to-slate-900/90 border border-slate-700/80 rounded-2xl p-5 shadow-xl">
          <div className="flex items-center gap-2.5 mb-4 text-emerald-400">
            <Calculator className="w-5 h-5" />
            <h3 className="font-semibold text-white">Simulasi Potongan PPh 21 Live</h3>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Kategori TER Karyawan
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['TER A', 'TER B', 'TER C'] as const).map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSimTer(cat)}
                    className={`py-1.5 px-2 text-xs font-semibold rounded-lg border transition ${
                      simTer === cat
                        ? 'bg-emerald-600/30 border-emerald-500 text-emerald-300'
                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Estimasi Penghasilan Bruto Bulanan (Rp)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">Rp</span>
                <input
                  type="number"
                  min="0"
                  step="100000"
                  value={simGross}
                  onChange={e => setSimGross(Number(e.target.value) || 0)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 space-y-2.5 mt-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Lapisan Terdeteksi:</span>
                <span className="text-slate-200 font-medium text-right truncate max-w-[170px]" title={simulationResult.tierName}>
                  {simulationResult.tierName}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Tarif Efektif (TER):</span>
                <span className="text-emerald-400 font-bold text-sm">
                  {simulationResult.rate.toFixed(2)}%
                </span>
              </div>
              <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
                <span className="text-xs text-slate-300 font-medium">Potongan Pajak Bulanan:</span>
                <span className="text-base font-bold text-rose-400">
                  Rp {simulationResult.taxAmount.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-snug">
              * Perhitungan pajak TER Bulanan sesuai regulasi perpajakan PMK 168/2023 & PP 58/2023.
            </p>
          </div>
        </div>

        {/* Info Categories Card */}
        <div className="lg:col-span-2 bg-slate-800/60 border border-slate-700/80 rounded-2xl p-5 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-3 text-cyan-400">
              <Info className="w-5 h-5" />
              <h3 className="font-semibold text-white">Panduan Kategori PTKP dalam TER Bulanan</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-700/60 space-y-1">
                <div className="font-bold text-emerald-400 text-sm">TER A</div>
                <div className="text-slate-300 font-medium">PTKP: TK/0 (Rp 54jt), TK/1 & K/0 (Rp 58.5jt)</div>
                <p className="text-slate-400 text-[11px]">
                  Berlaku untuk lajang tanpa tanggungan, lajang 1 tanggungan, atau kawin tanpa tanggungan.
                </p>
              </div>
              <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-700/60 space-y-1">
                <div className="font-bold text-cyan-400 text-sm">TER B</div>
                <div className="text-slate-300 font-medium">PTKP: TK/2, TK/3, K/1, K/2</div>
                <p className="text-slate-400 text-[11px]">
                  Berlaku untuk kawin 1 atau 2 tanggungan, atau lajang 2 s/d 3 tanggungan.
                </p>
              </div>
              <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-700/60 space-y-1">
                <div className="font-bold text-amber-400 text-sm">TER C</div>
                <div className="text-slate-300 font-medium">PTKP: K/3 (Rp 72jt)</div>
                <p className="text-slate-400 text-[11px]">
                  Berlaku untuk status kawin dengan 3 tanggungan (lapisan PTKP tertinggi).
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-700/60 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
            <span>Formula: <code className="text-slate-200 bg-slate-900 px-1.5 py-0.5 rounded">Potongan PPh 21 = Penghasilan Bruto × Tarif TER (%)</code></span>
            <span className="text-emerald-400 font-medium">Otomatisasi saat Payroll Generate</span>
          </div>
        </div>
      </div>

      {/* Filter and Table Section */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-6 shadow-xl space-y-4">
        {/* Filter bar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
            {(['all', 'TER A', 'TER B', 'TER C'] as const).map(ter => (
              <button
                key={ter}
                onClick={() => setSelectedTer(ter)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                  selectedTer === ter
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                    : 'bg-slate-700/70 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {ter === 'all' ? 'Semua Kategori TER' : ter}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Cari lapisan / tarif..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full bg-slate-900/90 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-700 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">Nama Lapisan</th>
                <th className="py-3 px-4">Kategori TER & PTKP</th>
                <th className="py-3 px-4">Rentang Bruto Bulanan</th>
                <th className="py-3 px-4 text-right">Tarif Efektif (%)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="inline-block animate-spin rounded-full h-7 w-7 border-t-2 border-b-2 border-emerald-500 mb-2"></div>
                    <div>Memuat tabel tarif PPh 21...</div>
                  </td>
                </tr>
              ) : filteredSettings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Tidak ada data bracket tarif PPh 21 yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredSettings.map(item => (
                  <tr key={item.id} className="hover:bg-slate-700/30 transition">
                    <td className="py-3.5 px-4 font-semibold text-white">
                      <div>{item.tier_name}</div>
                      {item.description && (
                        <div className="text-[11px] font-normal text-slate-400">{item.description}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2 py-0.5 rounded font-bold text-[10px] bg-slate-700 text-emerald-400 border border-emerald-500/30 mb-1">
                        {item.ter_category}
                      </span>
                      <div className="text-[11px] text-slate-400">{item.ptkp_category || '-'}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-300">
                      Rp {Number(item.min_gross_income).toLocaleString('id-ID')} - {
                        item.max_gross_income !== null && item.max_gross_income !== undefined
                          ? `Rp ${Number(item.max_gross_income).toLocaleString('id-ID')}`
                          : 'Ke atas'
                      }
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <span className="px-2 py-1 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 rounded font-bold text-xs">
                        {Number(item.pph21_rate_pct).toFixed(2)} %
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => handleToggleStatus(item)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition ${
                          item.is_active
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30'
                            : 'bg-slate-700/60 text-slate-400 border border-slate-600 hover:bg-slate-700'
                        }`}
                      >
                        {item.is_active ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            Aktif
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5 text-slate-400" />
                            Nonaktif
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenEditModal(item)}
                          className="p-1.5 bg-slate-700/80 hover:bg-slate-600 text-slate-300 rounded-lg transition"
                          title="Edit Lapisan"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id, item.tier_name)}
                          className="p-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg transition"
                          title="Hapus Lapisan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Add / Edit */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-700 flex justify-between items-center bg-slate-850">
              <div className="flex items-center gap-2 text-emerald-400 font-bold">
                <Percent className="w-5 h-5" />
                <h3>{editingItem ? 'Edit Setting Tarif PPh 21' : 'Tambah Lapisan Tarif PPh 21'}</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nama Lapisan / Bracket <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Lapisan 1 - TER A (0% s/d Rp 5.400.000)"
                  value={formData.tier_name}
                  onChange={e => setFormData({ ...formData, tier_name: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Kategori TER <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={formData.ter_category}
                    onChange={e => setFormData({ ...formData, ter_category: e.target.value as any })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                  >
                    <option value="TER A">TER A (TK/0, TK/1, K/0)</option>
                    <option value="TER B">TER B (TK/2, TK/3, K/1, K/2)</option>
                    <option value="TER C">TER C (K/3)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Keterangan PTKP
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: TK/0, TK/1, K/0"
                    value={formData.ptkp_category}
                    onChange={e => setFormData({ ...formData, ptkp_category: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Bruto Minimum (Rp) <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    required
                    value={formData.min_gross_income}
                    onChange={e => setFormData({ ...formData, min_gross_income: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Bruto Maksimum (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    placeholder="Kosongkan jika tanpa batas"
                    value={formData.max_gross_income !== null ? formData.max_gross_income : ''}
                    onChange={e =>
                      setFormData({
                        ...formData,
                        max_gross_income: e.target.value === '' ? null : Number(e.target.value)
                      })
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Tarif Efektif PPh 21 (%) <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    required
                    placeholder="Contoh: 0.25 atau 0.50"
                    value={formData.pph21_rate_pct}
                    onChange={e => setFormData({ ...formData, pph21_rate_pct: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500 font-mono"
                  />
                  <span className="absolute right-3 top-2 text-slate-400 text-xs">%</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Catatan / Deskripsi Tambahan
                </label>
                <textarea
                  rows={2}
                  placeholder="Catatan regulasi atau dasar hukum..."
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="pph21_active"
                  checked={formData.is_active}
                  onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-4 h-4 rounded text-emerald-600 bg-slate-900 border-slate-700 focus:ring-emerald-500"
                />
                <label htmlFor="pph21_active" className="text-xs text-slate-300 select-none cursor-pointer">
                  Aktifkan lapisan tarif ini dalam perhitungan otomatis
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl text-xs font-semibold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold transition shadow-lg shadow-emerald-600/30 flex items-center gap-2 disabled:opacity-50"
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
