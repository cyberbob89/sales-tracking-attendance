-- ==============================================================================
-- 000037_create_stock_opname_tables.down.sql
-- Rollback Stock Opname Module
-- ==============================================================================

DROP TRIGGER IF EXISTS trg_sync_store_stock_on_tx_item ON public.daily_transaction_items;
DROP FUNCTION IF EXISTS public.fn_sync_store_stock_on_tx_item();
DROP FUNCTION IF EXISTS public.upsert_store_initial_stock(UUID, UUID, INT, DATE, UUID, VARCHAR);

DROP TABLE IF EXISTS public.stock_opname_items;
DROP TABLE IF EXISTS public.stock_opnames;
DROP TABLE IF EXISTS public.store_stocks;

DELETE FROM public.role_menu_permissions
WHERE menu_id IN ('stock_opname', 'stock_opname_initial', 'stock_opname_count', 'stock_opname_report');
