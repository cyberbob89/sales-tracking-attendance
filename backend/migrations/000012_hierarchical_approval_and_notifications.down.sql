-- 000012_hierarchical_approval_and_notifications.down.sql
DROP TABLE IF EXISTS notifications;
ALTER TABLE leave_requests DROP COLUMN IF EXISTS designated_approver_id;

