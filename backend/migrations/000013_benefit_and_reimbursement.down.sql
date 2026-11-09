DROP TABLE IF EXISTS reimbursements CASCADE;
DROP TABLE IF EXISTS benefit_types CASCADE;
DELETE FROM role_menu_permissions WHERE menu_id = 'benefits';

