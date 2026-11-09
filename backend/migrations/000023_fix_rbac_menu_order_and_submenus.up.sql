-- ==============================================================================
-- 000023_fix_rbac_menu_order_and_submenus.up.sql
-- Ensure all menu parents (including mpp and customers) and sub-menus (including customer_follow_up)
-- are seeded into role_menu_permissions for admin, team_leader, and sales.
-- ==============================================================================

INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete, created_at, updated_at)
VALUES
    -- Admin: Full Unrestricted
    ('admin', 'customers', true, true, true, true, NOW(), NOW()),
    ('admin', 'customer_follow_up', true, true, true, true, NOW(), NOW()),
    ('admin', 'customer_x2c', true, true, true, true, NOW(), NOW()),
    ('admin', 'mpp', true, true, true, true, NOW(), NOW()),
    ('admin', 'mpp_jobs', true, true, true, true, NOW(), NOW()),
    ('admin', 'mpp_applicants', true, true, true, true, NOW(), NOW()),

    -- Team Leader: Operasional & Review
    ('team_leader', 'customers', true, true, true, true, NOW(), NOW()),
    ('team_leader', 'customer_follow_up', true, true, true, true, NOW(), NOW()),
    ('team_leader', 'customer_x2c', true, true, true, true, NOW(), NOW()),
    ('team_leader', 'mpp', true, true, true, true, NOW(), NOW()),
    ('team_leader', 'mpp_jobs', true, true, true, true, NOW(), NOW()),
    ('team_leader', 'mpp_applicants', true, true, true, true, NOW(), NOW()),

    -- Sales: Akses Customer Aktif, MPP Terkunci
    ('sales', 'customers', true, true, true, true, NOW(), NOW()),
    ('sales', 'customer_follow_up', true, true, true, true, NOW(), NOW()),
    ('sales', 'customer_x2c', true, true, true, true, NOW(), NOW()),
    ('sales', 'mpp', false, false, false, false, NOW(), NOW()),
    ('sales', 'mpp_jobs', false, false, false, false, NOW(), NOW()),
    ('sales', 'mpp_applicants', false, false, false, false, NOW(), NOW())
ON CONFLICT (role, menu_id) DO UPDATE SET
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete,
    updated_at = NOW();

