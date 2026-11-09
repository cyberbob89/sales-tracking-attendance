-- ==============================================================================
-- 000015_add_min_tenure_and_umroh_benefit.up.sql
-- Modules: Min Tenure Years for Benefit Types, Umroh Benefit Master & Seed Profiles
-- ==============================================================================

-- 1. Add min_tenure_years column to benefit_types
ALTER TABLE public.benefit_types 
ADD COLUMN IF NOT EXISTS min_tenure_years INT NOT NULL DEFAULT 0;

-- 2. Seed / Upsert Umroh Benefit Type with 7 years minimum tenure
INSERT INTO public.benefit_types (
    code, 
    name, 
    description, 
    max_amount, 
    period_type, 
    allowed_roles, 
    is_active, 
    min_tenure_years
)
VALUES (
    'UMR-01',
    'Program Ibadah Umroh Karyawan (Masa Kerja 7 Tahun)',
    'Apresiasi ibadah umroh penuh bagi karyawan dengan masa pengabdian kerja minimal 7 tahun. Berlaku 1 kali per karyawan.',
    35000000.00,
    'once',
    '{sales,team_leader,admin}'::text[],
    true,
    7
)
ON CONFLICT (code) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    max_amount = EXCLUDED.max_amount,
    period_type = EXCLUDED.period_type,
    allowed_roles = EXCLUDED.allowed_roles,
    is_active = EXCLUDED.is_active,
    min_tenure_years = EXCLUDED.min_tenure_years,
    updated_at = NOW();

-- 3. Seed realistic join dates for sample employees to demonstrate 7-year tenure approaching & achieved
-- Current system date is Nov 2026
-- sandi@gmail.com -> joined 2019-12-01 (6 thn 11 bln, tercapai dlm < 1 bulan)
UPDATE public.profiles
SET joined_at = '2019-12-01'
WHERE email = 'sandi@gmail.com';

-- agi@gmail.com -> joined 2020-01-15 (6 thn 9.5 bln, tercapai dlm ~2 bulan)
UPDATE public.profiles
SET joined_at = '2020-01-15'
WHERE email = 'agi@gmail.com';

-- tl@gmail.com -> joined 2019-08-10 (7 thn 3 bln, SUDAH memenuhi syarat 7 tahun / eligible)
UPDATE public.profiles
SET joined_at = '2019-08-10'
WHERE email = 'tl@gmail.com';

-- 4. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';

