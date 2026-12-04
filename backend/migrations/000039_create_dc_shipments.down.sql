-- ==============================================================================
-- 000039_create_dc_shipments.down.sql
-- Rollback Distribution Center (DC) Shipments
-- ==============================================================================

DROP FUNCTION IF EXISTS public.approve_dc_shipment(UUID, UUID, VARCHAR, JSONB, TEXT);
DROP TABLE IF EXISTS public.dc_shipment_items;
DROP TABLE IF EXISTS public.dc_shipments;
DELETE FROM public.role_menu_permissions WHERE menu_id = 'dc_management';
