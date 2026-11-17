export interface JobOpening {
  id: string;
  job_title: string;
  hierarchy_level: string; // 'Staff / Pelaksana', 'Senior Staff', 'Supervisor / Team Leader', 'Assistant Manager', 'Manager', 'General Manager', 'Direktur'
  quota: number;
  start_date: string;
  end_date: string;
  status: 'open' | 'closed' | 'draft';
  department: string;
  description?: string;
  requirements?: string;
  applicant_count?: number;
  accepted_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface Applicant {
  id: string;
  job_id?: string;
  job_title?: string;
  hierarchy_level?: string;
  full_name: string;
  email: string;
  phone: string;
  invitation_token?: string;
  invitation_status: 'not_invited' | 'invited' | 'submitted';
  invitation_sent_at?: string;
  invitation_used_at?: string | null;
  status: 'invited' | 'submitted' | 'screening' | 'interview' | 'accepted' | 'rejected';
  notes?: string;

  // 21 Personal Information Fields (matching public.profiles)
  nik?: string;
  birth_place?: string;
  birth_date?: string;
  gender?: 'laki_laki' | 'perempuan';
  religion?: string;
  marital_status?: string;
  blood_type?: string;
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

  // Uploaded Dossier Documents
  ktp_photo_url?: string | null;
  selfie_photo_url?: string | null;
  cv_resume_url?: string | null;
  education_certificate_url?: string | null;

  // Google Drive Integration & Folder Links
  gdrive_folder_url?: string | null;
  gdrive_ktp_url?: string | null;
  gdrive_selfie_url?: string | null;
  gdrive_cv_url?: string | null;
  gdrive_education_url?: string | null;

  // Transition to User Profile
  hired_user_id?: string;
  hired_at?: string;
  hired_role?: string;

  created_at?: string;
  updated_at?: string;
}

export const HIERARCHY_LEVELS = [
  'Staff / Pelaksana',
  'Senior Staff',
  'Supervisor / Team Leader',
  'Assistant Manager',
  'Manager',
  'Senior Manager',
  'General Manager',
  'Direktur'
] as const;

export const DEPARTMENTS = [
  'Sales & Operasional Toko',
  'Logistik & Supply Chain',
  'Finance & Accounting',
  'HRD & General Affairs',
  'Marketing & Promosi',
  'IT & Sistem Informasi'
] as const;

export const APPLICANT_STATUSES: Record<Applicant['status'], { label: string; badge: string; bg: string; text: string; border: string }> = {
  invited: { label: 'Undangan Terkirim', badge: 'INVITED', bg: 'bg-sky-500/10', text: 'text-sky-400', border: 'border-sky-500/30' },
  submitted: { label: 'Form Terisi', badge: 'SUBMITTED', bg: 'bg-indigo-500/10', text: 'text-indigo-400', border: 'border-indigo-500/30' },
  screening: { label: 'Screening CV', badge: 'SCREENING', bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/30' },
  interview: { label: 'Interview', badge: 'INTERVIEW', bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/30' },
  accepted: { label: 'Diterima Bekerja', badge: 'DITERIMA', bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/30' },
  rejected: { label: 'Belum Sesuai', badge: 'DITOLAK', bg: 'bg-rose-500/10', text: 'text-rose-400', border: 'border-rose-500/30' },
};

