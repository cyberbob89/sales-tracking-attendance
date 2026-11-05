-- ==============================================================================
-- 000011_add_leave_balance_and_scheduler.up.sql
-- Add leave balance & joined_at to profiles, plus annual leave renewal scheduler function
-- ==============================================================================

-- 1. Add leave_balance and joined_at columns to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS leave_balance INT NOT NULL DEFAULT 12;

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS joined_at DATE NOT NULL DEFAULT CURRENT_DATE;

-- Update existing profiles with varied joined_at dates and leave balances
UPDATE public.profiles
SET 
    joined_at = CASE 
        WHEN email = 'admin@company.com' THEN '2024-01-01'::DATE
        WHEN email = 'sales1@company.com' THEN '2024-06-15'::DATE
        WHEN email = 'sales2@company.com' THEN '2025-01-10'::DATE
        ELSE CURRENT_DATE - INTERVAL '14 months'
    END,
    leave_balance = CASE
        WHEN email = 'sales1@company.com' THEN 9
        WHEN email = 'sales2@company.com' THEN 10
        ELSE 12
    END
WHERE leave_balance IS NULL OR leave_balance = 12;

-- 2. Stored Procedure for Annual Leave Renewal (Configurable tenure & quota, default 1 year & 12 days)
CREATE OR REPLACE FUNCTION public.renew_annual_leave_balance(p_min_years INT DEFAULT 1, p_quota INT DEFAULT 12)
RETURNS TABLE (affected_count INT) AS $$
DECLARE
    v_count INT;
BEGIN
    UPDATE public.profiles
    SET leave_balance = p_quota,
        updated_at = NOW()
    WHERE is_active = true
      AND deleted_at IS NULL
      AND (
          joined_at <= (CURRENT_DATE - (p_min_years || ' year')::INTERVAL)
          OR (created_at <= (NOW() - (p_min_years || ' year')::INTERVAL) AND joined_at IS NULL)
      );
      
    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN QUERY SELECT v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION public.renew_annual_leave_balance(INT, INT) TO anon, authenticated, postgres, service_role;

-- 3. Default configuration row for annual leave renewal scheduler
INSERT INTO public.app_configurations (id, config_key, config_value, description)
VALUES (
    gen_random_uuid(),
    'annual_leave_scheduler',
    '{"scheduled_date": "2026-12-31", "scheduled_time": "23:59:59", "min_tenure_years": 1, "default_quota_days": 12, "is_active": true, "last_run_at": null}'::jsonb,
    'Jadwal dan konfigurasi otomatisasi pembaruan kuota cuti tahunan karyawan'
)
ON CONFLICT (config_key) DO NOTHING;

