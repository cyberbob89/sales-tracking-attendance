-- ==============================================================================
-- 000040_create_distribution_centers.up.sql
-- Master Table Distribution Centers (Area Kota: Jakarta, Bandung, Surabaya, Medan, dll.)
-- serta penambahan dc_id & courier_name pada dc_shipments.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.distribution_centers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dc_code VARCHAR(50) UNIQUE NOT NULL,
    dc_name VARCHAR(255) NOT NULL,
    city VARCHAR(120) NOT NULL,
    province VARCHAR(120),
    address TEXT,
    phone VARCHAR(50),
    pic_name VARCHAR(255),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

ALTER TABLE public.dc_shipments
ADD COLUMN IF NOT EXISTS dc_id UUID REFERENCES public.distribution_centers(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS courier_name VARCHAR(150);

-- Seed Initial Distribution Centers per Area Kota
INSERT INTO public.distribution_centers (dc_code, dc_name, city, province, address, phone, pic_name, is_active)
VALUES
    ('DC-JKT', 'Distribution Center - Jakarta', 'Jakarta', 'DKI Jakarta', 'Kawasan Industri Pulogadung, Jakarta Timur', '021-5550101', 'Kepala Gudang Jakarta', true),
    ('DC-BDG', 'Distribution Center - Bandung', 'Bandung', 'Jawa Barat', 'Jl. Soekarno Hatta No. 450, Bandung', '022-7560202', 'Kepala Gudang Bandung', true),
    ('DC-SBY', 'Distribution Center - Surabaya', 'Surabaya', 'Jawa Timur', 'Kawasan Industri SIER Rungkut, Surabaya', '031-8430303', 'Kepala Gudang Surabaya', true),
    ('DC-MDN', 'Distribution Center - Medan', 'Medan', 'Sumatera Utara', 'Kawasan Industri Medan (KIM) II, Medan', '061-6850404', 'Kepala Gudang Medan', true)
ON CONFLICT (dc_code) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_dc_city ON public.distribution_centers(city, is_active);
