-- ==============================================================================
-- 000017_create_customer_and_x2c_tables.up.sql
-- Modules: Customer Follow Up & X2C (Experience to Customer) Logging
-- ==============================================================================

-- 1. Create customers table
CREATE TABLE IF NOT EXISTS public.customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    address TEXT NOT NULL,
    birth_place VARCHAR(100),
    birth_date DATE,
    email VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'follow_up', -- 'prospect', 'follow_up', 'deal', 'regular', 'vip'
    notes TEXT,
    assigned_sales_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    store_id UUID REFERENCES public.stores(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_assigned_sales ON public.customers(assigned_sales_id);
CREATE INDEX IF NOT EXISTS idx_customers_status ON public.customers(status);

-- 2. Create customer_experiences (X2C) table
CREATE TABLE IF NOT EXISTS public.customer_experiences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
    customer_name VARCHAR(255) NOT NULL,
    sales_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    store_id UUID REFERENCES public.stores(id) ON DELETE SET NULL,
    activity_date DATE NOT NULL DEFAULT CURRENT_DATE,
    experience_type VARCHAR(100) NOT NULL DEFAULT 'demo_edukasi', 
    -- 'demo_edukasi', 'konsultasi_personal', 'hospitality_service', 'after_sales', 'problem_solving', 'loyalty_greeting', 'lainnya'
    description TEXT NOT NULL,
    customer_response TEXT,
    satisfaction_level VARCHAR(50) NOT NULL DEFAULT 'sangat_puas', -- 'sangat_puas', 'puas', 'cukup', 'kurang'
    photo_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for X2C
CREATE INDEX IF NOT EXISTS idx_x2c_sales_date ON public.customer_experiences(sales_id, activity_date);
CREATE INDEX IF NOT EXISTS idx_x2c_customer ON public.customer_experiences(customer_id);

-- 3. Seed sample Customers
DO $$
DECLARE
    v_sales_id UUID;
    v_store_id UUID;
    v_cust_1 UUID := gen_random_uuid();
    v_cust_2 UUID := gen_random_uuid();
    v_cust_3 UUID := gen_random_uuid();
BEGIN
    SELECT id INTO v_sales_id FROM public.profiles WHERE role = 'sales' LIMIT 1;
    IF v_sales_id IS NULL THEN
        SELECT id INTO v_sales_id FROM public.profiles LIMIT 1;
    END IF;

    SELECT id INTO v_store_id FROM public.stores LIMIT 1;

    -- Customer 1
    INSERT INTO public.customers (id, name, phone, address, birth_place, birth_date, email, status, notes, assigned_sales_id, store_id)
    VALUES (
        v_cust_1,
        'Hj. Farida Nur Aini',
        '081289123456',
        'Jl. Melati No. 42, RT 03/RW 05, Kebayoran Baru, Jakarta Selatan',
        'Bandung',
        '1985-04-12',
        'farida.aini@gmail.com',
        'vip',
        'Tertarik dengan promo bundle smartphone terbaru dan perpanjangan garansi proteksi layar.',
        v_sales_id,
        v_store_id
    ) ON CONFLICT (id) DO NOTHING;

    -- Customer 2
    INSERT INTO public.customers (id, name, phone, address, birth_place, birth_date, email, status, notes, assigned_sales_id, store_id)
    VALUES (
        v_cust_2,
        'Bambang Sugianto',
        '085714657100',
        'Komplek Griya Asri Blok C2 No. 15, Serpong, Tangerang Selatan',
        'Surabaya',
        '1990-08-23',
        'bambang.sugi@gmail.com',
        'follow_up',
        'Sudah tes produk unit demo. Rencana transaksi akhir pekan ini saat gajian.',
        v_sales_id,
        v_store_id
    ) ON CONFLICT (id) DO NOTHING;

    -- Customer 3
    INSERT INTO public.customers (id, name, phone, address, birth_place, birth_date, email, status, notes, assigned_sales_id, store_id)
    VALUES (
        v_cust_3,
        'Dewi Kartika Sari',
        '087812984512',
        'Jl. Raya Pasar Minggu No. 88A, Jakarta Selatan',
        'Jakarta',
        NULL,
        'dewi.kartika@outlook.com',
        'prospect',
        'Minta dikirimi katalog promo via WhatsApp untuk rekomendasi gadget kantor.',
        v_sales_id,
        v_store_id
    ) ON CONFLICT (id) DO NOTHING;

    -- Seed X2C Experiences
    INSERT INTO public.customer_experiences (customer_id, customer_name, sales_id, store_id, activity_date, experience_type, description, customer_response, satisfaction_level)
    VALUES (
        v_cust_1,
        'Hj. Farida Nur Aini',
        v_sales_id,
        v_store_id,
        CURRENT_DATE,
        'demo_edukasi',
        'Mendampingi sesi hands-on product unboxing, transfer data kontak dan foto dari hp lama ke unit baru dengan aman, serta memberikan welcome drink air mineral dingin.',
        'Customer sangat terkesan dan mengapresiasi bantuan transfer data yang cepat tanpa ada file yang hilang.',
        'sangat_puas'
    ),
    (
        v_cust_2,
        'Bambang Sugianto',
        v_sales_id,
        v_store_id,
        CURRENT_DATE,
        'konsultasi_personal',
        'Memberikan komparasi spesifikasi performa gaming dan daya tahan baterai secara objektif, serta menawarkan kopi saat antri di area customer lounge.',
        'Customer merasa terbantu memahami perbedaan chipset dan menyatakan akan datang kembali bersama pasangannya.',
        'sangat_puas'
    );
END $$;

-- 4. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';

