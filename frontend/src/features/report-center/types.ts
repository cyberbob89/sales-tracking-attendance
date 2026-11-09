export type AttendanceStatusType = 'Hadir' | 'Terlambat' | 'Cuti' | 'Izin' | 'Sakit';

export interface AttendanceRecapRow {
  id: string;
  user_id: string;
  nik: string;
  nama: string;
  jabatan: string;
  penempatan: string;
  tanggal: string;
  clock_in: string;
  clock_out: string;
  status: AttendanceStatusType;
  keterangan: string;
  source: 'attendance' | 'leave';
}

export interface AttendanceRecapSummary {
  totalRecords: number;
  totalHadir: number;
  totalTerlambat: number;
  totalCuti: number;
  totalIzin: number;
  totalSakit: number;
}

