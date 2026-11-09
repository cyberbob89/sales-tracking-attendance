-- 000016_add_dynamic_benefit_quota.down.sql
ALTER TABLE public.benefit_types DROP COLUMN IF EXISTS is_recurring_tenure;
ALTER TABLE public.benefit_types DROP COLUMN IF EXISTS max_claims_per_user;
NOTIFY pgrst, 'reload schema';

