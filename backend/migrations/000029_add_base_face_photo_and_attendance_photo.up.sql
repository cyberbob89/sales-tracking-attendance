-- Migration 000029: Add base face photo to profiles and attendance photo with liveness & mock detection

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS base_face_photo_url TEXT;

ALTER TABLE public.attendances 
ADD COLUMN IF NOT EXISTS photo_url TEXT,
ADD COLUMN IF NOT EXISTS check_out_photo_url TEXT,
ADD COLUMN IF NOT EXISTS is_liveness_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS is_mock_location BOOLEAN DEFAULT FALSE;

-- Create storage bucket for attendance and face recognition photos if storage schema exists
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'buckets') THEN
        INSERT INTO storage.buckets (id, name, public)
        VALUES ('attendance-photos', 'attendance-photos', true)
        ON CONFLICT (id) DO NOTHING;
    END IF;
END $$;

