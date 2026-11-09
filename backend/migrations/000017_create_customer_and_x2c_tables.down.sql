-- 000017_create_customer_and_x2c_tables.down.sql
DROP TABLE IF EXISTS public.customer_experiences CASCADE;
DROP TABLE IF EXISTS public.customers CASCADE;
NOTIFY pgrst, 'reload schema';

