DROP FUNCTION IF EXISTS public.renew_annual_leave_balance();
ALTER TABLE public.profiles DROP COLUMN IF EXISTS leave_balance;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS joined_at;

