-- ==============================================================================
-- 000027_add_platform_login_rbac.up.sql
-- Add Platform Login RBAC (Web Admin & Mobile App) for all roles
-- ==============================================================================

INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete, created_at, updated_at)
VALUES
    -- Admin: Default can login to both Web and Mobile
    ('admin', 'login_web', true, true, true, true, NOW(), NOW()),
    ('admin', 'login_mobile', true, true, true, true, NOW(), NOW()),

    -- Team Leader: Default can login to both Web and Mobile
    ('team_leader', 'login_web', true, true, true, true, NOW(), NOW()),
    ('team_leader', 'login_mobile', true, true, true, true, NOW(), NOW()),

    -- Sales: Default can login to both Web and Mobile
    ('sales', 'login_web', true, true, true, true, NOW(), NOW()),
    ('sales', 'login_mobile', true, true, true, true, NOW(), NOW())
ON CONFLICT (role, menu_id) DO UPDATE SET
    can_view = EXCLUDED.can_view,
    updated_at = NOW();

