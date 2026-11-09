-- ==============================================================================
-- 000013_benefit_and_reimbursement.up.sql
-- Modules: Benefit Types, Multi-role Eligibility, Reimbursement Claims & Approval
-- ==============================================================================

-- 1. Benefit Types Master Table
CREATE TABLE IF NOT EXISTS benefit_types (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    max_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
    period_type VARCHAR(20) NOT NULL DEFAULT 'monthly', -- 'monthly', 'yearly', 'per_claim'
    allowed_roles TEXT[] NOT NULL DEFAULT '{sales,team_leader,admin}'::text[],
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 2. Reimbursements Table
CREATE TABLE IF NOT EXISTS reimbursements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    benefit_type_id UUID NOT NULL REFERENCES benefit_types(id) ON DELETE RESTRICT,
    claim_date DATE NOT NULL DEFAULT CURRENT_DATE,
    amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
    description TEXT NOT NULL,
    receipt_url TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
    designated_approver_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    approved_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    approved_at TIMESTAMP WITH TIME ZONE,
    rejection_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_reimbursements_user_id ON reimbursements(user_id);
CREATE INDEX IF NOT EXISTS idx_reimbursements_designated_approver ON reimbursements(designated_approver_id);
CREATE INDEX IF NOT EXISTS idx_reimbursements_status ON reimbursements(status);
CREATE INDEX IF NOT EXISTS idx_reimbursements_benefit_type ON reimbursements(benefit_type_id);

-- 3. Seed Standard Benefit Types
INSERT INTO benefit_types (code, name, description, max_amount, period_type, allowed_roles, is_active)
VALUES
    ('MED-01', 'Klaim Kesehatan & Rawat Jalan', 'Penggantian biaya rawat jalan, resep dokter, dan obat-obatan klinik/rumah sakit.', 1500000.00, 'monthly', '{sales,team_leader,admin}', true),
    ('TRN-01', 'Transportasi & Operasional Luar', 'Biaya bensin, tol, dan parkir saat dinas luar, kunjungan cabang, atau client meeting.', 750000.00, 'monthly', '{sales,team_leader}', true),
    ('TEL-01', 'Komunikasi, Pulsa & Paket Data', 'Penggantian pulsa seluler dan kuota internet untuk koordinasi kerja harian.', 250000.00, 'monthly', '{sales,team_leader,admin}', true),
    ('OPT-01', 'Bantuan Kacamata & Lensa Optik', 'Subsidi pembelian bingkai kacamata atau lensa resep dokter mata.', 1000000.00, 'yearly', '{team_leader,admin}', true),
    ('MEAL-01', 'Uang Lembur & Konsumsi Khusus', 'Penggantian konsumsi saat penugasan event promosi atau lembur akhir pekan.', 150000.00, 'per_claim', '{sales,team_leader}', true)
ON CONFLICT (code) DO NOTHING;

-- 4. Seed role_menu_permissions for 'benefits'
INSERT INTO role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete)
VALUES
    ('admin', 'benefits', true, true, true, true),
    ('team_leader', 'benefits', true, true, true, false),
    ('sales', 'benefits', true, true, false, false)
ON CONFLICT (role, menu_id) DO UPDATE SET
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create;

-- 5. Grant Supabase permissions
GRANT ALL ON TABLE benefit_types TO anon, authenticated, postgres, service_role;
GRANT ALL ON TABLE reimbursements TO anon, authenticated, postgres, service_role;

