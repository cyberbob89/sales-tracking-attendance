-- ==============================================================================
-- 000020_add_personal_info_to_profiles.down.sql
-- ==============================================================================

ALTER TABLE public.profiles
    DROP COLUMN IF EXISTS nik,
    DROP COLUMN IF EXISTS birth_place,
    DROP COLUMN IF EXISTS birth_date,
    DROP COLUMN IF EXISTS gender,
    DROP COLUMN IF EXISTS religion,
    DROP COLUMN IF EXISTS marital_status,
    DROP COLUMN IF EXISTS blood_type,
    DROP COLUMN IF EXISTS last_education,
    DROP COLUMN IF EXISTS major,
    DROP COLUMN IF EXISTS ktp_address,
    DROP COLUMN IF EXISTS domicile_address,
    DROP COLUMN IF EXISTS postal_code,
    DROP COLUMN IF EXISTS emergency_contact_name,
    DROP COLUMN IF EXISTS emergency_contact_phone,
    DROP COLUMN IF EXISTS emergency_contact_relation,
    DROP COLUMN IF EXISTS npwp,
    DROP COLUMN IF EXISTS bpjs_ketenagakerjaan,
    DROP COLUMN IF EXISTS bpjs_kesehatan,
    DROP COLUMN IF EXISTS bank_name,
    DROP COLUMN IF EXISTS bank_account_number,
    DROP COLUMN IF EXISTS bank_account_holder;

NOTIFY pgrst, 'reload schema';

