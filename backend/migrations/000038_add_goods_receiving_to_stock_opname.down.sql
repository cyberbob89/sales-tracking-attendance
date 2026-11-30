-- ==============================================================================
-- 000038_add_goods_receiving_to_stock_opname.down.sql
-- Rollback Penerimaan Barang (DC)
-- ==============================================================================

DROP TRIGGER IF EXISTS trg_sync_store_stock_on_receipt_item ON public.goods_receipt_items;
DROP FUNCTION IF EXISTS public.fn_sync_store_stock_on_receipt_item();

DROP TABLE IF EXISTS public.goods_receipt_items;
DROP TABLE IF EXISTS public.goods_receipts;

ALTER TABLE public.stock_opname_items DROP COLUMN IF EXISTS received_qty;
ALTER TABLE public.store_stocks DROP COLUMN IF EXISTS received_qty;

DELETE FROM public.role_menu_permissions WHERE menu_id = 'stock_opname_receiving';
