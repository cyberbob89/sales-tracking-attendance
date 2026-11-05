-- ==============================================================================
-- 000001_initial_schema.down.sql
-- Rollback Initial Schema for Sales Tracking & Attendance System
-- ==============================================================================

DROP TABLE IF EXISTS app_configurations CASCADE;
DROP TABLE IF EXISTS period_cutoffs CASCADE;
DROP TABLE IF EXISTS sales_targets CASCADE;
DROP TABLE IF EXISTS daily_transaction_items CASCADE;
DROP TABLE IF EXISTS daily_transactions CASCADE;
DROP TABLE IF EXISTS product_variants CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS product_categories CASCADE;
DROP TABLE IF EXISTS attendances CASCADE;
DROP TABLE IF EXISTS user_store_assignments CASCADE;
DROP TABLE IF EXISTS stores CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;

DROP TYPE IF EXISTS target_type;
DROP TYPE IF EXISTS attendance_status;
DROP TYPE IF EXISTS user_role;
