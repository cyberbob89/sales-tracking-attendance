-- ==============================================================================
-- 000019_rbac_customer_x2c_wa_templates.down.sql
-- Revert RBAC entries for customers, customer_x2c, and wa_templates
-- ==============================================================================

DELETE FROM public.role_menu_permissions 
WHERE menu_id IN ('customers', 'customer_x2c', 'wa_templates');

NOTIFY pgrst, 'reload schema';

