-- ==============================================================================
-- 000006_team_leader_and_rbac.up.sql
-- Add team_leader role, teams, team_members, and RBAC role_menu_permissions
-- ==============================================================================

-- 1. Add team_leader to user_role ENUM
DO $$ BEGIN
    ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'team_leader';
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. Teams Table
CREATE TABLE IF NOT EXISTS teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    leader_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 3. Team Members Table (Many-to-Many: Team <-> Sales Profiles)
CREATE TABLE IF NOT EXISTS team_members (
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    PRIMARY KEY (team_id, user_id)
);

-- 4. Role Menu Permissions Table (Dynamic RBAC)
CREATE TABLE IF NOT EXISTS role_menu_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role VARCHAR(50) NOT NULL,
    menu_id VARCHAR(50) NOT NULL,
    can_view BOOLEAN NOT NULL DEFAULT true,
    can_create BOOLEAN NOT NULL DEFAULT false,
    can_edit BOOLEAN NOT NULL DEFAULT false,
    can_delete BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_role_menu UNIQUE (role, menu_id)
);

-- 5. Seed Initial Permissions
INSERT INTO role_menu_permissions (role, menu_id, can_view, can_create, can_edit, can_delete)
VALUES
    ('admin', 'dashboard', true, true, true, true),
    ('admin', 'users', true, true, true, true),
    ('admin', 'assignments', true, true, true, true),
    ('admin', 'attendance', true, true, true, true),
    ('admin', 'stores', true, true, true, true),
    ('admin', 'products', true, true, true, true),
    ('admin', 'targets', true, true, true, true),
    ('admin', 'reports', true, true, true, true),
    ('admin', 'settings', true, true, true, true),

    ('team_leader', 'dashboard', true, false, false, false),
    ('team_leader', 'users', false, false, false, false),
    ('team_leader', 'assignments', true, false, false, false),
    ('team_leader', 'attendance', true, true, false, false),
    ('team_leader', 'stores', false, false, false, false),
    ('team_leader', 'products', true, false, false, false),
    ('team_leader', 'targets', true, false, false, false),
    ('team_leader', 'reports', true, true, true, false),
    ('team_leader', 'settings', false, false, false, false),

    ('sales', 'dashboard', true, false, false, false),
    ('sales', 'users', false, false, false, false),
    ('sales', 'assignments', true, false, false, false),
    ('sales', 'attendance', true, true, false, false),
    ('sales', 'stores', false, false, false, false),
    ('sales', 'products', true, false, false, false),
    ('sales', 'targets', false, false, false, false),
    ('sales', 'reports', false, false, false, false),
    ('sales', 'settings', false, false, false, false)
ON CONFLICT (role, menu_id) DO UPDATE SET
    can_view = EXCLUDED.can_view,
    can_create = EXCLUDED.can_create,
    can_edit = EXCLUDED.can_edit,
    can_delete = EXCLUDED.can_delete;

