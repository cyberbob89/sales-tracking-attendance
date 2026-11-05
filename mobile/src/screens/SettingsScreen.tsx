import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile, MenuPermission } from '../types';
import { DEFAULT_API_HOST } from '../services/api';

interface SettingsScreenProps {
  user: UserProfile;
  onLogout: () => void;
  onNavigateHome?: () => void;
  permission?: MenuPermission;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ user, onLogout, onNavigateHome, permission }) => {
  const canEdit = user.role === 'admin' || permission?.can_edit === true || permission?.can_view === true;
  const [apiHost, setApiHost] = useState(DEFAULT_API_HOST);
  const [checking, setChecking] = useState(false);
  const [serverStatus, setServerStatus] = useState<string | null>(null);
  const [schedulerDate, setSchedulerDate] = useState('2026-12-31 23:59:59');

  useEffect(() => {
    AsyncStorage.getItem('custom_api_host').then((h) => {
      if (h) setApiHost(h);
    });
  }, []);

  const handleSaveHost = async () => {
    try {
      await AsyncStorage.setItem('custom_api_host', apiHost.trim());
      Alert.alert('Sukses', `Host backend berhasil disimpan: ${apiHost.trim()}`);
    } catch (err: any) {
      Alert.alert('Gagal', err.message);
    }
  };

  const handleTestBackend = async () => {
    try {
      setChecking(true);
      setServerStatus(null);
      const res = await fetch(`http://${apiHost.trim()}:8080/health`);
      const data = await res.json();
      setServerStatus(`Online: ${data.app} (${data.status})`);
      Alert.alert('Koneksi Sukses! 🚀', `Berhasil terhubung ke Backend Go di port 8080.\nStatus: ${data.status}`);
    } catch (err: any) {
      setServerStatus('Offline / Tidak dapat terhubung');
      Alert.alert('Koneksi Gagal ⚠️', `Tidak dapat menghubungi http://${apiHost.trim()}:8080/health.\nPastikan HP dan Mac terhubung pada Wi-Fi yang sama.`);
    } finally {
      setChecking(false);
    }
  };

  const handleRunScheduler = () => {
    Alert.alert(
      'Konfirmasi Eksekusi',
      'Jalankan scheduler reset cuti tahunan sekarang? Seluruh karyawan yang telah bekerja >= 1 tahun akan di-update saldo cutinya menjadi 12 hari.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Jalankan Sekarang',
          onPress: () => {
            Alert.alert('Sukses', 'Scheduler reset cuti tahunan berhasil dieksekusi.');
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        {onNavigateHome && (
          <TouchableOpacity 
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingVertical: 5,
              paddingHorizontal: 10,
              backgroundColor: 'rgba(16, 185, 129, 0.1)',
              borderWidth: 1,
              borderColor: 'rgba(16, 185, 129, 0.3)',
              borderRadius: 8,
              alignSelf: 'flex-start',
              marginBottom: 8,
            }} 
            onPress={onNavigateHome}
          >
            <Ionicons name="arrow-back" size={14} color="#10b981" />
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#10b981' }}>Kembali ke Beranda</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.title}>Pengaturan Sistem & Konektivitas</Text>
        <Text style={styles.subtitle}>Konfigurasi server backend, jadwal scheduler, & akun</Text>
      </View>

      {/* Backend Connection Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="server-outline" size={18} color="#10b981" />
          <Text style={styles.cardTitle}>Koneksi Backend Go (Localhost / LAN)</Text>
        </View>

        <Text style={styles.label}>IP Komputer Host (Mac):</Text>
        <TextInput
          style={styles.input}
          value={apiHost}
          onChangeText={setApiHost}
          placeholder="192.168.0.108"
          placeholderTextColor="#64748b"
          keyboardType="numeric"
        />

        <View style={styles.row}>
          <TouchableOpacity style={styles.btnSecondary} onPress={handleSaveHost}>
            <Text style={styles.btnSecondaryText}>Simpan Host</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.btnPrimary} onPress={handleTestBackend} disabled={checking}>
            {checking ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Ionicons name="pulse" size={14} color="#fff" />
                <Text style={styles.btnPrimaryText}>Tes Ping Server</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {serverStatus && (
          <View style={styles.statusBox}>
            <Ionicons
              name={serverStatus.includes('Online') ? 'checkmark-circle' : 'close-circle'}
              size={14}
              color={serverStatus.includes('Online') ? '#10b981' : '#f43f5e'}
            />
            <Text style={[styles.statusText, { color: serverStatus.includes('Online') ? '#34d399' : '#f87171' }]}>
              {serverStatus}
            </Text>
          </View>
        )}
      </View>

      {/* Scheduler Setting Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="timer-outline" size={18} color="#f59e0b" />
          <Text style={styles.cardTitle}>Scheduler Reset Cuti Otomatis</Text>
        </View>

        <Text style={styles.infoText}>
          Jadwal otomatis reset kuota cuti tahunan menjadi 12 hari untuk karyawan dengan masa kerja minimal 1 tahun.
        </Text>

        <Text style={[styles.label, { marginTop: 10 }]}>Jadwal Berjalan:</Text>
        <TextInput
          style={styles.input}
          value={schedulerDate}
          onChangeText={setSchedulerDate}
          placeholder="YYYY-MM-DD HH:mm:ss"
          placeholderTextColor="#64748b"
        />

        {canEdit && (
          <TouchableOpacity style={styles.schedulerBtn} onPress={handleRunScheduler}>
            <Ionicons name="play-circle-outline" size={16} color="#f59e0b" />
            <Text style={styles.schedulerBtnText}>Jalankan Manual Scheduler Sekarang</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Brand & App Info Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Ionicons name="information-circle-outline" size={18} color="#3b82f6" />
          <Text style={styles.cardTitle}>Informasi Aplikasi & Akun</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLbl}>Nama Pengguna:</Text>
          <Text style={styles.metaVal}>{user.full_name}</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLbl}>Email Login:</Text>
          <Text style={styles.metaVal}>{user.email}</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLbl}>Peran Sistem:</Text>
          <Text style={[styles.metaVal, { color: '#10b981', fontWeight: 'bold' }]}>
            {user.role.toUpperCase()}
          </Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLbl}>Versi Aplikasi:</Text>
          <Text style={styles.metaVal}>v1.0.0 (Expo Mobile Build)</Text>
        </View>
      </View>

      {/* Logout Button */}
      <TouchableOpacity style={styles.logoutBtn} onPress={onLogout}>
        <Ionicons name="log-out-outline" size={18} color="#f43f5e" />
        <Text style={styles.logoutBtnText}>KELUAR DARI AKUN (LOGOUT)</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 16, paddingBottom: 40 },
  header: { marginBottom: 16 },
  title: { fontSize: 16, fontWeight: '700', color: '#fff' },
  subtitle: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 14,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  cardTitle: { fontSize: 13, fontWeight: '700', color: '#fff' },
  label: { fontSize: 11, color: '#94a3b8', marginBottom: 4 },
  input: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 13,
    fontFamily: 'monospace',
    marginBottom: 10,
  },
  row: { flexDirection: 'row', gap: 10 },
  btnSecondary: {
    flex: 1,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#1e293b',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnSecondaryText: { color: '#cbd5e1', fontSize: 11, fontWeight: '600' },
  btnPrimary: {
    flex: 1,
    backgroundColor: '#059669',
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimaryText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#020617',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#1e293b',
  },
  statusText: { fontSize: 11, fontWeight: '600' },
  infoText: { fontSize: 11, color: '#64748b', lineHeight: 16 },
  schedulerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 8,
  },
  schedulerBtnText: { color: '#f59e0b', fontSize: 11, fontWeight: '700' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  metaLbl: { fontSize: 11, color: '#94a3b8' },
  metaVal: { fontSize: 11, color: '#fff' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
    borderRadius: 16,
    paddingVertical: 14,
    marginTop: 10,
  },
  logoutBtnText: { color: '#f43f5e', fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
});

