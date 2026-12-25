import { create } from 'zustand';
import { supabase } from '../../../lib/supabase';
import { UserRole } from '../../auth/store/useAuthStore';

export interface MenuPermission {
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
}

export interface MenuItemDef {
  id: string;
  label: string;
  description: string;
  category: 'core' | 'operations' | 'analytics' | 'system' | 'platform';
  isSubMenu?: boolean;
  parentId?: string;
  parentLabel?: string;
}

export const SYSTEM_MENUS: MenuItemDef[] = [
  // Platform & Akses Login
  { id: 'login_web', label: 'Akses Login Web Admin', description: 'Izin masuk ke aplikasi Web Admin melalui browser', category: 'platform' },
  { id: 'login_mobile', label: 'Akses Login Mobile App', description: 'Izin masuk ke aplikasi Mobile Android/iOS', category: 'platform' },

  // Core
  { id: 'dashboard', label: 'Dashboard Utama', description: 'Ringkasan KPI, omset, dan metrik penjualan', category: 'core' },
  { id: 'users', label: 'Manajemen User', description: 'Kelola akun user, kredensial, dan hak akses', category: 'core' },

  // Operasional & Karyawan
  { id: 'assignments', label: 'List Penempatan', description: 'Penugasan sales ke toko cabang', category: 'operations' },
  { id: 'attendance', label: 'Absensi Multi-Toko', description: 'Clock In / Clock Out GPS & verifikasi toko', category: 'operations' },
  { id: 'visits', label: 'Rute & Kunjungan Toko', description: 'Jadwal PJP, beat route, dan check-in geofence toko', category: 'operations' },
  { id: 'leave', label: 'Pengajuan Cuti & Izin', description: 'Manajemen permohonan cuti, izin sakit, dan approval', category: 'operations' },

  // Benefit & Reimbursement + Sub-menus
  { id: 'benefits', label: 'Benefit & Reimbursement', description: 'Menu induk program benefit & reimbursement', category: 'operations' },
  { id: 'benefit_claims', label: 'Klaim Benefit Saya', description: 'Pengajuan reimbursement & riwayat klaim kwitansi pribadi', category: 'operations', isSubMenu: true, parentId: 'benefits', parentLabel: 'Benefit & Reimbursement' },
  { id: 'benefit_inbox', label: 'Inbox Persetujuan Klaim', description: 'Verifikasi & approval klaim bawahan oleh Team Leader / Admin', category: 'operations', isSubMenu: true, parentId: 'benefits', parentLabel: 'Benefit & Reimbursement' },
  { id: 'benefit_catalog', label: 'Katalog Program Benefit', description: 'Katalog tunjangan, plafon role, dan benefit umroh', category: 'operations', isSubMenu: true, parentId: 'benefits', parentLabel: 'Benefit & Reimbursement' },

  // Customer & CRM + Sub-menus
  { id: 'customers', label: 'Customer & CRM', description: 'Menu induk manajemen database pelanggan dan customer experience', category: 'operations' },
  { id: 'customer_follow_up', label: 'Follow Up Customer', description: 'Database pelanggan, kontak, riwayat follow up, dan WhatsApp', category: 'operations', isSubMenu: true, parentId: 'customers', parentLabel: 'Customer & CRM' },
  { id: 'customer_x2c', label: 'Experience to Customer (X2C)', description: 'Pencatatan tindakan delighting sales, unboxing support, dan kepuasan', category: 'operations', isSubMenu: true, parentId: 'customers', parentLabel: 'Customer & CRM' },

  // Man Power Planning (MPP) + Sub-menus
  { id: 'mpp', label: 'MPP (Man Power Planning)', description: 'Menu induk perencanaan alokasi headcount dan rekrutmen karyawan', category: 'operations' },
  { id: 'mpp_jobs', label: 'Lowongan Kerja', description: 'Master lowongan kerja, kuota penempatan, hierarki, dan tanggal', category: 'operations', isSubMenu: true, parentId: 'mpp', parentLabel: 'MPP (Man Power Planning)' },
  { id: 'mpp_applicants', label: 'Daftar Pelamar', description: 'Database pelamar, undangan form mandiri, dan konversi ke user', category: 'operations', isSubMenu: true, parentId: 'mpp', parentLabel: 'MPP (Man Power Planning)' },

  // Payroll & Penggajian Karyawan + Sub-menus
  { id: 'payroll', label: 'Payroll & Gaji Karyawan', description: 'Menu induk kalkulasi gaji, upah lembur per jam, potongan BPJS, dan PPh 21', category: 'operations' },
  { id: 'payroll_calculation', label: 'Kalkulasi & Slip Gaji', description: 'Generate perhitungan gaji bulanan, upah lembur, dan cetak slip gaji karyawan', category: 'operations', isSubMenu: true, parentId: 'payroll', parentLabel: 'Payroll & Gaji Karyawan' },
  { id: 'payroll_overtime', label: 'Setting Lembur Karyawan', description: 'Konfigurasi tarif upah lembur per jam (weekday, weekend, hari libur nasional)', category: 'operations', isSubMenu: true, parentId: 'payroll', parentLabel: 'Payroll & Gaji Karyawan' },
  { id: 'payroll_bpjs', label: 'Setting Potongan BPJS', description: 'Konfigurasi iuran BPJS TK (JHT, JP, JKK, JKM) dan BPJS Kesehatan karyawan & perusahaan', category: 'operations', isSubMenu: true, parentId: 'payroll', parentLabel: 'Payroll & Gaji Karyawan' },
  { id: 'payroll_pph21', label: 'Setting Tarif PPh 21', description: 'Konfigurasi bracket tarif efektif rata-rata bulanan PPh 21 (TER PP 58/2023)', category: 'operations', isSubMenu: true, parentId: 'payroll', parentLabel: 'Payroll & Gaji Karyawan' },

  // Master Toko & Produk
  { id: 'stores', label: 'Master Toko & Cabang', description: 'Kelola cabang toko dan radius GPS penempatan', category: 'operations' },
  { id: 'dc_management', label: 'Distribution Center (DC)', description: 'Buat pengiriman barang DC, cetak surat jalan barcode PDF, dan pantau approval cabang', category: 'operations' },
  { id: 'products', label: 'Katalog & Harga Master', description: 'Daftar produk, SKU, varian, dan template upload', category: 'operations' },

  // Penetapan Target Omset + Sub-menus
  { id: 'targets', label: 'Penetapan Target Omset', description: 'Menu induk target nominal bulanan sales & toko cabang', category: 'analytics' },
  { id: 'target_sales', label: 'Target Omset Sales', description: 'Target nominal omset staf sales per toko cabang', category: 'analytics', isSubMenu: true, parentId: 'targets', parentLabel: 'Penetapan Target Omset' },
  { id: 'target_stores', label: 'Target Toko & Cabang', description: 'Target nominal omset master cabang toko', category: 'analytics', isSubMenu: true, parentId: 'targets', parentLabel: 'Penetapan Target Omset' },

  // Laporan & Insentif + Sub-menus
  { id: 'reports', label: 'Laporan Konsolidasi', description: 'Menu induk laporan rekapitulasi penjualan, omset, dan performa produk', category: 'analytics' },
  { id: 'report_omset', label: 'Laporan Omset', description: 'Rekapitulasi omset penjualan, cut-off bulanan, dan log transaksi harian', category: 'analytics', isSubMenu: true, parentId: 'reports', parentLabel: 'Laporan Konsolidasi' },
  { id: 'report_focus_products', label: 'Laporan Produk Fokus', description: 'Laporan pencapaian penjualan produk highlight perusahaan dan reward insentif', category: 'analytics', isSubMenu: true, parentId: 'reports', parentLabel: 'Laporan Konsolidasi' },
  { id: 'report_focus_settings', label: 'Setting Produk Fokus', description: 'Konfigurasi target dan skema insentif produk fokus bulan berjalan', category: 'analytics', isSubMenu: true, parentId: 'reports', parentLabel: 'Laporan Konsolidasi' },

  // Stock Opname + Sub-menus
  { id: 'stock_opname', label: 'Stock Opname', description: 'Menu induk manajemen stok awal toko, pengurangan stok penjualan, dan opname fisik', category: 'operations' },
  { id: 'stock_opname_initial', label: 'Stok Awal Toko', description: 'Input dan kelola stok awal masing-masing toko serta pantau stok berjalan', category: 'operations', isSubMenu: true, parentId: 'stock_opname', parentLabel: 'Stock Opname' },
  { id: 'stock_opname_receiving', label: 'Penerimaan Barang', description: 'Input penerimaan barang masuk yang dikirim dari DC ke masing-masing toko', category: 'operations', isSubMenu: true, parentId: 'stock_opname', parentLabel: 'Stock Opname' },
  { id: 'stock_opname_count', label: 'Input Stock Opname', description: 'Hitung fisik barang di toko dan kalkulasi selisih plus/minus otomatis', category: 'operations', isSubMenu: true, parentId: 'stock_opname', parentLabel: 'Stock Opname' },
  { id: 'stock_opname_report', label: 'Laporan Stock Opname', description: 'Laporan hasil stock opname dan selisih barang per masing-masing toko', category: 'operations', isSubMenu: true, parentId: 'stock_opname', parentLabel: 'Stock Opname' },
  { id: 'incentives', label: 'Insentif & Komisi Sales', description: 'Menu induk perhitungan insentif & komisi sales', category: 'analytics' },
  { id: 'incentive_summary', label: 'Ringkasan Komisi & Payout', description: 'Kalkulasi pencapaian omset vs reward komisi sales', category: 'analytics', isSubMenu: true, parentId: 'incentives', parentLabel: 'Insentif & Komisi Sales' },
  { id: 'incentive_schemes', label: 'Skema & Aturan Komisi', description: 'Master tiering persentase pencapaian dan reward nominal', category: 'analytics', isSubMenu: true, parentId: 'incentives', parentLabel: 'Insentif & Komisi Sales' },

  // Menu Report Operasional + Sub-menus
  { id: 'operational_reports', label: 'Report', description: 'Pusat laporan operasional, rekapitulasi kehadiran, cuti, izin, dan sakit karyawan', category: 'analytics' },
  { id: 'attendance_recap', label: 'Rekap Absensi', description: 'Rekapitulasi absensi per periode tanggal, clock-in, clock-out, cuti, izin, sakit, dan export Excel', category: 'analytics', isSubMenu: true, parentId: 'operational_reports', parentLabel: 'Report' },

  // Pengaturan Sistem + Sub-menus
  { id: 'settings', label: 'Pengaturan Sistem', description: 'Menu induk pusat kendali konfigurasi & parameter global', category: 'system' },
  { id: 'settings_rbac', label: 'Hak Akses & Role (RBAC)', description: 'Matriks kontrol hak akses menu dan sub-menu', category: 'system', isSubMenu: true, parentId: 'settings', parentLabel: 'Pengaturan Sistem' },
  { id: 'settings_teams', label: 'Manajemen Tim & Anggota', description: 'Struktur tim sales dan penetapan Team Leader', category: 'system', isSubMenu: true, parentId: 'settings', parentLabel: 'Pengaturan Sistem' },
  { id: 'settings_channels', label: 'Channel Retail & Akun', description: 'Master data retail channels (Watsons, Guardian, Century, dll)', category: 'system', isSubMenu: true, parentId: 'settings', parentLabel: 'Pengaturan Sistem' },
  { id: 'settings_brands', label: 'Pengaturan Brand', description: 'Master data brand dan kategori produk', category: 'system', isSubMenu: true, parentId: 'settings', parentLabel: 'Pengaturan Sistem' },
  { id: 'settings_benefits', label: 'Pengaturan Benefit & Plafon', description: 'Plafon klaim tahunan dan kriteria benefit umroh', category: 'system', isSubMenu: true, parentId: 'settings', parentLabel: 'Pengaturan Sistem' },
  { id: 'settings_config', label: 'Master Config & Cut-Off', description: 'Konfigurasi global cut-off tanggal penjualan', category: 'system', isSubMenu: true, parentId: 'settings', parentLabel: 'Pengaturan Sistem' },
  { id: 'settings_theme', label: 'Mode & Gaya Tampilan', description: 'Kustomisasi 35 gaya visual dan tema warna', category: 'system', isSubMenu: true, parentId: 'settings', parentLabel: 'Pengaturan Sistem' },
  { id: 'wa_templates', label: 'Template Pesan WhatsApp', description: 'Kustomisasi template chat WhatsApp untuk customer dan user', category: 'system', isSubMenu: true, parentId: 'settings', parentLabel: 'Pengaturan Sistem' },
];

