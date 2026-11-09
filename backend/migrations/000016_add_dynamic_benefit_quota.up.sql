-- ==============================================================================
-- 000016_add_dynamic_benefit_quota.up.sql
-- Modules: Dynamic Claim Quota & Tenure Recurring Cycle for Benefit Types
-- ==============================================================================

-- 1. Add max_claims_per_user (default 1 for once-in-lifetime, or N times)
ALTER TABLE public.benefit_types
ADD COLUMN IF NOT EXISTS max_claims_per_user INT NOT NULL DEFAULT 1;

-- 2. Add is_recurring_tenure (e.g. every 7 years tenure can claim again)
ALTER TABLE public.benefit_types
ADD COLUMN IF NOT EXISTS is_recurring_tenure BOOLEAN NOT NULL DEFAULT false;

-- 3. Update UMR-01 to have max_claims_per_user = 1 and is_recurring_tenure = false (default current policy),
-- but fully configurable from system settings for multi-claim / recurring cycles.
UPDATE public.benefit_types
SET max_claims_per_user = 1,
    is_recurring_tenure = false,
    description = 'Apresiasi ibadah umroh penuh bagi karyawan dengan masa pengabdian kerja minimal 7 tahun. Kuota klaim dan siklus perulangan dapat dikonfigurasi dinamis oleh manajemen.'
WHERE code = 'UMR-01';

-- 4. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';

