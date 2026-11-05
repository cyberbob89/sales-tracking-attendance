export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'team_leader' | 'sales';
  avatar_url?: string;
  leave_balance?: number;
  phone?: string;
  assigned_stores?: StoreItem[];
}

export interface StoreItem {
  id: string;
  store_code: string;
  store_name: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  radius_meters?: number;
  is_active: boolean;
  current_target?: number;
  current_omset?: number;
}

export interface AttendanceRecord {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  store_id: string;
  store_name?: string;
  store_code?: string;
  date: string;
  status: 'hadir' | 'off' | 'training';
  check_in_time: string;
  check_out_time?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string;
  created_at: string;
}

export interface LeaveRequest {
  id: string;
  user_id: string;
  user_name?: string;
  user_role?: string;
  user_email?: string;
  leave_type: 'annual' | 'sick' | 'permit';
  start_date: string;
  end_date: string;
  duration_days: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  designated_approver_id?: string | null;
  designated_approver_name?: string;
  approved_by_name?: string;
  rejection_reason?: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'leave_request' | 'leave_approved' | 'leave_rejected' | 'reimbursement_request' | 'reimbursement_approved' | 'reimbursement_rejected' | 'general' | 'system';
  reference_id?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface BenefitType {
  id: string;
  code: string;
  name: string;
  description: string | null;
  max_amount: number;
  period_type: 'monthly' | 'yearly' | 'per_claim';
  allowed_roles: string[];
  is_active: boolean;
}

export interface ReimbursementClaim {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  user_role?: string;
  benefit_type_id: string;
  benefit_type_name?: string;
  benefit_type_code?: string;
  claim_date: string;
  amount: number;
  description: string;
  receipt_url?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  designated_approver_id?: string | null;
  designated_approver_name?: string;
  approved_by_name?: string;
  rejection_reason?: string | null;
  created_at: string;
}

export interface ProductItem {
  id: string;
  product_name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  is_active: boolean;
}

export interface MonthlyOmsetHistory {
  year: number;
  month: number;
  monthLabel: string;
  isCurrentMonth: boolean;
  totalTarget: number;
  totalOmset: number;
  achievementPct: number;
  storeBreakdowns: Array<{
    store_id: string;
    store_name: string;
    store_code: string;
    target: number;
    omset: number;
    pct: number;
    radius_meters?: number;
    latitude?: number | null;
    longitude?: number | null;
  }>;
  transactions: Array<{
    id: string;
    store_id: string;
    store_name?: string;
    transaction_date: string;
    total_omset: number;
    updated_by_name?: string;
  }>;
}

export interface MonthlyAttendanceHistory {
  year: number;
  month: number;
  monthLabel: string;
  isCurrentMonth: boolean;
  totalDaysPresent: number;
  records: AttendanceRecord[];
}

export interface MenuPermission {
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

export type RolePermissionsMap = Record<string, MenuPermission>;


