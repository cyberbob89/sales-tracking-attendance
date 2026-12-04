-- ==============================================================================
-- 000039_create_dc_shipments.up.sql
-- Distribution Center (DC) Shipments, Surat Jalan Barcode, Branch Approval,
-- and Automatic Integration to goods_receipts & store_stocks.
-- ==============================================================================

-- 1. Table: dc_shipments (Header Pengiriman & Surat Jalan dari DC)
CREATE TABLE IF NOT EXISTS public.dc_shipments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shipment_number VARCHAR(60) UNIQUE NOT NULL,
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    shipment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    source_location VARCHAR(255) NOT NULL DEFAULT 'DC (Distribution Center)',
    driver_name VARCHAR(255),
    vehicle_number VARCHAR(50),
    status VARCHAR(30) NOT NULL DEFAULT 'in_transit' CHECK (status IN ('draft', 'in_transit', 'approved', 'rejected')),
    total_items INT NOT NULL DEFAULT 0,
    total_qty INT NOT NULL DEFAULT 0,
    total_received_qty INT NOT NULL DEFAULT 0,
    notes TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_by_name VARCHAR(255),
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_by_name VARCHAR(255),
    approved_at TIMESTAMP WITH TIME ZONE NULL,
    goods_receipt_id UUID REFERENCES public.goods_receipts(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 2. Table: dc_shipment_items (Detail Barang yang Dikirim dari DC)
CREATE TABLE IF NOT EXISTS public.dc_shipment_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shipment_id UUID NOT NULL REFERENCES public.dc_shipments(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
    qty_sent INT NOT NULL CHECK (qty_sent > 0),
    qty_received INT NOT NULL DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_dc_shipment_items_shipment_variant UNIQUE (shipment_id, variant_id)
);

CREATE INDEX IF NOT EXISTS idx_dc_shipments_store_status ON public.dc_shipments(store_id, status);
CREATE INDEX IF NOT EXISTS idx_dc_shipments_number ON public.dc_shipments(shipment_number);
CREATE INDEX IF NOT EXISTS idx_dc_shipment_items_shipment ON public.dc_shipment_items(shipment_id);

-- 3. RPC Function: approve_dc_shipment
-- Dipanggil saat Sales / Cabang Penempatan meng-approve kiriman barang dari DC.
-- Otomatis membuat goods_receipts + goods_receipt_items sehingga trigger
-- trg_sync_store_stock_on_receipt_item langsung menambah stok toko di store_stocks.
CREATE OR REPLACE FUNCTION public.approve_dc_shipment(
    p_shipment_id UUID,
    p_approved_by UUID DEFAULT NULL,
    p_approved_by_name VARCHAR DEFAULT 'Sales Cabang',
    p_received_items JSONB DEFAULT NULL,
    p_notes TEXT DEFAULT NULL
)
RETURNS public.dc_shipments AS $$
DECLARE
    v_shipment public.dc_shipments;
    v_receipt_id UUID;
    v_receipt_number VARCHAR(60);
    v_store_code VARCHAR(50);
    v_item RECORD;
    v_qty_rec INT;
    v_total_rec INT := 0;
    v_total_items INT := 0;
BEGIN
    SELECT * INTO v_shipment
    FROM public.dc_shipments
    WHERE id = p_shipment_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Surat Jalan DC tidak ditemukan';
    END IF;

    IF v_shipment.status = 'approved' THEN
        RAISE EXCEPTION 'Surat Jalan % sudah pernah di-approve sebelumnya', v_shipment.shipment_number;
    END IF;

    SELECT COALESCE(store_code, 'STR') INTO v_store_code
    FROM public.stores
    WHERE id = v_shipment.store_id;

    v_receipt_number := 'GR-' || regexp_replace(v_store_code, '[^A-Za-z0-9]', '', 'g') || '-' ||
                        to_char(CURRENT_DATE, 'YYYYMMDD') || '-' ||
                        lpad((floor(random() * 900) + 100)::text, 3, '0');

    -- Create goods_receipts header
    INSERT INTO public.goods_receipts (
        receipt_number,
        store_id,
        receipt_date,
        source_location,
        delivery_note_number,
        total_items,
        total_qty,
        notes,
        created_by,
        created_by_name
    ) VALUES (
        v_receipt_number,
        v_shipment.store_id,
        CURRENT_DATE,
        v_shipment.source_location,
        v_shipment.shipment_number,
        0,
        0,
        COALESCE(p_notes, 'Penerimaan otomatis dari Surat Jalan DC ' || v_shipment.shipment_number),
        p_approved_by,
        p_approved_by_name
    )
    RETURNING id INTO v_receipt_id;

    -- Loop shipment items, apply received quantities, and insert into goods_receipt_items
    FOR v_item IN
        SELECT * FROM public.dc_shipment_items WHERE shipment_id = p_shipment_id
    LOOP
        v_qty_rec := v_item.qty_sent;

        IF p_received_items IS NOT NULL AND (p_received_items ? v_item.variant_id::text) THEN
            v_qty_rec := GREATEST(0, COALESCE((p_received_items ->> v_item.variant_id::text)::INT, v_item.qty_sent));
        END IF;

        UPDATE public.dc_shipment_items
        SET qty_received = v_qty_rec
        WHERE id = v_item.id;

        IF v_qty_rec > 0 THEN
            INSERT INTO public.goods_receipt_items (
                receipt_id,
                variant_id,
                quantity,
                notes
            ) VALUES (
                v_receipt_id,
                v_item.variant_id,
                v_qty_rec,
                COALESCE(v_item.notes, 'Dari Surat Jalan ' || v_shipment.shipment_number)
            );
            v_total_items := v_total_items + 1;
            v_total_rec := v_total_rec + v_qty_rec;
        END IF;
    END LOOP;

    UPDATE public.goods_receipts
    SET total_items = v_total_items,
        total_qty = v_total_rec,
        updated_at = NOW()
    WHERE id = v_receipt_id;

    UPDATE public.dc_shipments
    SET status = 'approved',
        total_received_qty = v_total_rec,
        approved_by = p_approved_by,
        approved_by_name = p_approved_by_name,
        approved_at = NOW(),
        goods_receipt_id = v_receipt_id,
        notes = COALESCE(p_notes, notes),
        updated_at = NOW()
    WHERE id = p_shipment_id
    RETURNING * INTO v_shipment;

    RETURN v_shipment;
END;
$$ LANGUAGE plpgsql;

-- 4. Seed RBAC Permissions for Distribution Center (dc_management)
INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete)
VALUES
    ('admin', 'dc_management', true, true, true, true),
    ('team_leader', 'dc_management', true, true, true, false),
    ('sales', 'dc_management', true, false, false, false)
ON CONFLICT (role, menu_id) DO UPDATE SET
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete;
