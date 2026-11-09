-- ==============================================================================
-- 000014_add_phone_to_profiles.down.sql
-- ==============================================================================

ALTER TABLE public.profiles 
DROP COLUMN IF EXISTS phone;

NOTIFY pgrst, 'reload schema';

