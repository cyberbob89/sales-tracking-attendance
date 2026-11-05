import { create } from 'zustand';
import { supabase } from '../../../lib/supabase';
import { UserRole } from '../../auth/store/useAuthStore';

export interface MenuPermission {
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

export interface MenuItemDef {
  id: string;
  label: string;
  description: string;
  category: 'core' | 'operations' | 'analytics' | 'system';
}

export const SYSTEM_MENUS: MenuItemDef[] = [
  { id: 'dashboard', label: 'Dashboard Utama', description: 'Ringkasan KPI, omset, dan metrik penjualan', category: 'core' },
  { id: 'users', label: 'Manajemen User', description: 'Kelola akun user, kredensial, dan hak akses', category: 'core' },
  { id: 'assignments', label: 'List Penempatan', description: 'Penugasan sales ke toko cabang', category: 'operations' },
  { id: 'attendance', label: 'Absensi Multi-Toko', description: 'Clock In / Clock Out GPS & verifikasi toko', category: 'operations' },
  { id: 'visits', label: 'Rute & Kunjungan Toko', description: 'Jadwal PJP, beat route, dan check-in geofence toko', category: 'operations' },
  { id: 'leave', label: 'Pengajuan Cuti & Izin', description: 'Manajemen permohonan cuti, izin sakit, dan approval', category: 'operations' },
  { id: 'benefits', label: 'Benefit & Reimbursement', description: 'Klaim reimbursement karyawan dan program benefit', category: 'operations' },
  { id: 'stores', label: 'Master Toko & Cabang', description: 'Kelola cabang toko dan target omset per toko', category: 'operations' },
  { id: 'products', label: 'Katalog & Harga Master', description: 'Daftar produk, SKU, varian, dan template upload', category: 'operations' },
  { id: 'targets', label: 'Penetapan Target Omset', description: 'Target nominal bulanan sales & realisasi', category: 'analytics' },
  { id: 'reports', label: 'Laporan Konsolidasi', description: 'Rekapitulasi penjualan bulan berjalan dan log harian', category: 'analytics' },
  { id: 'incentives', label: 'Insentif & Komisi Sales', description: 'Perhitungan komisi, bonus tiering, dan rekap slip', category: 'analytics' },
  { id: 'settings', label: 'Pengaturan Sistem', description: 'RBAC, Manajemen Tim, Master Config, dan Tema', category: 'system' },
];

export const DEFAULT_RBAC_PERMISSIONS: Record<UserRole, Record<string, MenuPermission>> = {
  admin: {
    dashboard: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    users: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    assignments: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    attendance: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    visits: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    leave: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    benefits: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    stores: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    products: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    targets: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    reports: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    incentives: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings: { can_view: true, can_create: true, can_edit: true, can_delete: true },
  },
  team_leader: {
    dashboard: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    users: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    assignments: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    attendance: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    visits: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    leave: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    benefits: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    stores: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    products: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    targets: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    reports: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    incentives: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
  },
  sales: {
    dashboard: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    users: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    assignments: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    attendance: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    visits: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    leave: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefits: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    stores: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    products: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    targets: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    reports: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    incentives: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
  },
};

interface RbacState {
  permissions: Record<UserRole, Record<string, MenuPermission>>;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  fetchPermissions: () => Promise<void>;
  updatePermission: (
    role: UserRole,
    menuId: string,
    field: keyof MenuPermission,
    value: boolean
  ) => void;
  savePermissions: () => Promise<boolean>;
  hasMenuAccess: (role: UserRole | undefined, menuId: string) => boolean;
}

export const useRbacStore = create<RbacState>((set, get) => ({
  permissions: DEFAULT_RBAC_PERMISSIONS,
  isLoading: false,
  isSaving: false,
  error: null,

  fetchPermissions: async () => {
    try {
      set({ isLoading: true, error: null });
      const { data, error } = await supabase
        .from('role_menu_permissions')
        .select('role, menu_id, can_view, can_create, can_edit, can_delete');

      if (error) {
        console.warn('Could not fetch role_menu_permissions from DB, using defaults:', error.message);
        set({ isLoading: false });
        return;
      }

      if (data && data.length > 0) {
        const newPerms: Record<UserRole, Record<string, MenuPermission>> = JSON.parse(
          JSON.stringify(DEFAULT_RBAC_PERMISSIONS)
        );

        data.forEach((row: any) => {
          const r = row.role as UserRole;
          if (newPerms[r]) {
            newPerms[r][row.menu_id] = {
              can_view: row.can_view ?? true,
              can_create: row.can_create ?? false,
              can_edit: row.can_edit ?? false,
              can_delete: row.can_delete ?? false,
            };
          }
        });

        set({ permissions: newPerms, isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch (err: any) {
      console.error('fetchPermissions exception:', err);
      set({ isLoading: false, error: err.message });
    }
  },

  updatePermission: (role, menuId, field, value) => {
    set((state) => {
      const updated = { ...state.permissions };
      if (!updated[role]) {
        updated[role] = {};
      }
      if (!updated[role][menuId]) {
        updated[role][menuId] = {
          can_view: false,
          can_create: false,
          can_edit: false,
          can_delete: false,
        };
      }
      updated[role][menuId] = {
        ...updated[role][menuId],
        [field]: value,
      };

      // If view is disabled, disable create/edit/delete as well. If view is enabled, grant full operational access
      if (field === 'can_view') {
        if (!value) {
          updated[role][menuId].can_create = false;
          updated[role][menuId].can_edit = false;
          updated[role][menuId].can_delete = false;
        } else {
          updated[role][menuId].can_create = true;
          updated[role][menuId].can_edit = true;
          updated[role][menuId].can_delete = true;
        }
      }

      // If create/edit/delete is enabled, ensure can_view is true
      if (field !== 'can_view' && value) {
        updated[role][menuId].can_view = true;
      }

      return { permissions: updated };
    });
  },

  savePermissions: async () => {
    try {
      set({ isSaving: true, error: null });
      const { permissions } = get();

      const upsertRows: any[] = [];
      const roles: UserRole[] = ['admin', 'team_leader', 'sales'];

      roles.forEach((r) => {
        SYSTEM_MENUS.forEach((menu) => {
          const perm = permissions[r]?.[menu.id] || {
            can_view: r === 'admin',
            can_create: r === 'admin',
            can_edit: r === 'admin',
            can_delete: r === 'admin',
          };

          upsertRows.push({
            role: r,
            menu_id: menu.id,
            can_view: perm.can_view,
            can_create: perm.can_create,
            can_edit: perm.can_edit,
            can_delete: perm.can_delete,
            updated_at: new Date().toISOString(),
          });
        });
      });

      const { error } = await supabase
        .from('role_menu_permissions')
        .upsert(upsertRows, { onConflict: 'role, menu_id' });

      if (error) throw error;

      set({ isSaving: false });
      return true;
    } catch (err: any) {
      console.error('savePermissions error:', err);
      set({ isSaving: false, error: err.message });
      return false;
    }
  },

  hasMenuAccess: (role, menuId) => {
    if (!role) return false;
    // Admin always has bypass access to all menus
    if (role === 'admin') return true;

    const rolePerms = get().permissions[role];
    if (!rolePerms || !rolePerms[menuId]) {
      return false;
    }
    return rolePerms[menuId].can_view;
  },
}));

