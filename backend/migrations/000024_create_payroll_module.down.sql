-- 000024_create_payroll_module.down.sql
DELETE FROM public.role_menu_permissions WHERE menu_id IN ('payroll', 'payroll_calculation', 'payroll_overtime', 'payroll_bpjs', 'payroll_pph21');
DROP TABLE IF EXISTS public.payroll_items;
DROP TABLE IF EXISTS public.payroll_runs;
DROP TABLE IF EXISTS public.payroll_pph21_settings;
DROP TABLE IF EXISTS public.payroll_bpjs_settings;
DROP TABLE IF EXISTS public.payroll_overtime_settings;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS basic_salary;

