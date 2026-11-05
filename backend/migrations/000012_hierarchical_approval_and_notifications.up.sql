-- ==============================================================================
-- 000012_hierarchical_approval_and_notifications.up.sql
-- Multi-tier hierarchical approval (Sales -> Team Leader -> Admin) and in-app notifications
-- ==============================================================================

-- 1. Add designated_approver_id to leave_requests
DO $$ BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'leave_requests' AND column_name = 'designated_approver_id'
    ) THEN
        ALTER TABLE leave_requests ADD COLUMN designated_approver_id UUID REFERENCES profiles(id) ON DELETE SET NULL;
    END IF;
END $$;

-- 2. Create Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) NOT NULL DEFAULT 'leave_request',
    reference_id VARCHAR(255) NULL,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);

-- 3. Grant table permissions
GRANT ALL ON TABLE notifications TO anon, authenticated, postgres, service_role;

