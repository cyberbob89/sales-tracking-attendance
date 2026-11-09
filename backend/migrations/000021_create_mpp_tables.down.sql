-- ==============================================================================
-- 000021_create_mpp_tables.down.sql
-- ==============================================================================

DELETE FROM public.role_menu_permissions WHERE menu_id IN ('mpp_jobs', 'mpp_applicants');
DROP TABLE IF EXISTS public.mpp_applicants CASCADE;
DROP TABLE IF EXISTS public.mpp_job_openings CASCADE;

NOTIFY pgrst, 'reload schema';

