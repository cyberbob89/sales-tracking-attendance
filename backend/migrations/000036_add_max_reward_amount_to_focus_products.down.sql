-- Migration 000036 Down
ALTER TABLE public.focus_product_settings 
DROP COLUMN IF EXISTS max_reward_amount;

