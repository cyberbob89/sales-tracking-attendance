-- ==============================================================================
-- 000038_add_goods_receiving_to_stock_opname.up.sql
-- Penerimaan Barang dari DC (Goods Receiving), Integrasi Otomatis ke store_stocks
-- & Stock Opname (Barang Masuk), serta RBAC Sub-menu stock_opname_receiving.
-- ==============================================================================

-- 1. Add received_qty to store_stocks & stock_opname_items
ALTER TABLE public.store_stocks
ADD COLUMN IF NOT EXISTS received_qty INT NOT NULL DEFAULT 0;

ALTER TABLE public.stock_opname_items
ADD COLUMN IF NOT EXISTS received_qty INT NOT NULL DEFAULT 0;

-- 2. Table: goods_receipts (Header Penerimaan Barang dari DC per Toko)
CREATE TABLE IF NOT EXISTS public.goods_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_number VARCHAR(60) UNIQUE NOT NULL,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    receipt_date DATE NOT NULL DEFAULT CURRENT_DATE,
    source_location VARCHAR(255) NOT NULL DEFAULT 'DC (Distribution Center)',
    delivery_note_number VARCHAR(100),
    total_items INT NOT NULL DEFAULT 0,
    total_qty INT NOT NULL DEFAULT 0,
    notes TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_by_name VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 3. Table: goods_receipt_items (Detail Varian Barang Masuk dari DC)
CREATE TABLE IF NOT EXISTS public.goods_receipt_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_id UUID NOT NULL REFERENCES public.goods_receipts(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
    quantity INT NOT NULL CHECK (quantity > 0),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_goods_receipt_items_receipt_variant UNIQUE (receipt_id, variant_id)
);

CREATE INDEX IF NOT EXISTS idx_goods_receipts_store_date ON public.goods_receipts(store_id, receipt_date DESC);
CREATE INDEX IF NOT EXISTS idx_goods_receipt_items_receipt ON public.goods_receipt_items(receipt_id);

-- 4. Trigger Function: Otomatis tambah/kurangi received_qty & current_stock saat penerimaan barang diinput/diubah/dihapus
CREATE OR REPLACE FUNCTION public.fn_sync_store_stock_on_receipt_item()
RETURNS TRIGGER AS $$
DECLARE
    v_store_id UUID;
    v_receipt_date DATE;
    v_created_by UUID;
    v_created_by_name VARCHAR(255);
    v_qty_diff INT;
    v_updated_count INT;
BEGIN
    IF TG_OP = 'INSERT' THEN
        SELECT store_id, receipt_date, created_by, created_by_name
        INTO v_store_id, v_receipt_date, v_created_by, v_created_by_name
        FROM public.goods_receipts
        WHERE id = NEW.receipt_id;

        IF v_store_id IS NOT NULL THEN
            UPDATE public.store_stocks
            SET
                received_qty = received_qty + NEW.quantity,
                current_stock = initial_stock + (received_qty + NEW.quantity) - sold_qty + adjustment_qty,
                updated_at = NOW()
            WHERE store_id = v_store_id
              AND variant_id = NEW.variant_id
              AND v_receipt_date >= initial_stock_date;

            GET DIAGNOSTICS v_updated_count = ROW_COUNT;

            -- Jika toko belum pernah input stok awal untuk varian ini, buat record store_stocks otomatis
            IF v_updated_count = 0 THEN
                INSERT INTO public.store_stocks (
                    store_id, variant_id, initial_stock, initial_stock_date,
                    received_qty, sold_qty, adjustment_qty, current_stock,
                    updated_by, updated_by_name, created_at, updated_at
                ) VALUES (
                    v_store_id, NEW.variant_id, 0, v_receipt_date,
                    NEW.quantity, 0, 0, NEW.quantity,
                    v_created_by, v_created_by_name, NOW(), NOW()
                )
                ON CONFLICT (store_id, variant_id) DO NOTHING;
            END IF;
        END IF;
        RETURN NEW;

    ELSIF TG_OP = 'DELETE' THEN
        SELECT store_id, receipt_date
        INTO v_store_id, v_receipt_date
        FROM public.goods_receipts
        WHERE id = OLD.receipt_id;

        IF v_store_id IS NOT NULL THEN
            UPDATE public.store_stocks
            SET
                received_qty = GREATEST(0, received_qty - OLD.quantity),
                current_stock = initial_stock + GREATEST(0, received_qty - OLD.quantity) - sold_qty + adjustment_qty,
                updated_at = NOW()
            WHERE store_id = v_store_id
              AND variant_id = OLD.variant_id
              AND v_receipt_date >= initial_stock_date;
        END IF;
        RETURN OLD;

    ELSIF TG_OP = 'UPDATE' THEN
        SELECT store_id, receipt_date
        INTO v_store_id, v_receipt_date
        FROM public.goods_receipts
        WHERE id = NEW.receipt_id;

        IF v_store_id IS NOT NULL THEN
            v_qty_diff := NEW.quantity - OLD.quantity;
            IF v_qty_diff <> 0 THEN
                UPDATE public.store_stocks
                SET
                    received_qty = GREATEST(0, received_qty + v_qty_diff),
                    current_stock = initial_stock + GREATEST(0, received_qty + v_qty_diff) - sold_qty + adjustment_qty,
                    updated_at = NOW()
                WHERE store_id = v_store_id
                  AND variant_id = NEW.variant_id
                  AND v_receipt_date >= initial_stock_date;
            END IF;
        END IF;
        RETURN NEW;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_store_stock_on_receipt_item ON public.goods_receipt_items;
