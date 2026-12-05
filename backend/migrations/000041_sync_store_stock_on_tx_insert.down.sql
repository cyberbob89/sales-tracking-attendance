-- Revert fn_sync_store_stock_on_tx_item to update-only behavior (without auto-inserting missing store_stocks)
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
