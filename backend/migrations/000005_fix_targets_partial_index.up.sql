-- ==============================================================================
-- 000005_fix_targets_partial_index.up.sql
-- Ensure unique index for store and user targets per month & year
-- ==============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS uq_store_target_month_year 
ON sales_targets (store_id, month, year) 
WHERE target_type = 'store';

CREATE UNIQUE INDEX IF NOT EXISTS uq_user_target_month_year 
ON sales_targets (user_id, month, year) 
WHERE target_type = 'user';

