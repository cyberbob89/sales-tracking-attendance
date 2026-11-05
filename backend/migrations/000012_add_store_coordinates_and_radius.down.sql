-- ==============================================================================
-- 000012_add_store_coordinates_and_radius.down.sql
-- Rollback latitude, longitude, and radius_meters from stores
-- ==============================================================================

ALTER TABLE public.stores
DROP COLUMN IF EXISTS latitude,
DROP COLUMN IF EXISTS longitude,
DROP COLUMN IF EXISTS radius_meters;

