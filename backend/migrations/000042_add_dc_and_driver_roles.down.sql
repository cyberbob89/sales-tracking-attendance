-- Remove seeded RBAC permissions for 'dc' and 'driver'
-- Note: PostgreSQL does not support removing individual ENUM values cleanly without recreating the type.
DELETE FROM public.role_menu_permissions WHERE role IN ('dc', 'driver');
