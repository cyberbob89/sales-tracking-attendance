-- ==============================================================================
-- 000040_create_distribution_centers.down.sql
-- ==============================================================================

ALTER TABLE public.dc_shipments
DROP COLUMN IF EXISTS courier_name,
DROP COLUMN IF EXISTS dc_id;

DROP TABLE IF EXISTS public.distribution_centers;
