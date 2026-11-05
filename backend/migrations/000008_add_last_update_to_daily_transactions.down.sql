-- 000008_add_last_update_to_daily_transactions.down.sql
ALTER TABLE daily_transactions DROP COLUMN IF EXISTS updated_by_name;
ALTER TABLE daily_transactions DROP COLUMN IF EXISTS updated_by;

