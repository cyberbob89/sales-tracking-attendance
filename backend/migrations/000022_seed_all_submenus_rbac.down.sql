-- ==============================================================================
-- 000022_seed_all_submenus_rbac.down.sql
-- ==============================================================================

DELETE FROM public.role_menu_permissions
WHERE menu_id IN (
    'benefit_claims', 'benefit_inbox', 'benefit_catalog',
    'target_sales', 'target_stores',
    'incentive_summary', 'incentive_schemes',
    'settings_rbac', 'settings_teams', 'settings_brands', 'settings_benefits', 'settings_config', 'settings_theme'
);

