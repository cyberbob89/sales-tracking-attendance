-- Rollback Migration 000031

DROP FUNCTION IF EXISTS public.admin_delete_user(UUID);

ALTER TABLE public.mpp_applicants 
DROP COLUMN IF EXISTS ktp_photo_url,
DROP COLUMN IF EXISTS selfie_photo_url,
DROP COLUMN IF EXISTS cv_resume_url,
DROP COLUMN IF EXISTS education_certificate_url;

NOTIFY pgrst, 'reload schema';

