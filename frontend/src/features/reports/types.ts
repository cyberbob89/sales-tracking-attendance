export interface FocusProductSetting {
  id: string;
  period_month: number;
  period_year: number;
  program_name: string;
  product_id: string;
  variant_id?: string | null;
  target_qty: number;
  target_nominal: number;
  reward_type: 'per_unit' | 'fixed_bonus';
  reward_amount: number;
  max_reward_amount?: number | null;
  start_date: string;
  end_date: string;
  description?: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
  product?: {
    id: string;
    name: string;
    category?: { category_name: string } | null;
  };
  variant?: {
    id: string;
    variant_name: string;
    sku: string;
    price: number;
  } | null;
}

export interface FocusProductAchievement {
  user_id: string;
  user_name: string;
  user_email: string;
  user_role: string;
  store_name?: string;
  setting_id: string;
  program_name: string;
  product_name: string;
  variant_name?: string;
  target_qty: number;
  target_nominal: number;
  actual_qty: number;
  actual_omset: number;
  qty_percentage: number;
  omset_percentage: number;
  is_target_reached: boolean;
  reward_type: 'per_unit' | 'fixed_bonus';
  reward_amount: number;
  max_reward_amount?: number | null;
  earned_incentive: number;
  raw_earned_incentive?: number;
  is_capped?: boolean;
}

