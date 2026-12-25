-- Add 'super_admin' to user_role ENUM (Master Core role above 'admin')
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'super_admin';

-- Seed full unrestricted permissions for 'super_admin' across all known menu_ids
INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete, created_at, updated_at)
SELECT DISTINCT 'super_admin', menu_id, true, true, true, true, NOW(), NOW()
FROM public.role_menu_permissions
ON CONFLICT (role, menu_id) DO UPDATE SET
    can_view = true,
    can_create = true,
    can_edit = true,
    can_delete = true,
    updated_at = NOW();
