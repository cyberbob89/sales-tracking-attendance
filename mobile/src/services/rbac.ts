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
    login_web: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    login_mobile: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    dashboard: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    users: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    assignments: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    attendance: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    visits: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    leave: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    benefits: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    benefit_claims: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    benefit_inbox: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    benefit_catalog: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    customers: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    customer_follow_up: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    customer_x2c: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    mpp: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    mpp_jobs: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    mpp_applicants: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    payroll: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    payroll_calculation: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    payroll_overtime: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    payroll_bpjs: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    payroll_pph21: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    wa_templates: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    stores: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    products: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    targets: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    target_sales: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    target_stores: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    reports: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    report_omset: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    report_focus_products: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    report_focus_settings: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    incentives: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    incentive_summary: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    incentive_schemes: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    operational_reports: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    attendance_recap: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_rbac: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_teams: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_brands: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_benefits: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_config: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_theme: { can_view: true, can_create: true, can_edit: true, can_delete: true },
  },
  team_leader: {
    login_web: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    login_mobile: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    dashboard: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    users: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    assignments: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    attendance: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    visits: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    leave: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    benefits: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    benefit_claims: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefit_inbox: { can_view: true, can_create: false, can_edit: true, can_delete: false },
    benefit_catalog: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    customers: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    customer_follow_up: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    customer_x2c: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    mpp: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    mpp_jobs: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    mpp_applicants: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    payroll: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_calculation: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_overtime: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_bpjs: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_pph21: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    wa_templates: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    stores: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    products: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    targets: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    target_sales: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    target_stores: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    reports: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    report_omset: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    report_focus_products: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    report_focus_settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    incentives: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    incentive_summary: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    incentive_schemes: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    operational_reports: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    attendance_recap: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_rbac: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_teams: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    settings_brands: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_benefits: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_config: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_theme: { can_view: true, can_create: false, can_edit: true, can_delete: false },
  },
  sales: {
    login_web: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    login_mobile: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    dashboard: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    users: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    assignments: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    attendance: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    visits: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    leave: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefits: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefit_claims: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefit_inbox: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    benefit_catalog: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    customers: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    customer_follow_up: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    customer_x2c: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    mpp: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    mpp_jobs: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    mpp_applicants: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_calculation: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_overtime: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_bpjs: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_pph21: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    wa_templates: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    stores: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    products: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    targets: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    target_sales: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    target_stores: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    reports: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    report_omset: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    report_focus_products: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    report_focus_settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    incentives: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    incentive_summary: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    incentive_schemes: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    operational_reports: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    attendance_recap: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_rbac: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_teams: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_brands: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_benefits: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_config: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_theme: { can_view: true, can_create: false, can_edit: true, can_delete: false },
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

const PARENT_SUB_MAP: Record<string, string[]> = {
  benefits: ['benefit_claims', 'benefit_inbox', 'benefit_catalog'],
  customers: ['customer_follow_up', 'customers', 'customer_x2c'],
  mpp: ['mpp_jobs', 'mpp_applicants'],
  payroll: ['payroll_calculation', 'payroll_overtime', 'payroll_bpjs', 'payroll_pph21'],
  reports: ['report_omset', 'report_focus_products', 'report_focus_settings'],
  targets: ['target_sales', 'target_stores'],
  incentives: ['incentive_summary', 'incentive_schemes'],
  operational_reports: ['attendance_recap'],
  settings: ['settings_rbac', 'settings_teams', 'settings_brands', 'settings_benefits', 'settings_config', 'settings_theme', 'wa_templates'],
};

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
  if (perm && Boolean(perm[action])) return true;

  // If menuId is parent and action is can_view, check if any sub-menu is accessible
  if (action === 'can_view' && PARENT_SUB_MAP[menuId]) {
    return PARENT_SUB_MAP[menuId].some(subId => Boolean(permissions[subId]?.can_view));
  }

  return false;
}

