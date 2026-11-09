-- ==============================================================================
-- 000024_create_payroll_module.up.sql
-- 1. Add basic_salary to public.profiles
-- 2. Create tables for Payroll Overtime, BPJS, PPh 21 Settings, and Payroll Runs/Items
-- 3. Seed initial settings and RBAC permissions for Payroll
-- ==============================================================================

-- 1. Add basic_salary to profiles
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS basic_salary NUMERIC(15, 2) DEFAULT 0;

-- 2. Overtime Settings Table
CREATE TABLE IF NOT EXISTS public.payroll_overtime_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(100) NOT NULL,
    rate_type VARCHAR(50) DEFAULT 'fixed_per_hour',
    rate_per_hour NUMERIC(15, 2) NOT NULL DEFAULT 25000,
    applicable_role VARCHAR(50) DEFAULT 'all',
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Seed default Overtime Settings
INSERT INTO public.payroll_overtime_settings (title, rate_type, rate_per_hour, applicable_role, description, is_active)
VALUES
    ('Lembur Hari Kerja (Weekday)', 'fixed_per_hour', 25000, 'all', 'Upah lembur per jam di hari kerja normal setelah jam operasional', true),
    ('Lembur Akhir Pekan (Weekend)', 'fixed_per_hour', 35000, 'all', 'Upah lembur per jam pada hari Sabtu dan Minggu atau shift tambahan', true),
    ('Lembur Hari Libur Nasional', 'fixed_per_hour', 50000, 'all', 'Upah lembur per jam pada tanggal merah dan hari libur resmi nasional', true)
ON CONFLICT DO NOTHING;

-- 3. BPJS Settings Table
CREATE TABLE IF NOT EXISTS public.payroll_bpjs_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    setting_name VARCHAR(100) NOT NULL,
    bpjs_tk_jht_employee_pct NUMERIC(5, 2) DEFAULT 2.00,
    bpjs_tk_jht_company_pct NUMERIC(5, 2) DEFAULT 3.70,
    bpjs_tk_jp_employee_pct NUMERIC(5, 2) DEFAULT 1.00,
    bpjs_tk_jp_company_pct NUMERIC(5, 2) DEFAULT 2.00,
    bpjs_tk_jkk_company_pct NUMERIC(5, 2) DEFAULT 0.24,
    bpjs_tk_jkm_company_pct NUMERIC(5, 2) DEFAULT 0.30,
    bpjs_kes_employee_pct NUMERIC(5, 2) DEFAULT 1.00,
    bpjs_kes_company_pct NUMERIC(5, 2) DEFAULT 4.00,
    max_salary_bpjs_kes NUMERIC(15, 2) DEFAULT 12000000,
    max_salary_bpjs_tk_jp NUMERIC(15, 2) DEFAULT 10042300,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Seed default BPJS Setting
INSERT INTO public.payroll_bpjs_settings (
    setting_name,
    bpjs_tk_jht_employee_pct, bpjs_tk_jht_company_pct,
    bpjs_tk_jp_employee_pct, bpjs_tk_jp_company_pct,
    bpjs_tk_jkk_company_pct, bpjs_tk_jkm_company_pct,
    bpjs_kes_employee_pct, bpjs_kes_company_pct,
    max_salary_bpjs_kes, max_salary_bpjs_tk_jp,
    is_active
)
VALUES (
    'Konfigurasi Standar BPJS Nasional (PP 44/2015 & Perpres 64/2020)',
    2.00, 3.70,
    1.00, 2.00,
    0.24, 0.30,
    1.00, 4.00,
    12000000, 10042300,
    true
)
ON CONFLICT DO NOTHING;

-- 4. PPh 21 Settings Table (TER / Bracket)
CREATE TABLE IF NOT EXISTS public.payroll_pph21_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tier_name VARCHAR(100) NOT NULL,
    ter_category VARCHAR(10) NOT NULL DEFAULT 'TER A',
    ptkp_category VARCHAR(20) DEFAULT 'TK/0',
    min_gross_income NUMERIC(15, 2) NOT NULL DEFAULT 0,
    max_gross_income NUMERIC(15, 2),
    pph21_rate_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
    description TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Seed default PPh 21 Brackets (Tarif Efektif Rata-Rata Bulanan TER Kategori A PP 58/2023)
