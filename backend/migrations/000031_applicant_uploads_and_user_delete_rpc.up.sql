-- Migration 000031: Add applicant uploads and admin_delete_user function

-- 1. Add upload columns to mpp_applicants
ALTER TABLE public.mpp_applicants 
ADD COLUMN IF NOT EXISTS ktp_photo_url TEXT,
ADD COLUMN IF NOT EXISTS selfie_photo_url TEXT,
ADD COLUMN IF NOT EXISTS cv_resume_url TEXT,
ADD COLUMN IF NOT EXISTS education_certificate_url TEXT;

-- 2. Ensure deleted_at exists in public.profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

-- 3. Function to completely deactivate and delete a user so they can NEVER login again
CREATE OR REPLACE FUNCTION public.admin_delete_user(target_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_user_email VARCHAR;
BEGIN
    -- Get user email for reference
    SELECT email INTO v_user_email FROM public.profiles WHERE id = target_user_id;

    -- Deactivate and soft-delete profile
    UPDATE public.profiles 
    SET is_active = FALSE,
        deleted_at = NOW(),
        updated_at = NOW()
    WHERE id = target_user_id;

    -- Remove store assignments and team memberships
    DELETE FROM public.user_store_assignments WHERE user_id = target_user_id;
    DELETE FROM public.team_members WHERE user_id = target_user_id;

    -- Disable account in auth.users so Supabase Auth blocks login
    UPDATE auth.users 
    SET banned_until = '2099-01-01 00:00:00+00'::timestamptz,
        deleted_at = NOW(),
        updated_at = NOW()
    WHERE id = target_user_id;

    -- Also invalidate any active sessions or refresh tokens
    DELETE FROM auth.refresh_tokens WHERE user_id = target_user_id::text;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'User account successfully deleted and blocked from login',
        'user_id', target_user_id,
        'email', v_user_email
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO anon, authenticated, service_role;

-- Reload schema
NOTIFY pgrst, 'reload schema';

