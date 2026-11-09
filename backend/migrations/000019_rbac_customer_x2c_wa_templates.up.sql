-- ==============================================================================
-- 000019_rbac_customer_x2c_wa_templates.up.sql
-- Add granular RBAC entries for customers, customer_x2c, and wa_templates
-- ==============================================================================

INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete, updated_at)
VALUES
    -- Admin: Full Access
    ('admin', 'customers', true, true, true, true, NOW()),
    ('admin', 'customer_x2c', true, true, true, true, NOW()),
    ('admin', 'wa_templates', true, true, true, true, NOW()),

    -- Team Leader: View/Create/Edit customers & X2C, View wa_templates (no edit)
    ('team_leader', 'customers', true, true, true, false, NOW()),
    ('team_leader', 'customer_x2c', true, true, true, false, NOW()),
    ('team_leader', 'wa_templates', true, false, false, false, NOW()),

    -- Sales: View/Create/Edit customers & X2C, View wa_templates (no edit)
    ('sales', 'customers', true, true, true, false, NOW()),
    ('sales', 'customer_x2c', true, true, true, false, NOW()),
    ('sales', 'wa_templates', true, false, false, false, NOW())
ON CONFLICT (role, menu_id) 
DO UPDATE SET 
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete,
    updated_at = NOW();

NOTIFY pgrst, 'reload schema';

