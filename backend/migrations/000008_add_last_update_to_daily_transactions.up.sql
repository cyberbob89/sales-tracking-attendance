-- 000008_add_last_update_to_daily_transactions.up.sql
ALTER TABLE daily_transactions ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE daily_transactions ADD COLUMN IF NOT EXISTS updated_by_name VARCHAR(150);

-- Backfill existing daily_transactions updated_by and updated_by_name
UPDATE daily_transactions dt
SET 
    updated_by = dt.user_id,
    updated_by_name = COALESCE(p.full_name, 'Sales Staff')
FROM profiles p
WHERE dt.user_id = p.id AND (dt.updated_by IS NULL OR dt.updated_by_name IS NULL);

