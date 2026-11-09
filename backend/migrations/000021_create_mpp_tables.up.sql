-- ==============================================================================
-- 000021_create_mpp_tables.up.sql
-- Module: Man Power Planning (MPP) - Lowongan Kerja & Daftar Pelamar
-- ==============================================================================

-- 1. Create mpp_job_openings table
CREATE TABLE IF NOT EXISTS public.mpp_job_openings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_title VARCHAR(150) NOT NULL,
    hierarchy_level VARCHAR(50) NOT NULL DEFAULT 'Staff / Pelaksana',
    quota INT NOT NULL DEFAULT 1,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '30 days'),
    status VARCHAR(30) NOT NULL DEFAULT 'open', -- 'open', 'closed', 'draft'
    department VARCHAR(100) NOT NULL DEFAULT 'Sales & Operasional Toko',
    description TEXT,
    requirements TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mpp_jobs_status ON public.mpp_job_openings(status);
CREATE INDEX IF NOT EXISTS idx_mpp_jobs_dates ON public.mpp_job_openings(start_date, end_date);

-- 2. Create mpp_applicants table (accommodates all user personal & dossier fields)
CREATE TABLE IF NOT EXISTS public.mpp_applicants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id UUID REFERENCES public.mpp_job_openings(id) ON DELETE SET NULL,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(50) NOT NULL,
    invitation_token VARCHAR(100) UNIQUE,
    invitation_status VARCHAR(30) NOT NULL DEFAULT 'submitted', -- 'not_invited', 'invited', 'submitted'
    invitation_sent_at TIMESTAMPTZ,
    status VARCHAR(30) NOT NULL DEFAULT 'submitted', -- 'invited', 'submitted', 'screening', 'interview', 'accepted', 'rejected'
    notes TEXT,

    -- 21 Personal Information Fields (matching public.profiles)
    nik VARCHAR(20),
    birth_place VARCHAR(100),
    birth_date DATE,
    gender VARCHAR(20),
    religion VARCHAR(50),
    marital_status VARCHAR(50),
    blood_type VARCHAR(10),
    last_education VARCHAR(50),
    major VARCHAR(100),
    ktp_address TEXT,
    domicile_address TEXT,
    postal_code VARCHAR(10),
    emergency_contact_name VARCHAR(100),
    emergency_contact_phone VARCHAR(30),
    emergency_contact_relation VARCHAR(50),
    npwp VARCHAR(30),
    bpjs_ketenagakerjaan VARCHAR(30),
    bpjs_kesehatan VARCHAR(30),
    bank_name VARCHAR(50),
    bank_account_number VARCHAR(50),
    bank_account_holder VARCHAR(100),

    -- Transition to User Profile
    hired_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    hired_at TIMESTAMPTZ,
    hired_role VARCHAR(30) DEFAULT 'sales',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mpp_applicants_job ON public.mpp_applicants(job_id);
CREATE INDEX IF NOT EXISTS idx_mpp_applicants_status ON public.mpp_applicants(status);
CREATE INDEX IF NOT EXISTS idx_mpp_applicants_token ON public.mpp_applicants(invitation_token);
CREATE INDEX IF NOT EXISTS idx_mpp_applicants_email ON public.mpp_applicants(email);
CREATE INDEX IF NOT EXISTS idx_mpp_applicants_phone ON public.mpp_applicants(phone);

-- 3. Grants for Supabase clients (authenticated & anon for public candidate form)
GRANT ALL ON public.mpp_job_openings TO authenticated, service_role, postgres;
GRANT SELECT ON public.mpp_job_openings TO anon;

GRANT ALL ON public.mpp_applicants TO authenticated, service_role, postgres;
GRANT SELECT, INSERT, UPDATE ON public.mpp_applicants TO anon;

-- 4. Seed RBAC Permissions for MPP
INSERT INTO public.role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete, updated_at)
VALUES
    -- Admin: Full Control
    ('admin', 'mpp_jobs', true, true, true, true, NOW()),
    ('admin', 'mpp_applicants', true, true, true, true, NOW()),

    -- Team Leader: Can view, create, edit, invite (no delete master)
    ('team_leader', 'mpp_jobs', true, true, true, false, NOW()),
    ('team_leader', 'mpp_applicants', true, true, true, false, NOW()),

    -- Sales: No access to recruitment & headcount planning
    ('sales', 'mpp_jobs', false, false, false, false, NOW()),
    ('sales', 'mpp_applicants', false, false, false, false, NOW())
ON CONFLICT (role, menu_id) 
DO UPDATE SET 
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete,
    updated_at = NOW();

