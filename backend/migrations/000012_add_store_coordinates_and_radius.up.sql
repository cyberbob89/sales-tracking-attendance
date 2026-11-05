-- ==============================================================================
-- 000012_add_store_coordinates_and_radius.up.sql
-- Add latitude, longitude, and radius_meters to stores for attendance geofencing
-- ==============================================================================

ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS latitude NUMERIC(10, 8) NULL,
ADD COLUMN IF NOT EXISTS longitude NUMERIC(11, 8) NULL,
ADD COLUMN IF NOT EXISTS radius_meters INT NOT NULL DEFAULT 100;

-- Update initial seed stores with sample coordinates and radius in meters
UPDATE public.stores
SET latitude = -6.19312500, longitude = 106.82171200, radius_meters = 100
WHERE store_code = 'STR-JKT-01' AND (latitude IS NULL OR radius_meters IS NULL);

UPDATE public.stores
SET latitude = -6.26574100, longitude = 106.78345200, radius_meters = 150
WHERE store_code = 'STR-JKT-02' AND (latitude IS NULL OR radius_meters IS NULL);

UPDATE public.stores
SET latitude = -6.89063200, longitude = 107.59604100, radius_meters = 100
WHERE store_code = 'STR-BDG-01' AND (latitude IS NULL OR radius_meters IS NULL);

