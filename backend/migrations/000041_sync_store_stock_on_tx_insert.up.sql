-- Ensure sales transactions create a store_stocks row even if the store has no initial stock or goods receipt yet

CREATE OR REPLACE FUNCTION public.fn_sync_store_stock_on_tx_item()
RETURNS TRIGGER AS $$
DECLARE
    v_store_id UUID;
    v_tx_date DATE;
    v_user_id UUID;
    v_qty_diff INT;
    v_updated_count INT;
BEGIN
    IF TG_OP = 'INSERT' THEN
        SELECT store_id, transaction_date, user_id
        INTO v_store_id, v_tx_date, v_user_id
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

            GET DIAGNOSTICS v_updated_count = ROW_COUNT;

            IF v_updated_count = 0 THEN
                INSERT INTO public.store_stocks (
                    store_id, variant_id, initial_stock, initial_stock_date,
                    received_qty, sold_qty, adjustment_qty, current_stock,
                    updated_by, created_at, updated_at
                ) VALUES (
                    v_store_id, NEW.variant_id, 0, v_tx_date,
                    0, NEW.quantity, 0, -NEW.quantity,
                    v_user_id, NOW(), NOW()
                )
                ON CONFLICT (store_id, variant_id) DO NOTHING;
            END IF;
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

-- Backfill store_stocks for any existing sales where no store_stocks row existed yet
INSERT INTO public.store_stocks (
    store_id, variant_id, initial_stock, initial_stock_date,
    received_qty, sold_qty, adjustment_qty, current_stock,
    created_at, updated_at
)
SELECT
    dt.store_id,
    dti.variant_id,
    0 AS initial_stock,
    MIN(dt.transaction_date) AS initial_stock_date,
    0 AS received_qty,
    SUM(dti.quantity) AS sold_qty,
    0 AS adjustment_qty,
    -SUM(dti.quantity) AS current_stock,
    NOW(),
    NOW()
FROM public.daily_transaction_items dti
JOIN public.daily_transactions dt ON dt.id = dti.transaction_id
WHERE dt.store_id IS NOT NULL
  AND dti.variant_id IS NOT NULL
GROUP BY dt.store_id, dti.variant_id
ON CONFLICT (store_id, variant_id) DO NOTHING;
