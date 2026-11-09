export interface PayrollRun {
  id: string;
  period_month: number;
  period_year: number;
  period_name: string;
  start_date: string;
  end_date: string;
  status: 'draft' | 'processed' | 'approved' | 'paid';
  total_employees: number;
  total_gross_salary: number;
  total_deductions: number;
  total_net_salary: number;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PayrollItem {
  id: string;
  payroll_run_id: string;
  user_id: string;
  employee_name: string;
  employee_role?: string;
  employee_email?: string;
  basic_salary: number;
  overtime_hours: number;
  overtime_rate_per_hour: number;
  overtime_pay: number;
  allowances: number;
  sales_incentive: number;
  focus_product_incentive?: number;
  gross_salary: number;
  bpjs_tk_deduction: number;
  bpjs_kes_deduction: number;
  total_bpjs_deduction: number;
  pph21_deduction: number;
  other_deductions: number;
  total_deductions: number;
  net_salary: number;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_holder?: string | null;
  payment_status: 'unpaid' | 'paid';
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface OvertimeSetting {
  id: string;
  title: string;
  rate_type: 'fixed_per_hour' | 'hourly_rate_formula';
  rate_per_hour: number;
  applicable_role: 'all' | 'sales' | 'team_leader';
  description?: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface BpjsSetting {
  id: string;
  setting_name: string;
  bpjs_tk_jht_employee_pct: number;
  bpjs_tk_jht_company_pct: number;
  bpjs_tk_jp_employee_pct: number;
  bpjs_tk_jp_company_pct: number;
  bpjs_tk_jkk_company_pct: number;
  bpjs_tk_jkm_company_pct: number;
  bpjs_kes_employee_pct: number;
  bpjs_kes_company_pct: number;
  max_salary_bpjs_kes: number;
  max_salary_bpjs_tk_jp: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface Pph21Setting {
  id: string;
  tier_name: string;
  ter_category: 'TER A' | 'TER B' | 'TER C';
  ptkp_category?: string | null;
  min_gross_income: number;
  max_gross_income?: number | null;
  pph21_rate_pct: number;
  description?: string | null;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

