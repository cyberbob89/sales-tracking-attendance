import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Search,
  Package,
  Calendar,
  DollarSign,
  TrendingUp,
  Award,
  RefreshCw,
  Info,
  Check
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { formatNominalInput, parseNominalInput } from '../../../lib/formatters';
import { FocusProductSetting } from '../types';

interface ProductOption {
  id: string;
  name: string;
  variants: { id: string; variant_name: string; price: number; sku: string }[];
}

export const FocusProductSettingsTab: React.FC = () => {
  const [settings, setSettings] = useState<FocusProductSetting[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Period Filter
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FocusProductSetting | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState<{
    program_name: string;
    period_month: number;
    period_year: number | '';
    product_id: string;
    variant_id: string;
    target_qty: number | '';
    target_nominal: number;
    reward_type: 'per_unit' | 'fixed_bonus';
    reward_amount: number;
    max_reward_amount: number;
    start_date: string;
    end_date: string;
    description: string;
    is_active: boolean;
  }>({
    program_name: '',
    period_month: now.getMonth() + 1,
    period_year: now.getFullYear(),
    product_id: '',
    variant_id: '' as string,
    target_qty: 5,
    target_nominal: 5000000,
    reward_type: 'per_unit' as 'per_unit' | 'fixed_bonus',
    reward_amount: 50000,
    max_reward_amount: 0,
    start_date: new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0],
    end_date: new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0],
    description: '',
    is_active: true
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Products with Variants for dropdown
      const { data: prodData, error: prodErr } = await supabase
        .from('products')
        .select(`
          id,
          name,
          product_variants (
            id,
            variant_name,
            sku,
            price
          )
        `)
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (prodErr) throw prodErr;

      const formattedProds: ProductOption[] = (prodData || []).map((p: any) => ({
        id: p.id,
        name: p.name,
        variants: p.product_variants || []
      }));
      setProducts(formattedProds);

      // 2. Fetch Focus Product Settings
      const { data: setsData, error: setsErr } = await supabase
        .from('focus_product_settings')
        .select(`
          *,
          product:products (id, name),
          variant:product_variants (id, variant_name, sku, price)
        `)
        .order('period_year', { ascending: false })
        .order('period_month', { ascending: false })
        .order('created_at', { ascending: false });

      if (setsErr) throw setsErr;
      setSettings(setsData || []);
    } catch (err: any) {
      console.error('Error fetching focus product settings:', err);
      setErrorMsg('Gagal memuat konfigurasi produk fokus.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filtered by Month/Year and Search
  const filteredSettings = useMemo(() => {
    return settings.filter(s => {
      const matchPeriod =
        s.period_month === Number(selectedMonth) && s.period_year === Number(selectedYear);
      const matchSearch =
        s.program_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (s.product?.name && s.product.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (s.description && s.description.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchPeriod && matchSearch;
    });
  }, [settings, selectedMonth, selectedYear, searchTerm]);

  // Handle open create modal
  const handleOpenCreateModal = () => {
    setEditingItem(null);
    const defaultProdId = products.length > 0 ? products[0].id : '';
    const defaultVariants = products.length > 0 ? products[0].variants : [];
    const defaultVarId = defaultVariants.length > 0 ? defaultVariants[0].id : '';

    setFormData({
      program_name: `Program Fokus Hero - ${new Date(selectedYear, selectedMonth - 1).toLocaleString('id-ID', { month: 'long' })} ${selectedYear}`,
      period_month: selectedMonth,
      period_year: selectedYear,
      product_id: defaultProdId,
      variant_id: defaultVarId,
      target_qty: 5,
      target_nominal: 5000000,
      reward_type: 'per_unit',
      reward_amount: 50000,
      max_reward_amount: 0,
      start_date: new Date(selectedYear, selectedMonth - 1, 1).toISOString().split('T')[0],
      end_date: new Date(selectedYear, selectedMonth, 0).toISOString().split('T')[0],
      description: 'Program insentif khusus penjualan produk fokus perusahaan. Masuk ke slip payroll.',
      is_active: true
    });
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  // Handle open edit modal
  const handleOpenEditModal = (item: FocusProductSetting) => {
    setEditingItem(item);
    setFormData({
      program_name: item.program_name,
      period_month: item.period_month,
      period_year: item.period_year,
      product_id: item.product_id,
      variant_id: item.variant_id || '',
      target_qty: item.target_qty,
      target_nominal: Number(item.target_nominal),
      reward_type: item.reward_type,
      reward_amount: Number(item.reward_amount),
      max_reward_amount: item.max_reward_amount ? Number(item.max_reward_amount) : 0,
      start_date: item.start_date,
      end_date: item.end_date,
      description: item.description || '',
      is_active: item.is_active
    });
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  // Handle Product Change in form to update variants
  const handleProductChange = (productId: string) => {
    const selProd = products.find(p => p.id === productId);
    const firstVarId = selProd && selProd.variants.length > 0 ? selProd.variants[0].id : '';
    setFormData(prev => ({
      ...prev,
      product_id: productId,
      variant_id: firstVarId
    }));
  };

  // Handle Save
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.program_name.trim()) {
      setErrorMsg('Nama program wajib diisi.');
      return;
    }
    if (!formData.product_id) {
      setErrorMsg('Silakan pilih produk fokus.');
      return;
    }
    if (!formData.period_year || Number(formData.period_year) < 2026) {
      setErrorMsg('Tahun periode minimal 2026.');
      return;
    }
    if (!formData.target_qty || Number(formData.target_qty) < 1) {
      setErrorMsg('Target penjualan minimum harus minimal 1 unit.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);

    try {
      const payload = {
        program_name: formData.program_name.trim(),
        period_month: Number(formData.period_month),
        period_year: Number(formData.period_year),
        product_id: formData.product_id,
        variant_id: formData.variant_id ? formData.variant_id : null,
        target_qty: Number(formData.target_qty),
        target_nominal: Number(formData.target_nominal),
        reward_type: formData.reward_type,
        reward_amount: Number(formData.reward_amount),
        max_reward_amount: formData.max_reward_amount && Number(formData.max_reward_amount) > 0 ? Number(formData.max_reward_amount) : null,
        start_date: formData.start_date,
        end_date: formData.end_date,
        description: formData.description.trim() || null,
        is_active: formData.is_active,
        updated_at: new Date().toISOString()
      };

      if (editingItem) {
        const { error } = await supabase
          .from('focus_product_settings')
          .update(payload)
          .eq('id', editingItem.id);
        if (error) throw error;
        setSuccessMsg('Program produk fokus berhasil diperbarui.');
      } else {
        const { error } = await supabase
          .from('focus_product_settings')
          .insert([payload]);
        if (error) throw error;
        setSuccessMsg('Program produk fokus baru berhasil ditambahkan.');
      }

      setIsModalOpen(false);
      await fetchData();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error('Error saving focus product setting:', err);
      setErrorMsg(err.message || 'Gagal menyimpan pengaturan produk fokus.');
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle Status
  const handleToggleStatus = async (item: FocusProductSetting) => {
    try {
      const { error } = await supabase
        .from('focus_product_settings')
        .update({ is_active: !item.is_active, updated_at: new Date().toISOString() })
        .eq('id', item.id);

      if (error) throw error;
      setSettings(prev =>
        prev.map(s => (s.id === item.id ? { ...s, is_active: !s.is_active } : s))
      );
      setSuccessMsg(`Status program ${item.program_name} diubah menjadi ${!item.is_active ? 'Aktif' : 'Non-Aktif'}.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error('Error toggling status:', err);
      setErrorMsg('Gagal mengubah status aktif program.');
    }
  };

  // Delete Item
  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Yakin ingin menghapus program produk fokus "${name}"?`)) return;

    try {
      const { error } = await supabase
        .from('focus_product_settings')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setSettings(prev => prev.filter(s => s.id !== id));
      setSuccessMsg(`Program "${name}" berhasil dihapus.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error('Error deleting focus product setting:', err);
      setErrorMsg('Gagal menghapus program produk fokus.');
    }
  };

  const selectedProductVariants = useMemo(() => {
    const sel = products.find(p => p.id === formData.product_id);
    return sel ? sel.variants : [];
  }, [products, formData.product_id]);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-800/80 backdrop-blur border border-slate-700/80 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30">
                <Sparkles className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-white tracking-wide">
                Setting Program Produk Fokus Bulanan
              </h2>
            </div>
            <p className="text-slate-400 text-sm max-w-3xl leading-relaxed">
              Konfigurasi produk-produk yang di-highlight perusahaan pada bulan berjalan.
              Tentukan target unit penjualan atau target omset serta skema insentif khusus
              (per-unit atau bonus lumpsum) yang otomatis masuk ke slip gaji payroll karyawan.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchData}
              className="px-3.5 py-2.5 bg-slate-700/80 hover:bg-slate-700 text-slate-200 rounded-xl font-medium transition flex items-center gap-2 border border-slate-600/80 text-sm"
              title="Refresh Data"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
            <button
              onClick={handleOpenCreateModal}
              className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-medium transition flex items-center gap-2 shadow-lg shadow-amber-600/30 text-sm"
            >
              <Plus className="w-4 h-4" />
              Tambah Produk Fokus
            </button>
          </div>
        </div>
      </div>

      {/* Notifications */}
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

      {/* Period Filter & Search Bar */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 text-slate-300 text-xs font-medium">
            <Calendar className="w-4 h-4 text-amber-400" />
            <span>Periode Bulan:</span>
          </div>
          <select
            value={selectedMonth}
            onChange={e => setSelectedMonth(Number(e.target.value))}
            className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => (
              <option key={m} value={m}>
                {new Date(2026, m - 1).toLocaleString('id-ID', { month: 'long' })}
              </option>
            ))}
          </select>
          <select
            value={selectedYear}
            onChange={e => setSelectedYear(Number(e.target.value))}
            className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500 font-mono"
          >
            {[2026, 2027, 2028].map(y => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Cari nama program / produk..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900/90 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Program Cards / Table */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            <span>
              Daftar Program Highlight Periode {new Date(selectedYear, selectedMonth - 1).toLocaleString('id-ID', { month: 'long' })} {selectedYear}
            </span>
          </h3>
          <span className="text-xs text-slate-400">
            {filteredSettings.length} Program Ditemukan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-700 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">Program & Deskripsi</th>
                <th className="py-3 px-4">Produk / Varian Target</th>
                <th className="py-3 px-4 text-right">Target Penjualan</th>
                <th className="py-3 px-4 text-right">Reward Insentif</th>
                <th className="py-3 px-4">Masa Berlaku</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <div className="inline-block animate-spin rounded-full h-7 w-7 border-t-2 border-b-2 border-amber-500 mb-2"></div>
                    <div>Memuat program produk fokus...</div>
                  </td>
                </tr>
              ) : filteredSettings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Belum ada program produk fokus pada periode ini. Klik "Tambah Produk Fokus" untuk membuat.
                  </td>
                </tr>
              ) : (
                filteredSettings.map(item => (
                  <tr key={item.id} className="hover:bg-slate-700/30 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>{item.program_name}</span>
                      </div>
                      {item.description && (
                        <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1 max-w-xs" title={item.description}>
                          {item.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-200">
                        {item.product?.name || 'Semua Produk'}
                      </div>
                      <div className="text-[11px] text-amber-400/90 font-mono">
                        {item.variant ? `${item.variant.variant_name} (${item.variant.sku})` : 'Semua Varian'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="font-bold text-white font-mono">
                        {item.target_qty} Unit
                      </div>
                      {Number(item.target_nominal) > 0 && (
                        <div className="text-[10px] text-slate-400 font-mono">
                          Rp {Number(item.target_nominal).toLocaleString('id-ID')}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-block text-right">
                        <span className="inline-block px-2.5 py-1 bg-amber-500/15 border border-amber-500/30 text-amber-300 rounded-lg font-bold font-mono text-xs">
                          Rp {Number(item.reward_amount).toLocaleString('id-ID')}
                          <span className="text-[10px] font-normal text-amber-400/80 ml-1">
                            /{item.reward_type === 'per_unit' ? 'unit' : 'lump sum'}
                          </span>
                        </span>
                        {Number(item.max_reward_amount) > 0 ? (
                          <div className="text-[10.5px] text-amber-400 font-mono mt-1 font-semibold flex items-center justify-end gap-1">
                            <span className="text-slate-400 font-normal">Maks:</span>
                            <span className="bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                              Rp {Number(item.max_reward_amount).toLocaleString('id-ID')}
                            </span>
                          </div>
                        ) : (
                          <div className="text-[9.5px] text-slate-500 font-mono mt-0.5">
                            Tanpa Batas Maks.
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 font-mono text-[11px]">
                      {item.start_date} s/d {item.end_date}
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
                          title="Edit Program"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id, item.program_name)}
                          className="p-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg transition"
                          title="Hapus Program"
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
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-slate-700 flex justify-between items-center bg-slate-850">
              <div className="flex items-center gap-2 text-amber-400 font-bold">
                <Sparkles className="w-5 h-5" />
                <h3>{editingItem ? 'Edit Program Produk Fokus' : 'Tambah Program Produk Fokus Baru'}</h3>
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
                  Nama Program / Campaign Highlight <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Push Flagship Reno 12 Pro Q4"
                  value={formData.program_name}
                  onChange={e => setFormData({ ...formData, program_name: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Bulan Periode <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={formData.period_month}
                    onChange={e => setFormData({ ...formData, period_month: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => (
                      <option key={m} value={m}>
                        {new Date(2026, m - 1).toLocaleString('id-ID', { month: 'long' })}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tahun <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="2026"
                    required
                    value={formData.period_year === '' ? '' : formData.period_year}
                    onChange={e => {
                      const clean = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
                      setFormData(prev => ({
                        ...prev,
                        period_year: clean === '' ? '' : parseInt(clean, 10)
                      }));
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Pilih Produk Master <span className="text-red-400">*</span>
                  </label>
                  <select
                    required
                    value={formData.product_id}
                    onChange={e => handleProductChange(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500"
                  >
                    <option value="">-- Pilih Produk --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Varian Spesifik (Opsional)
                  </label>
                  <select
                    value={formData.variant_id}
                    onChange={e => setFormData({ ...formData, variant_id: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500"
                  >
                    <option value="">Semua Varian Produk Ini</option>
                    {selectedProductVariants.map(v => (
                      <option key={v.id} value={v.id}>
                        {v.variant_name} - Rp {Number(v.price).toLocaleString('id-ID')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Target Penjualan Minimum (Unit) <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="1"
                    required
                    value={formData.target_qty === '' ? '' : formData.target_qty}
                    onChange={e => {
                      const clean = e.target.value.replace(/\D/g, '').replace(/^0+/, '');
                      setFormData(prev => ({
                        ...prev,
                        target_qty: clean === '' ? '' : parseInt(clean, 10)
                      }));
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500 font-mono"
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Minimal unit terjual agar insentif cair.
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Target Omset Nominal (Rp, Opsional)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formData.target_nominal ? formatNominalInput(formData.target_nominal) : ''}
                    onChange={e => setFormData({ ...formData, target_nominal: parseNominalInput(e.target.value) })}
                    placeholder="Contoh: 10.000.000"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Skema Perhitungan Insentif <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={formData.reward_type}
                    onChange={e => setFormData({ ...formData, reward_type: e.target.value as any })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500"
                  >
                    <option value="per_unit">Insentif per Unit Terjual (Rp/Unit)</option>
                    <option value="fixed_bonus">Bonus Tetap (Lump Sum jika Capai Target)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Besaran Insentif (Rp) <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-xs text-slate-400 font-bold">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      value={formData.reward_amount ? formatNominalInput(formData.reward_amount) : ''}
                      onChange={e => setFormData({ ...formData, reward_amount: parseNominalInput(e.target.value) })}
                      placeholder="Contoh: 10.000"
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Maksimum Insentif (Cap / Plafon) */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Maksimum Insentif yang Dapat Diberikan (Rp, Opsional)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs text-slate-400 font-bold">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formData.max_reward_amount ? formatNominalInput(formData.max_reward_amount) : ''}
                    onChange={e => setFormData({ ...formData, max_reward_amount: parseNominalInput(e.target.value) })}
                    placeholder="Contoh: 50.000 (Kosongkan atau 0 jika tanpa batas maksimal)"
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
                <div className="flex items-center justify-between mt-1 text-[11px] text-slate-400">
                  <span>Plafon batas atas total insentif yang dapat diterima sales untuk program ini.</span>
                  {Number(formData.max_reward_amount) > 0 ? (
                    <span className="text-amber-400 font-semibold font-mono">
                      Maks: Rp {Number(formData.max_reward_amount).toLocaleString('id-ID')}
                    </span>
                  ) : (
                    <span className="text-slate-500">Tanpa Batas (Unlimited)</span>
                  )}
                </div>

                {/* Simulasi Live Perhitungan Capping */}
                <div className="mt-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[11px] text-amber-200 space-y-1">
                  <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Simulasi Perhitungan Insentif:</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed pl-5">
                    {Number(formData.max_reward_amount) > 0 ? (
                      formData.reward_type === 'per_unit' ? (
                        <>
                          Jika sales menjual 6 unit: 6 × Rp {Number(formData.reward_amount).toLocaleString('id-ID')} = Rp {(6 * Number(formData.reward_amount)).toLocaleString('id-ID')}. Karena ada plafon maksimal <strong>Rp {Number(formData.max_reward_amount).toLocaleString('id-ID')}</strong>, sales tetap akan menerima <strong>Rp {Number(formData.max_reward_amount).toLocaleString('id-ID')}</strong> (bukan Rp {(6 * Number(formData.reward_amount)).toLocaleString('id-ID')}).
                        </>
                      ) : (
                        <>
                          Bonus lumpsum sebesar Rp {Number(formData.reward_amount).toLocaleString('id-ID')} dibatasi maksimal Rp {Number(formData.max_reward_amount).toLocaleString('id-ID')}.
                        </>
                      )
                    ) : (
                      <>
                        Tanpa batas maksimal: insentif dihitung penuh secara linear ({formData.reward_type === 'per_unit' ? `Rp ${Number(formData.reward_amount).toLocaleString('id-ID')}/unit terjual` : 'Lump sum'}).
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tanggal Mulai Program <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.start_date}
                    onChange={e => setFormData({ ...formData, start_date: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tanggal Selesai Program <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.end_date}
                    onChange={e => setFormData({ ...formData, end_date: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Deskripsi & Syarat Ketentuan
                </label>
                <textarea
                  rows={2}
                  placeholder="Ketentuan pencapaian, toko yang berlaku, atau catatan khusus..."
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="focus_prod_active"
                  checked={formData.is_active}
                  onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-4 h-4 rounded text-amber-600 bg-slate-900 border-slate-700 focus:ring-amber-500"
                />
                <label htmlFor="focus_prod_active" className="text-xs text-slate-300 select-none cursor-pointer">
                  Program ini aktif di bulan berjalan dan dihitung otomatis ke laporan performa sales
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-700">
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
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-semibold transition shadow-lg shadow-amber-600/30 flex items-center gap-2 disabled:opacity-50"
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

