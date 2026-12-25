-- Add 'dc' and 'driver' to user_role ENUM and seed default RBAC permissions

ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'dc';
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'driver';

INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete, created_at, updated_at)
VALUES
    -- DC role: Absen, DC, dan menu umum pendukung (Dashboard, Cuti/Izin, Klaim Benefit, Penerimaan Barang)
    ('dc', 'login_web', true, true, true, true, NOW(), NOW()),
    ('dc', 'login_mobile', true, true, true, true, NOW(), NOW()),
    ('dc', 'dashboard', true, false, false, false, NOW(), NOW()),
    ('dc', 'attendance', true, true, false, false, NOW(), NOW()),
    ('dc', 'dc_management', true, true, true, false, NOW(), NOW()),
    ('dc', 'leave', true, true, false, false, NOW(), NOW()),
    ('dc', 'benefits', true, true, false, false, NOW(), NOW()),
    ('dc', 'benefit_claims', true, true, false, false, NOW(), NOW()),
    ('dc', 'stock_opname', true, true, true, false, NOW(), NOW()),
    ('dc', 'stock_opname_receiving', true, true, true, false, NOW(), NOW()),

    -- Driver role: Pengiriman barang DC, Absen, Kunjungan/Rute Toko, dan menu umum pendukung
    ('driver', 'login_web', true, true, true, true, NOW(), NOW()),
    ('driver', 'login_mobile', true, true, true, true, NOW(), NOW()),
    ('driver', 'dashboard', true, false, false, false, NOW(), NOW()),
    ('driver', 'attendance', true, true, false, false, NOW(), NOW()),
    ('driver', 'dc_management', true, false, true, false, NOW(), NOW()),
    ('driver', 'visits', true, true, false, false, NOW(), NOW()),
    ('driver', 'stores', true, false, false, false, NOW(), NOW()),
    ('driver', 'leave', true, true, false, false, NOW(), NOW()),
    ('driver', 'benefits', true, true, false, false, NOW(), NOW()),
    ('driver', 'benefit_claims', true, true, false, false, NOW(), NOW())
ON CONFLICT (role, menu_id) DO NOTHING;
