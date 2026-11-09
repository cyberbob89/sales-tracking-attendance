-- ==============================================================================
-- 000020_add_personal_info_to_profiles.up.sql
-- Add comprehensive personal, demographic, address, emergency contact,
-- and payroll/financial identification fields to public.profiles
-- ==============================================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS nik VARCHAR(30),
    ADD COLUMN IF NOT EXISTS birth_place VARCHAR(100),
    ADD COLUMN IF NOT EXISTS birth_date DATE,
    ADD COLUMN IF NOT EXISTS gender VARCHAR(20),
    ADD COLUMN IF NOT EXISTS religion VARCHAR(50),
    ADD COLUMN IF NOT EXISTS marital_status VARCHAR(50),
    ADD COLUMN IF NOT EXISTS blood_type VARCHAR(10),
    ADD COLUMN IF NOT EXISTS last_education VARCHAR(50),
    ADD COLUMN IF NOT EXISTS major VARCHAR(100),
    ADD COLUMN IF NOT EXISTS ktp_address TEXT,
    ADD COLUMN IF NOT EXISTS domicile_address TEXT,
    ADD COLUMN IF NOT EXISTS postal_code VARCHAR(10),
    ADD COLUMN IF NOT EXISTS emergency_contact_name VARCHAR(150),
    ADD COLUMN IF NOT EXISTS emergency_contact_phone VARCHAR(50),
    ADD COLUMN IF NOT EXISTS emergency_contact_relation VARCHAR(50),
    ADD COLUMN IF NOT EXISTS npwp VARCHAR(50),
    ADD COLUMN IF NOT EXISTS bpjs_ketenagakerjaan VARCHAR(50),
    ADD COLUMN IF NOT EXISTS bpjs_kesehatan VARCHAR(50),
    ADD COLUMN IF NOT EXISTS bank_name VARCHAR(100),
    ADD COLUMN IF NOT EXISTS bank_account_number VARCHAR(100),
    ADD COLUMN IF NOT EXISTS bank_account_holder VARCHAR(150);

-- Ensure permissions for API and PostgREST roles
GRANT ALL ON TABLE public.profiles TO postgres, service_role, authenticated, anon;

NOTIFY pgrst, 'reload schema';

