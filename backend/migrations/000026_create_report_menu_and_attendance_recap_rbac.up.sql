-- ==============================================================================
-- 000026_create_report_menu_and_attendance_recap_rbac.up.sql
-- Create "Report" Menu and "Rekap Absensi" Sub-menu with RBAC permissions
-- ==============================================================================

-- 1. Seed RBAC permissions for Menu Induk "Report" (operational_reports) & Sub-menu "Rekap Absensi" (attendance_recap)

-- Administrator (Full Access)
INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete)
VALUES 
    ('admin', 'operational_reports', true, true, true, true),
    ('admin', 'attendance_recap', true, true, true, true)
ON CONFLICT (role, menu_id) DO UPDATE SET 
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete;

-- Team Leader (View & Export Report Rekap Absensi)
INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete)
VALUES 
    ('team_leader', 'operational_reports', true, true, false, false),
    ('team_leader', 'attendance_recap', true, true, false, false)
ON CONFLICT (role, menu_id) DO UPDATE SET 
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete;

-- Sales Staf (View Personal/Team Attendance Recap)
INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete)
VALUES 
    ('sales', 'operational_reports', true, false, false, false),
    ('sales', 'attendance_recap', true, false, false, false)
ON CONFLICT (role, menu_id) DO UPDATE SET 
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete;

