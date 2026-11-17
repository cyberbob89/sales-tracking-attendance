-- Migration 000036: Add max_reward_amount to focus_product_settings table
-- Mendukung pembatasan insentif maksimal yang dapat diperoleh sales staf untuk program produk fokus
-- Contoh: Insentif Rp 10.000 per unit, batas maksimal Rp 50.000. Jika menjual 6 pcs, insentif tetap dibatasi Rp 50.000 bukan Rp 60.000.

ALTER TABLE public.focus_product_settings 
ADD COLUMN IF NOT EXISTS max_reward_amount NUMERIC(15, 2) DEFAULT NULL CHECK (max_reward_amount IS NULL OR max_reward_amount >= 0);

COMMENT ON COLUMN public.focus_product_settings.max_reward_amount IS 'Maksimal insentif yang dapat diberikan untuk program produk fokus ini (NULL atau 0 berarti tanpa batas maksimal/unlimited)';