CREATE TRIGGER trg_sync_store_stock_on_receipt_item
AFTER INSERT OR UPDATE OR DELETE ON public.goods_receipt_items
FOR EACH ROW
EXECUTE FUNCTION public.fn_sync_store_stock_on_receipt_item();

-- 5. Update Sales Trigger Function so current_stock formula includes received_qty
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
                current_stock = initial_stock + received_qty - (sold_qty + NEW.quantity) + adjustment_qty,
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
                current_stock = initial_stock + received_qty - GREATEST(0, sold_qty - OLD.quantity) + adjustment_qty,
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
                    current_stock = initial_stock + received_qty - GREATEST(0, sold_qty + v_qty_diff) + adjustment_qty,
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

-- 6. Update upsert_store_initial_stock RPC to also recalculate received_qty from goods_receipt_items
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
    v_received_qty INT := 0;
    v_result public.store_stocks;
BEGIN
    SELECT COALESCE(SUM(dti.quantity), 0)::INT
    INTO v_sold_qty
    FROM public.daily_transaction_items dti
    JOIN public.daily_transactions dt ON dt.id = dti.transaction_id
    WHERE dt.store_id = p_store_id
      AND dti.variant_id = p_variant_id
      AND dt.transaction_date >= p_initial_stock_date;

    SELECT COALESCE(SUM(gri.quantity), 0)::INT
    INTO v_received_qty
    FROM public.goods_receipt_items gri
    JOIN public.goods_receipts gr ON gr.id = gri.receipt_id
    WHERE gr.store_id = p_store_id
      AND gri.variant_id = p_variant_id
      AND gr.receipt_date >= p_initial_stock_date;

    INSERT INTO public.store_stocks (
        store_id,
        variant_id,
        initial_stock,
        initial_stock_date,
        received_qty,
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
        v_received_qty,
        v_sold_qty,
        0,
        p_initial_stock + v_received_qty - v_sold_qty,
        p_updated_by,
        p_updated_by_name,
        NOW(),
        NOW()
    )
    ON CONFLICT (store_id, variant_id) DO UPDATE SET
        initial_stock = EXCLUDED.initial_stock,
        initial_stock_date = EXCLUDED.initial_stock_date,
        received_qty = v_received_qty,
        sold_qty = v_sold_qty,
        current_stock = EXCLUDED.initial_stock + v_received_qty - v_sold_qty + public.store_stocks.adjustment_qty,
        updated_by = COALESCE(EXCLUDED.updated_by, public.store_stocks.updated_by),
        updated_by_name = COALESCE(EXCLUDED.updated_by_name, public.store_stocks.updated_by_name),
        updated_at = NOW()
    RETURNING * INTO v_result;

    RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- 7. Seed RBAC Permissions for stock_opname_receiving
INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete)
VALUES
    ('admin', 'stock_opname_receiving', true, true, true, true),
    ('team_leader', 'stock_opname_receiving', true, true, true, false),
    ('sales', 'stock_opname_receiving', true, true, false, false)
ON CONFLICT (role, menu_id) DO UPDATE SET
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete;
