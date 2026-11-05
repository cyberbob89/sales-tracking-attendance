-- 000009_create_brands_table.up.sql
CREATE TABLE IF NOT EXISTS brands (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,
    code VARCHAR(50),
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

INSERT INTO brands (name, code, description) VALUES
    ('Nexus', 'NEX', 'Brand smartphone dan perangkat pintar Nexus flagship'),
    ('Audio Pro', 'AUD', 'Brand audio, TWS earbuds, dan aksesoris audio nirkabel'),
    ('PowerTech', 'PWR', 'Brand adaptor pengisian daya cepat GaN dan powerbank')
ON CONFLICT (name) DO NOTHING;

INSERT INTO brands (name, description)
SELECT DISTINCT brand, 'Brand terdaftar dari katalog produk'
FROM products
WHERE brand IS NOT NULL AND brand != ''
ON CONFLICT (name) DO NOTHING;

GRANT ALL ON TABLE brands TO anon, authenticated, postgres, service_role;

