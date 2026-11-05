-- ==============================================================================
-- 000003_auth_and_profile_sync.up.sql
-- Synchronize Supabase Auth with Public Profiles & Auto-confirm Registrations
-- ==============================================================================

-- 1. Grant necessary permissions for auth admin
GRANT USAGE ON SCHEMA public TO supabase_auth_admin, anon, authenticated;
GRANT ALL ON TABLE public.profiles TO supabase_auth_admin, postgres, anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO supabase_auth_admin;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO supabase_auth_admin;

-- 2. Trigger function to auto confirm email during sign-up
CREATE OR REPLACE FUNCTION public.auto_confirm_auth_user()
RETURNS trigger AS $$
BEGIN
    IF NEW.email_confirmed_at IS NULL THEN
        NEW.email_confirmed_at := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions;

DROP TRIGGER IF EXISTS tr_auto_confirm_auth_user ON auth.users;
CREATE TRIGGER tr_auto_confirm_auth_user
BEFORE INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.auto_confirm_auth_user();

-- 3. Trigger function to mirror auth.users to public.profiles
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger 
LANGUAGE plpgsql 
SECURITY DEFINER 
SET search_path = public, extensions
AS $$
DECLARE
    user_full_name TEXT;
    user_role_val public.user_role;
BEGIN
    user_full_name := COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), split_part(NEW.email, '@', 1));
    
    IF NEW.raw_user_meta_data->>'role' = 'admin' THEN
        user_role_val := 'admin';
    ELSE
        user_role_val := 'sales';
    END IF;

    INSERT INTO public.profiles (id, email, full_name, role, avatar_url, is_active, created_at, updated_at)
    VALUES (
        NEW.id,
        NEW.email,
        user_full_name,
        user_role_val,
        'https://api.dicebear.com/7.x/avataaars/svg?seed=' || NEW.id::text,
        true,
        NOW(),
        NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        role = EXCLUDED.role,
        updated_at = NOW();

    RETURN NEW;
EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'handle_new_auth_user failed: %', SQLERRM;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_auth_user();

