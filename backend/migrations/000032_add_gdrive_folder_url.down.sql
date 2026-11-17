ALTER TABLE public.mpp_applicants 
DROP COLUMN IF EXISTS gdrive_folder_url,
DROP COLUMN IF EXISTS gdrive_ktp_url,
DROP COLUMN IF EXISTS gdrive_selfie_url,
DROP COLUMN IF EXISTS gdrive_cv_url,
DROP COLUMN IF EXISTS gdrive_education_url;

