-- Migration 000032: Add Google Drive Folder and File URLs to mpp_applicants
ALTER TABLE public.mpp_applicants 
ADD COLUMN IF NOT EXISTS gdrive_folder_url TEXT,
ADD COLUMN IF NOT EXISTS gdrive_ktp_url TEXT,
ADD COLUMN IF NOT EXISTS gdrive_selfie_url TEXT,
ADD COLUMN IF NOT EXISTS gdrive_cv_url TEXT,
ADD COLUMN IF NOT EXISTS gdrive_education_url TEXT;

GRANT ALL ON public.mpp_applicants TO authenticated, service_role, postgres;
GRANT SELECT, INSERT, UPDATE ON public.mpp_applicants TO anon;