INSERT INTO public.payroll_pph21_settings (tier_name, ter_category, ptkp_category, min_gross_income, max_gross_income, pph21_rate_pct, description, is_active)
VALUES
    ('Bracket 1 (Penghasilan s/d 5,4 Juta)', 'TER A', 'TK/0, TK/1, K/0', 0, 5400000, 0.00, 'Bebas PPh 21 (Tarif 0%)', true),
    ('Bracket 2 (Penghasilan > 5,4 Juta s/d 5,65 Juta)', 'TER A', 'TK/0, TK/1, K/0', 5400001, 5650000, 0.25, 'Tarif Efektif 0.25%', true),
    ('Bracket 3 (Penghasilan > 5,65 Juta s/d 5,95 Juta)', 'TER A', 'TK/0, TK/1, K/0', 5650001, 5950000, 0.50, 'Tarif Efektif 0.50%', true),
    ('Bracket 4 (Penghasilan > 5,95 Juta s/d 6,3 Juta)', 'TER A', 'TK/0, TK/1, K/0', 5950001, 6300000, 0.75, 'Tarif Efektif 0.75%', true),
    ('Bracket 5 (Penghasilan > 6,3 Juta s/d 6,75 Juta)', 'TER A', 'TK/0, TK/1, K/0', 6300001, 6750000, 1.00, 'Tarif Efektif 1.00%', true),
    ('Bracket 6 (Penghasilan > 6,75 Juta s/d 7,5 Juta)', 'TER A', 'TK/0, TK/1, K/0', 6750001, 7500000, 1.25, 'Tarif Efektif 1.25%', true),
    ('Bracket 7 (Penghasilan > 7,5 Juta s/d 8,55 Juta)', 'TER A', 'TK/0, TK/1, K/0', 7500001, 8550000, 1.50, 'Tarif Efektif 1.50%', true),
    ('Bracket 8 (Penghasilan > 8,55 Juta s/d 9,65 Juta)', 'TER A', 'TK/0, TK/1, K/0', 8550001, 9650000, 1.75, 'Tarif Efektif 1.75%', true),
    ('Bracket 9 (Penghasilan > 9,65 Juta s/d 10,05 Juta)', 'TER A', 'TK/0, TK/1, K/0', 9650001, 10050000, 2.00, 'Tarif Efektif 2.00%', true),
    ('Bracket 10 (Penghasilan > 10,05 Juta s/d 12,5 Juta)', 'TER A', 'TK/0, TK/1, K/0', 10050001, 12500000, 3.00, 'Tarif Efektif 3.00%', true),
    ('Bracket 11 (Penghasilan > 12,5 Juta)', 'TER A', 'TK/0, TK/1, K/0', 12500001, NULL, 5.00, 'Tarif Efektif 5.00%', true)
ON CONFLICT DO NOTHING;

-- 5. Payroll Runs (Header Periode)
CREATE TABLE IF NOT EXISTS public.payroll_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    period_month INT NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    period_year INT NOT NULL CHECK (period_year >= 2020),
    period_name VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(30) DEFAULT 'draft' CHECK (status IN ('draft', 'processed', 'approved', 'paid')),
    total_employees INT DEFAULT 0,
    total_gross_salary NUMERIC(15, 2) DEFAULT 0,
    total_deductions NUMERIC(15, 2) DEFAULT 0,
    total_net_salary NUMERIC(15, 2) DEFAULT 0,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE (period_month, period_year)
);

