import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { 
  Tag, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  X, 
  Package, 
  ToggleLeft, 
  ToggleRight, 
  Layers, 
  Info,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';

export interface BrandItem {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  product_count?: number;
}

export const BrandManagementTab: React.FC = () => {
  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Modal State - Create & Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<BrandItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [cascadeRename, setCascadeRename] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Modal State - Delete Confirmation
  const [brandToDelete, setBrandToDelete] = useState<BrandItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Fetch Brands and Product Count
  const fetchBrands = useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);

      // Fetch all brands and all products to compute count per brand
      const [brandRes, prodRes] = await Promise.all([
        supabase
          .from('brands')
          .select('*')
          .order('name', { ascending: true }),
        supabase
          .from('products')
          .select('brand')
      ]);

      if (brandRes.error) throw brandRes.error;

      const brandList: BrandItem[] = brandRes.data || [];

      // Calculate product counts
      const counts: Record<string, number> = {};
      if (prodRes.data) {
        prodRes.data.forEach((p: { brand?: string }) => {
          if (p.brand && p.brand.trim()) {
            const key = p.brand.trim().toLowerCase();
            counts[key] = (counts[key] || 0) + 1;
          }
        });
      }

      const enriched = brandList.map(b => ({
        ...b,
        product_count: counts[b.name.trim().toLowerCase()] || 0
      }));

      setBrands(enriched);
    } catch (err: any) {
      console.error('fetchBrands error:', err);
      setErrorMessage(err.message || 'Gagal memuat master brand');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBrands();
  }, [fetchBrands]);

  // Quick Notification
  const triggerSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 3500);
  };

  // Open Create Modal
  const handleOpenCreateModal = () => {
    setEditingBrand(null);
    setFormName('');
    setFormCode('');
    setFormDescription('');
    setFormIsActive(true);
    setCascadeRename(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (brand: BrandItem) => {
    setEditingBrand(brand);
    setFormName(brand.name);
    setFormCode(brand.code || '');
    setFormDescription(brand.description || '');
    setFormIsActive(brand.is_active);
    setCascadeRename(true);
    setFormError(null);
    setIsModalOpen(true);
  };

  // Handle Form Submit (Create / Update)
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanName = formName.trim();
    const cleanCode = formCode.trim().toUpperCase() || null;
    const cleanDesc = formDescription.trim() || null;

    if (!cleanName) {
      setFormError('Nama Brand wajib diisi.');
      return;
    }

    // Duplicate check
    const isDuplicate = brands.some(b => 
      b.name.toLowerCase() === cleanName.toLowerCase() && 
      (!editingBrand || b.id !== editingBrand.id)
    );

    if (isDuplicate) {
      setFormError(`Brand dengan nama "${cleanName}" sudah terdaftar.`);
      return;
    }

    try {
      setIsSaving(true);

      if (editingBrand) {
        // Update Brand
        const { error: updateErr } = await supabase
          .from('brands')
          .update({
            name: cleanName,
            code: cleanCode,
            description: cleanDesc,
            is_active: formIsActive,
            updated_at: new Date().toISOString()
          })
          .eq('id', editingBrand.id);

        if (updateErr) throw updateErr;

        // Cascade rename to products if name changed and enabled
        if (cleanName !== editingBrand.name && cascadeRename) {
          const { error: cascadeErr } = await supabase
            .from('products')
            .update({ brand: cleanName })
            .eq('brand', editingBrand.name);

          if (cascadeErr) {
            console.warn('Cascade update products warning:', cascadeErr);
          }
        }

        triggerSuccess(`Brand "${cleanName}" berhasil diperbarui.`);
      } else {
        // Create Brand
        const { error: insertErr } = await supabase
          .from('brands')
          .insert({
            name: cleanName,
            code: cleanCode,
            description: cleanDesc,
            is_active: formIsActive
          });

        if (insertErr) throw insertErr;
        triggerSuccess(`Brand "${cleanName}" berhasil ditambahkan.`);
      }

      setIsModalOpen(false);
      await fetchBrands();
    } catch (err: any) {
      console.error('handleFormSubmit error:', err);
      setFormError(err.message || 'Gagal menyimpan data brand.');
    } finally {
      setIsSaving(false);
    }
  };

  // Toggle Active Status
  const handleToggleStatus = async (brand: BrandItem) => {
    try {
      const nextStatus = !brand.is_active;
      const { error } = await supabase
        .from('brands')
        .update({ 
          is_active: nextStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', brand.id);

      if (error) throw error;

      setBrands(prev => prev.map(b => b.id === brand.id ? { ...b, is_active: nextStatus } : b));
      triggerSuccess(`Status brand "${brand.name}" diubah menjadi ${nextStatus ? 'Aktif' : 'Non-Aktif'}.`);
    } catch (err: any) {
      console.error('handleToggleStatus error:', err);
      setErrorMessage('Gagal mengubah status brand: ' + (err.message || ''));
    }
  };

  // Delete Brand
  const handleConfirmDelete = async () => {
    if (!brandToDelete) return;
    try {
      setIsDeleting(true);

      const { error } = await supabase
        .from('brands')
        .delete()
        .eq('id', brandToDelete.id);

      if (error) throw error;

      triggerSuccess(`Brand "${brandToDelete.name}" berhasil dihapus.`);
      setBrandToDelete(null);
      await fetchBrands();
    } catch (err: any) {
      console.error('handleConfirmDelete error:', err);
      setErrorMessage('Gagal menghapus brand: ' + (err.message || ''));
    } finally {
      setIsDeleting(false);
    }
  };

  // Filtered Brands
  const filteredBrands = useMemo(() => {
    return brands.filter(b => {
      const matchesSearch = 
        b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.code && b.code.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (b.description && b.description.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = 
        statusFilter === 'all' ? true :
        statusFilter === 'active' ? b.is_active :
        !b.is_active;

      return matchesSearch && matchesStatus;
    });
  }, [brands, searchQuery, statusFilter]);

  // Statistics
  const totalBrands = brands.length;
  const activeBrands = brands.filter(b => b.is_active).length;
  const inactiveBrands = totalBrands - activeBrands;
  const totalLinkedProducts = brands.reduce((acc, b) => acc + (b.product_count || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header & Quick Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Tag className="w-5 h-5 text-teal-400" />
              <span>Pengaturan & Master Brand Produk</span>
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Master Data Brand
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Kelola data merek, kode identifikasi, status keaktifan, dan integrasi dengan katalog produk & laporan penjualan.
          </p>
        </div>

        <div className="flex items-center space-x-2 self-start sm:self-auto">
          <button
            onClick={fetchBrands}
            disabled={isLoading}
            className="p-2 bg-slate-800/80 hover:bg-slate-700 text-slate-300 rounded-xl transition-all cursor-pointer border border-slate-700"
            title="Refresh Data Brand"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={handleOpenCreateModal}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-teal-600/20 transition-all flex items-center space-x-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Brand Baru</span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {successMessage && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center space-x-2 text-xs text-emerald-300 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center space-x-2 text-xs text-rose-300 animate-fade-in">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-400 flex items-center justify-center shrink-0 border border-teal-500/20">
            <Tag className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Total Brand</p>
            <p className="text-lg font-bold text-white">{totalBrands} <span className="text-xs font-normal text-slate-400">Merek</span></p>
          </div>
        </div>

        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Brand Aktif</p>
            <p className="text-lg font-bold text-emerald-400">{activeBrands} <span className="text-xs font-normal text-slate-400">Aktif</span></p>
          </div>
        </div>

        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-slate-500/10 text-slate-400 flex items-center justify-center shrink-0 border border-slate-500/20">
            <Info className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Non-Aktif</p>
            <p className="text-lg font-bold text-slate-300">{inactiveBrands} <span className="text-xs font-normal text-slate-400">Arsip</span></p>
          </div>
        </div>

        <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0 border border-blue-500/20">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Produk Terkait</p>
            <p className="text-lg font-bold text-blue-300">{totalLinkedProducts} <span className="text-xs font-normal text-slate-400">Item</span></p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-panel p-3.5 rounded-2xl border border-slate-800 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama, kode brand, deskripsi..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-teal-500 transition-colors"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
          <span className="text-[11px] text-slate-400 font-medium">Status:</span>
          <div className="flex bg-slate-900/90 p-1 rounded-xl border border-slate-700/80 text-xs">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === 'all' ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              Semua ({brands.length})
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === 'active' ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              Aktif ({activeBrands})
            </button>
            <button
              onClick={() => setStatusFilter('inactive')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === 'inactive' ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              Non-Aktif ({inactiveBrands})
            </button>
          </div>
        </div>
      </div>

      {/* Brands Table */}
      {isLoading ? (
        <div className="glass-panel p-12 text-center text-slate-400 rounded-2xl border border-slate-800 space-y-3">
          <Loader2 className="w-7 h-7 text-teal-400 animate-spin mx-auto" />
          <p className="text-xs font-mono">Memuat data brand dari database...</p>
        </div>
      ) : filteredBrands.length === 0 ? (
        <div className="glass-panel p-12 text-center text-slate-400 rounded-2xl border border-slate-800 space-y-3">
          <Tag className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm font-medium text-slate-300">Tidak ada brand yang sesuai kriteria pencarian.</p>
          <p className="text-xs text-slate-500">
            {searchQuery ? `Hasil filter "${searchQuery}" tidak ditemukan.` : 'Belum ada data brand yang didaftarkan.'}
          </p>
          <button
            onClick={handleOpenCreateModal}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold inline-flex items-center space-x-2 cursor-pointer mt-2"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Brand Sekarang</span>
          </button>
        </div>
      ) : (
        <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400 font-mono text-[10px] uppercase tracking-wider">
                  <th className="py-3 px-4">Nama Brand & Identitas</th>
                  <th className="py-3 px-3">Kode Referensi</th>
                  <th className="py-3 px-4">Deskripsi / Keterangan</th>
                  <th className="py-3 px-3 text-center">Produk Terkait</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Aksi & Kontrol</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredBrands.map((brand) => {
                  const initial = brand.name ? brand.name.charAt(0).toUpperCase() : 'B';
                  return (
                    <tr 
                      key={brand.id}
                      className="hover:bg-slate-800/40 transition-colors group"
                    >
                      {/* Name & Avatar */}
                      <td className="py-3 px-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500/20 to-blue-500/20 text-teal-300 border border-teal-500/30 flex items-center justify-center font-bold text-sm shadow-sm shrink-0">
                            {initial}
                          </div>
                          <div>
                            <div className="font-semibold text-white flex items-center space-x-1.5">
                              <span>{brand.name}</span>
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                              ID: {brand.id.slice(0, 8)}...
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Code */}
                      <td className="py-3 px-3">
                        {brand.code ? (
                          <span className="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold bg-blue-500/10 text-blue-300 border border-blue-500/30">
                            {brand.code}
                          </span>
                        ) : (
                          <span className="text-slate-500 italic text-[11px]">- Belum ada kode -</span>
                        )}
                      </td>

                      {/* Description */}
                      <td className="py-3 px-4 max-w-xs">
                        <p className="text-slate-300 line-clamp-2 text-xs">
                          {brand.description || <span className="text-slate-500 italic">Tidak ada deskripsi</span>}
                        </p>
                      </td>

                      {/* Product Count */}
                      <td className="py-3 px-3 text-center">
                        <span className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                          (brand.product_count || 0) > 0
                            ? 'bg-teal-500/10 text-teal-300 border border-teal-500/30'
                            : 'bg-slate-800 text-slate-400'
                        }`}>
                          <Package className="w-3 h-3" />
                          <span>{brand.product_count || 0} Model</span>
                        </span>
                      </td>

                      {/* Status & Quick Toggle */}
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => handleToggleStatus(brand)}
                          className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer border"
                          style={{
                            backgroundColor: brand.is_active ? 'rgba(16, 185, 129, 0.15)' : 'rgba(100, 116, 139, 0.15)',
                            borderColor: brand.is_active ? 'rgba(16, 185, 129, 0.4)' : 'rgba(100, 116, 139, 0.3)',
                            color: brand.is_active ? '#34d399' : '#94a3b8'
                          }}
                          title={`Klik untuk ${brand.is_active ? 'menonaktifkan' : 'mengaktifkan'} brand`}
                        >
                          {brand.is_active ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                              <span>Aktif</span>
                            </>
                          ) : (
                            <>
                              <X className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>Non-Aktif</span>
                            </>
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1">
                          <button
                            onClick={() => handleOpenEditModal(brand)}
                            className="p-1.5 text-slate-400 hover:text-teal-300 hover:bg-teal-500/10 rounded-lg transition-colors cursor-pointer"
                            title="Edit Data Brand"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setBrandToDelete(brand)}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                            title="Hapus Brand"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Form: Tambah / Edit Brand */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-scale-up">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center border border-teal-500/30">
                  <Tag className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">
                    {editingBrand ? 'Edit Data Brand' : 'Tambah Master Brand Baru'}
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    {editingBrand ? 'Perbarui informasi dan kode merek produk' : 'Daftarkan merek baru untuk katalog produk'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleFormSubmit} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center space-x-2 text-xs text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Nama Brand */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nama Brand / Merek <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Nexus, Audio Pro, Samsung..."
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 transition-colors"
                />
              </div>

              {/* Kode Brand */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Kode Brand Singkat (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: NEX, AUD, SAM (Maks 10 karakter)"
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                  maxLength={10}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono placeholder-slate-500 focus:outline-none focus:border-teal-500 transition-colors uppercase"
                />
                <p className="text-[10px] text-slate-500 mt-1 font-mono">
                  Kode ini berguna untuk prefix SKU varian produk (misal: NEX10-128-BLK).
                </p>
              </div>

              {/* Deskripsi */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Deskripsi / Keterangan Brand
                </label>
                <textarea
                  rows={3}
                  placeholder="Keterangan singkat kategori atau profil merek..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full bg-slate-800/90 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 transition-colors resize-none"
                />
              </div>

              {/* Status Keaktifan */}
              <div className="flex items-center justify-between p-3 bg-slate-800/60 rounded-xl border border-slate-700/60">
                <div>
                  <p className="text-xs font-medium text-white">Status Keaktifan Brand</p>
                  <p className="text-[10px] text-slate-400">
                    Brand aktif akan muncul di dropdown pemilihan produk baru.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormIsActive(!formIsActive)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                    formIsActive 
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20' 
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {formIsActive ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                  <span>{formIsActive ? 'Aktif' : 'Non-Aktif'}</span>
                </button>
              </div>

              {/* Cascade Rename Checkbox (Only on Edit with linked products) */}
              {editingBrand && (editingBrand.product_count || 0) > 0 && formName.trim() !== editingBrand.name && (
                <div className="p-3 bg-blue-500/10 border border-blue-500/30 rounded-xl text-xs space-y-1">
                  <label className="flex items-start space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cascadeRename}
                      onChange={(e) => setCascadeRename(e.target.checked)}
                      className="mt-0.5 rounded border-slate-700 text-teal-600 focus:ring-teal-500"
                    />
                    <span className="text-blue-300 leading-snug">
                      <strong>Sinkronkan nama ke {editingBrand.product_count} produk terkait:</strong> Ubah nama brand pada produk yang sudah ada dari "{editingBrand.name}" menjadi "{formName.trim()}".
                    </span>
                  </label>
                </div>
              )}

              {/* Modal Actions */}
              <div className="pt-3 border-t border-slate-800 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-teal-600/20 transition-all flex items-center space-x-2 cursor-pointer disabled:opacity-50"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSaving ? 'Menyimpan...' : editingBrand ? 'Simpan Perubahan' : 'Tambah Brand'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus Brand */}
      {brandToDelete && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-scale-up">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-rose-500/10">
              <div className="flex items-center space-x-2 text-rose-400">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h4 className="text-sm font-bold text-white">Konfirmasi Hapus Brand</h4>
              </div>
              <button
                type="button"
                onClick={() => setBrandToDelete(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-300">
                Apakah Anda yakin ingin menghapus brand <strong className="text-white">"{brandToDelete.name}"</strong>?
              </p>

              {(brandToDelete.product_count || 0) > 0 ? (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-300 space-y-1">
                  <div className="font-semibold flex items-center space-x-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>Peringatan: Terdapat {brandToDelete.product_count} Produk Terkait</span>
                  </div>
                  <p className="text-[11px] text-amber-200/80 leading-relaxed">
                    Brand ini saat ini masih digunakan oleh {brandToDelete.product_count} produk di katalog master. Menghapus brand ini tidak menghapus produk, namun produk tersebut akan tetap menyimpan nama brand historis tanpa master referensi aktif.
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-slate-400">
                  Brand ini belum memiliki produk terkait dan aman untuk dihapus permanen.
                </p>
              )}

              <div className="pt-2 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setBrandToDelete(null)}
                  disabled={isDeleting}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-rose-600/20 transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isDeleting ? 'Menghapus...' : 'Ya, Hapus Brand'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

