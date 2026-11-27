-- ==============================================================================
-- 000037_create_stock_opname_tables.up.sql
-- Stock Opname Module: Store Initial Stock, Real-time Sales Stock Deduction Trigger,
-- Physical Count Opname Sessions, Variance (+/-) Calculation, & RBAC Permissions.
-- ==============================================================================

-- 1. Table: store_stocks (Stok Awal & Stok Berjalan per Toko dan Varian Produk)
CREATE TABLE IF NOT EXISTS public.store_stocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
    initial_stock INT NOT NULL DEFAULT 0,
    initial_stock_date DATE NOT NULL DEFAULT CURRENT_DATE,
    sold_qty INT NOT NULL DEFAULT 0,
    adjustment_qty INT NOT NULL DEFAULT 0,
    current_stock INT NOT NULL DEFAULT 0,
    last_opname_at TIMESTAMP WITH TIME ZONE NULL,
    updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    updated_by_name VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_store_stocks_store_variant UNIQUE (store_id, variant_id)
);

-- 2. Table: stock_opnames (Header Berita Acara Stock Opname per Toko)
CREATE TABLE IF NOT EXISTS public.stock_opnames (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    opname_number VARCHAR(60) UNIQUE NOT NULL,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    opname_date DATE NOT NULL DEFAULT CURRENT_DATE,
    period_month INT NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    period_year INT NOT NULL CHECK (period_year >= 2020),
    status VARCHAR(30) NOT NULL DEFAULT 'completed' CHECK (status IN ('draft', 'completed')),
    total_items INT NOT NULL DEFAULT 0,
    matched_items INT NOT NULL DEFAULT 0,
    plus_items INT NOT NULL DEFAULT 0,
    minus_items INT NOT NULL DEFAULT 0,
    total_system_qty INT NOT NULL DEFAULT 0,
    total_physical_qty INT NOT NULL DEFAULT 0,
    total_variance_qty INT NOT NULL DEFAULT 0,
    total_variance_value NUMERIC(18, 2) NOT NULL DEFAULT 0,
    sync_adjustment BOOLEAN NOT NULL DEFAULT false,
    notes TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_by_name VARCHAR(255),
    finalized_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 3. Table: stock_opname_items (Detail Hitungan Fisik vs Stok Sistem per Varian)
CREATE TABLE IF NOT EXISTS public.stock_opname_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    opname_id UUID NOT NULL REFERENCES public.stock_opnames(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
    initial_stock INT NOT NULL DEFAULT 0,
    sold_qty INT NOT NULL DEFAULT 0,
    system_stock INT NOT NULL DEFAULT 0,
    physical_stock INT NOT NULL DEFAULT 0,
    variance_qty INT NOT NULL DEFAULT 0,
    unit_price NUMERIC(15, 2) NOT NULL DEFAULT 0,
    variance_value NUMERIC(18, 2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'match' CHECK (status IN ('match', 'plus', 'minus')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_stock_opname_items_opname_variant UNIQUE (opname_id, variant_id)
);

-- 4. Indexes for performance
CREATE INDEX IF NOT EXISTS idx_store_stocks_store ON public.store_stocks(store_id);
CREATE INDEX IF NOT EXISTS idx_store_stocks_variant ON public.store_stocks(variant_id);
CREATE INDEX IF NOT EXISTS idx_stock_opnames_store_date ON public.stock_opnames(store_id, opname_date DESC);
CREATE INDEX IF NOT EXISTS idx_stock_opnames_period ON public.stock_opnames(period_year, period_month);
CREATE INDEX IF NOT EXISTS idx_stock_opname_items_opname ON public.stock_opname_items(opname_id);

-- 5. Trigger Function: Otomatis kurangi/kembalikan stok toko saat penjualan diinput/diubah/dihapus di Laporan Konsolidasi atau Mobile
CREATE OR REPLACE FUNCTION public.fn_sync_store_stock_on_tx_item()
RETURNS TRIGGER AS $$
DECLARE
    v_store_id UUID;
    v_tx_date DATE;
    v_qty_diff INT;
BEGIN
    IF TG_OP = 'INSERT' THEN
        SELECT store_id, transaction_date INTO v_store_id, v_tx_date
        FROM public.daily_transactions
        WHERE id = NEW.transaction_id;

        IF v_store_id IS NOT NULL THEN
            UPDATE public.store_stocks
            SET
                sold_qty = sold_qty + NEW.quantity,
                current_stock = initial_stock - (sold_qty + NEW.quantity) + adjustment_qty,
                updated_at = NOW()
            WHERE store_id = v_store_id
              AND variant_id = NEW.variant_id
              AND v_tx_date >= initial_stock_date;
        END IF;
        RETURN NEW;

    ELSIF TG_OP = 'DELETE' THEN
        SELECT store_id, transaction_date INTO v_store_id, v_tx_date
        FROM public.daily_transactions
        WHERE id = OLD.transaction_id;

        IF v_store_id IS NOT NULL THEN
            UPDATE public.store_stocks
            SET
                sold_qty = GREATEST(0, sold_qty - OLD.quantity),
                current_stock = initial_stock - GREATEST(0, sold_qty - OLD.quantity) + adjustment_qty,
                updated_at = NOW()
            WHERE store_id = v_store_id
              AND variant_id = OLD.variant_id
              AND v_tx_date >= initial_stock_date;
        END IF;
        RETURN OLD;

    ELSIF TG_OP = 'UPDATE' THEN
        SELECT store_id, transaction_date INTO v_store_id, v_tx_date
        FROM public.daily_transactions
        WHERE id = NEW.transaction_id;

        IF v_store_id IS NOT NULL THEN
            v_qty_diff := NEW.quantity - OLD.quantity;
            IF v_qty_diff <> 0 THEN
                UPDATE public.store_stocks
                SET
                    sold_qty = GREATEST(0, sold_qty + v_qty_diff),
                    current_stock = initial_stock - GREATEST(0, sold_qty + v_qty_diff) + adjustment_qty,
                    updated_at = NOW()
                WHERE store_id = v_store_id
                  AND variant_id = NEW.variant_id
                  AND v_tx_date >= initial_stock_date;
            END IF;
        END IF;
        RETURN NEW;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_store_stock_on_tx_item ON public.daily_transaction_items;
CREATE TRIGGER trg_sync_store_stock_on_tx_item
AFTER INSERT OR UPDATE OR DELETE ON public.daily_transaction_items
FOR EACH ROW
EXECUTE FUNCTION public.fn_sync_store_stock_on_tx_item();

-- 6. RPC Helper: Upsert Stok Awal Toko & Hitung Ulang Penjualan sejak initial_stock_date
CREATE OR REPLACE FUNCTION public.upsert_store_initial_stock(
    p_store_id UUID,
    p_variant_id UUID,
    p_initial_stock INT,
    p_initial_stock_date DATE DEFAULT CURRENT_DATE,
    p_updated_by UUID DEFAULT NULL,
    p_updated_by_name VARCHAR DEFAULT NULL
)
RETURNS public.store_stocks AS $$
DECLARE
    v_sold_qty INT := 0;
    v_result public.store_stocks;
BEGIN
    SELECT COALESCE(SUM(dti.quantity), 0)::INT
    INTO v_sold_qty
    FROM public.daily_transaction_items dti
    JOIN public.daily_transactions dt ON dt.id = dti.transaction_id
    WHERE dt.store_id = p_store_id
      AND dti.variant_id = p_variant_id
      AND dt.transaction_date >= p_initial_stock_date;

    INSERT INTO public.store_stocks (
        store_id,
        variant_id,
        initial_stock,
        initial_stock_date,
        sold_qty,
        adjustment_qty,
        current_stock,
        updated_by,
        updated_by_name,
        created_at,
        updated_at
    ) VALUES (
        p_store_id,
        p_variant_id,
        p_initial_stock,
        p_initial_stock_date,
        v_sold_qty,
        0,
        p_initial_stock - v_sold_qty,
        p_updated_by,
        p_updated_by_name,
        NOW(),
        NOW()
    )
    ON CONFLICT (store_id, variant_id) DO UPDATE SET
        initial_stock = EXCLUDED.initial_stock,
        initial_stock_date = EXCLUDED.initial_stock_date,
        sold_qty = v_sold_qty,
        current_stock = EXCLUDED.initial_stock - v_sold_qty + public.store_stocks.adjustment_qty,
        updated_by = COALESCE(EXCLUDED.updated_by, public.store_stocks.updated_by),
        updated_by_name = COALESCE(EXCLUDED.updated_by_name, public.store_stocks.updated_by_name),
        updated_at = NOW()
    RETURNING * INTO v_result;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- 7. Seed RBAC Permissions for Stock Opname Menu & Sub-menus
INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete)
VALUES
    -- Admin: Full Access
    ('admin', 'stock_opname', true, true, true, true),
    ('admin', 'stock_opname_initial', true, true, true, true),
    ('admin', 'stock_opname_count', true, true, true, true),
    ('admin', 'stock_opname_report', true, true, true, true),
    -- Team Leader: View, Create, Edit
    ('team_leader', 'stock_opname', true, true, true, false),
    ('team_leader', 'stock_opname_initial', true, true, true, false),
    ('team_leader', 'stock_opname_count', true, true, true, false),
    ('team_leader', 'stock_opname_report', true, true, false, false),
    -- Sales: View & Input Opname Count
    ('sales', 'stock_opname', true, true, false, false),
    ('sales', 'stock_opname_initial', true, false, false, false),
    ('sales', 'stock_opname_count', true, true, false, false),
    ('sales', 'stock_opname_report', true, false, false, false)
ON CONFLICT (role, menu_id) DO UPDATE SET
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete;
