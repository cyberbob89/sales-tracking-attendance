-- 000018_seed_whatsapp_templates.down.sql
DELETE FROM public.app_configurations WHERE config_key IN ('wa_template_customer', 'wa_template_user');
NOTIFY pgrst, 'reload schema';

