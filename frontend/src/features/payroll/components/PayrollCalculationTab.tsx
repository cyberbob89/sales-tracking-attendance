import React, { useState, useEffect, useMemo } from 'react';
import {
  DollarSign,
  Plus,
  Calendar,
  Users,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  FileText,
  Printer,
  Edit3,
  Clock,
  Shield,
  Percent,
  Download,
  Trash2,
  ChevronRight,
  ArrowLeft,
  Check,
  TrendingUp,
  CreditCard
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { PayrollRun, PayrollItem, OvertimeSetting, BpjsSetting, Pph21Setting } from '../types';

export const PayrollCalculationTab: React.FC = () => {
  // Periods (Runs) State
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [selectedRun, setSelectedRun] = useState<PayrollRun | null>(null);
  const [items, setItems] = useState<PayrollItem[]>([]);
  const [loadingRuns, setLoadingRuns] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);

  // Settings State for Calculation
  const [overtimeSettings, setOvertimeSettings] = useState<OvertimeSetting[]>([]);
  const [bpjsSetting, setBpjsSetting] = useState<BpjsSetting | null>(null);
  const [pph21Settings, setPph21Settings] = useState<Pph21Setting[]>([]);

  // Messages
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal Create Run
  const [isCreateRunOpen, setIsCreateRunOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const now = new Date();
  const [newRunPeriod, setNewRunPeriod] = useState({
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    name: `Payroll Periode ${now.toLocaleString('id-ID', { month: 'long' })} ${now.getFullYear()}`,
    start_date: new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0],
    end_date: new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0]
  });

  // Modal Edit Item
  const [isEditItemOpen, setIsEditItemOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PayrollItem | null>(null);
  const [editForm, setEditForm] = useState({
    basic_salary: 0,
    overtime_hours: 0,
    overtime_rate_per_hour: 25000,
    allowances: 0,
    sales_incentive: 0,
    focus_product_incentive: 0,
    other_deductions: 0,
    notes: '',
    payment_status: 'unpaid' as 'unpaid' | 'paid'
  });

  // Modal Payslip View
  const [isPayslipOpen, setIsPayslipOpen] = useState(false);
  const [payslipItem, setPayslipItem] = useState<PayrollItem | null>(null);

  // Search & Filter items
  const [itemSearch, setItemSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  // Load Runs and Settings on Mount
  useEffect(() => {
    fetchRuns();
    fetchCalculationSettings();
  }, []);

  const fetchRuns = async () => {
    setLoadingRuns(true);
    try {
      const { data, error } = await supabase
        .from('payroll_runs')
        .select('*')
        .order('period_year', { ascending: false })
        .order('period_month', { ascending: false });

      if (error) throw error;
      setRuns(data || []);
      if (data && data.length > 0 && !selectedRun) {
        handleSelectRun(data[0]);
      }
    } catch (err: any) {
      console.error('Error fetching payroll runs:', err);
      setErrorMsg('Gagal memuat daftar periode payroll.');
    } finally {
      setLoadingRuns(false);
    }
  };

  const fetchCalculationSettings = async () => {
    try {
      const [otRes, bpjsRes, pphRes] = await Promise.all([
        supabase.from('payroll_overtime_settings').select('*').eq('is_active', true),
        supabase.from('payroll_bpjs_settings').select('*').eq('is_active', true).limit(1),
        supabase.from('payroll_pph21_settings').select('*').eq('is_active', true).order('min_gross_income', { ascending: true })
      ]);

      if (otRes.data) setOvertimeSettings(otRes.data);
      if (bpjsRes.data && bpjsRes.data.length > 0) setBpjsSetting(bpjsRes.data[0]);
      if (pphRes.data) setPph21Settings(pphRes.data);
    } catch (err: any) {
      console.error('Error fetching calculation settings:', err);
    }
  };

  const handleSelectRun = async (run: PayrollRun) => {
    setSelectedRun(run);
    setLoadingItems(true);
    try {
      const { data, error } = await supabase
        .from('payroll_items')
        .select('*')
        .eq('payroll_run_id', run.id)
        .order('employee_name', { ascending: true });

      if (error) throw error;
      setItems(data || []);
    } catch (err: any) {
      console.error('Error fetching payroll items:', err);
      setErrorMsg('Gagal memuat rincian karyawan dalam payroll ini.');
    } finally {
      setLoadingItems(false);
    }
  };

  // Automated Tax Calculation Helper
  const calculatePph21 = (gross: number, settings: Pph21Setting[]) => {
    if (!settings || settings.length === 0) return 0;
    // default category TER A
    const matched = settings.find(s => {
      const min = Number(s.min_gross_income);
      const max = s.max_gross_income !== null && s.max_gross_income !== undefined ? Number(s.max_gross_income) : Infinity;
      return gross >= min && gross <= max;
    });
    if (!matched) return 0;
    return Math.round((gross * Number(matched.pph21_rate_pct)) / 100);
  };

  // Automated BPJS Calculation Helper
  const calculateBpjs = (salary: number, bpjs: BpjsSetting | null) => {
    if (!bpjs) {
      const defaultTk = Math.round(salary * 0.03); // JHT 2% + JP 1%
      const defaultKes = Math.round(Math.min(salary, 12000000) * 0.01); // Kes 1%
      return { tk: defaultTk, kes: defaultKes, total: defaultTk + defaultKes };
    }

    const jhtEmp = salary * (Number(bpjs.bpjs_tk_jht_employee_pct) / 100);
    const jpSalary = Math.min(salary, Number(bpjs.max_salary_bpjs_tk_jp) || 10042300);
    const jpEmp = jpSalary * (Number(bpjs.bpjs_tk_jp_employee_pct) / 100);
    const tkDeduction = Math.round(jhtEmp + jpEmp);

    const kesSalary = Math.min(salary, Number(bpjs.max_salary_bpjs_kes) || 12000000);
    const kesDeduction = Math.round(kesSalary * (Number(bpjs.bpjs_kes_employee_pct) / 100));

    return {
      tk: tkDeduction,
      kes: kesDeduction,
      total: tkDeduction + kesDeduction
    };
  };

  // Generate & Calculate New Payroll Period
  const handleGeneratePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    setErrorMsg(null);

    try {
      // 1. Fetch all active employees
      const { data: users, error: userErr } = await supabase
        .from('profiles')
        .select('id, full_name, email, role, basic_salary, bank_name, bank_account_number, bank_account_holder')
        .order('full_name', { ascending: true });

      if (userErr) throw userErr;
      if (!users || users.length === 0) {
        throw new Error('Tidak ada data karyawan di sistem untuk digenerate.');
      }

      // 1b. Fetch Focus Product Settings for the period
      const { data: focusSettings } = await supabase
        .from('focus_product_settings')
        .select('*')
        .eq('period_month', Number(newRunPeriod.month))
        .eq('period_year', Number(newRunPeriod.year))
        .eq('is_active', true);

      // 1c. Fetch transactions in the period for calculating focus product incentives
      const { data: periodTxs } = await supabase
        .from('daily_transactions')
        .select(`
          user_id,
          daily_transaction_items (
            variant_id,
            quantity,
            subtotal,
            variant:product_variants (product_id)
          )
        `)
        .gte('transaction_date', newRunPeriod.start_date)
        .lte('transaction_date', newRunPeriod.end_date);

      // Default rate lembur
      const defaultOtRate = overtimeSettings.length > 0 ? Number(overtimeSettings[0].rate_per_hour) : 25000;

      // 2. Create Payroll Run Header
      const { data: newRun, error: runErr } = await supabase
        .from('payroll_runs')
        .insert([
          {
            period_month: Number(newRunPeriod.month),
            period_year: Number(newRunPeriod.year),
            period_name: newRunPeriod.name,
            start_date: newRunPeriod.start_date,
            end_date: newRunPeriod.end_date,
            status: 'draft',
            total_employees: users.length,
            total_gross_salary: 0,
            total_deductions: 0,
            total_net_salary: 0
          }
        ])
        .select()
        .single();

      if (runErr) throw runErr;

      // 3. Generate Payroll Items for all users
      let sumGross = 0;
      let sumDeductions = 0;
      let sumNet = 0;

      const payrollItemsToInsert = users.map(user => {
        const basicSalary = Number(user.basic_salary) || 0;
        const overtimeHours = 0; // default 0 hours, editable
        const overtimePay = overtimeHours * defaultOtRate;
        const allowances = 0;

        // Calculate focus product incentive for this user
        let userFocusIncentive = 0;
        if (focusSettings && focusSettings.length > 0 && periodTxs && periodTxs.length > 0) {
          const userTxs = periodTxs.filter((t: any) => t.user_id === user.id);
          focusSettings.forEach((prog: any) => {
            let actualQty = 0;
            let actualOmset = 0;

            userTxs.forEach((t: any) => {
              (t.daily_transaction_items || []).forEach((item: any) => {
                const matchesVariant = prog.variant_id ? item.variant_id === prog.variant_id : true;
                const matchesProduct = item.variant?.product_id === prog.product_id;
                if (matchesVariant && matchesProduct) {
                  actualQty += Number(item.quantity) || 0;
                  actualOmset += Number(item.subtotal) || 0;
                }
              });
            });

            const targetQty = Number(prog.target_qty) || 1;
            const targetNominal = Number(prog.target_nominal) || 0;
            const isQtyReached = actualQty >= targetQty;
            const isNominalReached = targetNominal > 0 ? actualOmset >= targetNominal : true;

            if (isQtyReached && isNominalReached) {
              let progEarned = 0;
              if (prog.reward_type === 'per_unit') {
                progEarned = actualQty * Number(prog.reward_amount);
              } else {
                progEarned = Number(prog.reward_amount);
              }

              const maxCap = prog.max_reward_amount ? Number(prog.max_reward_amount) : 0;
              if (maxCap > 0 && progEarned > maxCap) {
                progEarned = maxCap;
              }

              userFocusIncentive += progEarned;
            }
          });
        }

        const regularSalesIncentive = 0;
        const salesIncentive = regularSalesIncentive;
        const grossSalary = basicSalary + overtimePay + allowances + salesIncentive + userFocusIncentive;

        const bpjs = calculateBpjs(basicSalary, bpjsSetting);
        const pph21 = calculatePph21(grossSalary, pph21Settings);
        const otherDeductions = 0;
        const totalDeductions = bpjs.total + pph21 + otherDeductions;
        const netSalary = Math.max(0, grossSalary - totalDeductions);

        sumGross += grossSalary;
        sumDeductions += totalDeductions;
        sumNet += netSalary;

        return {
          payroll_run_id: newRun.id,
          user_id: user.id,
          employee_name: user.full_name || user.email || 'Tanpa Nama',
          employee_role: user.role || 'sales',
          employee_email: user.email,
          basic_salary: basicSalary,
          overtime_hours: overtimeHours,
          overtime_rate_per_hour: defaultOtRate,
          overtime_pay: overtimePay,
          allowances: allowances,
          sales_incentive: salesIncentive,
          focus_product_incentive: userFocusIncentive,
          gross_salary: grossSalary,
          bpjs_tk_deduction: bpjs.tk,
          bpjs_kes_deduction: bpjs.kes,
          total_bpjs_deduction: bpjs.total,
          pph21_deduction: pph21,
          other_deductions: otherDeductions,
          total_deductions: totalDeductions,
          net_salary: netSalary,
          bank_name: user.bank_name || null,
          bank_account_number: user.bank_account_number || null,
          bank_account_holder: user.bank_account_holder || user.full_name || null,
          payment_status: 'unpaid'
        };
      });

      const { error: itemsErr } = await supabase
        .from('payroll_items')
        .insert(payrollItemsToInsert);

      if (itemsErr) throw itemsErr;

      // 4. Update Header with totals
      await supabase
        .from('payroll_runs')
        .update({
          total_gross_salary: sumGross,
          total_deductions: sumDeductions,
          total_net_salary: sumNet
        })
        .eq('id', newRun.id);

      setSuccessMsg(`Periode ${newRun.period_name} berhasil digenerate untuk ${users.length} karyawan!`);
      setIsCreateRunOpen(false);
      await fetchRuns();
      handleSelectRun({
        ...newRun,
        total_gross_salary: sumGross,
        total_deductions: sumDeductions,
        total_net_salary: sumNet
      });
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err: any) {
      console.error('Error generating payroll run:', err);
      setErrorMsg(err.message || 'Gagal membuat periode kalkulasi gaji.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Open Edit Item Modal
  const handleOpenEditItem = (item: PayrollItem) => {
    setEditingItem(item);
    setEditForm({
      basic_salary: Number(item.basic_salary) || 0,
      overtime_hours: Number(item.overtime_hours) || 0,
      overtime_rate_per_hour: Number(item.overtime_rate_per_hour) || 25000,
      allowances: Number(item.allowances) || 0,
      sales_incentive: Number(item.sales_incentive) || 0,
      focus_product_incentive: Number(item.focus_product_incentive) || 0,
      other_deductions: Number(item.other_deductions) || 0,
      notes: item.notes || '',
      payment_status: item.payment_status || 'unpaid'
    });
    setIsEditItemOpen(true);
  };

  // Save Edited Item and Recalculate
  const handleSaveEditItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !selectedRun) return;

    try {
      const basic = Number(editForm.basic_salary);
      const otHours = Number(editForm.overtime_hours);
      const otRate = Number(editForm.overtime_rate_per_hour);
      // Upah lembur dihitung per jam
      const otPay = otHours * otRate;
      const allow = Number(editForm.allowances);
      const incentive = Number(editForm.sales_incentive);
      const focusInc = Number(editForm.focus_product_incentive);
      const gross = basic + otPay + allow + incentive + focusInc;

      // Calculate deductions
      const bpjs = calculateBpjs(basic, bpjsSetting);
      const pph21 = calculatePph21(gross, pph21Settings);
      const other = Number(editForm.other_deductions);
      const totalDed = bpjs.total + pph21 + other;
      const net = Math.max(0, gross - totalDed);

      const updatePayload = {
        basic_salary: basic,
        overtime_hours: otHours,
        overtime_rate_per_hour: otRate,
        overtime_pay: otPay,
        allowances: allow,
        sales_incentive: incentive,
        focus_product_incentive: focusInc,
        gross_salary: gross,
        bpjs_tk_deduction: bpjs.tk,
        bpjs_kes_deduction: bpjs.kes,
        total_bpjs_deduction: bpjs.total,
        pph21_deduction: pph21,
        other_deductions: other,
        total_deductions: totalDed,
        net_salary: net,
        payment_status: editForm.payment_status,
        notes: editForm.notes.trim() || null,
        updated_at: new Date().toISOString()
      };

      const { error } = await supabase
        .from('payroll_items')
        .update(updatePayload)
        .eq('id', editingItem.id);

      if (error) throw error;

      // Update local item list
      const updatedItems = items.map(it =>
        it.id === editingItem.id ? { ...it, ...updatePayload } : it
      );
      setItems(updatedItems);

      // Recalculate run totals
      const newGross = updatedItems.reduce((acc, it) => acc + Number(it.gross_salary), 0);
      const newDed = updatedItems.reduce((acc, it) => acc + Number(it.total_deductions), 0);
      const newNet = updatedItems.reduce((acc, it) => acc + Number(it.net_salary), 0);

      await supabase
        .from('payroll_runs')
        .update({
          total_gross_salary: newGross,
          total_deductions: newDed,
          total_net_salary: newNet,
          updated_at: new Date().toISOString()
        })
        .eq('id', selectedRun.id);

      setSelectedRun(prev =>
        prev
          ? {
              ...prev,
              total_gross_salary: newGross,
              total_deductions: newDed,
              total_net_salary: newNet
            }
          : null
      );

      setSuccessMsg(`Rincian gaji ${editingItem.employee_name} berhasil dikalkulasi ulang.`);
      setIsEditItemOpen(false);
      setTimeout(() => setSuccessMsg(null), 3500);
    } catch (err: any) {
      console.error('Error updating payroll item:', err);
      setErrorMsg('Gagal memperbarui rincian gaji karyawan.');
    }
  };

  // Toggle Payment Status
  const handleTogglePaymentStatus = async (item: PayrollItem) => {
    const nextStatus = item.payment_status === 'paid' ? 'unpaid' : 'paid';
    try {
      const { error } = await supabase
        .from('payroll_items')
        .update({ payment_status: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', item.id);

      if (error) throw error;
      setItems(prev =>
        prev.map(it => (it.id === item.id ? { ...it, payment_status: nextStatus } : it))
      );
      setSuccessMsg(`Status pembayaran ${item.employee_name} diubah menjadi ${nextStatus.toUpperCase()}.`);
      setTimeout(() => setSuccessMsg(null), 2500);
    } catch (err: any) {
      console.error('Error toggling payment status:', err);
      setErrorMsg('Gagal mengubah status transfer gaji.');
    }
  };

  // Change Run Status (Draft / Processed / Approved / Paid)
  const handleChangeRunStatus = async (status: PayrollRun['status']) => {
    if (!selectedRun) return;
    try {
      const { error } = await supabase
        .from('payroll_runs')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', selectedRun.id);

      if (error) throw error;
      setSelectedRun(prev => (prev ? { ...prev, status } : null));
      setRuns(prev => prev.map(r => (r.id === selectedRun.id ? { ...r, status } : r)));
      setSuccessMsg(`Status periode diubah menjadi ${status.toUpperCase()}.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error('Error changing run status:', err);
      setErrorMsg('Gagal mengubah status periode payroll.');
    }
  };

  // Delete Run
  const handleDeleteRun = async (run: PayrollRun) => {
    if (!window.confirm(`Yakin ingin menghapus seluruh kalkulasi ${run.period_name}? Tindakan ini tidak dapat dibatalkan.`)) {
      return;
    }
    try {
      const { error } = await supabase
        .from('payroll_runs')
        .delete()
        .eq('id', run.id);

      if (error) throw error;
      setRuns(prev => prev.filter(r => r.id !== run.id));
      if (selectedRun?.id === run.id) {
        setSelectedRun(null);
        setItems([]);
      }
      setSuccessMsg(`Periode ${run.period_name} berhasil dihapus.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      console.error('Error deleting payroll run:', err);
      setErrorMsg('Gagal menghapus periode payroll.');
    }
  };

  // Open Payslip Modal
  const handleOpenPayslip = (item: PayrollItem) => {
    setPayslipItem(item);
    setIsPayslipOpen(true);
  };

  // Filter items
  const filteredItems = useMemo(() => {
    return items.filter(it => {
      const matchSearch =
        it.employee_name.toLowerCase().includes(itemSearch.toLowerCase()) ||
        (it.employee_email && it.employee_email.toLowerCase().includes(itemSearch.toLowerCase()));
      const matchRole = roleFilter === 'all' || it.employee_role === roleFilter;
      return matchSearch && matchRole;
    });
  }, [items, itemSearch, roleFilter]);

  // Live calculation preview in Edit Item modal
  const livePreview = useMemo(() => {
    const basic = Number(editForm.basic_salary) || 0;
    const otHours = Number(editForm.overtime_hours) || 0;
    const otRate = Number(editForm.overtime_rate_per_hour) || 0;
    const otPay = otHours * otRate;
    const allow = Number(editForm.allowances) || 0;
    const incentive = Number(editForm.sales_incentive) || 0;
    const focusInc = Number(editForm.focus_product_incentive) || 0;
    const gross = basic + otPay + allow + incentive + focusInc;

    const bpjs = calculateBpjs(basic, bpjsSetting);
    const pph21 = calculatePph21(gross, pph21Settings);
    const other = Number(editForm.other_deductions) || 0;
    const totalDed = bpjs.total + pph21 + other;
    const net = Math.max(0, gross - totalDed);

    return {
      otPay,
      gross,
      bpjsTk: bpjs.tk,
      bpjsKes: bpjs.kes,
      bpjsTotal: bpjs.total,
      pph21,
      totalDed,
      net
    };
  }, [editForm, bpjsSetting, pph21Settings]);

  return (
    <div className="space-y-6">
      {/* Top Banner & Action */}
      <div className="bg-slate-800/80 backdrop-blur border border-slate-700/80 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30">
                <DollarSign className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-bold text-white tracking-wide">
                Kalkulasi Gaji & Payroll Karyawan
              </h2>
            </div>
            <p className="text-slate-400 text-sm max-w-3xl leading-relaxed">
              Otomasi perhitungan gaji bulanan seluruh karyawan. Menggabungkan Gaji Pokok, upah lembur per jam,
              tunjangan, insentif performa sales, serta potongan BPJS Ketenagakerjaan/Kesehatan dan PPh 21 TER secara akurat.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsCreateRunOpen(true)}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-medium transition flex items-center gap-2 shadow-lg shadow-emerald-600/30 text-sm"
            >
              <Plus className="w-4 h-4" />
              Generate Payroll Periode Baru
            </button>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-4 bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 rounded-xl flex items-center gap-3 text-sm">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-4 bg-red-500/15 border border-red-500/40 text-red-400 rounded-xl flex items-center gap-3 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Period Selector Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
        {loadingRuns ? (
          <div className="text-xs text-slate-400 py-2">Memuat daftar periode...</div>
        ) : runs.length === 0 ? (
          <div className="text-xs text-slate-400 py-2">Belum ada periode payroll. Klik tombol Generate di atas.</div>
        ) : (
          runs.map(r => (
            <button
              key={r.id}
              onClick={() => handleSelectRun(r)}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition flex items-center gap-2 border ${
                selectedRun?.id === r.id
                  ? 'bg-emerald-600/30 border-emerald-500 text-emerald-300 shadow-md'
                  : 'bg-slate-800/80 border-slate-700/80 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{r.period_name}</span>
              <span className={`px-1.5 py-0.5 rounded text-[10px] uppercase font-bold ${
                r.status === 'paid' ? 'bg-emerald-500/30 text-emerald-300' :
                r.status === 'approved' ? 'bg-blue-500/30 text-blue-300' :
                'bg-slate-700 text-slate-300'
              }`}>
                {r.status}
              </span>
            </button>
          ))
        )}
      </div>

      {/* Active Run Header Summary & Operations */}
      {selectedRun && (
        <div className="space-y-6">
          {/* Summary Stat Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Total Karyawan</span>
                <Users className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-bold text-white">
                {selectedRun.total_employees} <span className="text-xs font-normal text-slate-400">Orang</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Periode {selectedRun.start_date} s/d {selectedRun.end_date}</div>
            </div>

            <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Total Gaji Bruto</span>
                <TrendingUp className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-xl font-bold text-white font-mono">
                Rp {Number(selectedRun.total_gross_salary).toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] text-cyan-400/80 mt-1">Gaji Pokok + Lembur + Tunjangan</div>
            </div>

            <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-4 shadow-xl">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-medium">Total Potongan (BPJS + PPh21)</span>
                <Shield className="w-4 h-4 text-rose-400" />
              </div>
              <div className="text-xl font-bold text-rose-400 font-mono">
                Rp {Number(selectedRun.total_deductions).toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] text-rose-400/80 mt-1">Iuran BPJS TK/Kes & Pajak TER</div>
            </div>

            <div className="bg-gradient-to-br from-emerald-950/40 to-slate-800/90 border border-emerald-600/40 rounded-2xl p-4 shadow-xl">
              <div className="flex items-center justify-between text-emerald-400 mb-2">
                <span className="text-xs font-bold">Total Take Home Pay (Netto)</span>
                <DollarSign className="w-4 h-4" />
              </div>
              <div className="text-xl font-extrabold text-emerald-300 font-mono">
                Rp {Number(selectedRun.total_net_salary).toLocaleString('id-ID')}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">Dana siap disalurkan ke rekening</div>
            </div>
          </div>

          {/* Period Action Bar */}
          <div className="bg-slate-800/60 border border-slate-700/80 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400 font-medium">Ubah Status Periode:</span>
              <div className="flex items-center gap-1.5">
                {(['draft', 'processed', 'approved', 'paid'] as const).map(st => (
                  <button
                    key={st}
                    onClick={() => handleChangeRunStatus(st)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold uppercase transition border ${
                      selectedRun.status === st
                        ? 'bg-emerald-600 border-emerald-500 text-white shadow-md'
                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => handleDeleteRun(selectedRun)}
                className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 rounded-xl text-xs font-medium transition flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Hapus Periode
              </button>
            </div>
          </div>

          {/* Employee Items Table */}
          <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-6 shadow-xl space-y-4">
            {/* Search & Filter */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Cari karyawan..."
                    value={itemSearch}
                    onChange={e => setItemSearch(e.target.value)}
                    className="w-full bg-slate-900/90 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-white text-xs placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <select
                  value={roleFilter}
                  onChange={e => setRoleFilter(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                >
                  <option value="all">Semua Role</option>
                  <option value="sales">Sales Staf</option>
                  <option value="team_leader">Team Leader</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>

              <div className="text-xs text-slate-400">
                Menampilkan <span className="font-semibold text-white">{filteredItems.length}</span> dari {items.length} karyawan
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-700 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-3">Karyawan</th>
                    <th className="py-3 px-3 text-right">Gaji Pokok</th>
                    <th className="py-3 px-3 text-right">Lembur (Jam @ Tarif)</th>
                    <th className="py-3 px-3 text-right">Tunj. & Insentif</th>
                    <th className="py-3 px-3 text-right">Bruto</th>
                    <th className="py-3 px-3 text-right">Pot. BPJS</th>
                    <th className="py-3 px-3 text-right">Pot. PPh21</th>
                    <th className="py-3 px-3 text-right">Gaji Bersih (THP)</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/60 text-xs">
                  {loadingItems ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        <div className="inline-block animate-spin rounded-full h-7 w-7 border-t-2 border-b-2 border-emerald-500 mb-2"></div>
                        <div>Memuat rincian slip karyawan...</div>
                      </td>
                    </tr>
                  ) : filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-slate-400">
                        Tidak ada data karyawan yang cocok dengan kriteria filter.
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map(item => (
                      <tr key={item.id} className="hover:bg-slate-700/30 transition">
                        <td className="py-3 px-3">
                          <div className="font-semibold text-white">{item.employee_name}</div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                            <span className="capitalize">{item.employee_role?.replace('_', ' ') || 'sales'}</span>
                            {item.bank_name && (
                              <span className="text-slate-500">| {item.bank_name}: {item.bank_account_number}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-200">
                          Rp {Number(item.basic_salary).toLocaleString('id-ID')}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="font-mono text-emerald-400 font-semibold">
                            Rp {Number(item.overtime_pay).toLocaleString('id-ID')}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {Number(item.overtime_hours)} Jam @ Rp {Number(item.overtime_rate_per_hour).toLocaleString('id-ID')}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="font-mono text-cyan-300">
                            Rp {(Number(item.allowances) + Number(item.sales_incentive) + Number(item.focus_product_incentive || 0)).toLocaleString('id-ID')}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Tunj: Rp {Number(item.allowances).toLocaleString('id-ID')} | Ins Reguler: Rp {Number(item.sales_incentive).toLocaleString('id-ID')}
                            {Number(item.focus_product_incentive) > 0 && (
                              <span className="text-amber-400 block font-semibold">
                                + Ins Fokus: Rp {Number(item.focus_product_incentive).toLocaleString('id-ID')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold text-white">
                          Rp {Number(item.gross_salary).toLocaleString('id-ID')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-rose-300">
                          -Rp {Number(item.total_bpjs_deduction).toLocaleString('id-ID')}
                          <div className="text-[10px] text-slate-400">
                            TK: {Number(item.bpjs_tk_deduction).toLocaleString('id-ID')} | Kes: {Number(item.bpjs_kes_deduction).toLocaleString('id-ID')}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-rose-300">
                          -Rp {Number(item.pph21_deduction).toLocaleString('id-ID')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-400 text-sm">
                          Rp {Number(item.net_salary).toLocaleString('id-ID')}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            onClick={() => handleTogglePaymentStatus(item)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase transition ${
                              item.payment_status === 'paid'
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30'
                            }`}
                          >
                            {item.payment_status === 'paid' ? <Check className="w-3 h-3" /> : null}
                            {item.payment_status === 'paid' ? 'LUNAS' : 'PENDING'}
                          </button>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleOpenEditItem(item)}
                              className="p-1.5 bg-slate-700/80 hover:bg-slate-600 text-slate-300 rounded-lg transition"
                              title="Edit Jam Lembur & Komponen Gaji"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleOpenPayslip(item)}
                              className="p-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 rounded-lg transition"
                              title="Lihat & Cetak Slip Gaji"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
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
      )}

      {/* Modal Generate Period Baru */}
      {isCreateRunOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-slate-700 flex justify-between items-center bg-slate-850">
              <div className="flex items-center gap-2 text-emerald-400 font-bold">
                <Calendar className="w-5 h-5" />
                <h3>Generate Payroll Periode Baru</h3>
              </div>
              <button
                onClick={() => setIsCreateRunOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleGeneratePayroll} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nama Periode Payroll <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newRunPeriod.name}
                  onChange={e => setNewRunPeriod({ ...newRunPeriod, name: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Bulan <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={newRunPeriod.month}
                    onChange={e => {
                      const m = Number(e.target.value);
                      const y = newRunPeriod.year;
                      const monthName = new Date(y, m - 1).toLocaleString('id-ID', { month: 'long' });
                      setNewRunPeriod({
                        ...newRunPeriod,
                        month: m,
                        name: `Payroll Periode ${monthName} ${y}`,
                        start_date: new Date(y, m - 1, 1).toISOString().split('T')[0],
                        end_date: new Date(y, m, 0).toISOString().split('T')[0]
                      });
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => (
                      <option key={m} value={m}>
                        {new Date(2026, m - 1).toLocaleString('id-ID', { month: 'long' })}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tahun <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="number"
                    min="2020"
                    max="2035"
                    required
                    value={newRunPeriod.year}
                    onChange={e => setNewRunPeriod({ ...newRunPeriod, year: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tanggal Mulai Periode <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={newRunPeriod.start_date}
                    onChange={e => setNewRunPeriod({ ...newRunPeriod, start_date: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tanggal Selesai Periode <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={newRunPeriod.end_date}
                    onChange={e => setNewRunPeriod({ ...newRunPeriod, end_date: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-700/60 text-xs text-slate-400 space-y-1">
                <div className="font-semibold text-slate-200">Kalkulasi Otomatis Sistem:</div>
                <ul className="list-disc list-inside space-y-0.5 text-[11px]">
                  <li>Menarik seluruh profil karyawan dan nilai Gaji Pokok dari Master User.</li>
                  <li>Menerapkan tarif upah lembur per jam aktif (Rp {overtimeSettings[0]?.rate_per_hour?.toLocaleString('id-ID') || '25.000'} / jam).</li>
                  <li>Menghitung potongan BPJS Ketenagakerjaan (JHT + JP) dan BPJS Kesehatan.</li>
                  <li>Menerapkan tarif pajak PPh 21 TER (PP 58/2023) sesuai lapis bruto.</li>
                </ul>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsCreateRunOpen(false)}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl text-xs font-semibold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold transition shadow-lg shadow-emerald-600/30 flex items-center gap-2 disabled:opacity-50"
                >
                  {isGenerating ? 'Mengalkulasi...' : 'Generate & Kalkulasi Otomatis'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edit Detail Gaji Karyawan */}
      {isEditItemOpen && editingItem && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl">
            <div className="p-5 border-b border-slate-700 flex justify-between items-center bg-slate-850">
              <div>
                <h3 className="font-bold text-white text-base">Edit Rincian Gaji & Lembur</h3>
                <p className="text-xs text-emerald-400 font-medium">
                  {editingItem.employee_name} ({editingItem.employee_role?.replace('_', ' ') || 'sales'})
                </p>
              </div>
              <button
                onClick={() => setIsEditItemOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEditItem} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Gaji Pokok (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    value={editForm.basic_salary}
                    onChange={e => setEditForm({ ...editForm, basic_salary: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tarif Lembur per Jam (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={editForm.overtime_rate_per_hour}
                    onChange={e => setEditForm({ ...editForm, overtime_rate_per_hour: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Jumlah Jam Lembur (Jam)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={editForm.overtime_hours}
                    onChange={e => setEditForm({ ...editForm, overtime_hours: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
                  />
                  <span className="text-[11px] text-emerald-400 mt-1 block">
                    = Upah Lembur: Rp {livePreview.otPay.toLocaleString('id-ID')}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Tunjangan Tetap / Operasional (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    value={editForm.allowances}
                    onChange={e => setEditForm({ ...editForm, allowances: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Bonus / Insentif Sales (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    value={editForm.sales_incentive}
                    onChange={e => setEditForm({ ...editForm, sales_incentive: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-amber-300 mb-1 flex items-center justify-between">
                    <span>Insentif Produk Fokus (Rp)</span>
                    <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.2 rounded font-bold">HERO</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    value={editForm.focus_product_incentive}
                    onChange={e => setEditForm({ ...editForm, focus_product_incentive: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-amber-600/50 rounded-xl px-3 py-2 text-white text-xs font-mono focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Potongan Lainnya / Kasbon (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="5000"
                    value={editForm.other_deductions}
                    onChange={e => setEditForm({ ...editForm, other_deductions: Number(e.target.value) })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Catatan Khusus Karyawan
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Lembur event promo mall"
                    value={editForm.notes}
                    onChange={e => setEditForm({ ...editForm, notes: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Status Transfer Bank
                  </label>
                  <select
                    value={editForm.payment_status}
                    onChange={e => setEditForm({ ...editForm, payment_status: e.target.value as any })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                  >
                    <option value="unpaid">PENDING (Belum Ditransfer)</option>
                    <option value="paid">LUNAS (Sudah Ditransfer)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Catatan Khusus Karyawan
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Lembur event promo mall"
                    value={editForm.notes}
                    onChange={e => setEditForm({ ...editForm, notes: e.target.value })}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Live Preview Box */}
              <div className="p-4 bg-slate-950/70 rounded-xl border border-slate-800 space-y-2 text-xs">
                <div className="font-semibold text-slate-300 flex items-center justify-between">
                  <span>Hasil Kalkulasi Otomatis (Live):</span>
                  <span className="text-emerald-400 font-bold font-mono">
                    THP: Rp {livePreview.net.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 pt-1 border-t border-slate-800">
                  <div>Gaji Bruto: <span className="text-white font-mono">Rp {livePreview.gross.toLocaleString('id-ID')}</span></div>
                  <div>Potongan BPJS TK: <span className="text-rose-400 font-mono">Rp {livePreview.bpjsTk.toLocaleString('id-ID')}</span></div>
                  <div>Potongan BPJS Kes: <span className="text-rose-400 font-mono">Rp {livePreview.bpjsKes.toLocaleString('id-ID')}</span></div>
                  <div>Potongan PPh 21: <span className="text-rose-400 font-mono">Rp {livePreview.pph21.toLocaleString('id-ID')}</span></div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsEditItemOpen(false)}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl text-xs font-semibold transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold transition shadow-lg shadow-emerald-600/30 flex items-center gap-2"
                >
                  Simpan & Terapkan Perhitungan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Cetak Slip Gaji Resmi (Printable Payslip) */}
      {isPayslipOpen && payslipItem && selectedRun && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl">
            {/* Modal Actions Header (Hidden in Print) */}
            <div className="p-4 bg-slate-100 border-b border-slate-200 flex justify-between items-center print:hidden">
              <div className="flex items-center gap-2 text-slate-700 font-bold text-sm">
                <Printer className="w-4 h-4 text-emerald-600" />
                <span>Pratinjau Slip Gaji Resmi</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shadow"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak / Simpan PDF
                </button>
                <button
                  onClick={() => setIsPayslipOpen(false)}
                  className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-semibold transition"
                >
                  Tutup
                </button>
              </div>
            </div>

            {/* Slip Gaji Content (Print Area) */}
            <div className="p-8 space-y-6 printable-slip font-sans">
              {/* Company Header */}
              <div className="border-b-2 border-slate-800 pb-4 flex justify-between items-start">
                <div>
                  <h1 className="text-lg font-black tracking-wider text-slate-900 uppercase">
                    PT SALES TRACKING INDONESIA
                  </h1>
                  <p className="text-xs text-slate-600">
                    Gedung Menara Satria Lt. 12, Jl. Jend. Sudirman Kav. 58, Jakarta Selatan
                  </p>
                  <p className="text-xs text-slate-500">NPWP: 01.234.567.8-012.000</p>
                </div>
                <div className="text-right">
                  <div className="text-base font-bold text-slate-800 uppercase tracking-wide">
                    SLIP GAJI KARYAWAN
                  </div>
                  <div className="text-xs text-slate-600 font-medium mt-1">
                    Periode: {selectedRun.period_name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Tgl Cetak: {new Date().toLocaleDateString('id-ID')}
                  </div>
                </div>
              </div>

              {/* Employee Bio */}
              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="space-y-1">
                  <div className="flex">
                    <span className="w-28 text-slate-500">Nama Karyawan:</span>
                    <span className="font-bold text-slate-900">{payslipItem.employee_name}</span>
                  </div>
                  <div className="flex">
                    <span className="w-28 text-slate-500">Jabatan / Role:</span>
                    <span className="font-medium text-slate-800 capitalize">
                      {payslipItem.employee_role?.replace('_', ' ') || 'Sales Staf'}
                    </span>
                  </div>
                  <div className="flex">
                    <span className="w-28 text-slate-500">Email:</span>
                    <span className="text-slate-700">{payslipItem.employee_email || '-'}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex">
                    <span className="w-28 text-slate-500">Bank Transfer:</span>
                    <span className="font-medium text-slate-800">
                      {payslipItem.bank_name || 'BCA'}
                    </span>
                  </div>
                  <div className="flex">
                    <span className="w-28 text-slate-500">No. Rekening:</span>
                    <span className="font-mono text-slate-800">
                      {payslipItem.bank_account_number || '-'}
                    </span>
                  </div>
                  <div className="flex">
                    <span className="w-28 text-slate-500">Status Pembayaran:</span>
                    <span className={`font-bold uppercase text-[11px] ${
                      payslipItem.payment_status === 'paid' ? 'text-emerald-700' : 'text-amber-700'
                    }`}>
                      {payslipItem.payment_status === 'paid' ? 'LUNAS (TRANSFER BERHASIL)' : 'MENUNGGU TRANSFER'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Breakdown Columns */}
              <div className="grid grid-cols-2 gap-6 text-xs">
                {/* Penerimaan */}
                <div className="space-y-3">
                  <div className="font-bold text-slate-900 border-b border-slate-300 pb-1 uppercase tracking-wide">
                    A. Penghasilan / Penerimaan
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Gaji Pokok:</span>
                      <span className="font-mono font-medium text-slate-900">
                        Rp {Number(payslipItem.basic_salary).toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <div>
                        <span className="text-slate-600">Upah Lembur:</span>
                        <div className="text-[10px] text-slate-500">
                          ({payslipItem.overtime_hours} Jam @ Rp {Number(payslipItem.overtime_rate_per_hour).toLocaleString('id-ID')})
                        </div>
                      </div>
                      <span className="font-mono font-medium text-slate-900">
                        Rp {Number(payslipItem.overtime_pay).toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Tunjangan Operasional:</span>
                      <span className="font-mono font-medium text-slate-900">
                        Rp {Number(payslipItem.allowances).toLocaleString('id-ID')}
                      </span>
                    </div>
                    {Number(payslipItem.focus_product_incentive || 0) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-amber-800 font-semibold">Insentif Produk Fokus:</span>
                        <span className="font-mono font-bold text-amber-700">
                          Rp {Number(payslipItem.focus_product_incentive).toLocaleString('id-ID')}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-slate-600">Bonus & Insentif Sales:</span>
                      <span className="font-mono font-medium text-slate-900">
                        Rp {Number(payslipItem.sales_incentive).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-300 flex justify-between font-bold text-slate-900">
                    <span>Total Penghasilan Bruto:</span>
                    <span className="font-mono">
                      Rp {Number(payslipItem.gross_salary).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>

                {/* Potongan */}
                <div className="space-y-3">
                  <div className="font-bold text-slate-900 border-b border-slate-300 pb-1 uppercase tracking-wide">
                    B. Potongan
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-600">BPJS Ketenagakerjaan (JHT + JP):</span>
                      <span className="font-mono font-medium text-rose-600">
                        Rp {Number(payslipItem.bpjs_tk_deduction).toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">BPJS Kesehatan (1%):</span>
                      <span className="font-mono font-medium text-rose-600">
                        Rp {Number(payslipItem.bpjs_kes_deduction).toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">PPh 21 (TER PP 58/2023):</span>
                      <span className="font-mono font-medium text-rose-600">
                        Rp {Number(payslipItem.pph21_deduction).toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Potongan Lainnya / Kasbon:</span>
                      <span className="font-mono font-medium text-rose-600">
                        Rp {Number(payslipItem.other_deductions).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-300 flex justify-between font-bold text-slate-900">
                    <span>Total Potongan:</span>
                    <span className="font-mono text-rose-700">
                      -Rp {Number(payslipItem.total_deductions).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Grand Total Box (THP) */}
              <div className="p-4 bg-emerald-50 rounded-xl border-2 border-emerald-500/50 flex justify-between items-center">
                <div>
                  <div className="text-xs font-bold text-emerald-900 uppercase">
                    GAJI BERSIH DITERIMA (TAKE HOME PAY)
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">
                    * Ditransfer langsung ke rekening bank karyawan
                  </div>
                </div>
                <div className="text-2xl font-black text-emerald-800 font-mono">
                  Rp {Number(payslipItem.net_salary).toLocaleString('id-ID')}
                </div>
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-2 gap-8 pt-8 text-center text-xs">
                <div>
                  <div className="text-slate-600 mb-16">Penerima (Karyawan),</div>
                  <div className="font-bold text-slate-900 border-b border-slate-400 pb-1 inline-block min-w-[180px]">
                    {payslipItem.employee_name}
                  </div>
                </div>

                <div>
                  <div className="text-slate-600 mb-16">Finance & HRD Manager,</div>
                  <div className="font-bold text-slate-900 border-b border-slate-400 pb-1 inline-block min-w-[180px]">
                    Zulfikar Sandi Wibowo, S.Kom
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

