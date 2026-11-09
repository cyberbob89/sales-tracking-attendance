import React, { useState, useEffect, useMemo } from 'react';
import {
  FileSpreadsheet,
  Download,
  Calendar,
  Users,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  HeartPulse,
  Palmtree,
  FileText,
  RefreshCw,
  Store,
  Layers,
  ArrowUpDown
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from '../../../lib/supabase';
import { AttendanceRecapRow, AttendanceRecapSummary, AttendanceStatusType } from '../types';

export const AttendanceRecapTab: React.FC = () => {
  const [dataRows, setDataRows] = useState<AttendanceRecapRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Date Filter (Default: 1st of current month until today)
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
  const [startDate, setStartDate] = useState<string>(
    firstDay.toISOString().split('T')[0]
  );
  const [endDate, setEndDate] = useState<string>(
    today.toISOString().split('T')[0]
  );

  // Quick filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [userFilter, setUserFilter] = useState<string>('all');
  const [storeFilter, setStoreFilter] = useState<string>('all');

  // Options for dropdowns
  const [userOptions, setUserOptions] = useState<{ id: string; name: string }[]>([]);
  const [storeOptions, setStoreOptions] = useState<{ id: string; name: string }[]>([]);

  // Tolerance config for check-in on-time (default 08:30 WIB)
  const ON_TIME_CUTOFF_HOUR = 8;
  const ON_TIME_CUTOFF_MINUTE = 30;

  const fetchRecapData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      // 1. Fetch Users profiles with assignments
      const { data: profiles, error: profErr } = await supabase
        .from('profiles')
        .select(`
          id,
          nik,
          full_name,
          email,
          role,
          user_store_assignments (
            store:stores (id, store_name, store_code)
          )
        `)
        .order('full_name', { ascending: true });

      if (profErr) throw profErr;

      const userMap = new Map<string, any>();
      const userList: { id: string; name: string }[] = [];
      (profiles || []).forEach((p: any) => {
        const assignedStore =
          p.user_store_assignments && p.user_store_assignments.length > 0
            ? p.user_store_assignments[0]?.store?.store_name || 'Toko Cabang'
            : 'Belum Ditempatkan';

        userMap.set(p.id, {
          nik: p.nik || '-',
          name: p.full_name || p.email,
          role: p.role || 'sales',
          store: assignedStore
        });

        userList.push({ id: p.id, name: p.full_name || p.email });
      });
      setUserOptions(userList);

      // 2. Fetch Stores for filter
      const { data: storesData } = await supabase
        .from('stores')
        .select('id, store_name')
        .order('store_name', { ascending: true });
      if (storesData) {
        setStoreOptions(storesData.map(s => ({ id: s.id, name: s.store_name })));
      }

      // 3. Fetch Attendances within date range
      const { data: attendances, error: attErr } = await supabase
        .from('attendances')
        .select(`
          id,
          user_id,
          date,
          check_in_time,
          check_out_time,
          notes,
          store:stores (store_name)
        `)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: false });

      if (attErr) throw attErr;

      // 4. Fetch Approved Leave Requests within or overlapping date range
      const { data: leaves, error: leaveErr } = await supabase
        .from('leave_requests')
        .select(`
          id,
          user_id,
          leave_type,
          start_date,
          end_date,
          reason,
          status
        `)
        .eq('status', 'approved')
        .lte('start_date', endDate)
        .gte('end_date', startDate);

      if (leaveErr) throw leaveErr;

      const recapRows: AttendanceRecapRow[] = [];
      const loggedAttendanceKeys = new Set<string>();

      // Process Attendances
      (attendances || []).forEach((att: any) => {
        const userInfo = userMap.get(att.user_id) || {
          nik: '-',
          name: 'Karyawan',
          role: 'sales',
          store: att.store?.store_name || '-'
        };

        const storeName = att.store?.store_name || userInfo.store;

        let status: AttendanceStatusType = 'Hadir';
        let clockInStr = '-';
        let clockOutStr = '-';

        if (att.check_in_time) {
          const checkInDate = new Date(att.check_in_time);
          clockInStr = checkInDate.toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          });

          // Check if late (after 08:30)
          const hours = checkInDate.getHours();
          const minutes = checkInDate.getMinutes();
          if (
            hours > ON_TIME_CUTOFF_HOUR ||
            (hours === ON_TIME_CUTOFF_HOUR && minutes > ON_TIME_CUTOFF_MINUTE)
          ) {
            status = 'Terlambat';
          }
        }

        if (att.check_out_time) {
          const checkOutDate = new Date(att.check_out_time);
          clockOutStr = checkOutDate.toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          });
        }

        const dateStr = att.date;
        const key = `${att.user_id}_${dateStr}`;
        loggedAttendanceKeys.add(key);

        recapRows.push({
          id: `att_${att.id}`,
          user_id: att.user_id,
          nik: userInfo.nik,
          nama: userInfo.name,
          jabatan: userInfo.role === 'team_leader' ? 'Team Leader' : userInfo.role === 'admin' ? 'Administrator' : 'Sales Staf',
          penempatan: storeName,
          tanggal: dateStr,
          clock_in: clockInStr,
          clock_out: clockOutStr,
          status: status,
          keterangan: att.notes || (status === 'Terlambat' ? 'Datang melewati batas 08:30' : 'Hadir tepat waktu'),
          source: 'attendance'
        });
      });

      // Process Leave / Permission / Sick days
      (leaves || []).forEach((lv: any) => {
        const userInfo = userMap.get(lv.user_id) || {
          nik: '-',
          name: 'Karyawan',
          role: 'sales',
          store: '-'
        };

        // Determine status type from leave_type
        let leaveStatus: AttendanceStatusType = 'Izin';
        const typeStr = (lv.leave_type || '').toLowerCase();
        if (typeStr.includes('sakit')) {
          leaveStatus = 'Sakit';
        } else if (typeStr.includes('cuti')) {
          leaveStatus = 'Cuti';
        } else {
          leaveStatus = 'Izin';
        }

        // Loop over each day of the leave that intersects [startDate, endDate]
        const curDate = new Date(lv.start_date);
        const endLvDate = new Date(lv.end_date);
        const startFilter = new Date(startDate);
        const endFilter = new Date(endDate);

        while (curDate <= endLvDate) {
          if (curDate >= startFilter && curDate <= endFilter) {
            const dateIso = curDate.toISOString().split('T')[0];
            const key = `${lv.user_id}_${dateIso}`;

            // Only add if employee did not already have a check-in on this date
            if (!loggedAttendanceKeys.has(key)) {
              recapRows.push({
                id: `lv_${lv.id}_${dateIso}`,
                user_id: lv.user_id,
                nik: userInfo.nik,
                nama: userInfo.name,
                jabatan: userInfo.role === 'team_leader' ? 'Team Leader' : userInfo.role === 'admin' ? 'Administrator' : 'Sales Staf',
                penempatan: userInfo.store,
                tanggal: dateIso,
                clock_in: '-',
                clock_out: '-',
                status: leaveStatus,
                keterangan: lv.reason || `Disetujui: ${lv.leave_type?.replace('_', ' ')}`,
                source: 'leave'
              });
              loggedAttendanceKeys.add(key);
            }
          }
          curDate.setDate(curDate.getDate() + 1);
        }
      });

      // Sort rows by tanggal descending, then nama ascending
      recapRows.sort((a, b) => {
        if (b.tanggal !== a.tanggal) {
          return b.tanggal.localeCompare(a.tanggal);
        }
        return a.nama.localeCompare(b.nama);
      });

      setDataRows(recapRows);
    } catch (err: any) {
      console.error('Error fetching attendance recap:', err);
      setErrorMsg(err.message || 'Gagal memuat rekap absensi karyawan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecapData();
  }, [startDate, endDate]);

  // Filtered rows
  const filteredRows = useMemo(() => {
    return dataRows.filter(row => {
      const matchSearch =
        row.nama.toLowerCase().includes(searchTerm.toLowerCase()) ||
        row.nik.toLowerCase().includes(searchTerm.toLowerCase()) ||
        row.penempatan.toLowerCase().includes(searchTerm.toLowerCase()) ||
        row.keterangan.toLowerCase().includes(searchTerm.toLowerCase());

      const matchStatus = statusFilter === 'all' || row.status === statusFilter;
      const matchUser = userFilter === 'all' || row.user_id === userFilter;
      const matchStore = storeFilter === 'all' || row.penempatan.toLowerCase().includes(storeFilter.toLowerCase());

      return matchSearch && matchStatus && matchUser && matchStore;
    });
  }, [dataRows, searchTerm, statusFilter, userFilter, storeFilter]);

  // KPI Summary
  const summary: AttendanceRecapSummary = useMemo(() => {
    let totalHadir = 0;
    let totalTerlambat = 0;
    let totalCuti = 0;
    let totalIzin = 0;
    let totalSakit = 0;

    dataRows.forEach(r => {
      if (r.status === 'Hadir') totalHadir++;
      else if (r.status === 'Terlambat') totalTerlambat++;
      else if (r.status === 'Cuti') totalCuti++;
      else if (r.status === 'Izin') totalIzin++;
      else if (r.status === 'Sakit') totalSakit++;
    });

    return {
      totalRecords: dataRows.length,
      totalHadir,
      totalTerlambat,
      totalCuti,
      totalIzin,
      totalSakit
    };
  }, [dataRows]);

  // Export to Excel (.xlsx)
  const handleExportExcel = () => {
    if (filteredRows.length === 0) return;

    const dataToExport = filteredRows.map((row, index) => ({
      No: index + 1,
      'NIK Karyawan': row.nik,
      'Nama Karyawan': row.nama,
      Jabatan: row.jabatan,
      'Penempatan Toko': row.penempatan,
      Tanggal: row.tanggal,
      'Clock-In': row.clock_in,
      'Clock-Out': row.clock_out,
      Status: row.status,
      Keterangan: row.keterangan
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);

    // Auto-fit column widths
    const columnWidths = [
      { wch: 6 },  // No
      { wch: 18 }, // NIK Karyawan
      { wch: 25 }, // Nama Karyawan
      { wch: 16 }, // Jabatan
      { wch: 28 }, // Penempatan Toko
      { wch: 14 }, // Tanggal
      { wch: 12 }, // Clock-In
      { wch: 12 }, // Clock-Out
      { wch: 14 }, // Status
      { wch: 40 }  // Keterangan
    ];
    worksheet['!cols'] = columnWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Rekap Absensi & Cuti');

    XLSX.writeFile(
      workbook,
      `Rekap_Absensi_${startDate}_sd_${endDate}.xlsx`
    );
  };

  // Helper Badge Color
  const getStatusBadge = (status: AttendanceStatusType) => {
    switch (status) {
      case 'Hadir':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Hadir
          </span>
        );
      case 'Terlambat':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
            <Clock className="w-3.5 h-3.5" />
            Terlambat
          </span>
        );
      case 'Cuti':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
            <Palmtree className="w-3.5 h-3.5" />
            Cuti
          </span>
        );
      case 'Izin':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
            <FileText className="w-3.5 h-3.5" />
            Izin
          </span>
        );
      case 'Sakit':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-rose-500/20 text-rose-300 border border-rose-500/40">
            <HeartPulse className="w-3.5 h-3.5" />
            Sakit
          </span>
        );
      default:
        return <span>{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-800/80 backdrop-blur border border-slate-700/80 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 bg-cyan-500/20 text-cyan-400 rounded-xl border border-cyan-500/30">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-white tracking-wide">
                Rekap Absensi & Kehadiran Karyawan
              </h2>
            </div>
            <p className="text-slate-400 text-sm max-w-3xl leading-relaxed">
              Penarikan data rekapitulasi kehadiran, keterlambatan, cuti tahunan, izin kerja, dan istirahat sakit
              karyawan berdasarkan filter tanggal date picker. Hasil penarikan dapat langsung di-export ke format Excel (.xlsx).
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchRecapData}
              className="px-3.5 py-2.5 bg-slate-700/80 hover:bg-slate-700 text-slate-200 rounded-xl font-medium transition flex items-center gap-2 border border-slate-600/80 text-sm"
              title="Refresh Data"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
            <button
              onClick={handleExportExcel}
              disabled={filteredRows.length === 0}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-medium transition flex items-center gap-2 shadow-lg shadow-emerald-600/30 text-sm disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Export Excel (.xlsx)
            </button>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {errorMsg && (
        <div className="p-4 bg-red-500/15 border border-red-500/40 text-red-400 rounded-xl flex items-center gap-3 text-sm">
          <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl">
          <div className="text-xs text-slate-400 font-medium mb-1">Total Catatan</div>
          <div className="text-2xl font-bold text-white font-mono">{summary.totalRecords}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Semua status</div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl">
          <div className="text-xs text-emerald-400 font-medium mb-1">Hadir Tepat Waktu</div>
          <div className="text-2xl font-bold text-emerald-400 font-mono">{summary.totalHadir}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">&le; 08:30 WIB</div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl">
          <div className="text-xs text-amber-400 font-medium mb-1">Terlambat</div>
          <div className="text-2xl font-bold text-amber-400 font-mono">{summary.totalTerlambat}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">&gt; 08:30 WIB</div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl">
          <div className="text-xs text-cyan-400 font-medium mb-1">Cuti Karyawan</div>
          <div className="text-2xl font-bold text-cyan-400 font-mono">{summary.totalCuti}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Cuti resmi approved</div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl">
          <div className="text-xs text-indigo-400 font-medium mb-1">Izin Kerja</div>
          <div className="text-2xl font-bold text-indigo-400 font-mono">{summary.totalIzin}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Izin keperluan approved</div>
        </div>

        <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl">
          <div className="text-xs text-rose-400 font-medium mb-1">Sakit</div>
          <div className="text-2xl font-bold text-rose-400 font-mono">{summary.totalSakit}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Surat dokter approved</div>
        </div>
      </div>

      {/* Date Picker & Filter Controls */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Date Picker Start Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-cyan-400" />
              <span>Tanggal Mulai (Start Date)</span>
            </label>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-cyan-500 font-mono"
            />
          </div>

          {/* Date Picker End Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-cyan-400" />
              <span>Tanggal Selesai (End Date)</span>
            </label>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-cyan-500 font-mono"
            />
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-cyan-400" />
              <span>Filter Status Kehadiran</span>
            </label>
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-cyan-500"
            >
              <option value="all">Semua Status (Hadir, Terlambat, Cuti, Izin, Sakit)</option>
              <option value="Hadir">Hadir Tepat Waktu</option>
              <option value="Terlambat">Terlambat (&gt; 08:30)</option>
              <option value="Cuti">Cuti</option>
              <option value="Izin">Izin</option>
              <option value="Sakit">Sakit</option>
            </select>
          </div>

          {/* Employee Filter */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-cyan-400" />
              <span>Filter Karyawan Spesifik</span>
            </label>
            <select
              value={userFilter}
              onChange={e => setUserFilter(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-cyan-500"
            >
              <option value="all">Semua Karyawan</option>
              {userOptions.map(u => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Second Row: Search & Store filter */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-slate-700/60">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Cari NIK, nama karyawan, penempatan, keterangan..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full bg-slate-900/90 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>
            <select
              value={storeFilter}
              onChange={e => setStoreFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-cyan-500"
            >
              <option value="all">Semua Cabang Toko</option>
              {storeOptions.map(s => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-slate-400">
            Menampilkan <span className="font-semibold text-white">{filteredRows.length}</span> baris rekap kehadiran
          </div>
        </div>
      </div>

      {/* Recap Table */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Clock className="w-5 h-5 text-cyan-400" />
            <span>Tabel Rekapitulasi Absensi Periode {startDate} s/d {endDate}</span>
          </h3>
          <span className="text-xs text-slate-400 font-mono">
            {filteredRows.length} Log Terdata
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-700 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-3 w-12 text-center">No</th>
                <th className="py-3 px-3">NIK Karyawan</th>
                <th className="py-3 px-3">Nama Karyawan</th>
                <th className="py-3 px-3">Jabatan</th>
                <th className="py-3 px-3">Penempatan</th>
                <th className="py-3 px-3 text-center">Tanggal</th>
                <th className="py-3 px-3 text-center">Clock-In</th>
                <th className="py-3 px-3 text-center">Clock-Out</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <div className="inline-block animate-spin rounded-full h-7 w-7 border-t-2 border-b-2 border-cyan-500 mb-2"></div>
                    <div>Menarik data rekap absensi, cuti, izin & sakit...</div>
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    Tidak ada data absensi atau pengajuan cuti/izin/sakit pada rentang tanggal yang dipilih.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-slate-700/30 transition">
                    <td className="py-3 px-3 text-center text-slate-500 font-mono text-[11px]">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-slate-300">
                      {row.nik}
                    </td>
                    <td className="py-3 px-3 font-semibold text-white">
                      {row.nama}
                    </td>
                    <td className="py-3 px-3 text-slate-300 capitalize">
                      {row.jabatan}
                    </td>
                    <td className="py-3 px-3 text-slate-300">
                      <div className="flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                        <span className="truncate max-w-[180px]" title={row.penempatan}>{row.penempatan}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center font-mono text-slate-200">
                      {row.tanggal}
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-semibold text-emerald-400">
                      {row.clock_in}
                    </td>
                    <td className="py-3 px-3 text-center font-mono font-semibold text-cyan-300">
                      {row.clock_out}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {getStatusBadge(row.status)}
                    </td>
                    <td className="py-3 px-3 text-slate-400 max-w-xs">
                      <div className="truncate" title={row.keterangan}>
                        {row.keterangan}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

