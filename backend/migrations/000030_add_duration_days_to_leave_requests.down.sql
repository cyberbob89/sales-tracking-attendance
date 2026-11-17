-- Rollback Migration 000030

DROP TRIGGER IF EXISTS trg_sync_leave_duration_days ON public.leave_requests;
DROP FUNCTION IF EXISTS sync_leave_duration_days();

ALTER TABLE public.leave_requests 
DROP COLUMN IF EXISTS duration_days;

NOTIFY pgrst, 'reload schema';

