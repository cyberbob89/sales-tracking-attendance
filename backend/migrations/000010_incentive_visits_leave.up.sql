-- ==============================================================================
-- 000010_incentive_visits_leave.up.sql
-- Modules: Incentives Scheme & Calculation, Store Visit Plans (PJP), Leave Requests
-- ==============================================================================

-- 1. Incentive Schemes Table
CREATE TABLE IF NOT EXISTS incentive_schemes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tier_name VARCHAR(100) NOT NULL,
    min_achievement_pct NUMERIC(6, 2) NOT NULL,
    max_achievement_pct NUMERIC(6, 2),
    reward_amount NUMERIC(15, 2) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Seed default tiers
INSERT INTO incentive_schemes (tier_name, min_achievement_pct, max_achievement_pct, reward_amount, description) VALUES
    ('Bronze Tier (80% - 99%)', 80.00, 99.99, 500000.00, 'Bonus apresiasi pencapaian minimal 80% dari target omset'),
    ('Silver Tier (100% - 119%)', 100.00, 119.99, 1500000.00, 'Bonus reguler pencapaian target 100% omset bulanan'),
    ('Gold Tier (120% - 139%)', 120.00, 139.99, 2500000.00, 'Bonus akselerasi pencapaian over-target 120% omset'),
    ('Platinum Star (>= 140%)', 140.00, NULL, 4000000.00, 'Bonus penghargaan tertinggi champion sales over-target >= 140%');

-- 2. Store Visit Plans (PJP / Beat Route) Table
CREATE TABLE IF NOT EXISTS store_visit_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    plan_date DATE NOT NULL,
    purpose VARCHAR(100) NOT NULL DEFAULT 'Roving & Audit Store',
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled',
    check_in_time TIMESTAMP WITH TIME ZONE NULL,
    latitude NUMERIC(10, 8) NULL,
    longitude NUMERIC(11, 8) NULL,
    visit_notes TEXT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Seed sample visit plans
INSERT INTO store_visit_plans (user_id, store_id, plan_date, purpose, status, check_in_time, visit_notes)
SELECT 
    p.id,
    s.id,
    CURRENT_DATE,
    'Audit Display & Cek Stok Toko',
    'completed',
    NOW() - INTERVAL '2 hours',
    'Display rapih, stok produk Nexus 10 mencukupi, banner promo aktif terpasang.'
FROM profiles p, stores s
WHERE p.role = 'sales' AND s.store_code = 'STR-JKT-099'
LIMIT 1;

INSERT INTO store_visit_plans (user_id, store_id, plan_date, purpose, status)
SELECT 
    p.id,
    s.id,
    CURRENT_DATE,
    'Supervisi & Sales Push Weekend',
    'scheduled'
FROM profiles p, stores s
WHERE p.role = 'sales' AND s.store_code = 'STR-JKT-098'
LIMIT 1;

-- 3. Leave & Permission Requests Table
CREATE TABLE IF NOT EXISTS leave_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    leave_type VARCHAR(50) NOT NULL DEFAULT 'cuti_tahunan',
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_days INT NOT NULL DEFAULT 1,
    reason TEXT NOT NULL,
    attachment_url TEXT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    approved_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    approved_at TIMESTAMP WITH TIME ZONE NULL,
    rejection_reason TEXT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Seed sample leave requests
INSERT INTO leave_requests (user_id, leave_type, start_date, end_date, total_days, reason, status)
SELECT 
    p.id,
    'izin_sakit',
    CURRENT_DATE - INTERVAL '1 day',
    CURRENT_DATE,
    2,
    'Demam dan flu berat, telah melampirkan surat istirahat dokter klinik.',
    'approved'
FROM profiles p
WHERE p.role = 'sales'
LIMIT 1;

INSERT INTO leave_requests (user_id, leave_type, start_date, end_date, total_days, reason, status)
SELECT 
    p.id,
    'cuti_tahunan',
    CURRENT_DATE + INTERVAL '5 days',
    CURRENT_DATE + INTERVAL '7 days',
    3,
    'Cuti tahunan keperluan keluarga di luar kota.',
    'pending'
FROM profiles p
WHERE p.role = 'sales'
OFFSET 1 LIMIT 1;

-- Grant permissions for Supabase client
GRANT ALL ON TABLE incentive_schemes TO anon, authenticated, postgres, service_role;
GRANT ALL ON TABLE store_visit_plans TO anon, authenticated, postgres, service_role;
GRANT ALL ON TABLE leave_requests TO anon, authenticated, postgres, service_role;