-- 5. Seed Sample Lowongan Kerja (Job Openings)
INSERT INTO public.mpp_job_openings (id, job_title, hierarchy_level, quota, start_date, end_date, status, department, description, requirements)
VALUES 
    (
        'c1000000-0000-0000-0000-000000000001',
        'Sales Promotor Gadget & Retail',
        'Staff / Pelaksana',
        5,
        CURRENT_DATE - INTERVAL '5 days',
        CURRENT_DATE + INTERVAL '25 days',
        'open',
        'Sales & Operasional Toko',
        'Bertanggung jawab atas pencapaian target penjualan produk smartphone dan aksesoris di cabang toko retail, memberikan konsultasi produk, serta mengelola display demo unit.',
        'Pendidikan min. SMA/SMK sederajat. Usia maks 28 tahun. Komunikatif, berpenampilan rapi, ramah, dan berorientasi pada target penjualan. Diutamakan berpengalaman di bidang retail elektronik.'
    ),
    (
        'c1000000-0000-0000-0000-000000000002',
        'Team Leader Sales Area Bandung',
        'Supervisor / Team Leader',
        2,
        CURRENT_DATE - INTERVAL '2 days',
        CURRENT_DATE + INTERVAL '40 days',
        'open',
        'Sales & Operasional Toko',
        'Memimpin regu sales di area Bandung Raya, memantau absensi GPS, mengawal realisasi target omset harian/bulanan, dan melakukan coaching berkala.',
        'Pendidikan min. D3/S1 semua jurusan. Memiliki pengalaman minimal 2 tahun sebagai Senior Sales atau Team Leader di industri ritel / telekomunikasi. Memiliki jiwa kepemimpinan yang tangguh.'
    ),
    (
        'c1000000-0000-0000-0000-000000000003',
        'Staff Administrasi Gudang & Inventory',
        'Staff / Pelaksana',
        1,
        CURRENT_DATE - INTERVAL '10 days',
        CURRENT_DATE + INTERVAL '10 days',
        'open',
        'Logistik & Supply Chain',
        'Mengelola mutasi stok masuk-keluar barang, stok opname mingguan, penataan barcode SKU, dan rekonsiliasi data inventaris di sistem.',
        'Pendidikan min. SMA/SMK Akuntansi / Manajemen Logistik. Teliti, disiplin tinggi, mahir mengoperasikan Microsoft Excel / Spreadsheet.'
    )
ON CONFLICT (id) DO NOTHING;

-- 6. Seed Sample Pelamar (Applicants)
INSERT INTO public.mpp_applicants (
    id, job_id, full_name, email, phone, invitation_token, invitation_status, status,
    nik, birth_place, birth_date, gender, religion, marital_status, blood_type,
    last_education, major, ktp_address, domicile_address, postal_code,
    emergency_contact_name, emergency_contact_phone, emergency_contact_relation,
    npwp, bpjs_ketenagakerjaan, bpjs_kesehatan, bank_name, bank_account_number, bank_account_holder, notes
)
VALUES
    (
        'd1000000-0000-0000-0000-000000000001',
        'c1000000-0000-0000-0000-000000000001',
        'Rian Hidayat Pratama',
        'rian.hidayat@example.com',
        '081298765432',
        'mpp_token_rian123',
        'submitted',
        'interview',
        '3273011505980002',
        'Bandung',
        '1998-05-15',
        'laki_laki',
        'islam',
        'belum_menikah',
        'O',
        'SMA / SMK',
        'Teknik Komputer dan Jaringan',
        'Jl. Buah Batu No. 142, Turangga, Lengkong, Kota Bandung',
        'Jl. Buah Batu No. 142, Turangga, Lengkong, Kota Bandung',
        '40264',
        'Hidayat (Ayah)',
        '081287654321',
        'Orang Tua',
        '84.123.456.7-428.000',
        '00012345678',
        '0001987654321',
        'BCA',
        '7770123456',
        'Rian Hidayat Pratama',
        'Kandidat memiliki pengalaman 1 tahun di gerai elektronik. Komunikasi sangat percaya diri dan memahami fitur smartphone terkini.'
    ),
    (
        'd1000000-0000-0000-0000-000000000002',
        'c1000000-0000-0000-0000-000000000001',
        'Siti Rahmawati',
        'siti.rahmawati@example.com',
        '085712345678',
        'mpp_token_siti456',
        'invited',
        'invited',
        NULL, NULL, NULL, 'perempuan', NULL, NULL, NULL,
        NULL, NULL, NULL, NULL, NULL,
        NULL, NULL, NULL,
        NULL, NULL, NULL, NULL, NULL, NULL,
        'Undangan formulir biodata mandiri telah dikirimkan via email.'
    )
ON CONFLICT (id) DO NOTHING;

NOTIFY pgrst, 'reload schema';

