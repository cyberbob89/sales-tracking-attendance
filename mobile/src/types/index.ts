export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'team_leader' | 'sales';
  avatar_url?: string;
  leave_balance?: number;
  phone?: string;
  plain_password?: string;
  joined_at?: string;
  created_at?: string;
  assigned_stores?: StoreItem[];
  // Data Pribadi Lengkap Karyawan
  nik?: string;
  birth_place?: string;
  birth_date?: string;
  gender?: 'laki_laki' | 'perempuan' | string;
  religion?: string;
  marital_status?: 'belum_menikah' | 'menikah' | 'cerai_hidup' | 'cerai_mati' | string;
  blood_type?: 'A' | 'B' | 'AB' | 'O' | string;
  last_education?: string;
  major?: string;
  ktp_address?: string;
  domicile_address?: string;
  postal_code?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relation?: string;
  npwp?: string;
  bpjs_ketenagakerjaan?: string;
  bpjs_kesehatan?: string;
  bank_name?: string;
  bank_account_number?: string;
  bank_account_holder?: string;
  base_face_photo_url?: string | null;
}

export interface StoreItem {
  id: string;
  store_code: string;
  store_name: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  radius_meters?: number;
  channel_id?: string | null;
  mall_name?: string | null;
  team_leader_id?: string | null;
  retail_channels?: {
    id: string;
    channel_code: string;
    channel_name: string;
  } | null;
  team_leader?: {
    id: string;
    full_name: string;
    email: string;
  } | null;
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
  photo_url?: string | null;
  check_out_photo_url?: string | null;
  is_liveness_verified?: boolean;
  is_mock_location?: boolean;
  face_similarity_score?: number | null;
  check_out_face_similarity_score?: number | null;
  is_face_matched?: boolean;
  check_out_is_face_matched?: boolean;
  liveness_details?: Record<string, any> | null;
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
  approved_at?: string | null;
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
  period_type: 'monthly' | 'yearly' | 'per_claim' | 'once';
  allowed_roles: string[];
  is_active: boolean;
  min_tenure_years?: number;
  max_claims_per_user?: number;
  is_recurring_tenure?: boolean;
}

export interface UmrohCandidate {
  id: string;
  fullName: string;
  email: string;
  role: string;
  joinedAt: string;
  avatarUrl?: string;
  tenureYears: number;
  tenureMonths: number;
  tenureLabel: string;
  sevenYearsDateStr: string;
  daysRemaining: number;
  isEligible: boolean;
  progressPct: number;
  statusText: string;
  hasClaimed?: boolean;
  claimStatus?: string;
  claimCount?: number;
  badgeLabel?: string;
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
  approved_at?: string | null;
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

export interface CustomerItem {
  id: string;
  name: string;
  phone: string;
  address: string;
  birth_place?: string | null;
  birth_date?: string | null;
  email?: string | null;
  status: 'prospect' | 'follow_up' | 'deal' | 'regular' | 'vip';
  notes?: string | null;
  assigned_sales_id?: string | null;
  store_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerExperienceItem {
  id: string;
  customer_id?: string | null;
  customer_name: string;
  sales_id: string;
  store_id?: string | null;
  activity_date: string;
  experience_type: string;
  description: string;
  customer_response?: string | null;
  satisfaction_level: 'sangat_puas' | 'puas' | 'cukup' | 'kurang';
  photo_url?: string | null;
  created_at: string;
}

export interface JobOpeningItem {
  id: string;
  job_title: string;
  hierarchy_level: string;
  quota: number;
  start_date: string;
  end_date: string;
  status: 'open' | 'closed' | 'draft';
  department: string;
  description?: string | null;
  requirements?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ApplicantItem {
  id: string;
  job_id?: string | null;
  full_name: string;
  email: string;
  phone: string;
  invitation_token?: string | null;
  invitation_status: 'not_invited' | 'invited' | 'submitted';
  invitation_sent_at?: string | null;
  status: 'invited' | 'submitted' | 'screening' | 'interview' | 'accepted' | 'rejected';
  notes?: string | null;

  // 21 personal fields
  nik?: string | null;
  birth_place?: string | null;
  birth_date?: string | null;
  gender?: string | null;
  religion?: string | null;
  marital_status?: string | null;
  blood_type?: string | null;
  last_education?: string | null;
  major?: string | null;
  ktp_address?: string | null;
  domicile_address?: string | null;
  postal_code?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  emergency_contact_relation?: string | null;
  npwp?: string | null;
  bpjs_ketenagakerjaan?: string | null;
  bpjs_kesehatan?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_holder?: string | null;

  // Documents
  ktp_photo_url?: string | null;
  selfie_photo_url?: string | null;
  cv_resume_url?: string | null;
  education_certificate_url?: string | null;

  hired_user_id?: string | null;
  hired_at?: string | null;
  hired_role?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type RolePermissionsMap = Record<string, MenuPermission>;


