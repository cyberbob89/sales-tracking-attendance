-- 000023_fix_rbac_menu_order_and_submenus.down.sql
DELETE FROM public.role_menu_permissions WHERE menu_id IN ('customer_follow_up', 'mpp');

