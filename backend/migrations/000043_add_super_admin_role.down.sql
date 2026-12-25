-- Remove seeded RBAC permissions for 'super_admin'
DELETE FROM public.role_menu_permissions WHERE role = 'super_admin';
