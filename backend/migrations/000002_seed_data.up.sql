-- ==============================================================================
-- 000002_seed_data.up.sql
-- Seed Initial Master Data for Development & Testing
-- ==============================================================================

-- 1. Seed Profiles
INSERT INTO profiles (id, email, full_name, role, avatar_url, is_active) VALUES
('00000000-0000-0000-0000-000000000001', 'admin@company.com', 'System Administrator', 'admin', 'https://api.dicebear.com/7.x/bottts/svg?seed=admin', true),
('00000000-0000-0000-0000-000000000002', 'sales1@company.com', 'Budi Pratama (Roving Sales)', 'sales', 'https://api.dicebear.com/7.x/avataaars/svg?seed=budi', true),
('00000000-0000-0000-0000-000000000003', 'sales2@company.com', 'Siti Rahma', 'sales', 'https://api.dicebear.com/7.x/avataaars/svg?seed=siti', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Seed Stores
INSERT INTO stores (id, store_code, store_name, address, is_active) VALUES
('10000000-0000-0000-0000-000000000001', 'STR-JKT-01', 'Grand Indonesia Branch', 'Jl. M.H. Thamrin No.1, Jakarta Pusat', true),
('10000000-0000-0000-0000-000000000002', 'STR-JKT-02', 'Pondok Indah Mall Branch', 'Jl. Metro Pondok Indah, Jakarta Selatan', true),
('10000000-0000-0000-0000-000000000003', 'STR-BDG-01', 'Paris Van Java Branch', 'Jl. Sukajadi No.131-139, Bandung', true)
ON CONFLICT (id) DO NOTHING;

-- 3. Seed User Store Assignments (Budi is assigned to 2 stores: Multi-Store Roving)
INSERT INTO user_store_assignments (user_id, store_id, is_active) VALUES
('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', true),
('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', true),
('00000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', true)
ON CONFLICT (user_id, store_id) DO NOTHING;

-- 4. Seed Product Categories
INSERT INTO product_categories (id, category_name) VALUES
('20000000-0000-0000-0000-000000000001', 'Smartphones'),
('20000000-0000-0000-0000-000000000002', 'Audio & Accessories')
ON CONFLICT (id) DO NOTHING;

-- 5. Seed Products
INSERT INTO products (id, category_id, name, is_active) VALUES
('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Smartphone Nexus 10', true),
('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'True Wireless Earbuds Pro', true),
('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'Fast Charging Adapter 65W', true)
ON CONFLICT (id) DO NOTHING;

-- 6. Seed Product Variants (Master Prices)
INSERT INTO product_variants (id, product_id, sku, variant_name, price, is_active) VALUES
('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'NEX10-128-BLK', 'Nexus 10 128GB Midnight Black', 4999000.00, true),
('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000001', 'NEX10-256-SLV', 'Nexus 10 256GB Glacier Silver', 6299000.00, true),
('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000002', 'TWS-PRO-WHT', 'TWS Pro Arctic White', 799000.00, true),
('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000002', 'TWS-PRO-BLK', 'TWS Pro Matte Black', 799000.00, true),
('40000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000003', 'ADP-65W-GAN', 'GaN Fast Charger 65W Type-C', 299000.00, true)
ON CONFLICT (id) DO NOTHING;

-- 7. Seed Sales Targets
INSERT INTO sales_targets (id, target_type, user_id, store_id, month, year, target_nominal) VALUES
('50000000-0000-0000-0000-000000000001', 'user', '00000000-0000-0000-0000-000000000002', NULL, 10, 2026, 50000000.00),
('50000000-0000-0000-0000-000000000002', 'user', '00000000-0000-0000-0000-000000000003', NULL, 10, 2026, 40000000.00),
('50000000-0000-0000-0000-000000000003', 'store', NULL, '10000000-0000-0000-0000-000000000001', 10, 2026, 80000000.00)
ON CONFLICT (target_type, user_id, store_id, month, year) DO NOTHING;

-- 8. Seed Period Cut-Off for Current Month
INSERT INTO period_cutoffs (id, year, month, cut_off_date, is_closed) VALUES
('60000000-0000-0000-0000-000000000001', 2026, 10, '2026-10-31', false)
ON CONFLICT (year, month) DO NOTHING;

-- 9. Seed Global Configurations
INSERT INTO app_configurations (id, config_key, config_value, description) VALUES
('70000000-0000-0000-0000-000000000001', 'helpdesk_contact', '{"phone": "+6281234567890", "email": "helpdesk@company.com", "url": "https://helpdesk.company.com", "hours": "08:00 - 20:00 WIB"}', 'Pusat bantuan dan kontak helpdesk IT lapangan'),
('70000000-0000-0000-0000-000000000002', 'company_holidays_2026', '[{"date": "2026-01-01", "name": "Tahun Baru Masehi"}, {"date": "2026-08-17", "name": "Hari Kemerdekaan RI"}, {"date": "2026-12-25", "name": "Hari Raya Natal"}]', 'Daftar kalender libur nasional dan cuti bersama resmi')
ON CONFLICT (config_key) DO NOTHING;
