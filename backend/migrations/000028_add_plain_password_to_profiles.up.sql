-- ==============================================================================
-- 000028_add_plain_password_to_profiles.up.sql
-- Add plain_password column to profiles table for admin viewing & profile self-service
-- ==============================================================================

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS plain_password VARCHAR(255);

-- Seed default initial password for existing accounts where null
UPDATE public.profiles
SET plain_password = CASE 
    WHEN email LIKE '%admin%' THEN 'Password123!'
    WHEN role = 'admin' THEN 'Password123!'
    WHEN email LIKE '%tl%' OR role = 'team_leader' THEN 'Password123!'
    WHEN email LIKE '%sales%' OR role = 'sales' THEN 'Sales12345!'
    ELSE 'Sales123!'
END
WHERE plain_password IS NULL;

