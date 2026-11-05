import React, { useState, useEffect, useCallback } from 'react';
import { 
  Gift, 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Check, 
  X, 
  DollarSign, 
  Shield, 
  Calendar, 
  Loader2,
  Tag,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';

export interface BenefitTypeItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  max_amount: number;
  period_type: 'monthly' | 'yearly' | 'per_claim';
  allowed_roles: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const AVAILABLE_ROLES = [
  { id: 'sales', label: 'Sales Staf', color: 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10' },
  { id: 'team_leader', label: 'Team Leader', color: 'border-blue-500/30 text-blue-400 bg-blue-500/10' },
  { id: 'admin', label: 'Administrator', color: 'border-purple-500/30 text-purple-400 bg-purple-500/10' },
];

export const BenefitSettingsTab: React.FC = () => {
  const [benefitTypes, setBenefitTypes] = useState<BenefitTypeItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BenefitTypeItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form States
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formMaxAmount, setFormMaxAmount] = useState<number>(0);
  const [formPeriodType, setFormPeriodType] = useState<'monthly' | 'yearly' | 'per_claim'>('monthly');
  const [formAllowedRoles, setFormAllowedRoles] = useState<string[]>(['sales', 'team_leader']);
  const [formIsActive, setFormIsActive] = useState(true);

  const triggerSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 3500);
  };

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const { data, error } = await supabase
        .from('benefit_types')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;
      setBenefitTypes((data || []) as BenefitTypeItem[]);
    } catch (err: any) {
      console.error('Error loading benefit types:', err);
      setErrorMessage(err.message || 'Gagal memuat master data benefit');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenCreateModal = () => {
    setEditingItem(null);
    setFormCode(`BEN-${Math.floor(100 + Math.random() * 900)}`);
    setFormName('');
    setFormDescription('');
    setFormMaxAmount(500000);
    setFormPeriodType('monthly');
    setFormAllowedRoles(['sales', 'team_leader']);
    setFormIsActive(true);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: BenefitTypeItem) => {
    setEditingItem(item);
    setFormCode(item.code);
    setFormName(item.name);
    setFormDescription(item.description || '');
    setFormMaxAmount(item.max_amount);
    setFormPeriodType(item.period_type);
    setFormAllowedRoles(item.allowed_roles || []);
    setFormIsActive(item.is_active);
    setIsModalOpen(true);
  };

  const handleToggleRole = (roleId: string) => {
    setFormAllowedRoles((prev) => {
      if (prev.includes(roleId)) {
        if (prev.length === 1) return prev; // Minimal 1 role
        return prev.filter((r) => r !== roleId);
      } else {
        return [...prev, roleId];
      }
    });
  };

  const handleSaveBenefitType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCode.trim() || !formName.trim()) {
      setErrorMessage('Kode dan Nama benefit wajib diisi.');
      return;
    }
    if (formAllowedRoles.length === 0) {
      setErrorMessage('Pilih minimal satu role yang berhak mendapatkan benefit ini.');
      return;
    }

    try {
      setIsSaving(true);
      setErrorMessage(null);

      const payload = {
        code: formCode.trim().toUpperCase(),
        name: formName.trim(),
        description: formDescription.trim() || null,
        max_amount: Number(formMaxAmount) || 0,
        period_type: formPeriodType,
        allowed_roles: formAllowedRoles,
        is_active: formIsActive,
        updated_at: new Date().toISOString(),
      };

      if (editingItem) {
        const { error } = await supabase
          .from('benefit_types')
          .update(payload)
          .eq('id', editingItem.id);
        if (error) throw error;
        triggerSuccess(`Jenis benefit "${formName}" berhasil diperbarui.`);
      } else {
        const { error } = await supabase
          .from('benefit_types')
          .insert(payload);
        if (error) throw error;
        triggerSuccess(`Jenis benefit baru "${formName}" berhasil ditambahkan.`);
      }

      setIsModalOpen(false);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menyimpan jenis benefit');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (item: BenefitTypeItem) => {
    try {
      const nextState = !item.is_active;
      const { error } = await supabase
        .from('benefit_types')
        .update({ is_active: nextState, updated_at: new Date().toISOString() })
        .eq('id', item.id);
      if (error) throw error;
      triggerSuccess(`Status benefit "${item.name}" berhasil diubah menjadi ${nextState ? 'Aktif' : 'Nonaktif'}.`);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal memperbarui status');
    }
  };

  const handleDelete = async (item: BenefitTypeItem) => {
    if (!window.confirm(`Yakin ingin menghapus jenis benefit "${item.name}" (${item.code})?`)) return;
    try {
      const { error } = await supabase.from('benefit_types').delete().eq('id', item.id);
      if (error) throw error;
      triggerSuccess(`Jenis benefit "${item.name}" berhasil dihapus.`);
      await loadData();
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menghapus jenis benefit (mungkin masih terikat riwayat reimbursement)');
    }
  };

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const getPeriodLabel = (p: string) => {
    switch (p) {
      case 'yearly':
        return 'Per Tahun';
      case 'per_claim':
        return 'Per Klaim / Kasus';
      default:
        return 'Per Bulan';
    }
  };

  const filteredList = benefitTypes.filter((b) => {
    const q = searchQuery.toLowerCase();
    return (
      b.name.toLowerCase().includes(q) ||
      b.code.toLowerCase().includes(q) ||
      (b.description && b.description.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Alert Notices */}
      {successMessage && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center space-x-2.5 text-emerald-300 text-xs animate-fade-in">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}
      {errorMessage && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center space-x-2.5 text-rose-300 text-xs animate-fade-in">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Gift className="w-5 h-5 text-teal-400" />
            <h3 className="text-base font-bold text-white">Master Konfigurasi Jenis Benefit</h3>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Kelola jenis plafon benefit tunjangan, periode kuota, serta pengaturan hak role penerima klaim reimbursement.
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          <button
            onClick={handleOpenCreateModal}
            className="flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-md shadow-teal-600/20 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Jenis Benefit Baru</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Cari nama benefit atau kode program..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-slate-900/60 border border-slate-700/80 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
        />
      </div>

      {/* Benefit Types Grid */}
      {isLoading ? (
        <div className="py-16 text-center text-slate-400 text-xs flex flex-col items-center justify-center space-y-2">
          <Loader2 className="w-6 h-6 animate-spin text-teal-500" />
          <span>Memuat data benefit...</span>
        </div>
      ) : filteredList.length === 0 ? (
        <div className="py-12 text-center text-slate-400 text-xs border border-dashed border-slate-800 rounded-2xl">
          Belum ada jenis benefit yang cocok dengan kriteria pencarian.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredList.map((item) => (
            <div
              key={item.id}
              className={`p-5 rounded-2xl border transition-all ${
                item.is_active
                  ? 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                  : 'bg-slate-900/20 border-slate-850 opacity-60'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-mono text-[11px] font-bold text-teal-400 px-2 py-0.5 rounded-md bg-teal-500/10 border border-teal-500/20">
                      {item.code}
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      item.is_active
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-slate-700/50 text-slate-400 border border-slate-700'
                    }`}>
                      {item.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white mt-2">{item.name}</h4>
                </div>

                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => handleOpenEditModal(item)}
                    className="p-1.5 text-slate-400 hover:text-teal-300 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                    title="Edit Benefit"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleToggleActive(item)}
                    className="p-1.5 text-slate-400 hover:text-amber-300 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                    title={item.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                  >
                    {item.is_active ? (
                      <ToggleRight className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <ToggleLeft className="w-4 h-4 text-slate-500" />
                    )}
                  </button>
                  <button
                    onClick={() => handleDelete(item)}
                    className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                    title="Hapus"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {item.description && (
                <p className="text-xs text-slate-400 mt-2 line-clamp-2">
                  {item.description}
                </p>
              )}

              {/* Plafon & Period */}
              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 block">Plafon Maksimal</span>
                  <span className="text-sm font-bold text-emerald-400 font-mono">
                    {item.max_amount > 0 ? formatIDR(item.max_amount) : 'Tanpa Batas'}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Periode Kuota</span>
                  <span className="text-xs font-semibold text-slate-200">
                    {getPeriodLabel(item.period_type)}
                  </span>
                </div>
              </div>

              {/* Allowed Roles */}
              <div className="mt-3 pt-3 border-t border-slate-800/60">
                <span className="text-[10px] text-slate-400 block mb-1.5">Role yang Berhak:</span>
                <div className="flex flex-wrap gap-1.5">
                  {(item.allowed_roles || []).map((r) => {
                    const matchRole = AVAILABLE_ROLES.find((ar) => ar.id === r);
                    return (
                      <span
                        key={r}
                        className={`text-[10px] px-2 py-0.5 rounded-md font-semibold border ${
                          matchRole?.color || 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {matchRole?.label || r}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Form Tambah / Edit */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-850">
              <div className="flex items-center space-x-2">
                <Gift className="w-4 h-4 text-teal-400" />
                <h4 className="text-sm font-bold text-white">
                  {editingItem ? 'Edit Master Jenis Benefit' : 'Tambah Jenis Benefit Baru'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBenefitType} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Kode Benefit <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: MED-01"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-teal-500 uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Periode Plafon <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={formPeriodType}
                    onChange={(e) => setFormPeriodType(e.target.value as any)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                  >
                    <option value="monthly">Per Bulan (Monthly)</option>
                    <option value="yearly">Per Tahun (Yearly)</option>
                    <option value="per_claim">Per Pengajuan Klaim</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nama Jenis Benefit <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Klaim Kesehatan & Rawat Jalan"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Plafon Maksimal (Rupiah) <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-mono">
                    Rp
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="50000"
                    required
                    value={formMaxAmount}
                    onChange={(e) => setFormMaxAmount(Number(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-teal-500"
                  />
                </div>
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Format tersimpan: {formatIDR(formMaxAmount)} {getPeriodLabel(formPeriodType)}
                </span>
              </div>

              {/* Multi-role Selector */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Role yang Berhak Menerima Benefit <span className="text-rose-400">*</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {AVAILABLE_ROLES.map((r) => {
                    const isSelected = formAllowedRoles.includes(r.id);
                    return (
                      <button
                        type="button"
                        key={r.id}
                        onClick={() => handleToggleRole(r.id)}
                        className={`p-2.5 rounded-xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                          isSelected
                            ? 'bg-teal-500/15 border-teal-500/40 text-teal-300'
                            : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <span className="text-xs font-semibold">{r.label}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-teal-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Deskripsi & Syarat Pengajuan
                </label>
                <textarea
                  rows={2}
                  placeholder="Ketentuan berkas, nota kwitansi asli, atau batas waktu klaim..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-between p-3 bg-slate-800/50 rounded-xl border border-slate-700/60">
                <div>
                  <span className="text-xs font-semibold text-white block">Status Aktif</span>
                  <span className="text-[10px] text-slate-400">
                    Benefit ini dapat dipilih saat karyawan mengajukan klaim reimbursement.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFormIsActive(!formIsActive)}
                  className="cursor-pointer"
                >
                  {formIsActive ? (
                    <ToggleRight className="w-6 h-6 text-emerald-400" />
                  ) : (
                    <ToggleLeft className="w-6 h-6 text-slate-500" />
                  )}
                </button>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-md shadow-teal-600/20 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingItem ? 'Simpan Perubahan' : 'Tambahkan Benefit'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
