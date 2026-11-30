export interface StoreOption {
  id: string;
  store_code: string;
  store_name: string;
  mall_name?: string | null;
  channel_id?: string | null;
  retail_channels?: {
    id: string;
    channel_code: string;
    channel_name: string;
  } | null;
  is_active: boolean;
}

export function getStorePlacementName(store: StoreOption): string {
  return (store.mall_name || '').trim() || store.store_name;
}

export interface ProductVariantOption {
  id: string;
  product_id: string;
  sku: string;
  variant_name: string;
  price: number;
  is_active: boolean;
  product?: {
    id: string;
    name: string;
    brand?: string;
  };
}

export interface StoreStockRow {
  id?: string;
  store_id: string;
  variant_id: string;
  initial_stock: number;
  initial_stock_date: string;
  received_qty: number;
  sold_qty: number;
  adjustment_qty: number;
  current_stock: number;
  last_opname_at?: string | null;
  updated_by_name?: string | null;
  updated_at?: string;
}

export interface GoodsReceipt {
  id: string;
  receipt_number: string;
  store_id: string;
  receipt_date: string;
  source_location: string;
  delivery_note_number?: string | null;
  total_items: number;
  total_qty: number;
  notes?: string | null;
  created_by?: string | null;
  created_by_name?: string | null;
  created_at: string;
  store?: StoreOption;
}

export interface GoodsReceiptItem {
  id?: string;
  receipt_id?: string;
  variant_id: string;
  quantity: number;
  notes?: string | null;
  variant?: ProductVariantOption;
}

export type OpnameItemStatus = 'match' | 'plus' | 'minus';

export interface StockOpnameSession {
  id: string;
  opname_number: string;
  store_id: string;
  opname_date: string;
  period_month: number;
  period_year: number;
  status: 'draft' | 'completed';
  total_items: number;
  matched_items: number;
  plus_items: number;
  minus_items: number;
  total_system_qty: number;
  total_physical_qty: number;
  total_variance_qty: number;
  total_variance_value: number;
  sync_adjustment: boolean;
  notes?: string | null;
  created_by?: string | null;
  created_by_name?: string | null;
  finalized_at?: string | null;
  created_at: string;
  updated_at: string;
  store?: StoreOption;
}

export interface StockOpnameItem {
  id?: string;
  opname_id?: string;
  variant_id: string;
  initial_stock: number;
  received_qty: number;
  sold_qty: number;
  system_stock: number;
  physical_stock: number;
  variance_qty: number;
  unit_price: number;
  variance_value: number;
  status: OpnameItemStatus;
  notes?: string | null;
  variant?: ProductVariantOption;
}

export function formatIDR(amount: number): string {
  const prefix = amount < 0 ? '-Rp ' : 'Rp ';
  return prefix + Math.abs(Math.round(amount)).toLocaleString('id-ID');
}

export function parseCleanIntInput(raw: string): number {
  const cleaned = raw.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '');
  return cleaned === '' ? 0 : parseInt(cleaned, 10);
}
