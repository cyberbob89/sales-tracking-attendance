-- ==============================================================================
-- 000018_seed_whatsapp_templates.up.sql
-- Modules: WhatsApp Message Templates for Customer Follow Up & User Management
-- ==============================================================================

INSERT INTO public.app_configurations (config_key, config_value, description)
VALUES 
(
    'wa_template_customer',
    '{"template": "Halo Bpk/Ibu {customer_name}, perkenalkan saya {sales_name} dari tim sales {store_name}. Senang dapat terhubung dengan Anda! Ada yang bisa kami bantu mengenai promo produk atau layanan kami hari ini?"}'::jsonb,
    'Template pesan WhatsApp otomatis untuk follow up customer'
),
(
    'wa_template_user',
    '{"template": "Halo {user_name}, perkenalkan saya {sender_name} ({sender_role}). Saya menghubungi Anda terkait koordinasi kerja dan tugas tim."}'::jsonb,
    'Template pesan WhatsApp otomatis untuk koordinasi antar user / rekan kerja'
)
ON CONFLICT (config_key) DO UPDATE SET
    config_value = EXCLUDED.config_value,
    description = EXCLUDED.description,
    updated_at = NOW();

NOTIFY pgrst, 'reload schema';

