-- ==============================================================================
-- 000025_create_focus_products_and_rbac.down.sql
-- Rollback Focus Product Settings and Sub-menus
-- ==============================================================================

DELETE FROM public.role_menu_permissions 
WHERE menu_id IN ('report_omset', 'report_focus_products', 'report_focus_settings');

DROP TABLE IF EXISTS public.focus_product_settings CASCADE;

DO $$ 
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
          AND table_name = 'payroll_items' 
          AND column_name = 'focus_product_incentive'
    ) THEN
        ALTER TABLE public.payroll_items DROP COLUMN focus_product_incentive;
    END IF;
END $$;

