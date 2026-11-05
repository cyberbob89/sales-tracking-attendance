-- ==============================================================================
-- 000002_seed_data.down.sql
-- Truncate Seed Master Data
-- ==============================================================================

TRUNCATE TABLE app_configurations CASCADE;
TRUNCATE TABLE period_cutoffs CASCADE;
TRUNCATE TABLE sales_targets CASCADE;
TRUNCATE TABLE product_variants CASCADE;
TRUNCATE TABLE products CASCADE;
TRUNCATE TABLE product_categories CASCADE;
TRUNCATE TABLE user_store_assignments CASCADE;
TRUNCATE TABLE stores CASCADE;
TRUNCATE TABLE profiles CASCADE;
