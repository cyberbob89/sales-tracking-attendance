-- ==============================================================================
-- 000004_attendance_store_and_checkout.up.sql
-- Add store_id and check_out_time to attendances for multi-store placement check-in/out
-- ==============================================================================

ALTER TABLE attendances 
ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES stores(id) ON DELETE SET NULL;

ALTER TABLE attendances 
ADD COLUMN IF NOT EXISTS check_out_time TIMESTAMP WITH TIME ZONE NULL;

-- Allow roving attendance across multiple assigned stores
ALTER TABLE attendances DROP CONSTRAINT IF EXISTS uq_user_attendance_date;
ALTER TABLE attendances DROP CONSTRAINT IF EXISTS uq_user_store_attendance_date;
ALTER TABLE attendances ADD CONSTRAINT uq_user_store_attendance_date UNIQUE (user_id, store_id, date);

CREATE INDEX IF NOT EXISTS idx_attendances_store_id ON attendances(store_id);

GRANT ALL ON TABLE attendances TO anon, authenticated, supabase_auth_admin, postgres;

