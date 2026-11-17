-- Migration 000035: Add face recognition similarity scores and liveness details to attendances

ALTER TABLE public.attendances 
ADD COLUMN IF NOT EXISTS face_similarity_score NUMERIC(5,2),
ADD COLUMN IF NOT EXISTS check_out_face_similarity_score NUMERIC(5,2),
ADD COLUMN IF NOT EXISTS is_face_matched BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS check_out_is_face_matched BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS liveness_details JSONB;

