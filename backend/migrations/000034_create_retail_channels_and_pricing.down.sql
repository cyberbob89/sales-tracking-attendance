-- Down migration for 000034_create_retail_channels_and_pricing
DROP FUNCTION IF EXISTS public.get_store_variant_prices(UUID);
DROP TABLE IF EXISTS public.store_product_prices;
DROP TABLE IF EXISTS public.channel_product_prices;
ALTER TABLE public.stores DROP COLUMN IF EXISTS team_leader_id;
ALTER TABLE public.stores DROP COLUMN IF EXISTS mall_name;
ALTER TABLE public.stores DROP COLUMN IF EXISTS channel_id;
DROP TABLE IF EXISTS public.retail_channels;

