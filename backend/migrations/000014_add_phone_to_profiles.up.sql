-- ==============================================================================
-- 000014_add_phone_to_profiles.up.sql
-- Add phone/WhatsApp column to profiles table and reload PostgREST schema cache
-- ==============================================================================

-- 1. Add phone column to public.profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS phone VARCHAR(50);

-- 2. Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';

