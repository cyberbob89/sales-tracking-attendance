import React, { useEffect, useState, useMemo } from 'react';
import { 
  ShieldCheck, 
  Save, 
  RotateCcw, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Info,
  Lock,
  Layers,
  Users,
  Eye,
  PlusSquare,
  Edit,
  Trash2,
  Search,
  CornerDownRight,
  Filter,
  CheckCheck,
  Globe,
  Monitor,
  Smartphone
} from 'lucide-react';
import { useRbacStore, SYSTEM_MENUS, MenuPermission, MenuItemDef } from '../store/useRbacStore';
import { UserRole } from '../../auth/store/useAuthStore';

export const RbacSettingsTab: React.FC = () => {
  const { 
    permissions, 
    isLoading, 
    isSaving, 
    error, 
    fetchPermissions, 
    toggleMenuAccess, 
    savePermissions 
  } = useRbacStore();

  const [saveSuccess, setSaveSuccess] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    fetchPermissions();
  }, [fetchPermissions]);

  const handleSave = async () => {
    const ok = await savePermissions();
    if (ok) {
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  };

  const roles: { id: UserRole; label: string; badge: string; color: string }[] = [
    { id: 'super_admin', label: 'Super Admin', badge: 'Master Core', color: 'text-rose-400 bg-rose-500/10 border-rose-500/30' },
    { id: 'admin', label: 'Administrator', badge: 'Admin Operasional', color: 'text-purple-400 bg-purple-500/10 border-purple-500/30' },
    { id: 'team_leader', label: 'Team Leader', badge: 'Pimpinan Tim', color: 'text-blue-400 bg-blue-500/10 border-blue-500/30' },
    { id: 'sales', label: 'Sales Staf', badge: 'Staf Lapangan', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' },
    { id: 'dc', label: 'DC (Gudang)', badge: 'Distribution Center', color: 'text-amber-400 bg-amber-500/10 border-amber-500/30' },
    { id: 'driver', label: 'Driver', badge: 'Pengiriman Barang', color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30' },
  ];

  const categories = [
    { id: 'all', label: 'Semua Menu & Sub-Menu' },
    { id: 'platform', label: 'Platform & Login' },
    { id: 'core', label: 'Core / Utama' },
    { id: 'operations', label: 'Operasional, Benefit & MPP' },
    { id: 'analytics', label: 'Target, Laporan & Komisi' },
    { id: 'system', label: 'Pengaturan & Sistem' },
  ];

  const filteredMenus = useMemo(() => {
    return SYSTEM_MENUS.filter(m => {
      const matchCat = selectedCategory === 'all' || m.category === selectedCategory;
      const matchSearch = m.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (m.parentLabel && m.parentLabel.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchCat && matchSearch;
    });
  }, [searchQuery, selectedCategory]);

  return (
    <div className="space-y-6">
      {/* Tab Header & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <ShieldCheck className="w-5 h-5 text-teal-400" />
              <span>Matriks Hak Akses & Role (RBAC)</span>
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Role-Based Access Control
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Konfigurasi hak akses menu utama dan sub-menu aplikasi (Bisa Akses atau Terkunci) untuk masing-masing role.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={isSaving}
          className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-teal-600/20 transition-all flex items-center space-x-2 cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>{isSaving ? 'Menyimpan ke Server...' : 'Simpan Hak Akses'}</span>
        </button>
      </div>

      {saveSuccess && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center space-x-2 text-xs text-emerald-300 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Pengaturan matriks hak akses seluruh menu dan sub-menu berhasil disimpan dan langsung diterapkan ke navigasi.</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center space-x-2 text-xs text-rose-300 animate-fade-in">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>Gagal memuat/menyimpan hak akses: {error}</span>
        </div>
      )}

      {/* Role Scoping Explanation Card */}
      <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-2">
        <div className="flex items-center space-x-2 text-teal-400 text-xs font-semibold">
          <Info className="w-4 h-4" />
          <span>Aturan Isolasi Data & Hak Operasi:</span>
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-[11px] text-slate-400 pt-1 font-sans">
          <li className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <span className="text-rose-300 font-bold block mb-1">Super Admin (Master Core)</span>
            Akses penuh tak terbatas (Full Unrestricted) ke seluruh sistem dan mengontrol hak akses role di bawahnya termasuk Administrator.
          </li>
          <li className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <span className="text-purple-300 font-bold block mb-1">Administrator</span>
            Berada di bawah Super Admin; hak akses menu dan sub-menunya dapat diaktifkan/nonaktifkan oleh Super Admin lewat RBAC.
          </li>
          <li className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <span className="text-blue-300 font-bold block mb-1">Team Leader</span>
            Dapat diatur secara dinamis per sub-menu (misal: verifikasi klaim benefit, follow-up customer, dan screening pelamar).
          </li>
          <li className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <span className="text-emerald-300 font-bold block mb-1">Sales Lapangan</span>
            Hanya diberikan akses pada modul operasional mandiri (klaim reimbursement pribadi, absensi, X2C, dan rekap komisi).
          </li>
          <li className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <span className="text-amber-300 font-bold block mb-1">DC (Gudang)</span>
            Fokus pada modul Absensi, Distribution Center (surat jalan & pengiriman), serta menu pendukung seperti cuti/izin dan klaim pribadi.
          </li>
          <li className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <span className="text-cyan-300 font-bold block mb-1">Driver</span>
            Fokus pada pengiriman barang DC, absensi, rute tujuan toko, serta menu umum pendukung.
          </li>
        </ul>
      </div>

      {/* Platform Login Access RBAC Controls (Web Admin & Mobile App) */}
      <div className="glass-panel p-5 rounded-2xl border border-teal-500/30 bg-slate-900/70 shadow-2xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 shadow-sm">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h4 className="text-sm font-bold text-white">Kontrol Hak Akses Login Platform</h4>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  Web & Mobile RBAC
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Semua role dapat login di Web dan Mobile secara default. Uncentang checkbox untuk memblokir akses login role tertentu di platform yang dipilih.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {roles.map((r) => {
            const isWebAllowed = permissions[r.id]?.['login_web']?.can_view ?? true;
            const isMobileAllowed = permissions[r.id]?.['login_mobile']?.can_view ?? true;
            const isSuperAdmin = r.id === 'super_admin';

            return (
              <div 
                key={`platform-card-${r.id}`}
                className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/80 hover:border-slate-700/80 transition-all space-y-3"
              >
                <div className="flex items-center justify-between border-b border-slate-800/60 pb-2">
                  <span className="text-xs font-bold text-white">{r.label}</span>
                  <span className={`text-[9px] px-2 py-0.5 rounded-full font-mono border ${r.color}`}>
                    {r.badge}
                  </span>
                </div>

                <div className="space-y-2 pt-0.5">
                  {/* Web Admin Access Toggle */}
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="flex items-center space-x-2">
                      <Monitor className={`w-4 h-4 ${isWebAllowed ? 'text-teal-400' : 'text-slate-500'}`} />
                      <div>
                        <span className="text-xs text-slate-200 font-medium block">Web Admin</span>
                        <span className="text-[10px] text-slate-400 font-mono">Browser Portal</span>
                      </div>
                    </div>
                    {isSuperAdmin ? (
                      <span className="text-[10px] font-mono font-semibold text-purple-300 bg-purple-500/10 px-2 py-1 rounded-lg border border-purple-500/20 flex items-center space-x-1">
                        <Lock className="w-3 h-3 text-purple-400" />
                        <span>Wajib Aktif</span>
                      </span>
                    ) : (
                      <label className="inline-flex items-center space-x-2 px-3 py-1 rounded-lg bg-slate-950/90 border border-slate-800 cursor-pointer select-none transition-all group active:scale-95">
                        <input
                          type="checkbox"
                          checked={isWebAllowed}
                          onChange={(e) => toggleMenuAccess(r.id, 'login_web', e.target.checked)}
                          className="w-4 h-4 rounded text-teal-500 bg-slate-950 border-slate-700 focus:ring-0 cursor-pointer accent-teal-500"
                        />
                        <span className={`text-xs font-mono font-bold ${isWebAllowed ? 'text-teal-400' : 'text-rose-400'}`}>
                          {isWebAllowed ? 'Bisa Login' : 'Diblokir'}
                        </span>
                      </label>
                    )}
                  </div>

                  {/* Mobile App Access Toggle */}
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div className="flex items-center space-x-2">
                      <Smartphone className={`w-4 h-4 ${isMobileAllowed ? 'text-teal-400' : 'text-slate-500'}`} />
                      <div>
                        <span className="text-xs text-slate-200 font-medium block">Mobile App</span>
                        <span className="text-[10px] text-slate-400 font-mono">Field Portal</span>
                      </div>
                    </div>
                    <label className="inline-flex items-center space-x-2 px-3 py-1 rounded-lg bg-slate-950/90 border border-slate-800 cursor-pointer select-none transition-all group active:scale-95">
                      <input
                        type="checkbox"
                        checked={isMobileAllowed}
                        onChange={(e) => toggleMenuAccess(r.id, 'login_mobile', e.target.checked)}
                        className="w-4 h-4 rounded text-teal-500 bg-slate-950 border-slate-700 focus:ring-0 cursor-pointer accent-teal-500"
                      />
                      <span className={`text-xs font-mono font-bold ${isMobileAllowed ? 'text-teal-400' : 'text-rose-400'}`}>
                        {isMobileAllowed ? 'Bisa Login' : 'Diblokir'}
                      </span>
                    </label>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40 font-bold'
                  : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari menu / sub-menu..."
            className="w-full bg-slate-900/90 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-500"
          />
        </div>
      </div>

      {/* RBAC Table Matrix */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden shadow-2xl">
        {isLoading ? (
          <div className="p-12 flex flex-col items-center justify-center space-y-3 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-teal-400" />
            <p className="text-xs font-mono">Memuat konfigurasi hak akses role...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/90 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3.5 px-5 w-80">Menu & Sub-Menu Aplikasi</th>
                  {roles.map((r) => (
                    <th key={r.id} className="py-3.5 px-5 text-center min-w-[170px]">
                      <div className="flex flex-col items-center space-y-1">
                        <span className="font-bold text-white tracking-wider">{r.label}</span>
                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-mono border ${r.color}`}>
                          {r.badge}
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {filteredMenus.map((menu) => {
                  const isSub = !!menu.isSubMenu;

                  return (
                    <tr 
                      key={menu.id} 
                      className={`transition-colors ${
                        isSub ? 'bg-slate-950/40 hover:bg-slate-800/40' : 'bg-slate-900/30 hover:bg-slate-800/50 font-semibold'
                      }`}
                    >
                      {/* Menu / Sub-Menu Info Column */}
                      <td className={`py-3.5 px-5 ${isSub ? 'pl-8' : ''}`}>
                        <div className="flex items-center space-x-2">
                          {isSub && (
                            <CornerDownRight className="w-3.5 h-3.5 text-teal-400 shrink-0 opacity-70" />
                          )}
                          <div className="truncate">
                            <div className="flex items-center space-x-2">
                              <span className={`text-xs ${isSub ? 'text-slate-200' : 'text-white font-bold'}`}>
                                {menu.label}
                              </span>
                              {menu.category === 'platform' ? (
                                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-teal-500/20 text-teal-300 border border-teal-500/40 shrink-0">
                                  Platform Login
                                </span>
                              ) : isSub ? (
                                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-teal-400 border border-slate-700 shrink-0">
                                  Sub-Menu
                                </span>
                              ) : (
                                <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-slate-800/80 text-slate-400 border border-slate-700/60 shrink-0">
                                  Menu Induk
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">
                              {menu.description}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role Columns */}
                      {roles.map((role) => {
                        const isSuperAdmin = role.id === 'super_admin';
                        const isPlatform = menu.category === 'platform';
                        const isAdminWeb = isSuperAdmin && menu.id === 'login_web';
                        const perm: MenuPermission = permissions[role.id]?.[menu.id] || {
                          can_view: isSuperAdmin,
                          can_create: isSuperAdmin,
                          can_edit: isSuperAdmin,
                          can_delete: isSuperAdmin,
                        };

                        return (
                          <td key={role.id} className="py-3 px-4 text-center">
                            {isAdminWeb ? (
                              <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-purple-500/10 text-purple-300 border border-purple-500/20 text-[11px] font-mono">
                                <Lock className="w-3.5 h-3.5 text-purple-400" />
                                <span>Wajib Aktif</span>
                              </div>
                            ) : isSuperAdmin && !isPlatform ? (
                              <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-purple-500/10 text-purple-300 border border-purple-500/20 text-[11px] font-mono">
                                <Lock className="w-3.5 h-3.5 text-purple-400" />
                                <span>Full Unrestricted</span>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center">
                                <label 
                                  className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 cursor-pointer select-none transition-all group active:scale-95 shadow-xs"
                                  title={perm.can_view ? `Nonaktifkan akses ${menu.label} untuk ${role.label}` : `Izinkan ${role.label} mengakses ${menu.label}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={perm.can_view}
                                    onChange={(e) =>
                                      toggleMenuAccess(role.id, menu.id, e.target.checked)
                                    }
                                    className="w-4 h-4 rounded text-teal-500 bg-slate-950 border-slate-700 focus:ring-0 focus:ring-offset-0 cursor-pointer accent-teal-500"
                                  />
                                  <span className={`text-xs font-mono font-bold ${
                                    isPlatform 
                                      ? (perm.can_view ? 'text-teal-400' : 'text-rose-400')
                                      : (perm.can_view ? 'text-teal-300' : 'text-slate-500')
                                  }`}>
                                    {isPlatform 
                                      ? (perm.can_view ? 'Bisa Login' : 'Diblokir')
                                      : (perm.can_view ? 'Bisa Akses' : 'Terkunci')}
                                  </span>
                                </label>
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};


