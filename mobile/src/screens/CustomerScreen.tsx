import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../services/supabase';
import { CustomerItem, CustomerExperienceItem } from '../types';
import { WhatsAppTemplateModal } from '../components/WhatsAppTemplateModal';
import { 
  getWhatsAppTemplate, 
  sendWhatsAppWithTemplate, 
  formatWhatsAppNumber 
} from '../services/whatsappTemplateService';

interface CustomerScreenProps {
  user: {
    id: string;
    email: string;
    full_name: string;
    role: string;
  };
  onBack?: () => void;
}

const EXPERIENCE_TYPES = [
  { id: 'demo_edukasi', label: 'Demo & Edukasi Fitur Produk' },
  { id: 'konsultasi_personal', label: 'Konsultasi & Komparasi Kebutuhan' },
  { id: 'hospitality_service', label: 'Layanan Hospitality & Lounge (Drink/Snack)' },
  { id: 'after_sales', label: 'Bantuan After-Sales & Transfer Data' },
  { id: 'problem_solving', label: 'Penyelesaian Kendala & Garansi Unit' },
  { id: 'loyalty_greeting', label: 'Ucapan Ulang Tahun & Loyalty Greeting' },
  { id: 'lainnya', label: 'Aktivitas Delight Khusus Lainnya' },
];

const STATUS_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  prospect: { label: 'Prospek', color: '#60a5fa', bg: 'rgba(59, 130, 246, 0.15)' },
  follow_up: { label: 'Follow Up', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)' },
  deal: { label: 'Closing Deal', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' },
  regular: { label: 'Reguler', color: '#2dd4bf', bg: 'rgba(45, 212, 191, 0.15)' },
  vip: { label: 'VIP Priority', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.15)' },
};

