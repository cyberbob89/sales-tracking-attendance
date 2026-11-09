import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Users, 
  UserCheck, 
  Sparkles, 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  Phone, 
  MapPin, 
  Calendar, 
  CalendarDays,
  Store as StoreIcon, 
  Filter, 
  Check, 
  X, 
  MessageCircle, 
  Heart, 
  ThumbsUp, 
  Smile, 
  Clock, 
  Loader2, 
  AlertCircle, 
  CheckCircle2, 
  ExternalLink,
  ChevronRight,
  Shield,
  Tag
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { useRbacStore } from '../../settings/store/useRbacStore';
import { WhatsAppTemplateModal } from '../../whatsapp/components/WhatsAppTemplateModal';
import { 
  getWhatsAppTemplate, 
  sendWhatsAppWithTemplate, 
  formatWhatsAppNumber 
} from '../../whatsapp/services/whatsappTemplateService';

// WhatsApp Brand SVG Icon
const WhatsAppIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
  </svg>
);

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
  assigned_sales?: { id: string; full_name: string; email: string } | null;
  store?: { id: string; store_name: string } | null;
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
  sales?: { id: string; full_name: string } | null;
  store?: { id: string; store_name: string } | null;
}

export const EXPERIENCE_TYPES = [
  { id: 'demo_edukasi', label: 'Demo & Edukasi Fitur Produk', color: 'text-sky-400 bg-sky-500/10 border-sky-500/30' },
  { id: 'konsultasi_personal', label: 'Konsultasi & Komparasi Kebutuhan', color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30' },
  { id: 'hospitality_service', label: 'Layanan Hospitality & Lounge (Drink/Snack)', color: 'text-amber-400 bg-amber-500/10 border-amber-500/30' },
  { id: 'after_sales', label: 'Bantuan After-Sales & Transfer Data', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' },
  { id: 'problem_solving', label: 'Penyelesaian Kendala & Garansi Unit', color: 'text-rose-400 bg-rose-500/10 border-rose-500/30' },
  { id: 'loyalty_greeting', label: 'Ucapan Ulang Tahun & Loyalty Greeting', color: 'text-purple-400 bg-purple-500/10 border-purple-500/30' },
  { id: 'lainnya', label: 'Aktivitas Delight Khusus Lainnya', color: 'text-teal-400 bg-teal-500/10 border-teal-500/30' },
];

export const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  prospect: { label: 'Prospek Baru', color: 'bg-blue-500/10 text-blue-400 border-blue-500/30' },
  follow_up: { label: 'Follow Up Aktif', color: 'bg-amber-500/10 text-amber-400 border-amber-500/30' },
  deal: { label: 'Closing / Deal', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' },
  regular: { label: 'Pelanggan Reguler', color: 'bg-teal-500/10 text-teal-400 border-teal-500/30' },
  vip: { label: 'VIP Priority', color: 'bg-purple-500/10 text-purple-300 border-purple-500/30' },
};

export interface CustomerManagementProps {
  activeSubTab?: 'follow_up' | 'x2c';
  onSubTabChange?: (subTab: 'follow_up' | 'x2c') => void;
}

export const CustomerManagement: React.FC<CustomerManagementProps> = ({
  activeSubTab: propSubTab,
  onSubTabChange
}) => {
  const { user } = useAuthStore();
  const { hasOperationAccess, hasMenuAccess } = useRbacStore();

  const canFollowUp = hasMenuAccess(user?.role, 'customer_follow_up') || hasMenuAccess(user?.role, 'customers');
  const canX2C = hasMenuAccess(user?.role, 'customer_x2c');

  const canCreateCustomer = hasOperationAccess(user?.role, 'customer_follow_up', 'create') || hasOperationAccess(user?.role, 'customers', 'create');
  const canEditCustomer = hasOperationAccess(user?.role, 'customer_follow_up', 'edit') || hasOperationAccess(user?.role, 'customers', 'edit');
  const canDeleteCustomer = hasOperationAccess(user?.role, 'customer_follow_up', 'delete') || hasOperationAccess(user?.role, 'customers', 'delete');

  const canCreateX2C = hasOperationAccess(user?.role, 'customer_x2c', 'create');
  const canEditWaTemplate = user?.role === 'admin' || hasOperationAccess(user?.role, 'wa_templates', 'edit');

  const defaultSubTab: 'follow_up' | 'x2c' = canFollowUp ? 'follow_up' : (canX2C ? 'x2c' : 'follow_up');
  const [internalSubTab, setInternalSubTab] = useState<'follow_up' | 'x2c'>(defaultSubTab);

  const activeSubTab = useMemo(() => {
    const candidate = propSubTab || internalSubTab;
    if (candidate === 'follow_up' && canFollowUp) return 'follow_up';
    if (candidate === 'x2c' && canX2C) return 'x2c';
    return defaultSubTab;
  }, [propSubTab, internalSubTab, canFollowUp, canX2C, defaultSubTab]);

  const setActiveSubTab = (tab: 'follow_up' | 'x2c') => {
    setInternalSubTab(tab);
    if (onSubTabChange) onSubTabChange(tab);
  };

  // Customer State
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [customerSearch, setCustomerSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // X2C State
  const [experiences, setExperiences] = useState<CustomerExperienceItem[]>([]);
  const [loadingExperiences, setLoadingExperiences] = useState(true);
  const [experienceSearch, setExperienceSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');

  // Master References
  const [stores, setStores] = useState<any[]>([]);
  const [salesList, setSalesList] = useState<any[]>([]);

  // Alerts
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // WhatsApp Custom Template State
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [customerTemplate, setCustomerTemplate] = useState<string>('');

  // Customer Modal Form
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerItem | null>(null);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formBirthPlace, setFormBirthPlace] = useState('');
  const [formBirthDate, setFormBirthDate] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formStatus, setFormStatus] = useState<CustomerItem['status']>('follow_up');
  const [formNotes, setFormNotes] = useState('');
  const [formAssignedSalesId, setFormAssignedSalesId] = useState('');
  const [formStoreId, setFormStoreId] = useState('');

  // X2C Modal Form
  const [showX2CModal, setShowX2CModal] = useState(false);
  const [savingX2C, setSavingX2C] = useState(false);
  const [x2cCustomerId, setX2cCustomerId] = useState<string>('');
  const [x2cCustomerName, setX2cCustomerName] = useState('');
  const [x2cActivityDate, setX2cActivityDate] = useState(new Date().toISOString().split('T')[0]);
  const [x2cExperienceType, setX2cExperienceType] = useState('demo_edukasi');
  const [x2cDescription, setX2cDescription] = useState('');
  const [x2cResponse, setX2cResponse] = useState('');
  const [x2cSatisfaction, setX2cSatisfaction] = useState<'sangat_puas' | 'puas' | 'cukup' | 'kurang'>('sangat_puas');
  const [x2cStoreId, setX2cStoreId] = useState('');

  const triggerSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  // Load Reference Stores & Sales
  const loadReferences = useCallback(async () => {
    try {
      const [storesRes, salesRes] = await Promise.all([
        supabase.from('stores').select('id, store_name').order('store_name'),
        supabase.from('profiles').select('id, full_name, email, role').in('role', ['sales', 'team_leader', 'admin']).order('full_name')
      ]);
      setStores(storesRes.data || []);
      setSalesList(salesRes.data || []);
    } catch (err) {
      console.error('Error loading references:', err);
    }
  }, []);

  // Load Customers
  const loadCustomers = useCallback(async () => {
    try {
      setLoadingCustomers(true);
      setErrorMsg(null);
      const { data, error } = await supabase
        .from('customers')
        .select(`
          *,
          assigned_sales:profiles!customers_assigned_sales_id_fkey(id, full_name, email),
          store:stores(id, store_name)
        `)
        .order('updated_at', { ascending: false });

      if (error) throw error;
      setCustomers((data || []) as CustomerItem[]);
    } catch (err: any) {
      console.error('Error loading customers:', err);
      setErrorMsg(err.message || 'Gagal memuat daftar customer');
    } finally {
      setLoadingCustomers(false);
    }
  }, []);

  // Load X2C Experiences
  const loadExperiences = useCallback(async () => {
    try {
      setLoadingExperiences(true);
      setErrorMsg(null);
      const { data, error } = await supabase
        .from('customer_experiences')
        .select(`
          *,
          sales:profiles!customer_experiences_sales_id_fkey(id, full_name),
          store:stores(id, store_name)
        `)
        .order('activity_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      setExperiences((data || []) as CustomerExperienceItem[]);
    } catch (err: any) {
      console.error('Error loading X2C experiences:', err);
      setErrorMsg(err.message || 'Gagal memuat log X2C');
    } finally {
      setLoadingExperiences(false);
    }
  }, []);

  useEffect(() => {
    loadReferences();
    loadCustomers();
    loadExperiences();
    getWhatsAppTemplate('wa_template_customer').then(setCustomerTemplate);
  }, [loadReferences, loadCustomers, loadExperiences]);

  // Open Direct WhatsApp Chat to Customer with Custom Template
  const handleOpenWhatsApp = (c: CustomerItem) => {
    if (!c.phone) return;
    sendWhatsAppWithTemplate(c.phone, customerTemplate, {
      customer_name: c.name,
      nama_customer: c.name,
      sales_name: user?.full_name || 'Sales Staff',
      nama_sales: user?.full_name || 'Sales Staff',
      store_name: c.store?.store_name || 'Store',
      nama_toko: c.store?.store_name || 'Store',
      phone: c.phone,
      no_telp: c.phone,
      notes: c.notes || '',
    });
  };

  // Open Create Customer Modal
  const handleOpenCreateCustomer = () => {
    setEditingCustomer(null);
    setFormName('');
    setFormPhone('');
    setFormAddress('');
    setFormBirthPlace('');
    setFormBirthDate('');
    setFormEmail('');
    setFormStatus('follow_up');
    setFormNotes('');
    setFormAssignedSalesId(user?.id || '');
    setFormStoreId(stores[0]?.id || '');
    setShowCustomerModal(true);
  };

  // Open Edit Customer Modal
  const handleOpenEditCustomer = (c: CustomerItem) => {
    setEditingCustomer(c);
    setFormName(c.name);
    setFormPhone(c.phone);
    setFormAddress(c.address);
    setFormBirthPlace(c.birth_place || '');
    setFormBirthDate(c.birth_date || '');
    setFormEmail(c.email || '');
    setFormStatus(c.status);
    setFormNotes(c.notes || '');
    setFormAssignedSalesId(c.assigned_sales_id || user?.id || '');
    setFormStoreId(c.store_id || '');
    setShowCustomerModal(true);
  };

  // Save Customer (Insert / Update)
  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formPhone.trim() || !formAddress.trim()) {
      setErrorMsg('Nama customer, nomor telepon/WhatsApp, dan alamat wajib diisi.');
      return;
    }

    try {
      setSavingCustomer(true);
      setErrorMsg(null);

      const payload = {
        name: formName.trim(),
        phone: formPhone.trim(),
        address: formAddress.trim(),
        birth_place: formBirthPlace.trim() || null,
        birth_date: formBirthDate || null,
        email: formEmail.trim() || null,
        status: formStatus,
        notes: formNotes.trim() || null,
        assigned_sales_id: formAssignedSalesId || user?.id || null,
        store_id: formStoreId || null,
        updated_at: new Date().toISOString(),
      };

      if (editingCustomer) {
        const { error } = await supabase
          .from('customers')
          .update(payload)
          .eq('id', editingCustomer.id);
        if (error) throw error;
        triggerSuccess(`Data customer "${formName}" berhasil diperbarui.`);
      } else {
        const { error } = await supabase
          .from('customers')
          .insert({
            ...payload,
            created_by: user?.id || null,
          });
        if (error) throw error;
        triggerSuccess(`Customer baru "${formName}" berhasil ditambahkan.`);
      }

      setShowCustomerModal(false);
      await loadCustomers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menyimpan data customer');
    } finally {
      setSavingCustomer(false);
    }
  };

  // Delete Customer
  const handleDeleteCustomer = async (c: CustomerItem) => {
    if (!window.confirm(`Yakin ingin menghapus data customer "${c.name}"?`)) return;
    try {
      const { error } = await supabase.from('customers').delete().eq('id', c.id);
      if (error) throw error;
      triggerSuccess(`Customer "${c.name}" berhasil dihapus.`);
      await loadCustomers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menghapus data customer');
    }
  };

  // Open X2C Modal directly for a customer
  const handleOpenX2CForCustomer = (c?: CustomerItem) => {
    if (c) {
      setX2cCustomerId(c.id);
      setX2cCustomerName(c.name);
      setX2cStoreId(c.store_id || stores[0]?.id || '');
    } else {
      setX2cCustomerId('');
      setX2cCustomerName('');
      setX2cStoreId(stores[0]?.id || '');
    }
    setX2cActivityDate(new Date().toISOString().split('T')[0]);
    setX2cExperienceType('demo_edukasi');
    setX2cDescription('');
    setX2cResponse('');
    setX2cSatisfaction('sangat_puas');
    setShowX2CModal(true);
  };

  // Save X2C Experience Log
  const handleSaveX2C = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!x2cCustomerName.trim() || !x2cDescription.trim()) {
      setErrorMsg('Nama customer dan uraian aktivitas peningkatan experience wajib diisi.');
      return;
    }

    try {
      setSavingX2C(true);
      setErrorMsg(null);

      const payload = {
        customer_id: x2cCustomerId || null,
        customer_name: x2cCustomerName.trim(),
        sales_id: user?.id,
        store_id: x2cStoreId || null,
        activity_date: x2cActivityDate,
        experience_type: x2cExperienceType,
        description: x2cDescription.trim(),
        customer_response: x2cResponse.trim() || null,
        satisfaction_level: x2cSatisfaction,
      };

      const { error } = await supabase.from('customer_experiences').insert(payload);
      if (error) throw error;

      triggerSuccess(`Log X2C untuk "${x2cCustomerName}" berhasil dicatat!`);
      setShowX2CModal(false);
      await loadExperiences();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menyimpan log X2C');
    } finally {
      setSavingX2C(false);
    }
  };

  // Filtered Customers
  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const matchSearch = 
        c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
        c.phone.toLowerCase().includes(customerSearch.toLowerCase()) ||
        c.address.toLowerCase().includes(customerSearch.toLowerCase()) ||
        (c.birth_place && c.birth_place.toLowerCase().includes(customerSearch.toLowerCase())) ||
        (c.notes && c.notes.toLowerCase().includes(customerSearch.toLowerCase()));
      const matchStatus = statusFilter === 'all' || c.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [customers, customerSearch, statusFilter]);

  // Filtered X2C
  const filteredExperiences = useMemo(() => {
    return experiences.filter((x) => {
      const matchSearch = 
        x.customer_name.toLowerCase().includes(experienceSearch.toLowerCase()) ||
        x.description.toLowerCase().includes(experienceSearch.toLowerCase()) ||
        (x.customer_response && x.customer_response.toLowerCase().includes(experienceSearch.toLowerCase())) ||
        (x.sales?.full_name && x.sales.full_name.toLowerCase().includes(experienceSearch.toLowerCase()));
      const matchType = typeFilter === 'all' || x.experience_type === typeFilter;
      return matchSearch && matchType;
    });
  }, [experiences, experienceSearch, typeFilter]);

  if (!canFollowUp && !canX2C) {
    return (
      <div className="glass-panel p-8 rounded-2xl border border-slate-800 text-center space-y-3">
        <Shield className="w-12 h-12 text-rose-500 mx-auto opacity-80" />
        <h3 className="text-base font-bold text-white">Akses Modul Customer Dibatasi</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Role Anda ({user?.role}) tidak memiliki hak akses RBAC untuk modul Follow Up Customer maupun Experience to Customer (X2C). Hubungi Administrator untuk konfigurasi hak akses pada menu RBAC.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Alert Notices */}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center space-x-2 text-xs text-emerald-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center space-x-2 text-xs text-rose-300">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Header with Sub-Menu Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-800">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-wide flex items-center gap-2">
                Customer & Experience Management
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-teal-500/15 border border-teal-500/30 text-teal-300 font-bold">
                  CRM & X2C
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Pusat data follow up customer, komunikasi WhatsApp terintegrasi, dan pencatatan Experience to Customer (X2C).
              </p>
            </div>
          </div>
        </div>

        {/* Sub-module Switcher (RBAC Guarded) */}
        <div className="flex items-center space-x-1.5 bg-slate-900/90 p-1 rounded-2xl border border-slate-800 self-start md:self-auto shadow-sm">
          {canFollowUp && (
            <button
              onClick={() => setActiveSubTab('follow_up')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                activeSubTab === 'follow_up'
                  ? 'bg-teal-500 text-slate-950 font-bold shadow-md shadow-teal-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>1. Follow Up ({customers.length})</span>
            </button>
          )}

          {canX2C && (
            <button
              onClick={() => setActiveSubTab('x2c')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                activeSubTab === 'x2c'
                  ? 'bg-teal-500 text-slate-950 font-bold shadow-md shadow-teal-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Heart className="w-3.5 h-3.5" />
              <span>2. X2C ({experiences.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SUB-MENU 1: FOLLOW UP CUSTOMER */}
      {/* ========================================================================= */}
      {activeSubTab === 'follow_up' && canFollowUp && (
        <div className="space-y-4">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-900/60 border border-slate-800 p-3.5 rounded-xl">
              <span className="text-[10px] text-slate-400 block uppercase font-mono">Total Database</span>
              <span className="text-xl font-bold text-white font-mono mt-0.5 block">{customers.length}</span>
              <span className="text-[10px] text-teal-400">Customer Terdaftar</span>
            </div>
            <div className="bg-slate-900/60 border border-slate-800 p-3.5 rounded-xl">
              <span className="text-[10px] text-slate-400 block uppercase font-mono">Follow Up Aktif</span>
              <span className="text-xl font-bold text-amber-400 font-mono mt-0.5 block">
                {customers.filter(c => c.status === 'follow_up').length}
              </span>
              <span className="text-[10px] text-slate-400">Perlu Dihubungi</span>
            </div>
            <div className="bg-slate-900/60 border border-slate-800 p-3.5 rounded-xl">
              <span className="text-[10px] text-slate-400 block uppercase font-mono">Closing / Deal</span>
              <span className="text-xl font-bold text-emerald-400 font-mono mt-0.5 block">
                {customers.filter(c => c.status === 'deal').length}
              </span>
              <span className="text-[10px] text-emerald-400">Transaksi Berhasil</span>
            </div>
            <div className="bg-slate-900/60 border border-slate-800 p-3.5 rounded-xl">
              <span className="text-[10px] text-slate-400 block uppercase font-mono">Pelanggan VIP</span>
              <span className="text-xl font-bold text-purple-400 font-mono mt-0.5 block">
                {customers.filter(c => c.status === 'vip').length}
              </span>
              <span className="text-[10px] text-purple-300">Priority Loyalty</span>
            </div>
          </div>

          {/* Action & Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center space-x-2 w-full sm:w-auto flex-1 max-w-lg">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari nama, no telp, alamat, tempat lahir..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="w-full bg-slate-900/80 border border-slate-700/80 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-slate-900/80 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
              >
                <option value="all">Semua Status</option>
                <option value="follow_up">Follow Up Aktif</option>
                <option value="prospect">Prospek Baru</option>
                <option value="deal">Deal / Closing</option>
                <option value="vip">VIP</option>
                <option value="regular">Reguler</option>
              </select>
            </div>

            <div className="flex items-center space-x-2 w-full sm:w-auto">
              {canEditWaTemplate && (
                <button
                  type="button"
                  onClick={() => setShowTemplateModal(true)}
                  className="px-3 py-2 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-semibold text-xs rounded-xl flex items-center justify-center space-x-1.5 transition-all cursor-pointer shadow-sm active:scale-95"
                  title="Sesuaikan teks template pesan WhatsApp yang otomatis muncul"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Template WhatsApp</span>
                </button>
              )}

              {canCreateCustomer && (
                <button
                  type="button"
                  onClick={handleOpenCreateCustomer}
                  className="w-full sm:w-auto px-4 py-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs rounded-xl flex items-center justify-center space-x-1.5 transition-colors cursor-pointer shadow-lg shadow-teal-500/20"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Customer</span>
                </button>
              )}
            </div>
          </div>

          {/* Customers Table / Grid */}
          {loadingCustomers ? (
            <div className="py-20 text-center text-xs text-slate-400 flex flex-col items-center justify-center space-y-2">
              <Loader2 className="w-6 h-6 animate-spin text-teal-500" />
              <span>Memuat data customer...</span>
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-2xl">
              Belum ada data customer yang cocok dengan kriteria pencarian.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredCustomers.map((c) => {
                const statusMeta = STATUS_LABELS[c.status] || STATUS_LABELS.follow_up;
                return (
                  <div
                    key={c.id}
                    className="bg-slate-900/60 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-4.5 transition-all flex flex-col justify-between space-y-3.5 shadow-sm hover:shadow-md"
                  >
                    <div>
                      {/* Top Row: Name + Status Badge */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <h4 className="text-sm font-bold text-white line-clamp-1">{c.name}</h4>
                          <span className={`inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full font-semibold border ${statusMeta.color}`}>
                            {statusMeta.label}
                          </span>
                        </div>

                        {/* Direct WhatsApp Callout Button */}
                        <button
                          type="button"
                          onClick={() => handleOpenWhatsApp(c)}
                          className="px-2.5 py-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer shrink-0 shadow-sm"
                          title={`Chat WhatsApp ke ${c.name} (${c.phone})`}
                        >
                          <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="font-mono text-[11px] font-bold">WhatsApp</span>
                        </button>
                      </div>

                      {/* Phone Number Info */}
                      <div className="mt-2.5 flex items-center space-x-2 text-xs text-slate-300 font-mono">
                        <Phone className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                        <span>{c.phone}</span>
                      </div>

                      {/* Address */}
                      <div className="mt-1.5 flex items-start space-x-2 text-xs text-slate-400">
                        <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                        <span className="line-clamp-2 leading-relaxed">{c.address}</span>
                      </div>

                      {/* Place & Date of Birth (Optional Info) */}
                      {(c.birth_place || c.birth_date) && (
                        <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center space-x-2 text-[11px] text-slate-400 font-mono">
                          <CalendarDays className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span>
                            Lahir: {c.birth_place || '-'}{c.birth_date ? `, ${c.birth_date}` : ''}
                          </span>
                        </div>
                      )}

                      {/* Follow up notes */}
                      {c.notes && (
                        <div className="mt-2.5 p-2 rounded-lg bg-slate-950/60 border border-slate-800/80 text-[11px] text-slate-300">
                          <span className="text-[10px] text-slate-500 block uppercase font-mono">Catatan Follow Up:</span>
                          <span className="line-clamp-2 mt-0.5">{c.notes}</span>
                        </div>
                      )}

                      {/* Store & Sales PIC */}
                      <div className="mt-2.5 flex items-center justify-between text-[10px] font-mono text-slate-400">
                        <span>Toko: {c.store?.store_name || '-'}</span>
                        <span>PIC: {c.assigned_sales?.full_name || 'Sales'}</span>
                      </div>
                    </div>

                    {/* Bottom Actions: Edit, Delete, Log X2C */}
                    <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      {canCreateX2C ? (
                        <button
                          onClick={() => handleOpenX2CForCustomer(c)}
                          className="px-2.5 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 rounded-lg text-[11px] font-semibold flex items-center space-x-1 transition-colors cursor-pointer"
                          title="Catat tindakan X2C untuk customer ini"
                        >
                          <Sparkles className="w-3 h-3 text-indigo-400" />
                          <span>Catat X2C</span>
                        </button>
                      ) : <span />}

                      <div className="flex items-center space-x-1">
                        {canEditCustomer && (
                          <button
                            onClick={() => handleOpenEditCustomer(c)}
                            className="p-1.5 text-slate-400 hover:text-teal-300 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                            title="Edit Customer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDeleteCustomer && (
                          <button
                            onClick={() => handleDeleteCustomer(c)}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                            title="Hapus Customer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-MENU 2: X2C (EXPERIENCE TO CUSTOMER) */}
      {/* ========================================================================= */}
      {activeSubTab === 'x2c' && canX2C && (
        <div className="space-y-4">
          {/* Concept Banner */}
          <div className="bg-gradient-to-r from-teal-950/40 via-slate-900/60 to-indigo-950/40 border border-teal-500/20 rounded-2xl p-4.5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400 shrink-0">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  X2C (Experience to Customer) Tracker
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Daily Sales Delight
                  </span>
                </h3>
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed max-w-2xl">
                  Catat setiap inisiatif dan tindakan nyata yang Anda lakukan di hari bekerja untuk meningkatkan kepuasan, kenyamanan, dan pengalaman berbelanja customer (hospitality, edukasi produk, bantuan transfer data, konsultasi).
                </p>
              </div>
            </div>

            {canCreateX2C && (
              <button
                onClick={() => handleOpenX2CForCustomer()}
                className="px-4 py-2.5 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs rounded-xl flex items-center space-x-1.5 transition-colors cursor-pointer shadow-lg shadow-teal-500/20 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Input Log X2C Hari Ini</span>
              </button>
            )}
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center space-x-2 w-full sm:w-auto flex-1 max-w-lg">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Cari nama customer, sales, uraian tindakan..."
                  value={experienceSearch}
                  onChange={(e) => setExperienceSearch(e.target.value)}
                  className="w-full bg-slate-900/80 border border-slate-700/80 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-teal-500"
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="bg-slate-900/80 border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
              >
                <option value="all">Semua Kategori X2C</option>
                {EXPERIENCE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>

            <span className="text-xs font-mono text-slate-400">
              Total Log: <strong className="text-white">{filteredExperiences.length}</strong>
            </span>
          </div>

          {/* X2C Experience Log Cards */}
          {loadingExperiences ? (
            <div className="py-20 text-center text-xs text-slate-400 flex flex-col items-center justify-center space-y-2">
              <Loader2 className="w-6 h-6 animate-spin text-teal-500" />
              <span>Memuat data log X2C...</span>
            </div>
          ) : filteredExperiences.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-400 border border-dashed border-slate-800 rounded-2xl">
              Belum ada log X2C yang dicatat. Silakan klik tombol "Input Log X2C Hari Ini".
            </div>
          ) : (
            <div className="space-y-3">
              {filteredExperiences.map((x) => {
                const typeObj = EXPERIENCE_TYPES.find(t => t.id === x.experience_type) || EXPERIENCE_TYPES[0];
                return (
                  <div
                    key={x.id}
                    className="bg-slate-900/60 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-4 transition-all shadow-sm space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
                      <div className="flex items-center space-x-2.5">
                        <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 font-bold text-xs">
                          {x.customer_name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-white flex items-center gap-2">
                            {x.customer_name}
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${typeObj.color}`}>
                              {typeObj.label}
                            </span>
                          </h4>
                          <span className="text-[11px] text-slate-400 font-mono">
                            Sales PIC: {x.sales?.full_name || 'Sales Staff'} &bull; Toko: {x.store?.store_name || '-'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 self-end sm:self-auto">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          {x.activity_date}
                        </span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                          x.satisfaction_level === 'sangat_puas'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-blue-500/15 text-blue-300 border-blue-500/30'
                        }`}>
                          {x.satisfaction_level === 'sangat_puas' ? '🌟 Sangat Puas' : '👍 Puas'}
                        </span>
                      </div>
                    </div>

                    {/* Uraian Tindakan Experience */}
                    <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800/80 text-xs">
                      <span className="text-[10px] text-teal-400 uppercase font-mono font-bold block mb-1">
                        Tindakan Sales Meningkatkan Experience:
                      </span>
                      <p className="text-slate-200 leading-relaxed">{x.description}</p>
                    </div>

                    {/* Customer Response */}
                    {x.customer_response && (
                      <div className="bg-indigo-950/20 p-2.5 rounded-xl border border-indigo-500/20 text-xs flex items-start space-x-2">
                        <ThumbsUp className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="text-[10px] text-indigo-300 font-bold block">Respon & Kesan Customer:</span>
                          <span className="text-slate-300">{x.customer_response}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: FORM TAMBAH / EDIT CUSTOMER */}
      {/* ========================================================================= */}
      {showCustomerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden my-6">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-850">
              <div className="flex items-center space-x-2">
                <Users className="w-4 h-4 text-teal-400" />
                <h4 className="text-sm font-bold text-white">
                  {editingCustomer ? 'Edit Data Customer' : 'Tambah Data Customer Baru'}
                </h4>
              </div>
              <button
                onClick={() => setShowCustomerModal(false)}
                className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Nama Customer <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Bpk. Budi Santoso"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    No. Telepon / WhatsApp <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: 081289123456"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Alamat Lengkap <span className="text-rose-400">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="Alamat rumah / domisili customer..."
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 resize-none"
                />
              </div>

              {/* Tempat & Tanggal Lahir (Tidak Mandatory) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-850 p-3 rounded-xl border border-slate-800">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Tempat Lahir <span className="text-slate-500 text-[10px]">(Opsional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Jakarta"
                    value={formBirthPlace}
                    onChange={(e) => setFormBirthPlace(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Tanggal Lahir <span className="text-slate-500 text-[10px]">(Opsional)</span>
                  </label>
                  <input
                    type="date"
                    value={formBirthDate}
                    onChange={(e) => setFormBirthDate(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Email Customer <span className="text-slate-500 text-[10px]">(Opsional)</span>
                  </label>
                  <input
                    type="email"
                    placeholder="customer@email.com"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Status Customer <span className="text-rose-400">*</span>
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as any)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                  >
                    <option value="follow_up">Follow Up Aktif</option>
                    <option value="prospect">Prospek Baru</option>
                    <option value="deal">Closing / Deal</option>
                    <option value="regular">Pelanggan Reguler</option>
                    <option value="vip">VIP Priority</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Toko Terkait
                  </label>
                  <select
                    value={formStoreId}
                    onChange={(e) => setFormStoreId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                  >
                    <option value="">Pilih Toko Cabang...</option>
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>{s.store_name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Sales Penanggung Jawab (PIC)
                  </label>
                  <select
                    value={formAssignedSalesId}
                    onChange={(e) => setFormAssignedSalesId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                  >
                    <option value="">Pilih Sales PIC...</option>
                    {salesList.map((sl) => (
                      <option key={sl.id} value={sl.id}>{sl.full_name} ({sl.role})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Catatan Kebutuhan / Preferensi Produk
                </label>
                <textarea
                  rows={2}
                  placeholder="Minat gadget, anggaran, riwayat obrolan..."
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 resize-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowCustomerModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingCustomer}
                  className="px-4 py-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold rounded-xl flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingCustomer ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Simpan Data</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: FORM INPUT LOG X2C (EXPERIENCE TO CUSTOMER) */}
      {/* ========================================================================= */}
      {showX2CModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden my-6">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-850">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-teal-400" />
                <h4 className="text-sm font-bold text-white">
                  Catat Log X2C (Experience to Customer)
                </h4>
              </div>
              <button
                onClick={() => setShowX2CModal(false)}
                className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveX2C} className="p-5 space-y-3.5 text-xs">
              <div className="bg-teal-500/10 border border-teal-500/20 p-2.5 rounded-xl text-[11px] text-teal-300">
                💡 <strong>Catatan Hari Kerja:</strong> Tuliskan tindakan spesifik yang Anda lakukan untuk membuat customer merasa dihargai, nyaman, dan puas terhadap pelayanan toko kita.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Nama Customer <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nama customer..."
                    value={x2cCustomerName}
                    onChange={(e) => setX2cCustomerName(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Tanggal Pelaksanaan <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={x2cActivityDate}
                    onChange={(e) => setX2cActivityDate(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Kategori Aktivitas Experience <span className="text-rose-400">*</span>
                </label>
                <select
                  value={x2cExperienceType}
                  onChange={(e) => setX2cExperienceType(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                >
                  {EXPERIENCE_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Apa yang Dilakukan untuk Customer Hari Ini? <span className="text-rose-400">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Contoh: Membantu setting transfer data WhatsApp dan kontak ke ponsel baru, menyuguhkan air minum dingin saat antri, dan menjelaskan fitur kamera secara sabar..."
                  value={x2cDescription}
                  onChange={(e) => setX2cDescription(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white placeholder-slate-500 focus:outline-none focus:border-teal-500 resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Respon / Kesan Customer
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Customer sangat senang dan berterima kasih"
                    value={x2cResponse}
                    onChange={(e) => setX2cResponse(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Tingkat Kepuasan Customer
                  </label>
                  <select
                    value={x2cSatisfaction}
                    onChange={(e) => setX2cSatisfaction(e.target.value as any)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                  >
                    <option value="sangat_puas">🌟 Sangat Puas / Terkesan</option>
                    <option value="puas">👍 Puas</option>
                    <option value="cukup">🙂 Cukup / Netral</option>
                    <option value="kurang">⚠️ Perlu Tindak Lanjut</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Toko Cabang
                </label>
                <select
                  value={x2cStoreId}
                  onChange={(e) => setX2cStoreId(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                >
                  <option value="">Pilih Toko...</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>{s.store_name}</option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowX2CModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingX2C}
                  className="px-4 py-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold rounded-xl flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingX2C ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  <span>Simpan Log X2C</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: EDIT TEMPLATE WHATSAPP CUSTOMER */}
      <WhatsAppTemplateModal
        isOpen={showTemplateModal}
        onClose={() => setShowTemplateModal(false)}
        templateKey="wa_template_customer"
        title={canEditWaTemplate ? 'Edit Template WhatsApp Customer' : 'Pratinjau Template WhatsApp Customer'}
        readOnly={!canEditWaTemplate}
        onTemplateSaved={(saved) => {
          setCustomerTemplate(saved);
          triggerSuccess('Template WhatsApp Customer berhasil diperbarui.');
        }}
      />
    </div>
  );
};

