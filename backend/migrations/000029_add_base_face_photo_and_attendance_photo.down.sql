-- Rollback Migration 000029

ALTER TABLE public.profiles 
DROP COLUMN IF EXISTS base_face_photo_url;

ALTER TABLE public.attendances 
DROP COLUMN IF EXISTS photo_url,
DROP COLUMN IF EXISTS check_out_photo_url,
DROP COLUMN IF EXISTS is_liveness_verified,
DROP COLUMN IF EXISTS is_mock_location;

