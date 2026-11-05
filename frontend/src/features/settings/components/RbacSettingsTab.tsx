import React, { useEffect, useState } from 'react';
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
  Trash2
} from 'lucide-react';
import { useRbacStore, SYSTEM_MENUS, MenuPermission } from '../store/useRbacStore';
import { UserRole } from '../../auth/store/useAuthStore';

export const RbacSettingsTab: React.FC = () => {
  const { 
    permissions, 
    isLoading, 
    isSaving, 
    error, 
    fetchPermissions, 
    updatePermission, 
    savePermissions 
  } = useRbacStore();

  const [saveSuccess, setSaveSuccess] = useState(false);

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
    { id: 'admin', label: 'Administrator', badge: 'Super Admin', color: 'text-purple-400 bg-purple-500/10 border-purple-500/30' },
    { id: 'team_leader', label: 'Team Leader', badge: 'Pimpinan Tim', color: 'text-blue-400 bg-blue-500/10 border-blue-500/30' },
    { id: 'sales', label: 'Sales Staf', badge: 'Staf Lapangan', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' },
  ];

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
            Konfigurasi menu dan hak operasi (Lihat, Tambah, Ubah, Hapus) yang dapat diakses oleh masing-masing role.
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
          <span>Pengaturan matriks hak akses RBAC berhasil disimpan dan langsung diterapkan ke navigasi.</span>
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
          <span>Aturan Isolasi Data Penjualan & Penempatan:</span>
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px] text-slate-400 pt-1 font-sans">
          <li className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <span className="text-purple-300 font-bold block mb-1">👑 Administrator</span>
            Akses menyeluruh (Full Access) ke seluruh toko, semua sales, laporan konsolidasi, target omset, dan pengaturan.
          </li>
          <li className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <span className="text-blue-300 font-bold block mb-1">👥 Team Leader</span>
            Memimpin 1 tim sales. Dapat melihat data seluruh anggota timnya, namun terisolasi dari tim sales lain.
          </li>
          <li className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
            <span className="text-emerald-300 font-bold block mb-1">💼 Sales Lapangan</span>
            Hanya dapat melihat data penugasan dan absensi diri sendiri pada toko penempatan masing-masing.
          </li>
        </ul>
      </div>

      {/* RBAC Table Matrix */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden">
        {isLoading ? (
          <div className="p-12 flex flex-col items-center justify-center space-y-3 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin text-teal-400" />
            <p className="text-xs font-mono">Memuat konfigurasi hak akses role...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/80 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3.5 px-5 w-64">Nama Menu Aplikasi</th>
                  {roles.map((r) => (
                    <th key={r.id} className="py-3.5 px-5 text-center min-w-[200px]">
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
                {SYSTEM_MENUS.map((menu) => {
                  return (
                    <tr key={menu.id} className="hover:bg-slate-800/30 transition-colors">
                      {/* Menu Info */}
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-white text-xs">{menu.label}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{menu.description}</div>
                      </td>

                      {/* Role Columns */}
                      {roles.map((role) => {
                        const isSuperAdmin = role.id === 'admin';
                        const perm: MenuPermission = permissions[role.id]?.[menu.id] || {
                          can_view: isSuperAdmin,
                          can_create: isSuperAdmin,
                          can_edit: isSuperAdmin,
                          can_delete: isSuperAdmin,
                        };

                        return (
                          <td key={role.id} className="py-3.5 px-5 text-center">
                            {isSuperAdmin ? (
                              <div className="inline-flex items-center space-x-1 px-3 py-1 rounded-lg bg-purple-500/10 text-purple-300 border border-purple-500/20 text-[10px] font-mono">
                                <Lock className="w-3 h-3 text-purple-400" />
                                <span>Full Unrestricted</span>
                              </div>
                            ) : (
                              <div className="flex items-center justify-center space-x-3 text-[11px]">
                                {/* View Toggle */}
                                <label 
                                  className="flex items-center space-x-1.5 cursor-pointer select-none group"
                                  title={`Izinkan ${role.label} membuka menu ${menu.label}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={perm.can_view}
                                    onChange={(e) =>
                                      updatePermission(role.id, menu.id, 'can_view', e.target.checked)
                                    }
                                    className="w-4 h-4 rounded text-teal-500 bg-slate-900 border-slate-700 focus:ring-0 focus:ring-offset-0 cursor-pointer accent-teal-500"
                                  />
                                  <span className={`text-[10px] font-mono ${perm.can_view ? 'text-teal-300 font-bold' : 'text-slate-500'}`}>
                                    {perm.can_view ? 'Aktif' : 'Terkunci'}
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

