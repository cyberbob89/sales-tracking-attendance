import React, { useState, useEffect } from 'react';
import { 
  Clock, 
  Plus, 
  Pencil, 
  Trash2, 
  Check, 
  X, 
  Loader2, 
  AlertCircle, 
  CheckCircle2, 
  Sparkles,
  HelpCircle,
  Briefcase
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { OvertimeSetting } from '../types';

interface OvertimeSettingsTabProps {
  canEdit?: boolean;
}

export const OvertimeSettingsTab: React.FC<OvertimeSettingsTabProps> = ({ canEdit = true }) => {
  const [settings, setSettings] = useState<OvertimeSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<OvertimeSetting | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [title, setTitle] = useState('');
  const [ratePerHour, setRatePerHour] = useState<number | string>(25000);
  const [rateType, setRateType] = useState<'fixed_per_hour' | 'hourly_rate_formula'>('fixed_per_hour');
  const [applicableRole, setApplicableRole] = useState<'all' | 'sales' | 'team_leader'>('all');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  const triggerSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const fetchSettings = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const { data, error } = await supabase
        .from('payroll_overtime_settings')
        .select('*')
        .order('rate_per_hour', { ascending: true });

      if (error) throw error;
      setSettings((data || []) as OvertimeSetting[]);
    } catch (err: any) {
      console.error('Error fetching overtime settings:', err);
      setErrorMsg(err.message || 'Gagal memuat pengaturan upah lembur');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setTitle('');
    setRatePerHour(25000);
    setRateType('fixed_per_hour');
    setApplicableRole('all');
    setDescription('');
    setIsActive(true);
    setShowModal(true);
  };

  const handleOpenEdit = (item: OvertimeSetting) => {
    setEditingItem(item);
    setTitle(item.title);
    setRatePerHour(item.rate_per_hour);
    setRateType(item.rate_type);
    setApplicableRole(item.applicable_role);
    setDescription(item.description || '');
    setIsActive(item.is_active);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Nama konfigurasi lembur wajib diisi.');
      return;
    }

    const numRate = Number(ratePerHour);
    if (isNaN(numRate) || numRate <= 0) {
      setErrorMsg('Tarif upah lembur per jam harus bernilai lebih dari 0.');
      return;
    }

    try {
      setSubmitting(true);
      setErrorMsg(null);

      const payload = {
        title: title.trim(),
        rate_per_hour: numRate,
        rate_type: rateType,
        applicable_role: applicableRole,
        description: description.trim() || null,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      };

      if (editingItem) {
        const { error } = await supabase
          .from('payroll_overtime_settings')
          .update(payload)
          .eq('id', editingItem.id);
        if (error) throw error;
        triggerSuccess(`Tarif lembur "${title}" berhasil diperbarui.`);
      } else {
        const { error } = await supabase
          .from('payroll_overtime_settings')
          .insert([payload]);
        if (error) throw error;
        triggerSuccess(`Tarif lembur baru "${title}" berhasil ditambahkan.`);
      }

      setShowModal(false);
      await fetchSettings();
    } catch (err: any) {
      console.error('Error saving overtime setting:', err);
      setErrorMsg(err.message || 'Gagal menyimpan pengaturan upah lembur');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, titleName: string) => {
    if (!window.confirm(`Yakin ingin menghapus tarif lembur "${titleName}"?`)) return;
    try {
      const { error } = await supabase
        .from('payroll_overtime_settings')
        .delete()
        .eq('id', id);
      if (error) throw error;
      triggerSuccess(`Tarif lembur "${titleName}" berhasil dihapus.`);
      await fetchSettings();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menghapus tarif lembur');
    }
  };

  const handleToggleStatus = async (item: OvertimeSetting) => {
    try {
      const { error } = await supabase
        .from('payroll_overtime_settings')
        .update({ is_active: !item.is_active, updated_at: new Date().toISOString() })
        .eq('id', item.id);
      if (error) throw error;
      triggerSuccess(`Status tarif "${item.title}" diubah menjadi ${!item.is_active ? 'Aktif' : 'Nonaktif'}.`);
      await fetchSettings();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal mengubah status');
    }
  };

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="space-y-4 animate-fade-in">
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

      {/* Header Info & Actions */}
      <div className="glass-panel p-4.5 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Clock className="w-5 h-5 text-amber-400" />
            <h3 className="text-base font-bold text-white">Setting Tarif Lembur Karyawan (Per Jam)</h3>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
            Konfigurasi tarif upah lembur per jam kerja untuk staf sales dan tim operasional. Upah lembur pada kalkulasi payroll dihitung berdasarkan rumus: <strong className="text-amber-300 font-mono">Jumlah Jam Lembur × Tarif Upah per Jam</strong>.
          </p>
        </div>

        {canEdit && (
          <button
            onClick={handleOpenAdd}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl flex items-center space-x-1.5 transition-colors cursor-pointer shadow-lg shadow-amber-500/20 shrink-0 self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Tarif Lembur</span>
          </button>
        )}
      </div>

      {/* Overtime Rates Table */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
        {loading ? (
          <div className="p-12 text-center text-xs text-slate-400 flex flex-col items-center justify-center space-y-2">
            <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
            <span>Memuat konfigurasi tarif upah lembur...</span>
          </div>
        ) : settings.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-2xl">
            Belum ada konfigurasi tarif lembur. Klik tombol "Tambah Tarif Lembur" di atas untuk menambahkan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/90 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Nama Konfigurasi Lembur</th>
                  <th className="py-3 px-4">Tarif Upah per Jam</th>
                  <th className="py-3 px-4">Peruntukan Role</th>
                  <th className="py-3 px-4">Keterangan</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  {canEdit && <th className="py-3 px-4 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {settings.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 font-bold shrink-0">
                          <Clock className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="font-bold text-white block text-sm">{item.title}</span>
                          <span className="text-[10px] text-slate-400 font-mono">Tipe: Tarif Tetap / Jam</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="text-sm font-bold text-amber-400 font-mono block">
                        {formatIDR(item.rate_per_hour)}
                      </span>
                      <span className="text-[10px] text-slate-400">per 1 jam lembur</span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300 capitalize">
                        {item.applicable_role === 'all' ? 'Semua Karyawan' : item.applicable_role.replace(/_/g, ' ')}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-slate-400 text-xs max-w-xs">
                      {item.description || '-'}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => canEdit && handleToggleStatus(item)}
                        disabled={!canEdit}
                        className={`text-[10px] font-mono px-2.5 py-1 rounded-full font-bold border transition-colors ${
                          canEdit ? 'cursor-pointer' : 'cursor-default'
                        } ${
                          item.is_active
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                            : 'bg-slate-800 text-slate-500 border-slate-700 hover:text-slate-400'
                        }`}
                      >
                        {item.is_active ? '✓ Aktif Digunakan' : '✕ Nonaktif'}
                      </button>
                    </td>

                    {canEdit && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1">
                          <button
                            onClick={() => handleOpenEdit(item)}
                            className="p-1.5 text-slate-400 hover:text-amber-300 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                            title="Edit Tarif Lembur"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id, item.title)}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                            title="Hapus Tarif Lembur"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Add / Edit Overtime Setting */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden my-6">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-850">
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold text-white">
                  {editingItem ? 'Edit Tarif Lembur' : 'Tambah Tarif Lembur Baru'}
                </h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nama Konfigurasi Lembur <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Lembur Hari Kerja, Lembur Akhir Pekan"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tarif Upah per Jam (Rp) <span className="text-rose-400">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs font-bold text-amber-400">Rp</span>
                    <input
                      type="number"
                      required
                      min="1000"
                      step="1000"
                      value={ratePerHour}
                      onChange={(e) => setRatePerHour(e.target.value)}
                      placeholder="25000"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white font-mono font-bold focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Dikalikan total jam lembur staf.</span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Peruntukan Role Karyawan
                  </label>
                  <select
                    value={applicableRole}
                    onChange={(e) => setApplicableRole(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    <option value="all">Semua Karyawan (Global)</option>
                    <option value="sales">Khusus Sales Staff</option>
                    <option value="team_leader">Khusus Team Leader</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Uraian & Keterangan Aturan Lembur
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Misal: Diberikan untuk kelebihan jam kerja setelah tutup toko atau event mall..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500 leading-relaxed"
                />
              </div>

              <div className="flex items-center space-x-2 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <input
                  type="checkbox"
                  id="ot_active"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 text-amber-500 rounded bg-slate-900 border-slate-700 focus:ring-amber-500 cursor-pointer"
                />
                <label htmlFor="ot_active" className="text-xs text-slate-300 cursor-pointer select-none">
                  Konfigurasi Aktif (dapat dipilih pada kalkulasi penggajian bulanan)
                </label>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl flex items-center space-x-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingItem ? 'Simpan Perubahan' : 'Tambah Tarif'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

