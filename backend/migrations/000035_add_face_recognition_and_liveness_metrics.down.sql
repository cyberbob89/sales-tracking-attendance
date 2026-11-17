-- Migration 000035 Down

ALTER TABLE public.attendances 
DROP COLUMN IF EXISTS face_similarity_score,
DROP COLUMN IF EXISTS check_out_face_similarity_score,
DROP COLUMN IF EXISTS is_face_matched,
DROP COLUMN IF EXISTS check_out_is_face_matched,
DROP COLUMN IF EXISTS liveness_details;