const FULL_ACCESS_PERMISSIONS: Record<string, MenuPermission> = Object.fromEntries(
  SYSTEM_MENUS.map((m) => [m.id, { can_view: true, can_create: true, can_edit: true, can_delete: true }])
);

export const DEFAULT_RBAC_PERMISSIONS: Record<UserRole, Record<string, MenuPermission>> = {
  super_admin: { ...FULL_ACCESS_PERMISSIONS },
  admin: {
    login_web: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    login_mobile: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    dashboard: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    users: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    assignments: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    attendance: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    visits: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    leave: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    benefits: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    benefit_claims: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    benefit_inbox: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    benefit_catalog: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    customers: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    customer_follow_up: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    customer_x2c: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    mpp: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    mpp_jobs: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    mpp_applicants: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    payroll: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    payroll_calculation: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    payroll_overtime: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    payroll_bpjs: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    payroll_pph21: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    stores: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    dc_management: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    products: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    targets: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    target_sales: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    target_stores: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    reports: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    report_omset: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    report_focus_products: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    report_focus_settings: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    stock_opname: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    stock_opname_initial: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    stock_opname_receiving: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    stock_opname_count: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    stock_opname_report: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    incentives: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    incentive_summary: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    incentive_schemes: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    operational_reports: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    attendance_recap: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_rbac: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_teams: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_channels: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_brands: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_benefits: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_config: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    settings_theme: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    wa_templates: { can_view: true, can_create: true, can_edit: true, can_delete: true },
  },
  team_leader: {
    login_web: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    login_mobile: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    dashboard: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    users: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    assignments: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    attendance: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    visits: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    leave: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    benefits: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    benefit_claims: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefit_inbox: { can_view: true, can_create: false, can_edit: true, can_delete: false },
    benefit_catalog: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    customers: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    customer_follow_up: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    customer_x2c: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    mpp: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    mpp_jobs: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    mpp_applicants: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    payroll: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_calculation: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_overtime: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_bpjs: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_pph21: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    stores: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    dc_management: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    products: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    targets: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    target_sales: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    target_stores: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    reports: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    report_omset: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    report_focus_products: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    report_focus_settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    stock_opname: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    stock_opname_initial: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    stock_opname_receiving: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    stock_opname_count: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    stock_opname_report: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    incentives: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    incentive_summary: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    incentive_schemes: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    operational_reports: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    attendance_recap: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_rbac: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_teams: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    settings_channels: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    settings_brands: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_benefits: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_config: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_theme: { can_view: true, can_create: false, can_edit: true, can_delete: false },
    wa_templates: { can_view: true, can_create: false, can_edit: false, can_delete: false },
  },
  sales: {
    login_web: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    login_mobile: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    dashboard: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    users: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    assignments: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    attendance: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    visits: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    leave: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefits: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefit_claims: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefit_inbox: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    benefit_catalog: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    customers: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    customer_follow_up: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    customer_x2c: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    mpp: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    mpp_jobs: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    mpp_applicants: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_calculation: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_overtime: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_bpjs: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    payroll_pph21: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    stores: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    dc_management: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    products: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    targets: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    target_sales: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    target_stores: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    reports: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    report_omset: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    report_focus_products: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    report_focus_settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    stock_opname: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    stock_opname_initial: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    stock_opname_receiving: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    stock_opname_count: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    stock_opname_report: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    incentives: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    incentive_summary: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    incentive_schemes: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    operational_reports: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    attendance_recap: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    settings: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_rbac: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_teams: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_brands: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_benefits: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_config: { can_view: false, can_create: false, can_edit: false, can_delete: false },
    settings_theme: { can_view: true, can_create: false, can_edit: true, can_delete: false },
    wa_templates: { can_view: true, can_create: false, can_edit: false, can_delete: false },
  },
  dc: {
    login_web: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    login_mobile: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    dashboard: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    attendance: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    dc_management: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    leave: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefits: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefit_claims: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    stock_opname: { can_view: true, can_create: true, can_edit: true, can_delete: false },
    stock_opname_receiving: { can_view: true, can_create: true, can_edit: true, can_delete: false },
  },
  driver: {
    login_web: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    login_mobile: { can_view: true, can_create: true, can_edit: true, can_delete: true },
    dashboard: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    attendance: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    dc_management: { can_view: true, can_create: false, can_edit: true, can_delete: false },
    visits: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    stores: { can_view: true, can_create: false, can_edit: false, can_delete: false },
    leave: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefits: { can_view: true, can_create: true, can_edit: false, can_delete: false },
    benefit_claims: { can_view: true, can_create: true, can_edit: false, can_delete: false },
  },
};

