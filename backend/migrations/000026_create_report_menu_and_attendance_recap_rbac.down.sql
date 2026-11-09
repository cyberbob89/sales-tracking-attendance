-- ==============================================================================
-- 000026_create_report_menu_and_attendance_recap_rbac.down.sql
-- Rollback "Report" Menu and "Rekap Absensi" Sub-menu permissions
-- ==============================================================================

DELETE FROM public.role_menu_permissions 
WHERE menu_id IN ('operational_reports', 'attendance_recap');

