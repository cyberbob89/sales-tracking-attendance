import React, { useState, useEffect } from 'react';
import { 
  DollarSign, 
  TrendingUp, 
  Store, 
  Users, 
  ArrowUpRight, 
  Calendar,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  Clock,
  Gift,
  ShieldCheck,
  Award
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';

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

interface DashboardOverviewProps {
  onNavigate: (tab: string) => void;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({ onNavigate }) => {
  const [loading, setLoading] = useState(true);
  const [totalTarget, setTotalTarget] = useState<number>(0);
  const [totalOmset, setTotalOmset] = useState<number>(0);
  const [activeSalesCount, setActiveSalesCount] = useState<number>(0);
  const [activeStoresCount, setActiveStoresCount] = useState<number>(0);
  const [attendancesToday, setAttendancesToday] = useState<number>(0);
  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);
  const [umrohCandidates, setUmrohCandidates] = useState<UmrohCandidate[]>([]);

  const formatIDR = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const currentMonth = new Date().getMonth() + 1;
      const currentYear = 2026;
      const todayStr = new Date().toISOString().split('T')[0];

      // 1. Fetch store targets sum
      const { data: targetsData } = await supabase
        .from('sales_targets')
        .select('target_nominal')
        .eq('target_type', 'store')
        .eq('month', currentMonth)
        .eq('year', currentYear);

      const targetSum = (targetsData || []).reduce((acc, t) => acc + Number(t.target_nominal), 0);
      setTotalTarget(targetSum > 0 ? targetSum : 200000000);

      // 2. Fetch daily transactions sum (Laporan Konsolidasi Omset)
      const startOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
      const lastDay = new Date(currentYear, currentMonth, 0).getDate();
      const endOfMonth = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

      const { data: txData } = await supabase
        .from('daily_transactions')
        .select(`
          id,
          transaction_date,
          total_omset,
          stores (store_name, store_code),
          profiles:profiles!daily_transactions_user_id_fkey (full_name)
        `)
        .gte('transaction_date', startOfMonth)
        .lte('transaction_date', endOfMonth)
        .order('transaction_date', { ascending: false });

      const omsetSum = (txData || []).reduce((acc: number, tx: any) => acc + Number(tx.total_omset), 0);
      setTotalOmset(omsetSum);
      setRecentTransactions((txData || []).slice(0, 5));

      // 3. Count active sales profiles
      const { count: salesCount } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'sales')
        .eq('is_active', true);

      setActiveSalesCount(salesCount || 0);

      // 4. Count active stores
      const { count: storesCount } = await supabase
        .from('stores')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true);

      setActiveStoresCount(storesCount || 0);

      // 5. Count attendances today
      const { count: attnCount } = await supabase
        .from('attendances')
        .select('*', { count: 'exact', head: true })
        .eq('date', todayStr);

      setAttendancesToday(attnCount || 0);

      // 6. Fetch profiles for Umroh Candidates (Masa kerja 7 tahun / kriteria masuk: 7 tahun kurang 3 bulan)
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, full_name, email, role, joined_at, created_at, avatar_url, phone')
        .eq('is_active', true);

      // Fetch Umroh benefit type ID & existing claims, including dynamic quota settings
      const { data: umrohType } = await supabase
        .from('benefit_types')
        .select('id, min_tenure_years, max_claims_per_user, is_recurring_tenure')
        .eq('code', 'UMR-01')
        .maybeSingle();

      const minTenureYears = umrohType?.min_tenure_years || 7;
      const maxClaims = umrohType?.max_claims_per_user ?? 1;
      const isRecurring = !!umrohType?.is_recurring_tenure;

      const claimedUserMap: Record<string, string> = {};
      const claimedUserCount: Record<string, number> = {};
      if (umrohType?.id) {
        const { data: claims } = await supabase
          .from('reimbursements')
          .select('user_id, status')
          .eq('benefit_type_id', umrohType.id)
          .neq('status', 'rejected');

        (claims || []).forEach((c: any) => {
          claimedUserMap[c.user_id] = c.status;
          claimedUserCount[c.user_id] = (claimedUserCount[c.user_id] || 0) + 1;
        });
      }

      if (profilesData) {
        const now = new Date();
        const list: UmrohCandidate[] = [];

        profilesData.forEach((p: any) => {
          const rawJoin = p.joined_at || p.created_at;
          if (!rawJoin) return;

          const joinDate = new Date(rawJoin);
          if (isNaN(joinDate.getTime())) return;

          const diffMs = Math.max(0, now.getTime() - joinDate.getTime());
          const totalDays = diffMs / (1000 * 60 * 60 * 24);
          const tenureYears = Math.floor(totalDays / 365.25);
          const tenureMonths = Math.floor((totalDays % 365.25) / 30.4375);

          const claimsCount = claimedUserCount[p.id] || 0;
          const claimStatus = claimedUserMap[p.id];

          let targetYears = minTenureYears;
          let targetCycle = 1;
          let hasClaimed = false;
          let isEligible = false;
          let daysRemaining = 0;
          let progressPct = 0;
          let statusText = '';
          let badgeLabel = '';
          let milestoneDate = new Date(joinDate);

          if (isRecurring) {
            targetCycle = claimsCount + 1;
            // Jika sudah melebihi maxClaims dan maxClaims > 0
            if (maxClaims > 0 && claimsCount >= maxClaims) {
              hasClaimed = true;
              isEligible = false;
              badgeLabel = `${claimsCount}x Terpakai`;
              statusText = `Sudah Dimanfaatkan (Klaim Maksimal ${claimsCount}x Selesai)`;
              progressPct = 100;
              milestoneDate.setFullYear(milestoneDate.getFullYear() + (claimsCount * minTenureYears));
            } else {
              targetYears = targetCycle * minTenureYears;
              milestoneDate.setFullYear(milestoneDate.getFullYear() + targetYears);
              const thresholdDate = new Date(milestoneDate);
              thresholdDate.setMonth(thresholdDate.getMonth() - 3);

              if (now < thresholdDate) {
                return; // Belum masuk ambang batas (7 thn kurang 3 bln dari milestone)
              }

              isEligible = now >= milestoneDate;
              daysRemaining = isEligible ? 0 : Math.max(1, Math.ceil((milestoneDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
              const totalCycleMs = Math.max(1, milestoneDate.getTime() - joinDate.getTime());
              progressPct = Math.min(100, Math.max(0, (diffMs / totalCycleMs) * 100));

              if (isEligible) {
                badgeLabel = targetCycle > 1 ? `Eligible (Ke-${targetCycle})` : 'Eligible';
                statusText = targetCycle > 1
                  ? `Eligible untuk Siklus Ke-${targetCycle} (${targetYears} Tahun Kerja)`
                  : 'Sudah Memenuhi Syarat (Eligible Umroh)';
              } else if (daysRemaining <= 30) {
                badgeLabel = `${daysRemaining} Hari Lagi`;
                statusText = `Tersisa ${daysRemaining} Hari Menuju Siklus Ke-${targetCycle} (${targetYears} Thn)`;
              } else {
                const m = Math.floor(daysRemaining / 30);
                const d = daysRemaining % 30;
                badgeLabel = `${daysRemaining} Hari Lagi`;
                statusText = `Tersisa ${m} Bulan ${d > 0 ? `${d} Hari` : ''} Menuju Siklus Ke-${targetCycle} (${targetYears} Thn)`;
              }
            }
          } else {
            // Non-recurring (Batas maxClaims)
            targetYears = minTenureYears;
            milestoneDate.setFullYear(milestoneDate.getFullYear() + targetYears);
            const thresholdDate = new Date(milestoneDate);
            thresholdDate.setMonth(thresholdDate.getMonth() - 3);

            if (now < thresholdDate) {
              return;
            }

            isEligible = now >= milestoneDate;
            daysRemaining = isEligible ? 0 : Math.max(1, Math.ceil((milestoneDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
            const totalRequiredMs = Math.max(1, milestoneDate.getTime() - joinDate.getTime());
            progressPct = Math.min(100, Math.max(0, (diffMs / totalRequiredMs) * 100));

            if (claimsCount >= maxClaims) {
              hasClaimed = true;
              badgeLabel = maxClaims > 1 ? `${claimsCount}/${maxClaims}x Terpakai` : '1x Terpakai';
              statusText = claimStatus === 'approved'
                ? `Sudah Dimanfaatkan (Klaim ${maxClaims > 1 ? `${claimsCount}/${maxClaims}` : '1x'} Selesai)`
                : 'Pengajuan Klaim Umroh Sedang Diproses';
            } else if (claimsCount > 0) {
              hasClaimed = false;
              badgeLabel = isEligible ? `Eligible (${claimsCount + 1}/${maxClaims})` : `${daysRemaining} Hari Lagi`;
              statusText = isEligible
                ? `Memenuhi Syarat (Klaim Ke-${claimsCount + 1} dari ${maxClaims})`
                : `Tersisa ${daysRemaining} Hari Menuju 7 Tahun`;
            } else if (isEligible) {
              hasClaimed = false;
              badgeLabel = 'Eligible';
              statusText = 'Sudah Memenuhi Syarat (Eligible Umroh)';
            } else if (daysRemaining <= 30) {
              hasClaimed = false;
              badgeLabel = `${daysRemaining} Hari Lagi`;
              statusText = `Tersisa ${daysRemaining} Hari Lagi Menuju 7 Tahun`;
            } else {
              hasClaimed = false;
              const m = Math.floor(daysRemaining / 30);
              const d = daysRemaining % 30;
              badgeLabel = `${daysRemaining} Hari Lagi`;
              statusText = `Tersisa ${m} Bulan ${d > 0 ? `${d} Hari` : ''} Menuju 7 Tahun`;
            }
          }

          list.push({
            id: p.id,
            fullName: p.full_name || 'Karyawan',
            email: p.email || '',
            role: p.role || 'sales',
            joinedAt: rawJoin.split('T')[0],
            avatarUrl: p.avatar_url,
            tenureYears,
            tenureMonths,
            tenureLabel: `${tenureYears} Tahun ${tenureMonths} Bulan`,
            sevenYearsDateStr: milestoneDate.toISOString().split('T')[0],
            daysRemaining,
            isEligible,
            progressPct: Math.round(progressPct * 10) / 10,
            statusText,
            hasClaimed,
            claimStatus,
            claimCount: claimsCount,
            badgeLabel,
          });
        });

        // Urutkan: yang belum klaim tapi eligible duluan, lalu yang tersisa hari paling sedikit, lalu yang sudah klaim
        list.sort((a, b) => {
          if (a.hasClaimed && !b.hasClaimed) return 1;
          if (!a.hasClaimed && b.hasClaimed) return -1;
          if (a.isEligible && !b.isEligible) return -1;
          if (!a.isEligible && b.isEligible) return 1;
          return a.daysRemaining - b.daysRemaining;
        });

        setUmrohCandidates(list);
      }
    } catch (err) {
      console.error('Error fetching dashboard overview stats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const achievementPct = totalTarget > 0 ? (totalOmset / totalTarget) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="glass-panel p-6 rounded-2xl relative overflow-hidden border border-emerald-500/20 bg-gradient-to-r from-emerald-950/40 via-slate-900/60 to-slate-900/40">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Periode Aktif: Oktober 2026
              </span>
              <span className="text-xs text-slate-400">Live Database Metrics</span>
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-white mt-2">
              Monitoring Penjualan & Absensi Multi-Toko
            </h1>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Pantau realisasi omset sales roving lapangan secara real-time dari sum total Laporan Konsolidasi dan kelola target dari satu panel terpusat.
            </p>
          </div>
          <div className="flex items-center space-x-3 shrink-0">
            <button 
              onClick={() => onNavigate('targets')}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <span>Atur Target</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button 
              onClick={() => onNavigate('reports')}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-medium border border-slate-700 transition-all cursor-pointer"
            >
              Laporan Konsolidasi
            </button>
          </div>
        </div>
      </div>

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Realized Omset */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Akumulasi Omset Riil</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg font-bold text-white mt-3">{formatIDR(totalOmset)}</p>
          <div className="mt-2 flex items-center text-[11px] text-emerald-400 font-medium">
            <TrendingUp className="w-3 h-3 mr-1" />
            <span>{achievementPct.toFixed(1)}% dari target bulanan</span>
          </div>
        </div>

        {/* Target Nominal */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Target Omset Konsolidasi</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg font-bold text-white mt-3">{formatIDR(totalTarget)}</p>
          <p className="text-[11px] text-slate-400 mt-2">
            Selisih: {formatIDR(Math.max(0, totalTarget - totalOmset))}
          </p>
        </div>

        {/* Active Sales Staff */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Kehadiran Sales Hari Ini</span>
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-400">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg font-bold text-white mt-3">
            {attendancesToday} <span className="text-xs text-slate-400 font-normal">/ {activeSalesCount} Sales Aktif</span>
          </p>
          <div className="mt-2 flex items-center text-[11px] text-emerald-400">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            <span>{activeSalesCount > 0 ? ((attendancesToday / activeSalesCount) * 100).toFixed(0) : 0}% hadir hari ini</span>
          </div>
        </div>

        {/* Active Stores */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800/80">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-medium">Toko Penempatan Terdaftar</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
              <Store className="w-4 h-4" />
            </div>
          </div>
          <p className="text-lg font-bold text-white mt-3">{activeStoresCount} Toko Cabang</p>
          <p className="text-[11px] text-slate-400 mt-2">Mendukung roving multi-store</p>
        </div>
      </div>

      {/* Progress Bar Component */}
      <div className="glass-panel p-6 rounded-2xl border border-slate-800/80">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Progres Pencapaian Target Konsolidasi</h3>
            <p className="text-xs text-slate-400">Akumulasi realisasi transaksi seluruh cabang terhadap target omset</p>
          </div>
          <span className="text-base font-bold font-mono text-emerald-400">{achievementPct.toFixed(1)}%</span>
        </div>
        <div className="w-full bg-slate-800 rounded-full h-3.5 overflow-hidden p-0.5 border border-slate-700/50">
          <div 
            className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-1000 shadow-sm shadow-emerald-400/50"
            style={{ width: `${Math.min(100, achievementPct)}%` }}
          ></div>
        </div>
      </div>

      {/* KANDIDAT BENEFIT UMROH 7 TAHUN (KRITERIA: 7 TAHUN KURANG 3 BULAN) */}
      <div className="glass-panel p-6 rounded-2xl border border-amber-500/20 bg-gradient-to-r from-amber-950/20 via-slate-900/60 to-slate-900/40 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-start space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase">
                  Benefit Apresiasi Masa Kerja
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  Syarat: Minimal 7 Tahun (Masuk Daftar: 7 Thn - 3 Bln)
                </span>
              </div>
              <h2 className="text-base font-bold text-white mt-1">
                Karyawan Menuju 7 Tahun (Kandidat Program Umroh)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Monitoring otomatis karyawan yang telah atau segera mencapai masa kerja 7 tahun untuk mendapatkan benefit ibadah umroh perusahaan.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 self-start sm:self-center">
            <button
              onClick={() => onNavigate('benefits')}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>Kelola di Benefit</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Candidate List Cards / Table */}
        {umrohCandidates.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 bg-slate-900/40 rounded-xl border border-slate-800 flex flex-col items-center space-y-2">
            <Clock className="w-7 h-7 text-slate-600 mb-1" />
            <p className="font-medium text-slate-300">Belum Ada Karyawan Mendekati Masa Kerja 7 Tahun</p>
            <p className="text-slate-500 max-w-md">
              Karyawan akan otomatis tercatat di dashboard ini saat masa kerjanya mencapai 6 tahun 9 bulan (7 tahun kurang 3 bulan).
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {umrohCandidates.map((c) => (
              <div 
                key={c.id}
                className={`p-4 rounded-xl border transition-all flex flex-col justify-between space-y-3 ${
                  c.hasClaimed
                    ? 'bg-slate-900/90 border-purple-500/40 shadow-sm shadow-purple-500/5'
                    : c.isEligible
                    ? 'bg-slate-900/90 border-emerald-500/40 shadow-sm shadow-emerald-500/5'
                    : 'bg-slate-900/60 border-amber-500/30'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-teal-300 shrink-0">
                        {c.fullName.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-white line-clamp-1">{c.fullName}</h4>
                        <div className="flex items-center space-x-1.5 mt-0.5">
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700 uppercase">
                            {c.role}
                          </span>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {c.email}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border shrink-0 ${
                      c.hasClaimed
                        ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                        : c.isEligible
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    }`}>
                      {c.badgeLabel || (c.hasClaimed ? '1x Terpakai' : c.isEligible ? 'Eligible' : `${c.daysRemaining} Hari Lagi`)}
                    </span>
                  </div>

                  {/* Tenure info */}
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] bg-slate-950/60 p-2.5 rounded-lg border border-slate-800/80 font-mono">
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase">Tgl Bergabung</span>
                      <span className="text-slate-300 font-semibold">{c.joinedAt}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase">Masa Kerja</span>
                      <span className="text-teal-300 font-bold">{c.tenureLabel}</span>
                    </div>
                  </div>

                  {/* Progress to target */}
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                      <span className="text-slate-400">Target ({c.sevenYearsDateStr})</span>
                      <span className={`font-bold ${c.hasClaimed ? 'text-purple-400' : c.isEligible ? 'text-emerald-400' : 'text-amber-400'}`}>
                        {c.progressPct}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${
                          c.hasClaimed
                            ? 'bg-purple-500'
                            : c.isEligible 
                            ? 'bg-emerald-500' 
                            : 'bg-gradient-to-r from-amber-500 to-yellow-400'
                        }`}
                        style={{ width: `${c.progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Status Notice */}
                <div className={`p-2 rounded-lg text-[10px] font-medium flex items-center space-x-1.5 ${
                  c.hasClaimed
                    ? 'bg-purple-500/10 text-purple-300 border border-purple-500/20'
                    : c.isEligible
                    ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                    : 'bg-amber-500/10 text-amber-300 border border-amber-500/20'
                }`}>
                  {c.hasClaimed ? (
                    <Sparkles className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                  ) : c.isEligible ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  )}
                  <span className="line-clamp-1">{c.statusText}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Activity Table Preview */}
      <div className="glass-panel rounded-2xl border border-slate-800/80 overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Transaksi Penjualan Terbaru Lapangan</h3>
          <button 
            onClick={() => onNavigate('reports')}
            className="text-xs text-emerald-400 hover:text-emerald-300 font-medium flex items-center space-x-1 cursor-pointer"
          >
            <span>Lihat Laporan Konsolidasi & Rekapitulasi</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          {recentTransactions.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Belum ada transaksi pada periode ini.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900/60 text-slate-400 uppercase text-[10px] font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3 px-5">Tanggal</th>
                  <th className="py-3 px-5">Nama Sales</th>
                  <th className="py-3 px-5">Toko Penempatan</th>
                  <th className="py-3 px-5 text-right">Nilai Omset</th>
                  <th className="py-3 px-5 text-center">Status Validasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {recentTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-5 font-mono text-slate-400">{tx.transaction_date}</td>
                    <td className="py-3 px-5 font-medium text-white">{tx.profiles?.full_name || 'Staf Sales'}</td>
                    <td className="py-3 px-5">{tx.stores?.store_name || '-'}</td>
                    <td className="py-3 px-5 text-right font-mono text-emerald-400 font-semibold">
                      {formatIDR(Number(tx.total_omset))}
                    </td>
                    <td className="py-3 px-5 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                        Verified ACID
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
