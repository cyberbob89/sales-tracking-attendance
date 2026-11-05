-- ==============================================================================
-- 000003_auth_and_profile_sync.down.sql
-- Rollback trigger functions
-- ==============================================================================

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS tr_auto_confirm_auth_user ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_auth_user();
DROP FUNCTION IF EXISTS public.auto_confirm_auth_user();

