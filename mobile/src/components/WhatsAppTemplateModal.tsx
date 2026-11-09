import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  WhatsAppTemplateKey,
  DEFAULT_TEMPLATES,
  getWhatsAppTemplate,
  saveWhatsAppTemplate,
  formatWhatsAppMessage,
} from '../services/whatsappTemplateService';

interface PlaceholderItem {
  tag: string;
  label: string;
  sample: string;
}

interface WhatsAppTemplateModalProps {
  visible: boolean;
  onClose: () => void;
  templateKey: WhatsAppTemplateKey;
  title?: string;
  readOnly?: boolean;
  onTemplateSaved?: (savedTemplate: string) => void;
}

export const WhatsAppTemplateModal: React.FC<WhatsAppTemplateModalProps> = ({
  visible,
  onClose,
  templateKey,
  title,
  readOnly = false,
  onTemplateSaved,
}) => {
  const [templateText, setTemplateText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isCustomer = templateKey === 'wa_template_customer';

  const placeholders: PlaceholderItem[] = isCustomer
    ? [
        { tag: '{customer_name}', label: 'Customer', sample: 'Hj. Farida Nur Aini' },
        { tag: '{sales_name}', label: 'Sales', sample: 'Zulfikar Sandi' },
        { tag: '{store_name}', label: 'Toko', sample: 'Grand Indonesia' },
        { tag: '{phone}', label: 'No. Telp', sample: '081289123456' },
      ]
    : [
        { tag: '{user_name}', label: 'User Tujuan', sample: 'Bambang Sugianto' },
        { tag: '{sender_name}', label: 'Pengirim', sample: 'Zulfikar Sandi' },
        { tag: '{sender_role}', label: 'Role Pengirim', sample: 'Administrator' },
        { tag: '{role}', label: 'Role Tujuan', sample: 'Sales Staff' },
        { tag: '{email}', label: 'Email', sample: 'bambang@company.com' },
        { tag: '{phone}', label: 'No. Telp', sample: '085714657100' },
      ];

  const sampleVars = placeholders.reduce((acc, curr) => {
    acc[curr.tag.replace(/[{}]/g, '')] = curr.sample;
    return acc;
  }, {} as Record<string, string>);

  useEffect(() => {
    if (!visible) return;
    const load = async () => {
      try {
        setLoading(true);
        const t = await getWhatsAppTemplate(templateKey);
        setTemplateText(t);
      } catch (err) {
        console.warn('Error loading wa template:', err);
        setTemplateText(DEFAULT_TEMPLATES[templateKey]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [visible, templateKey]);

  const handleInsertTag = (tag: string) => {
    setTemplateText((prev) => (prev ? `${prev} ${tag}` : tag));
  };

  const handleResetDefault = () => {
    Alert.alert(
      'Reset Template',
      'Kembalikan template ke teks standar bawaan sistem?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => setTemplateText(DEFAULT_TEMPLATES[templateKey]),
        },
      ]
    );
  };

  const handleSave = async () => {
    const cleanText = templateText.trim() || DEFAULT_TEMPLATES[templateKey];
    try {
      setSaving(true);
      await saveWhatsAppTemplate(templateKey, cleanText);
      if (onTemplateSaved) onTemplateSaved(cleanText);
      Alert.alert('Sukses', 'Template WhatsApp berhasil disimpan.');
      onClose();
    } catch (err: any) {
      Alert.alert('Gagal Menyimpan', err?.message || 'Terjadi kesalahan sistem.');
    } finally {
      setSaving(false);
    }
  };

  const previewText = formatWhatsAppMessage(templateText || DEFAULT_TEMPLATES[templateKey], sampleVars);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconCircle}>
                <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
              </View>
              <Text style={styles.title}>
                {title || (isCustomer ? 'Template WA Follow Up' : 'Template WA Staf & Tim')}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#94a3b8" />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#25D366" />
              <Text style={styles.loadingText}>Memuat template...</Text>
            </View>
          ) : (
            <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
              {readOnly && (
                <View style={styles.readOnlyBanner}>
                  <Ionicons name="lock-closed" size={14} color="#f59e0b" />
                  <Text style={styles.readOnlyText}>
                    Mode Hanya Baca: Anda dapat melihat template ini. Pengubahan template dibatasi hak akses RBAC (Admin).
                  </Text>
                </View>
              )}

              {!readOnly && (
                <>
                  <Text style={styles.sectionLabel}>Variabel Placeholder Dinamis</Text>
                  <Text style={styles.sectionSub}>
                    Ketuk tombol tag di bawah untuk menyisipkan data secara otomatis ke dalam template:
                  </Text>

                  {/* Tags Carousel */}
                  <View style={styles.tagsContainer}>
                    {placeholders.map((p) => (
                      <TouchableOpacity
                        key={p.tag}
                        style={styles.tagPill}
                        onPress={() => handleInsertTag(p.tag)}
                      >
                        <Text style={styles.tagText}>{p.tag}</Text>
                        <Text style={styles.tagSubText}>{p.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              {/* Template Editor */}
              <Text style={[styles.sectionLabel, { marginTop: 14 }]}>Isi Pesan Template</Text>
              <TextInput
                style={[styles.textArea, readOnly && { opacity: 0.65 }]}
                multiline
                editable={!readOnly}
                numberOfLines={5}
                textAlignVertical="top"
                placeholder="Ketik draf pesan WhatsApp..."
                placeholderTextColor="#64748b"
                value={templateText}
                onChangeText={setTemplateText}
              />

              {/* Live Preview */}
              <View style={styles.previewBox}>
                <View style={styles.previewHeader}>
                  <Ionicons name="eye-outline" size={14} color="#10b981" />
                  <Text style={styles.previewTitle}>Live Preview Pesan</Text>
                </View>
                <Text style={styles.previewText}>{previewText}</Text>
              </View>

              {/* Actions */}
              <View style={styles.actionRow}>
                {!readOnly ? (
                  <>
                    <TouchableOpacity
                      style={styles.resetBtn}
                      onPress={handleResetDefault}
                      disabled={saving}
                    >
                      <Ionicons name="refresh-outline" size={14} color="#94a3b8" />
                      <Text style={styles.resetBtnText}>Reset</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.saveBtn, saving && { opacity: 0.6 }]}
                      onPress={handleSave}
                      disabled={saving}
                    >
                      {saving ? (
                        <ActivityIndicator size="small" color="#020617" />
                      ) : (
                        <>
                          <Ionicons name="checkmark-sharp" size={16} color="#020617" />
                          <Text style={styles.saveBtnText}>Simpan Template</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    style={[styles.saveBtn, { backgroundColor: '#334155' }]}
                    onPress={onClose}
                  >
                    <Text style={[styles.saveBtnText, { color: '#fff' }]}>Tutup</Text>
                  </TouchableOpacity>
                )}
              </View>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#1e293b',
    maxHeight: '88%',
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(37, 211, 102, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#fff',
  },
  closeBtn: {
    padding: 4,
  },
  loadingContainer: {
    paddingVertical: 50,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 12,
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  readOnlyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    borderRadius: 10,
    padding: 10,
    gap: 8,
    marginBottom: 12,
  },
  readOnlyText: {
    color: '#fbbf24',
    fontSize: 11,
    lineHeight: 16,
    flex: 1,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#e2e8f0',
    marginBottom: 4,
  },
  sectionSub: {
    fontSize: 11,
    color: '#94a3b8',
    marginBottom: 10,
    lineHeight: 16,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagPill: {
    backgroundColor: '#1e293b',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#334155',
  },
  tagText: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  tagSubText: {
    color: '#94a3b8',
    fontSize: 9,
    marginTop: 1,
  },
  textArea: {
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    padding: 12,
    color: '#fff',
    fontSize: 12.5,
    lineHeight: 18,
    minHeight: 110,
  },
  previewBox: {
    marginTop: 14,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
    borderRadius: 12,
    padding: 12,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  previewTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10b981',
  },
  previewText: {
    fontSize: 12,
    color: '#cbd5e1',
    lineHeight: 17,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 18,
    gap: 12,
    marginBottom: 10,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#1e293b',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  resetBtnText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#10b981',
    paddingVertical: 11,
    borderRadius: 10,
  },
  saveBtnText: {
    color: '#020617',
    fontSize: 12,
    fontWeight: '800',
  },
});

