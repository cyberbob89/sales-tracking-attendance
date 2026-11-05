-- 000007_add_brand_to_products.up.sql
ALTER TABLE products ADD COLUMN IF NOT EXISTS brand VARCHAR(100) DEFAULT 'General';
UPDATE products SET brand = 'Nexus' WHERE name ILIKE '%nexus%';
UPDATE products SET brand = 'Audio Pro' WHERE name ILIKE '%earbuds%';
UPDATE products SET brand = 'PowerTech' WHERE name ILIKE '%charging%';