-- 6. Payroll Items (Slip Gaji per Karyawan)
CREATE TABLE IF NOT EXISTS public.payroll_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payroll_run_id UUID NOT NULL REFERENCES public.payroll_runs(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    employee_name VARCHAR(150) NOT NULL,
    employee_role VARCHAR(50),
    employee_email VARCHAR(150),
    basic_salary NUMERIC(15, 2) NOT NULL DEFAULT 0,
    overtime_hours NUMERIC(6, 2) NOT NULL DEFAULT 0,
    overtime_rate_per_hour NUMERIC(15, 2) NOT NULL DEFAULT 0,
    overtime_pay NUMERIC(15, 2) NOT NULL DEFAULT 0,
    allowances NUMERIC(15, 2) NOT NULL DEFAULT 0,
    sales_incentive NUMERIC(15, 2) NOT NULL DEFAULT 0,
    gross_salary NUMERIC(15, 2) NOT NULL DEFAULT 0,
    bpjs_tk_deduction NUMERIC(15, 2) NOT NULL DEFAULT 0,
    bpjs_kes_deduction NUMERIC(15, 2) NOT NULL DEFAULT 0,
    total_bpjs_deduction NUMERIC(15, 2) NOT NULL DEFAULT 0,
    pph21_deduction NUMERIC(15, 2) NOT NULL DEFAULT 0,
    other_deductions NUMERIC(15, 2) NOT NULL DEFAULT 0,
    total_deductions NUMERIC(15, 2) NOT NULL DEFAULT 0,
    net_salary NUMERIC(15, 2) NOT NULL DEFAULT 0,
    bank_name VARCHAR(100),
    bank_account_number VARCHAR(100),
    bank_account_holder VARCHAR(150),
    payment_status VARCHAR(30) DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'paid')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE (payroll_run_id, user_id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_payroll_runs_year_month ON public.payroll_runs(period_year, period_month);
CREATE INDEX IF NOT EXISTS idx_payroll_items_user_id ON public.payroll_items(user_id);
CREATE INDEX IF NOT EXISTS idx_payroll_items_run_id ON public.payroll_items(payroll_run_id);

-- 7. Grant Permissions to PostgREST roles
GRANT ALL ON TABLE public.payroll_overtime_settings TO postgres, service_role, authenticated, anon;
GRANT ALL ON TABLE public.payroll_bpjs_settings TO postgres, service_role, authenticated, anon;
GRANT ALL ON TABLE public.payroll_pph21_settings TO postgres, service_role, authenticated, anon;
GRANT ALL ON TABLE public.payroll_runs TO postgres, service_role, authenticated, anon;
GRANT ALL ON TABLE public.payroll_items TO postgres, service_role, authenticated, anon;

-- 8. Seed RBAC for Payroll Menu & Sub-menus (5 items x 3 roles = 15 rows)
INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete, created_at, updated_at)
VALUES
    -- Admin: Full Access
    ('admin', 'payroll', true, true, true, true, NOW(), NOW()),
    ('admin', 'payroll_calculation', true, true, true, true, NOW(), NOW()),
    ('admin', 'payroll_overtime', true, true, true, true, NOW(), NOW()),
    ('admin', 'payroll_bpjs', true, true, true, true, NOW(), NOW()),
    ('admin', 'payroll_pph21', true, true, true, true, NOW(), NOW()),

    -- Team Leader: Hanya lihat kalkulasi gaji (atau terkunci untuk setting)
    ('team_leader', 'payroll', true, false, false, false, NOW(), NOW()),
    ('team_leader', 'payroll_calculation', true, false, false, false, NOW(), NOW()),
    ('team_leader', 'payroll_overtime', false, false, false, false, NOW(), NOW()),
    ('team_leader', 'payroll_bpjs', false, false, false, false, NOW(), NOW()),
    ('team_leader', 'payroll_pph21', false, false, false, false, NOW(), NOW()),

    -- Sales: Terkunci default
    ('sales', 'payroll', false, false, false, false, NOW(), NOW()),
    ('sales', 'payroll_calculation', false, false, false, false, NOW(), NOW()),
    ('sales', 'payroll_overtime', false, false, false, false, NOW(), NOW()),
    ('sales', 'payroll_bpjs', false, false, false, false, NOW(), NOW()),
    ('sales', 'payroll_pph21', false, false, false, false, NOW(), NOW())
ON CONFLICT (role, menu_id) DO UPDATE SET
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete,
    updated_at = NOW();

NOTIFY pgrst, 'reload schema';

