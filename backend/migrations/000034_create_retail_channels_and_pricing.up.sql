-- ==============================================================================
-- 000034_create_retail_channels_and_pricing.up.sql
-- Accommodate Retail Channels (Watsons, Guardian, etc.), Custom Channel Pricing,
-- Store-level Mall/Location grouping, and Dedicated Team Leader per Store.
-- ==============================================================================

-- 1. Create retail_channels table
CREATE TABLE IF NOT EXISTS public.retail_channels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_code VARCHAR(50) UNIQUE NOT NULL, -- e.g. 'WATSONS', 'GUARDIAN'
    channel_name VARCHAR(150) NOT NULL,       -- e.g. 'Watsons', 'Guardian'
    default_team_leader_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 2. Add channel_id, mall_name, and team_leader_id to stores table
ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS channel_id UUID REFERENCES public.retail_channels(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS mall_name VARCHAR(255),
ADD COLUMN IF NOT EXISTS team_leader_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

-- 3. Create channel_product_prices table (Special price matrix per channel)
CREATE TABLE IF NOT EXISTS public.channel_product_prices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    channel_id UUID NOT NULL REFERENCES public.retail_channels(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
    price NUMERIC(15, 2) NOT NULL CHECK (price >= 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_channel_variant UNIQUE (channel_id, variant_id)
);

-- 4. Create store_product_prices table (Store-specific promotional/override pricing)
CREATE TABLE IF NOT EXISTS public.store_product_prices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
    price NUMERIC(15, 2) NOT NULL CHECK (price >= 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_store_variant UNIQUE (store_id, variant_id)
);

-- 5. Seed initial standard retail channels
INSERT INTO public.retail_channels (channel_code, channel_name, description)
VALUES 
    ('WATSONS', 'Watsons', 'Jaringan retail health & beauty Watsons'),
    ('GUARDIAN', 'Guardian', 'Jaringan retail health & beauty Guardian'),
    ('CENTURY', 'Century', 'Jaringan apotek & health Century'),
    ('SOCIOLLA', 'Sociolla', 'Omnichannel beauty store Sociolla'),
    ('GENERAL_TRADE', 'General Trade / Independent', 'Toko ritel mandiri / pasar tradisional')
ON CONFLICT (channel_code) DO NOTHING;

-- 6. Helper function: Get effective product variant price for a given store
CREATE OR REPLACE FUNCTION public.get_store_variant_prices(p_store_id UUID)
RETURNS TABLE (
    variant_id UUID,
    product_id UUID,
    product_name VARCHAR,
    brand VARCHAR,
    sku VARCHAR,
    variant_name VARCHAR,
    master_price NUMERIC,
    channel_price NUMERIC,
    store_price NUMERIC,
    effective_price NUMERIC,
    price_source VARCHAR
) AS $$
DECLARE
    v_channel_id UUID;
BEGIN
    -- Get channel_id from store
    SELECT s.channel_id INTO v_channel_id
    FROM public.stores s
    WHERE s.id = p_store_id;

    RETURN QUERY
    SELECT 
        pv.id AS variant_id,
        pv.product_id,
        p.name AS product_name,
        COALESCE(p.brand, 'PRODUK')::VARCHAR AS brand,
        pv.sku,
        pv.variant_name,
        pv.price AS master_price,
        cp.price AS channel_price,
        sp.price AS store_price,
        COALESCE(sp.price, cp.price, pv.price) AS effective_price,
        (CASE 
            WHEN sp.price IS NOT NULL THEN 'store_override'
            WHEN cp.price IS NOT NULL THEN 'channel_custom'
            ELSE 'master_default'
        END)::VARCHAR AS price_source
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    LEFT JOIN public.channel_product_prices cp ON cp.variant_id = pv.id AND cp.channel_id = v_channel_id
    LEFT JOIN public.store_product_prices sp ON sp.variant_id = pv.id AND sp.store_id = p_store_id
    WHERE pv.is_active = true AND p.is_active = true
    ORDER BY p.name ASC, pv.variant_name ASC;
END;
$$ LANGUAGE plpgsql STABLE;