export const CustomerScreen: React.FC<CustomerScreenProps> = ({ user, onBack }) => {
  const [activeTab, setActiveTab] = useState<'follow_up' | 'x2c'>('follow_up');

  // Customer State
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  // X2C State
  const [experiences, setExperiences] = useState<CustomerExperienceItem[]>([]);
  const [loadingExperiences, setLoadingExperiences] = useState(true);
  const [searchX2C, setSearchX2C] = useState('');

  // Customer Modal Form
  const [customerModalVisible, setCustomerModalVisible] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerItem | null>(null);
  const [submittingCustomer, setSubmittingCustomer] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<CustomerItem['status']>('follow_up');
  const [notes, setNotes] = useState('');

  // X2C Modal Form
  const [x2cModalVisible, setX2cModalVisible] = useState(false);
  const [submittingX2C, setSubmittingX2C] = useState(false);
  const [x2cCustomerId, setX2cCustomerId] = useState<string>('');
  const [x2cCustomerName, setX2cCustomerName] = useState('');
  const [x2cActivityDate, setX2cActivityDate] = useState(new Date().toISOString().split('T')[0]);
  const [x2cExperienceType, setX2cExperienceType] = useState('demo_edukasi');
  const [x2cDescription, setX2cDescription] = useState('');
  const [x2cResponse, setX2cResponse] = useState('');
  const [x2cSatisfaction, setX2cSatisfaction] = useState<'sangat_puas' | 'puas' | 'cukup' | 'kurang'>('sangat_puas');

  // WhatsApp Custom Template State
  const [customerTemplate, setCustomerTemplate] = useState('');
  const [templateModalVisible, setTemplateModalVisible] = useState(false);

  useEffect(() => {
    getWhatsAppTemplate('wa_template_customer').then(setCustomerTemplate);
  }, []);

  const handleOpenWhatsApp = (customerPhone: string, customerName: string) => {
    if (!customerPhone) {
      Alert.alert('Nomor Kosong', 'Customer belum memiliki nomor telepon/WhatsApp.');
      return;
    }
    sendWhatsAppWithTemplate(customerPhone, customerTemplate, {
      customer_name: customerName,
      nama_customer: customerName,
      sales_name: user.full_name || 'Sales Staff',
      nama_sales: user.full_name || 'Sales Staff',
      store_name: 'Toko',
      nama_toko: 'Toko',
      phone: customerPhone,
      no_telp: customerPhone,
    });
  };

  const loadCustomers = useCallback(async () => {
    try {
      setLoadingCustomers(true);
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) throw error;
      setCustomers((data || []) as CustomerItem[]);
    } catch (err: any) {
      console.error('Error fetching customers:', err);
      Alert.alert('Gagal Memuat Customer', err.message || 'Terjadi kesalahan');
    } finally {
      setLoadingCustomers(false);
      setRefreshing(false);
    }
  }, []);

  const loadExperiences = useCallback(async () => {
    try {
      setLoadingExperiences(true);
      const { data, error } = await supabase
        .from('customer_experiences')
        .select('*')
        .order('activity_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;
      setExperiences((data || []) as CustomerExperienceItem[]);
    } catch (err: any) {
      console.error('Error fetching X2C experiences:', err);
    } finally {
      setLoadingExperiences(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
    loadExperiences();
  }, [loadCustomers, loadExperiences]);

  const onRefresh = () => {
    setRefreshing(true);
    loadCustomers();
    loadExperiences();
  };

  // Open Create Customer
  const handleOpenCreateCustomer = () => {
    setEditingCustomer(null);
    setName('');
    setPhone('');
    setAddress('');
    setBirthPlace('');
    setBirthDate('');
    setEmail('');
    setStatus('follow_up');
    setNotes('');
    setCustomerModalVisible(true);
  };

  // Open Edit Customer
  const handleOpenEditCustomer = (c: CustomerItem) => {
    setEditingCustomer(c);
    setName(c.name);
    setPhone(c.phone);
    setAddress(c.address);
    setBirthPlace(c.birth_place || '');
    setBirthDate(c.birth_date || '');
    setEmail(c.email || '');
    setStatus(c.status);
    setNotes(c.notes || '');
    setCustomerModalVisible(true);
  };

  // Save Customer (Insert / Update)
  const handleSaveCustomer = async () => {
    if (!name.trim() || !phone.trim() || !address.trim()) {
      Alert.alert('Form Belum Lengkap', 'Nama customer, nomor telepon/WhatsApp, dan alamat wajib diisi.');
      return;
    }

    try {
      setSubmittingCustomer(true);
      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        birth_place: birthPlace.trim() || null,
        birth_date: birthDate || null,
        email: email.trim() || null,
        status,
        notes: notes.trim() || null,
        assigned_sales_id: user.id,
        updated_at: new Date().toISOString(),
      };

      if (editingCustomer) {
        const { error } = await supabase
          .from('customers')
          .update(payload)
          .eq('id', editingCustomer.id);
        if (error) throw error;
        Alert.alert('Sukses', `Data customer "${name}" berhasil diperbarui.`);
      } else {
        const { error } = await supabase
          .from('customers')
          .insert({ ...payload, created_by: user.id });
        if (error) throw error;
        Alert.alert('Sukses', `Customer baru "${name}" berhasil ditambahkan.`);
      }

      setCustomerModalVisible(false);
      loadCustomers();
    } catch (err: any) {
      Alert.alert('Gagal Menyimpan', err.message || 'Terjadi kesalahan sistem');
    } finally {
      setSubmittingCustomer(false);
    }
  };

  // Delete Customer
  const handleDeleteCustomer = (c: CustomerItem) => {
    Alert.alert(
      'Hapus Customer',
      `Yakin ingin menghapus data customer "${c.name}"?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase.from('customers').delete().eq('id', c.id);
              if (error) throw error;
              loadCustomers();
            } catch (err: any) {
              Alert.alert('Gagal Hapus', err.message || 'Terjadi kesalahan');
            }
          },
        },
      ]
    );
  };

  // Open X2C Modal
  const handleOpenX2C = (c?: CustomerItem) => {
    if (c) {
      setX2cCustomerId(c.id);
      setX2cCustomerName(c.name);
    } else {
      setX2cCustomerId('');
      setX2cCustomerName('');
    }
    setX2cActivityDate(new Date().toISOString().split('T')[0]);
    setX2cExperienceType('demo_edukasi');
    setX2cDescription('');
    setX2cResponse('');
    setX2cSatisfaction('sangat_puas');
    setX2cModalVisible(true);
  };

  // Save X2C Experience Log
  const handleSaveX2C = async () => {
    if (!x2cCustomerName.trim() || !x2cDescription.trim()) {
      Alert.alert('Form Belum Lengkap', 'Nama customer dan uraian tindakan X2C wajib diisi.');
      return;
    }

    try {
      setSubmittingX2C(true);
      const payload = {
        customer_id: x2cCustomerId || null,
        customer_name: x2cCustomerName.trim(),
        sales_id: user.id,
        activity_date: x2cActivityDate,
        experience_type: x2cExperienceType,
        description: x2cDescription.trim(),
        customer_response: x2cResponse.trim() || null,
        satisfaction_level: x2cSatisfaction,
      };

      const { error } = await supabase.from('customer_experiences').insert(payload);
      if (error) throw error;

      Alert.alert('Sukses', `Log X2C untuk "${x2cCustomerName}" berhasil dicatat.`);
      setX2cModalVisible(false);
      loadExperiences();
    } catch (err: any) {
      Alert.alert('Gagal Menyimpan', err.message || 'Terjadi kesalahan');
    } finally {
      setSubmittingX2C(false);
    }
  };

  // Filtered lists
  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const matchSearch =
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.phone.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.birth_place && c.birth_place.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchStatus = statusFilter === 'all' || c.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [customers, searchQuery, statusFilter]);

  const filteredExperiences = useMemo(() => {
    return experiences.filter((x) => {
      return (
        x.customer_name.toLowerCase().includes(searchX2C.toLowerCase()) ||
        x.description.toLowerCase().includes(searchX2C.toLowerCase()) ||
        (x.customer_response && x.customer_response.toLowerCase().includes(searchX2C.toLowerCase()))
      );
    });
  }, [experiences, searchX2C]);

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        {onBack && (
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color="#fff" />
          </TouchableOpacity>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Customer & X2C</Text>
          <Text style={styles.headerSub}>Follow up data & Service Delight</Text>
        </View>

        {activeTab === 'follow_up' ? (
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <TouchableOpacity 
              style={styles.templateBtn} 
              onPress={() => setTemplateModalVisible(true)}
            >
              <Ionicons name="logo-whatsapp" size={13} color="#25D366" />
              <Text style={styles.templateBtnText}>Template</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.addBtn} onPress={handleOpenCreateCustomer}>
              <Ionicons name="add" size={18} color="#0f172a" />
              <Text style={styles.addBtnText}>Customer</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.addBtn} onPress={() => handleOpenX2C()}>
            <Ionicons name="sparkles" size={16} color="#0f172a" />
            <Text style={styles.addBtnText}>Log X2C</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Sub-menu Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'follow_up' && styles.tabBtnActive]}
          onPress={() => setActiveTab('follow_up')}
        >
          <Ionicons
            name="people"
            size={16}
            color={activeTab === 'follow_up' ? '#0f172a' : '#94a3b8'}
          />
          <Text style={[styles.tabText, activeTab === 'follow_up' && styles.tabTextActive]}>
            Follow Up Customer ({customers.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'x2c' && styles.tabBtnActive]}
          onPress={() => setActiveTab('x2c')}
        >
          <Ionicons
            name="heart"
            size={16}
            color={activeTab === 'x2c' ? '#0f172a' : '#94a3b8'}
          />
          <Text style={[styles.tabText, activeTab === 'x2c' && styles.tabTextActive]}>
            X2C Experience ({experiences.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Main Content Area */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#10b981" />}
      >
        {activeTab === 'follow_up' ? (
          <View>
            {/* Search Input */}
            <View style={styles.searchBox}>
              <Ionicons name="search" size={16} color="#64748b" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                placeholder="Cari customer, no HP, alamat..."
                placeholderTextColor="#64748b"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={16} color="#64748b" />
                </TouchableOpacity>
              )}
            </View>

            {loadingCustomers ? (
              <ActivityIndicator size="small" color="#10b981" style={{ marginTop: 30 }} />
            ) : filteredCustomers.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="person-outline" size={32} color="#64748b" />
                <Text style={styles.emptyText}>Belum ada data customer yang sesuai.</Text>
              </View>
            ) : (
              filteredCustomers.map((c) => {
                const statusMeta = STATUS_LABELS[c.status] || STATUS_LABELS.follow_up;
                return (
                  <View key={c.id} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.customerName}>{c.name}</Text>
                        <View style={[styles.statusTag, { backgroundColor: statusMeta.bg }]}>
                          <Text style={[styles.statusText, { color: statusMeta.color }]}>
                            {statusMeta.label}
                          </Text>
                        </View>
                      </View>

                      {/* WhatsApp Direct Chat Button */}
                      <TouchableOpacity
                        style={styles.waBtn}
                        onPress={() => handleOpenWhatsApp(c.phone, c.name)}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="logo-whatsapp" size={16} color="#10b981" />
                        <Text style={styles.waBtnText}>WhatsApp</Text>
                      </TouchableOpacity>
                    </View>

                    {/* Phone & Address */}
                    <View style={styles.infoRow}>
                      <Ionicons name="call-outline" size={14} color="#14b8a6" />
                      <Text style={styles.phoneText}>{c.phone}</Text>
                    </View>

                    <View style={styles.infoRow}>
                      <Ionicons name="location-outline" size={14} color="#94a3b8" />
                      <Text style={styles.addressText} numberOfLines={2}>
                        {c.address}
                      </Text>
                    </View>

                    {/* Birth place & date if available */}
                    {(c.birth_place || c.birth_date) && (
                      <View style={styles.infoRow}>
                        <Ionicons name="calendar-outline" size={14} color="#a855f7" />
                        <Text style={styles.birthText}>
                          Lahir: {c.birth_place || '-'}{c.birth_date ? `, ${c.birth_date}` : ''}
                        </Text>
                      </View>
                    )}

                    {/* Follow Up Notes */}
                    {c.notes && (
                      <View style={styles.notesBox}>
                        <Text style={styles.notesTitle}>Catatan Follow Up:</Text>
                        <Text style={styles.notesText}>{c.notes}</Text>
                      </View>
                    )}

                    {/* Action Buttons: Edit, Delete, Log X2C */}
                    <View style={styles.cardFooter}>
                      <TouchableOpacity
                        style={styles.x2cMiniBtn}
                        onPress={() => handleOpenX2C(c)}
                      >
                        <Ionicons name="sparkles" size={13} color="#6366f1" />
                        <Text style={styles.x2cMiniBtnText}>Catat X2C</Text>
                      </TouchableOpacity>

                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        <TouchableOpacity
                          style={styles.iconActionBtn}
                          onPress={() => handleOpenEditCustomer(c)}
                        >
                          <Ionicons name="create-outline" size={16} color="#2dd4bf" />
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.iconActionBtn}
                          onPress={() => handleDeleteCustomer(c)}
                        >
                          <Ionicons name="trash-outline" size={16} color="#f43f5e" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        ) : (
          <View>
            {/* X2C Explanation Banner */}
            <View style={styles.x2cBanner}>
              <Ionicons name="heart-circle" size={24} color="#10b981" />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.x2cBannerTitle}>Daily Customer Delight</Text>
                <Text style={styles.x2cBannerSub}>
                  Catat setiap inisiatif dan tindakan yang Anda lakukan pada hari bekerja untuk meningkatkan kenyamanan dan kepuasan customer.
                </Text>
              </View>
            </View>

            {/* Search Input for X2C */}
            <View style={styles.searchBox}>
              <Ionicons name="search" size={16} color="#64748b" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                placeholder="Cari log X2C..."
                placeholderTextColor="#64748b"
                value={searchX2C}
                onChangeText={setSearchX2C}
              />
            </View>

            {loadingExperiences ? (
              <ActivityIndicator size="small" color="#10b981" style={{ marginTop: 30 }} />
            ) : filteredExperiences.length === 0 ? (
              <View style={styles.emptyCard}>
                <Ionicons name="sparkles-outline" size={32} color="#64748b" />
                <Text style={styles.emptyText}>Belum ada log X2C yang dicatat.</Text>
              </View>
            ) : (
              filteredExperiences.map((x) => {
                const typeObj = EXPERIENCE_TYPES.find((t) => t.id === x.experience_type) || EXPERIENCE_TYPES[0];
                return (
                  <View key={x.id} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.customerName}>{x.customer_name}</Text>
                        <Text style={styles.experienceTypeTag}>{typeObj.label}</Text>
                      </View>
                      <View style={styles.dateTag}>
                        <Ionicons name="calendar" size={11} color="#94a3b8" />
                        <Text style={styles.dateTagText}>{x.activity_date}</Text>
                      </View>
                    </View>

                    {/* Description Box */}
                    <View style={styles.descriptionBox}>
                      <Text style={styles.descriptionLabel}>Tindakan Sales Meningkatkan Experience:</Text>
                      <Text style={styles.descriptionText}>{x.description}</Text>
                    </View>

                    {/* Customer Response */}
                    {x.customer_response && (
                      <View style={styles.responseBox}>
                        <Ionicons name="thumbs-up" size={13} color="#6366f1" />
                        <Text style={styles.responseText}>{x.customer_response}</Text>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* MODAL 1: FORM TAMBAH / EDIT CUSTOMER */}
      <Modal visible={customerModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingCustomer ? 'Edit Data Customer' : 'Tambah Customer Baru'}
              </Text>
              <TouchableOpacity onPress={() => setCustomerModalVisible(false)}>
                <Ionicons name="close" size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }}>
              <Text style={styles.inputLabel}>Nama Customer *</Text>
              <TextInput
                style={styles.input}
                placeholder="Contoh: Budi Santoso"
                placeholderTextColor="#64748b"
                value={name}
                onChangeText={setName}
              />

              <Text style={styles.inputLabel}>Nomor Telepon / WhatsApp *</Text>
              <TextInput
                style={styles.input}
                placeholder="081289123456"
                placeholderTextColor="#64748b"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />

              <Text style={styles.inputLabel}>Alamat Lengkap *</Text>
              <TextInput
                style={[styles.input, { height: 60 }]}
                placeholder="Alamat rumah / domisili..."
                placeholderTextColor="#64748b"
                multiline
                value={address}
                onChangeText={setAddress}
              />

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Tempat Lahir (Opsional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Contoh: Jakarta"
                    placeholderTextColor="#64748b"
                    value={birthPlace}
                    onChangeText={setBirthPlace}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.inputLabel}>Tgl Lahir (YYYY-MM-DD)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="1990-08-23"
                    placeholderTextColor="#64748b"
                    value={birthDate}
                    onChangeText={setBirthDate}
                  />
                </View>
              </View>

              <Text style={styles.inputLabel}>Catatan Follow Up / Kebutuhan</Text>
              <TextInput
                style={[styles.input, { height: 50 }]}
                placeholder="Kebutuhan gadget, anggaran, dsb..."
                placeholderTextColor="#64748b"
                multiline
                value={notes}
                onChangeText={setNotes}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setCustomerModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveCustomer}
                disabled={submittingCustomer}
              >
                {submittingCustomer ? (
                  <ActivityIndicator size="small" color="#0f172a" />
                ) : (
                  <Text style={styles.saveBtnText}>Simpan Data</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL 2: FORM INPUT LOG X2C */}
      <Modal visible={x2cModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Catat Log X2C</Text>
              <TouchableOpacity onPress={() => setX2cModalVisible(false)}>
                <Ionicons name="close" size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }}>
              <Text style={styles.inputLabel}>Nama Customer *</Text>
              <TextInput
                style={styles.input}
                placeholder="Nama customer..."
                placeholderTextColor="#64748b"
                value={x2cCustomerName}
                onChangeText={setX2cCustomerName}
              />

              <Text style={styles.inputLabel}>Apa yang Dilakukan untuk Customer Hari Ini? *</Text>
              <TextInput
                style={[styles.input, { height: 80 }]}
                placeholder="Contoh: Membantu setting data akun, mendampingi unboxing, menyuguhkan air minum saat antri..."
                placeholderTextColor="#64748b"
                multiline
                value={x2cDescription}
                onChangeText={setX2cDescription}
              />

              <Text style={styles.inputLabel}>Respon / Kesan Customer (Opsional)</Text>
              <TextInput
                style={styles.input}
                placeholder="Contoh: Customer sangat puas dan berterima kasih"
                placeholderTextColor="#64748b"
                value={x2cResponse}
                onChangeText={setX2cResponse}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setX2cModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveX2C}
                disabled={submittingX2C}
              >
                {submittingX2C ? (
                  <ActivityIndicator size="small" color="#0f172a" />
                ) : (
                  <Text style={styles.saveBtnText}>Simpan Log</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* WhatsApp Template Editor Modal */}
      <WhatsAppTemplateModal
        visible={templateModalVisible}
        onClose={() => setTemplateModalVisible(false)}
        templateKey="wa_template_customer"
        title={user.role === 'admin' ? 'Template WhatsApp Customer' : 'Pratinjau Template WhatsApp Customer'}
        readOnly={user.role !== 'admin'}
        onTemplateSaved={setCustomerTemplate}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  header: {
    paddingTop: 50,
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#1e293b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  backBtn: { marginRight: 10 },
  headerTitle: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  headerSub: { color: '#94a3b8', fontSize: 11, marginTop: 1 },
  templateBtn: {
    backgroundColor: 'rgba(37, 211, 102, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  templateBtnText: { color: '#25D366', fontSize: 11, fontWeight: '700' },
  addBtn: {
    backgroundColor: '#10b981',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addBtnText: { color: '#0f172a', fontSize: 11, fontWeight: '700' },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#1e293b',
    padding: 6,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 10,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 8,
  },
  tabBtnActive: { backgroundColor: '#10b981' },
  tabText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  tabTextActive: { color: '#0f172a', fontWeight: '800' },
  scrollContent: { padding: 16, paddingBottom: 40 },
  searchBox: {
    backgroundColor: '#1e293b',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  searchInput: { flex: 1, color: '#fff', fontSize: 12 },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  customerName: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  statusTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  statusText: { fontSize: 10, fontWeight: '700' },
  waBtn: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: '#10b981',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  waBtnText: { color: '#10b981', fontSize: 11, fontWeight: '700' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  phoneText: { color: '#2dd4bf', fontSize: 12, fontWeight: '600' },
  addressText: { color: '#cbd5e1', fontSize: 11, flex: 1 },
  birthText: { color: '#c084fc', fontSize: 11 },
  notesBox: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    padding: 8,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  notesTitle: { color: '#64748b', fontSize: 9, textTransform: 'uppercase', fontWeight: '700' },
  notesText: { color: '#e2e8f0', fontSize: 11, marginTop: 2 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  x2cMiniBtn: {
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    borderColor: '#6366f1',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  x2cMiniBtnText: { color: '#a5b4fc', fontSize: 10, fontWeight: '700' },
  iconActionBtn: {
    backgroundColor: '#334155',
    padding: 6,
    borderRadius: 6,
  },
  emptyCard: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
    borderStyle: 'dashed',
    marginTop: 20,
  },
  emptyText: { color: '#94a3b8', fontSize: 12, marginTop: 8 },
  x2cBanner: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
    marginBottom: 12,
  },
  x2cBannerTitle: { color: '#10b981', fontSize: 13, fontWeight: '700' },
  x2cBannerSub: { color: '#cbd5e1', fontSize: 10, marginTop: 2, lineHeight: 14 },
  experienceTypeTag: { color: '#38bdf8', fontSize: 10, fontWeight: '700', marginTop: 2 },
  dateTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0f172a',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  dateTagText: { color: '#94a3b8', fontSize: 10 },
  descriptionBox: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    padding: 8,
    marginTop: 8,
  },
  descriptionLabel: { color: '#2dd4bf', fontSize: 9, fontWeight: '700', textTransform: 'uppercase' },
  descriptionText: { color: '#f1f5f9', fontSize: 11, marginTop: 2, lineHeight: 16 },
  responseBox: {
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
    borderRadius: 8,
    padding: 8,
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  responseText: { color: '#cbd5e1', fontSize: 11, flex: 1 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 16,
  },
  modalContainer: {
    backgroundColor: '#1e293b',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    paddingBottom: 10,
    marginBottom: 10,
  },
  modalTitle: { color: '#fff', fontSize: 14, fontWeight: '700' },
  inputLabel: { color: '#94a3b8', fontSize: 11, fontWeight: '600', marginTop: 8, marginBottom: 4 },
  input: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
    color: '#fff',
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 12,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  cancelBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#334155' },
  cancelBtnText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  saveBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#10b981' },
  saveBtnText: { color: '#0f172a', fontSize: 11, fontWeight: '700' },
});

