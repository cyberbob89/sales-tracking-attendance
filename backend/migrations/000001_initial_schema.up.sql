-- ==============================================================================
-- 000001_initial_schema.up.sql
-- Initial Schema for Sales Tracking & Attendance System
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Custom Types / Enums
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('admin', 'sales');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE attendance_status AS ENUM ('hadir', 'off', 'training');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE target_type AS ENUM ('user', 'store');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 1. Profiles Table (mirrored from Supabase auth.users or standalone)
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role user_role NOT NULL DEFAULT 'sales',
    avatar_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE NULL
);

-- 2. Stores Table
CREATE TABLE IF NOT EXISTS stores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_code VARCHAR(50) UNIQUE NOT NULL,
    store_name VARCHAR(255) NOT NULL,
    address TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 3. User Store Assignments Table (Many-to-Many)
CREATE TABLE IF NOT EXISTS user_store_assignments (
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
    assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    is_active BOOLEAN NOT NULL DEFAULT true,
    PRIMARY KEY (user_id, store_id)
);

-- 4. Attendances Table
CREATE TABLE IF NOT EXISTS attendances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    status attendance_status NOT NULL DEFAULT 'hadir',
    check_in_time TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    latitude NUMERIC(10, 8) NULL,
    longitude NUMERIC(11, 8) NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_attendance_date UNIQUE (user_id, date)
);

-- 5. Product Categories Table
CREATE TABLE IF NOT EXISTS product_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_name VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 6. Products Table
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID REFERENCES product_categories(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 7. Product Variants Table (Single Source of Truth for Master Prices)
CREATE TABLE IF NOT EXISTS product_variants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sku VARCHAR(100) UNIQUE NOT NULL,
    variant_name VARCHAR(255) NOT NULL,
    price NUMERIC(15, 2) NOT NULL CHECK (price >= 0),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 8. Daily Transactions Table (Daily Sell-Out per Store)
CREATE TABLE IF NOT EXISTS daily_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
    store_id UUID NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
    transaction_date DATE NOT NULL,
    total_omset NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (total_omset >= 0),
    is_locked BOOLEAN NOT NULL DEFAULT false,
    idempotency_key TEXT UNIQUE NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_store_transaction_date UNIQUE (user_id, store_id, transaction_date)
);

-- 9. Daily Transaction Items Table
CREATE TABLE IF NOT EXISTS daily_transaction_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NOT NULL REFERENCES daily_transactions(id) ON DELETE CASCADE,
    variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
    quantity INT NOT NULL CHECK (quantity >= 0),
    unit_price NUMERIC(15, 2) NOT NULL CHECK (unit_price >= 0),
    subtotal NUMERIC(18, 2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
    CONSTRAINT uq_transaction_variant UNIQUE (transaction_id, variant_id)
);

-- 10. Sales Targets Table
CREATE TABLE IF NOT EXISTS sales_targets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type target_type NOT NULL DEFAULT 'user',
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
    month INT NOT NULL CHECK (month BETWEEN 1 AND 12),
    year INT NOT NULL CHECK (year >= 2026),
    target_nominal NUMERIC(18, 2) NOT NULL CHECK (target_nominal >= 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_target_allocation UNIQUE (target_type, user_id, store_id, month, year),
    CONSTRAINT chk_target_type_relation CHECK (
        (target_type = 'user' AND user_id IS NOT NULL AND store_id IS NULL) OR
        (target_type = 'store' AND store_id IS NOT NULL AND user_id IS NULL)
    )
);

-- 11. Period Cut-Offs Table
CREATE TABLE IF NOT EXISTS period_cutoffs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    year INT NOT NULL CHECK (year >= 2026),
    month INT NOT NULL CHECK (month BETWEEN 1 AND 12),
    cut_off_date DATE NOT NULL,
    is_closed BOOLEAN NOT NULL DEFAULT false,
    closed_at TIMESTAMP WITH TIME ZONE NULL,
    closed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    CONSTRAINT uq_period_cutoff UNIQUE (year, month)
);

-- 12. App Configurations Table (Helpdesk, FAQ, Holiday Calendars)
CREATE TABLE IF NOT EXISTS app_configurations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    config_key VARCHAR(100) UNIQUE NOT NULL,
    config_value JSONB NOT NULL,
    description TEXT,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_by UUID REFERENCES profiles(id) ON DELETE SET NULL
);

-- Create Strategic Indexes
CREATE INDEX IF NOT EXISTS idx_attendances_user_date ON attendances(user_id, date);
CREATE INDEX IF NOT EXISTS idx_attendances_date ON attendances(date);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON daily_transactions(user_id, transaction_date);
CREATE INDEX IF NOT EXISTS idx_transactions_store_date ON daily_transactions(store_id, transaction_date);
CREATE INDEX IF NOT EXISTS idx_user_store_active ON user_store_assignments(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_product_variants_active ON product_variants(product_id, is_active);
CREATE INDEX IF NOT EXISTS idx_sales_targets_user ON sales_targets(user_id, month, year);
CREATE INDEX IF NOT EXISTS idx_sales_targets_store ON sales_targets(store_id, month, year);