interface RbacState {
  permissions: Record<UserRole, Record<string, MenuPermission>>;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  fetchPermissions: () => Promise<void>;
  updatePermission: (
    role: UserRole,
    menuId: string,
    field: keyof MenuPermission,
    value: boolean
  ) => void;
  savePermissions: () => Promise<boolean>;
  toggleMenuAccess: (role: UserRole, menuId: string, enabled: boolean) => void;
  hasMenuAccess: (role: UserRole | undefined, menuId: string) => boolean;
  hasOperationAccess: (
    role: UserRole | undefined,
    menuId: string,
    operation: 'view' | 'create' | 'edit' | 'delete'
  ) => boolean;
}

export const useRbacStore = create<RbacState>((set, get) => ({
  permissions: DEFAULT_RBAC_PERMISSIONS,
  isLoading: false,
  isSaving: false,
  error: null,

  fetchPermissions: async () => {
    try {
      set({ isLoading: true, error: null });
      const { data, error } = await supabase
        .from('role_menu_permissions')
        .select('role, menu_id, can_view, can_create, can_edit, can_delete');

      if (error) {
        console.warn('Could not fetch role_menu_permissions from DB, using defaults:', error.message);
        set({ isLoading: false });
        return;
      }

      if (data && data.length > 0) {
        const newPerms: Record<UserRole, Record<string, MenuPermission>> = JSON.parse(
          JSON.stringify(DEFAULT_RBAC_PERMISSIONS)
        );

        data.forEach((row: any) => {
          const r = row.role as UserRole;
          if (newPerms[r]) {
            newPerms[r][row.menu_id] = {
              can_view: row.can_view ?? true,
              can_create: row.can_create ?? false,
              can_edit: row.can_edit ?? false,
              can_delete: row.can_delete ?? false,
            };
          }
        });

        set({ permissions: newPerms, isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch (err: any) {
      console.error('fetchPermissions exception:', err);
      set({ isLoading: false, error: err.message });
    }
  },

  updatePermission: (role, menuId, field, value) => {
    set((state) => {
      const updated = { ...state.permissions };
      if (!updated[role]) {
        updated[role] = {};
      }
      if (!updated[role][menuId]) {
        updated[role][menuId] = {
          can_view: false,
          can_create: false,
          can_edit: false,
          can_delete: false,
        };
      }
      updated[role][menuId] = {
        ...updated[role][menuId],
        [field]: value,
      };

      // If view is disabled, disable create/edit/delete as well. If view is enabled, grant full operational access
      if (field === 'can_view') {
        if (!value) {
          updated[role][menuId].can_create = false;
          updated[role][menuId].can_edit = false;
          updated[role][menuId].can_delete = false;
        } else {
          updated[role][menuId].can_create = true;
          updated[role][menuId].can_edit = true;
          updated[role][menuId].can_delete = true;
        }
      }

      // If create/edit/delete is enabled, ensure can_view is true
      if (field !== 'can_view' && value) {
        updated[role][menuId].can_view = true;
      }

      return { permissions: updated };
    });
  },

  toggleMenuAccess: (role, menuId, enabled) => {
    set((state) => {
      const updated = { ...state.permissions };
      if (!updated[role]) {
        updated[role] = {};
      }

      const setPerm = (id: string, val: boolean) => {
        updated[role][id] = {
          can_view: val,
          can_create: val,
          can_edit: val,
          can_delete: val,
        };
      };

      // Set target menu/sub-menu permission
      setPerm(menuId, enabled);

      const targetDef = SYSTEM_MENUS.find((m) => m.id === menuId);

      // Case A: If target is a Parent Menu, cascade to all its sub-menus
      const subMenus = SYSTEM_MENUS.filter((m) => m.parentId === menuId);
      if (subMenus.length > 0) {
        subMenus.forEach((sub) => {
          setPerm(sub.id, enabled);
        });
      }

      // Case B: If target is a Sub-Menu
      if (targetDef?.parentId) {
        const parentId = targetDef.parentId;
        if (enabled) {
          // If any sub-menu is enabled, parent menu must be enabled
          setPerm(parentId, true);
        } else {
          // If a sub-menu is disabled, check if all siblings are now disabled
          const hasAnySiblingActive = SYSTEM_MENUS
            .filter((m) => m.parentId === parentId && m.id !== menuId)
            .some((sibling) => updated[role][sibling.id]?.can_view === true);

          if (!hasAnySiblingActive) {
            setPerm(parentId, false);
          }
        }
      }

      return { permissions: updated };
    });
  },

  savePermissions: async () => {
    try {
      set({ isSaving: true, error: null });
      const { permissions } = get();

      const upsertRows: any[] = [];
      const roles: UserRole[] = ['super_admin', 'admin', 'team_leader', 'sales', 'dc', 'driver'];

      roles.forEach((r) => {
        SYSTEM_MENUS.forEach((menu) => {
          const isMaster = r === 'super_admin';
          const perm = permissions[r]?.[menu.id] || {
            can_view: isMaster || r === 'admin',
            can_create: isMaster || r === 'admin',
            can_edit: isMaster || r === 'admin',
            can_delete: isMaster || r === 'admin',
          };

          upsertRows.push({
            role: r,
            menu_id: menu.id,
            can_view: perm.can_view,
            can_create: perm.can_create,
            can_edit: perm.can_edit,
            can_delete: perm.can_delete,
            updated_at: new Date().toISOString(),
          });
        });
      });

      const { error } = await supabase
        .from('role_menu_permissions')
        .upsert(upsertRows, { onConflict: 'role, menu_id' });

      if (error) throw error;

      set({ isSaving: false });
      return true;
    } catch (err: any) {
      console.error('savePermissions error:', err);
      set({ isSaving: false, error: err.message });
      return false;
    }
  },

  hasMenuAccess: (role, menuId) => {
    if (!role) return false;
    // Super Admin always has unrestricted access to all menus
    if (role === 'super_admin') return true;

    const rolePerms = get().permissions[role];
    if (!rolePerms) return false;

    // Direct permission check
    if (rolePerms[menuId]?.can_view) return true;

    // If it's a parent menu, grant access if any of its registered sub-menus has can_view
    const hasAnySubAccess = SYSTEM_MENUS.some(
      m => m.parentId === menuId && rolePerms[m.id]?.can_view === true
    );
    if (hasAnySubAccess) return true;

    return false;
  },

  hasOperationAccess: (role, menuId, operation) => {
    if (!role) return false;
    if (role === 'super_admin') return true;

    const rolePerms = get().permissions[role];
    if (!rolePerms || !rolePerms[menuId]) {
      return false;
    }
    const key = `can_${operation}` as keyof MenuPermission;
    return !!rolePerms[menuId][key];
  },
}));

