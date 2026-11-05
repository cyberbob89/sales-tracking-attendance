-- ==============================================================================
-- 000004_attendance_store_and_checkout.down.sql
-- ==============================================================================

DROP INDEX IF EXISTS idx_attendances_store_id;
ALTER TABLE attendances DROP CONSTRAINT IF EXISTS uq_user_store_attendance_date;
ALTER TABLE attendances ADD CONSTRAINT uq_user_attendance_date UNIQUE (user_id, date);
ALTER TABLE attendances DROP COLUMN IF EXISTS check_out_time;
ALTER TABLE attendances DROP COLUMN IF EXISTS store_id;

