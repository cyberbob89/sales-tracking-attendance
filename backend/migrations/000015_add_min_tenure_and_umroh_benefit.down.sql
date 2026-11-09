-- 000015_add_min_tenure_and_umroh_benefit.down.sql
DELETE FROM public.benefit_types WHERE code = 'UMR-01';
ALTER TABLE public.benefit_types DROP COLUMN IF EXISTS min_tenure_years;
NOTIFY pgrst, 'reload schema';

