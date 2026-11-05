import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

export interface MenuPermission {
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

export type RolePermissionsMap = Record<string, MenuPermission>;

export const DEFAULT_ROLE_PERMISSIONS: Record<string, RolePermissionsMap> = {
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

/**
 * Fetch permissions for a specific role from Supabase `role_menu_permissions` table.
 * Caches result in AsyncStorage for fast/offline startup.
 */
export async function fetchRolePermissions(role: string): Promise<RolePermissionsMap> {
  const cacheKey = `rbac_perms_${role}`;

  // Start with defaults for this role
  const baseDefaults: RolePermissionsMap = JSON.parse(
    JSON.stringify(DEFAULT_ROLE_PERMISSIONS[role] || DEFAULT_ROLE_PERMISSIONS.sales)
  );

  try {
    const { data, error } = await supabase
      .from('role_menu_permissions')
      .select('menu_id, can_view, can_create, can_edit, can_delete')
      .eq('role', role);

    if (error) {
      console.warn('RBAC: Supabase fetch error, checking local cache:', error.message);
      const cached = await AsyncStorage.getItem(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
      return baseDefaults;
    }

    if (data && data.length > 0) {
      data.forEach((row: any) => {
        baseDefaults[row.menu_id] = {
          can_view: Boolean(row.can_view),
          can_create: Boolean(row.can_create),
          can_edit: Boolean(row.can_edit),
          can_delete: Boolean(row.can_delete),
        };
      });

      // Persist latest permissions in local storage
      await AsyncStorage.setItem(cacheKey, JSON.stringify(baseDefaults));
    }

    return baseDefaults;
  } catch (err) {
    console.warn('RBAC: exception loading permissions:', err);
    try {
      const cached = await AsyncStorage.getItem(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch (_) {}
    return baseDefaults;
  }
}

/**
 * Helper to check whether an action on a menu is permitted
 */
export function canAccessMenu(
  permissions: RolePermissionsMap | undefined,
  menuId: string,
  action: keyof MenuPermission = 'can_view'
): boolean {
  if (!permissions) return false;
  const perm = permissions[menuId];
  if (!perm) return false;
  return Boolean(perm[action]);
}

