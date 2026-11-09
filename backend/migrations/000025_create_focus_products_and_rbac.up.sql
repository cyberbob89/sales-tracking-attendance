-- ==============================================================================
-- 000025_create_focus_products_and_rbac.up.sql
-- Sub-menu Laporan Omset, Laporan Produk Fokus, Setting Produk Fokus, & Payroll Integration
-- ==============================================================================

-- 1. Table: Focus Product Settings (Setting Produk Fokus Bulanan)
CREATE TABLE IF NOT EXISTS public.focus_product_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    period_month INT NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    period_year INT NOT NULL CHECK (period_year >= 2026),
    program_name VARCHAR(255) NOT NULL,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
    target_qty INT NOT NULL DEFAULT 1 CHECK (target_qty >= 0),
    target_nominal NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (target_nominal >= 0),
    reward_type VARCHAR(50) NOT NULL DEFAULT 'per_unit' CHECK (reward_type IN ('per_unit', 'fixed_bonus')),
    reward_amount NUMERIC(15, 2) NOT NULL DEFAULT 0 CHECK (reward_amount >= 0),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 2. Add focus_product_incentive column to public.payroll_items if not exists
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
          AND table_name = 'payroll_items' 
          AND column_name = 'focus_product_incentive'
    ) THEN
        ALTER TABLE public.payroll_items ADD COLUMN focus_product_incentive NUMERIC(15, 2) NOT NULL DEFAULT 0;
    END IF;
END $$;

-- 3. Strategic Indexes
CREATE INDEX IF NOT EXISTS idx_focus_product_settings_period 
    ON public.focus_product_settings(period_year, period_month, is_active);
CREATE INDEX IF NOT EXISTS idx_focus_product_settings_product 
    ON public.focus_product_settings(product_id);

-- 4. Seed default focus product if products exist
DO $$
DECLARE
    v_prod_id UUID;
    v_var_id UUID;
BEGIN
    SELECT id INTO v_prod_id FROM public.products ORDER BY created_at ASC LIMIT 1;
    IF v_prod_id IS NOT NULL THEN
        SELECT id INTO v_var_id FROM public.product_variants WHERE product_id = v_prod_id LIMIT 1;

        INSERT INTO public.focus_product_settings (
            period_month,
            period_year,
            program_name,
            product_id,
            variant_id,
            target_qty,
            target_nominal,
            reward_type,
            reward_amount,
            start_date,
            end_date,
            description,
            is_active
        ) VALUES (
            11,
            2026,
            'Push Program Flagship Hero Q4',
            v_prod_id,
            v_var_id,
            5,
            5000000,
            'per_unit',
            75000,
            '2026-11-01',
            '2026-11-30',
            'Program insentif khusus produk hero perusahaan. Sales yang mencapai target min 5 unit mendapat insentif Rp 75.000 per unit.',
            true
        ) ON CONFLICT DO NOTHING;
    END IF;
END $$;

-- 5. Seed RBAC Sub-menus for Reports (report_omset, report_focus_products, report_focus_settings)
-- Administrator
INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete)
VALUES 
    ('admin', 'report_omset', true, true, true, true),
    ('admin', 'report_focus_products', true, true, true, true),
    ('admin', 'report_focus_settings', true, true, true, true)
ON CONFLICT (role, menu_id) DO UPDATE SET 
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete;

-- Team Leader
INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete)
VALUES 
    ('team_leader', 'report_omset', true, true, true, false),
    ('team_leader', 'report_focus_products', true, false, false, false),
    ('team_leader', 'report_focus_settings', false, false, false, false)
ON CONFLICT (role, menu_id) DO UPDATE SET 
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete;

-- Sales Staf
INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete)
VALUES 
    ('sales', 'report_omset', false, false, false, false),
    ('sales', 'report_focus_products', true, false, false, false),
    ('sales', 'report_focus_settings', false, false, false, false)
ON CONFLICT (role, menu_id) DO UPDATE SET 
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete;

-- Ensure reports parent menu has can_view: true for admin, team_leader, and sales (since sales can view focus products)
UPDATE public.role_menu_permissions 
SET can_view = true 
WHERE menu_id = 'reports' AND role IN ('admin', 'team_leader', 'sales');

