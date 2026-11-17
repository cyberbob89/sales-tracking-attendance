-- Migration 000030: Add duration_days to leave_requests to sync with mobile client and schema cache

ALTER TABLE public.leave_requests 
ADD COLUMN IF NOT EXISTS duration_days INTEGER;

-- Backfill duration_days with total_days
UPDATE public.leave_requests 
SET duration_days = total_days 
WHERE duration_days IS NULL;

-- Automatically keep total_days and duration_days in sync via trigger or default
CREATE OR REPLACE FUNCTION sync_leave_duration_days()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.total_days IS NOT NULL AND NEW.duration_days IS NULL THEN
        NEW.duration_days := NEW.total_days;
    ELSIF NEW.duration_days IS NOT NULL AND NEW.total_days IS NULL THEN
        NEW.total_days := NEW.duration_days;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_leave_duration_days ON public.leave_requests;
CREATE TRIGGER trg_sync_leave_duration_days
BEFORE INSERT OR UPDATE ON public.leave_requests
FOR EACH ROW
EXECUTE FUNCTION sync_leave_duration_days();

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';

