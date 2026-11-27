import React, { useState, useRef, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiClient, formatIDR } from '../services/api';
import { supabase } from '../services/supabase';
import { UserProfile } from '../types';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  source?: 'database' | 'gemini_ai' | 'knowledge_base';
  timestamp: string;
  suggestedQuestions?: string[];
}

interface VirtualAssistantModalProps {
  visible: boolean;
  onClose: () => void;
  user: UserProfile;
}

const INITIAL_WELCOME: AssistantMessage = {
  id: 'welcome',
  role: 'assistant',
  content: `Halo! Saya Virtual Assistant Sales Tracking & Attendance.

Saya dapat membantu Anda mencari data langsung dari database aplikasi:
- 💰 Omset & Performa Sales: "Berapa omset Isna bulan ini?" atau "Siapa sales dengan omset tertinggi?"
- 📍 Penempatan Toko: "Siapa yang saat ini ditempatkan di Grand Indonesia?"
- 🕒 Absensi Hari Ini: "Siapa saja yang sudah absen hari ini?"
- 🎯 Produk Fokus: "Apa saja produk fokus dan ketentuan insentifnya?"
- 🏢 Retail Channel: "Daftar retail channel dan Team Leader"
- 💡 Tips Jualan: Konsultasi teknik closing & penanganan customer.

Pilih pertanyaan cepat di bawah atau ketik langsung pertanyaan Anda!`,
  source: 'database',
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  suggestedQuestions: [
    'Berapa omset Isna bulan ini?',
    'Siapa yang saat ini ditempatkan di Grand Indonesia?',
    'Siapa sales dengan omset tertinggi bulan ini?',
    'Berapa omset toko Sahid Sudirman Centre?',
    'Apa saja produk fokus bulan ini?',
  ],
};

export const VirtualAssistantModal: React.FC<VirtualAssistantModalProps> = ({
  visible,
  onClose,
  user,
}) => {
  const [messages, setMessages] = useState<AssistantMessage[]>([INITIAL_WELCOME]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollViewRef = useRef<any>(null);

  useEffect(() => {
    if (visible) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 200);
    }
  }, [visible, messages, loading]);

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend || inputText).trim();
    if (!query || loading) return;

    const userMsgId = 'user-' + Date.now();
    const newMsg: AssistantMessage = {
      id: userMsgId,
      role: 'user',
      content: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputText('');
    setLoading(true);

    try {
      // 1. Try Backend API
      const res = await apiClient.post('/assistant/chat', {
        message: query,
        user_id: user.id,
        role: user.role,
        name: user.full_name,
      });

      if (res?.data?.data?.reply) {
        const replyData = res.data.data;
        const botMsg: AssistantMessage = {
          id: 'bot-' + Date.now(),
          role: 'assistant',
          content: replyData.reply,
          source: replyData.source || 'database',
          suggestedQuestions: replyData.suggested_questions || [],
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, botMsg]);
        setLoading(false);
        return;
      }
    } catch (apiErr) {
      // If backend network error, fallback to Supabase query or client-side fallback
      console.warn('Backend Assistant API error, trying Supabase fallback:', apiErr);
    }

    // 2. Client-Side Fallback via Direct Supabase Connection
    try {
      const lower = query.toLowerCase();
      let fallbackReply = '';

      if (lower.includes('grand indonesia') || lower.includes('gi') || lower.includes('penempatan') || lower.includes('ditempatkan')) {
        const { data: storesData } = await supabase
          .from('stores')
          .select(`
            id,
            store_code,
            store_name,
            mall_name,
            is_active,
            channel:retail_channels(channel_name, channel_code),
            team_leader:profiles!stores_team_leader_id_fkey(full_name, phone)
          `)
          .or('mall_name.ilike.%Grand Indonesia%,store_name.ilike.%Grand Indonesia%');

        if (storesData && storesData.length > 0) {
          const storeIds = storesData.map((s: any) => s.id);
          const { data: assignData } = await supabase
            .from('user_store_assignments')
            .select('store_id, user:profiles(full_name)')
            .in('store_id', storeIds)
            .eq('is_active', true);

          const staffMap: Record<string, string[]> = {};
          (assignData || []).forEach((a: any) => {
            if (!staffMap[a.store_id]) staffMap[a.store_id] = [];
            if (a.user?.full_name) staffMap[a.store_id].push(a.user.full_name);
          });

          let reply = '📍 Data Penempatan Sales Toko: Grand Indonesia\n\n';
          storesData.forEach((st: any, i: number) => {
            const staffList = staffMap[st.id] || [];
            const staffStr = staffList.length > 0 ? staffList.join(', ') : 'Belum Ada Penempatan';
            const channelName = st.channel?.channel_name || 'Retail';
            const tlName = st.team_leader?.full_name || 'Belum Ditentukan';

            reply += `${i + 1}. ${st.store_name} (${st.store_code})\n`;
            reply += `   - Retail Channel: ${channelName}\n`;
            reply += `   - Team Leader: ${tlName}\n`;
            reply += `   - Sales Staff: ${staffStr}\n`;
            reply += `   - Status: ${st.is_active ? 'Aktif' : 'Non-Aktif'}\n\n`;
          });
          reply += '💡 Data disajikan secara langsung dari database penempatan toko.';
          fallbackReply = reply;
        }
      } else if (lower.includes('produk fokus') || lower.includes('insentif')) {
        const { data: fpData } = await supabase
          .from('focus_product_settings')
          .select('program_name, reward_amount, max_reward_amount, target_qty, product:products(name)')
          .eq('is_active', true)
          .limit(5);

        if (fpData && fpData.length > 0) {
          let reply = '🎯 Program Produk Fokus & Insentif:\n\n';
          fpData.forEach((fp: any, idx: number) => {
            const prodName = fp.product?.name || 'Produk';
            const maxCap = fp.max_reward_amount ? formatIDR(fp.max_reward_amount) : 'Unlimited';
            reply += `${idx + 1}. ${prodName}\n`;
            reply += `   - Program: ${fp.program_name}\n`;
            reply += `   - Insentif: ${formatIDR(fp.reward_amount)} per unit\n`;
            reply += `   - Maksimal Insentif: ${maxCap}\n`;
            reply += `   - Target Minimal: ${fp.target_qty} unit\n\n`;
          });
          reply += '💡 Jika sales menjual melampaui batas maksimal, insentif tetap dikunci pada batas maksimal.';
          fallbackReply = reply;
        }
      }

      if (!fallbackReply) {
        fallbackReply = `💡 Tips Praktis Penjualan Ritel:
1. Sambut ramah pengunjung dalam 5 detik pertama dengan senyuman tulus.
2. Tanyakan kebutuhan perawatan kulit atau keluhan customer secara terbuka.
3. Tawarkan bundling paket produk fokus untuk menaikkan nilai belanja.
4. Gunakan teknik alternative closing: "Kakak lebih cocok ambil paket bundling hemat atau ukuran reguler?"

Semangat mencapai target penjualan hari ini!`;
      }

      const botMsg: AssistantMessage = {
        id: 'bot-' + Date.now(),
        role: 'assistant',
        content: fallbackReply,
        source: 'database',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      const botMsg: AssistantMessage = {
        id: 'bot-err-' + Date.now(),
        role: 'assistant',
        content: 'Maaf, terjadi kendala saat memproses jawaban. Silakan periksa koneksi internet Anda.',
        source: 'knowledge_base',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setMessages([INITIAL_WELCOME]);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.container}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.botIconWrapper}>
                <Ionicons name="sparkles" size={18} color="#10b981" />
              </View>
              <View>
                <View style={styles.titleRow}>
                  <Text style={styles.headerTitle}>Virtual Assistant AI</Text>
                  <View style={styles.badgeLive}>
                    <Text style={styles.badgeLiveText}>Live DB</Text>
                  </View>
                </View>
                <Text style={styles.headerSub}>Database Toko & Konsultasi Sales</Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              <TouchableOpacity
                onPress={handleClear}
                style={styles.headerIconBtn}
                accessibilityLabel="Bersihkan Percakapan"
              >
                <Ionicons name="trash-outline" size={18} color="#94a3b8" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={onClose}
                style={[styles.headerIconBtn, { backgroundColor: '#1e293b' }]}
                accessibilityLabel="Tutup"
              >
                <Ionicons name="close" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Suggestions Horizontal Scroll */}
          <View style={styles.quickBar}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickScroll}>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => handleSend('Berapa omset Isna bulan ini?')}
              >
                <Text style={styles.quickChipText}>💰 Berapa Omset Isna?</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => handleSend('Siapa sales dengan omset tertinggi?')}
              >
                <Text style={styles.quickChipText}>🏆 Peringkat Top Sales</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => handleSend('Siapa yang saat ini ditempatkan di Grand Indonesia?')}
              >
                <Text style={styles.quickChipText}>📍 Penempatan Grand Indonesia</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => handleSend('Berapa omset toko Sahid Sudirman Centre?')}
              >
                <Text style={styles.quickChipText}>🏢 Omset Sahid Sudirman</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => handleSend('Siapa saja yang sudah absen hari ini?')}
              >
                <Text style={styles.quickChipText}>🕒 Absensi Hari Ini</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => handleSend('Apa saja produk fokus bulan ini?')}
              >
                <Text style={styles.quickChipText}>🎯 Produk Fokus & Insentif</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickChip}
                onPress={() => handleSend('Tips closing penjualan di toko ritel')}
              >
                <Text style={styles.quickChipText}>💡 Tips Jualan & Closing</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          {/* Chat Messages */}
          <ScrollView
            ref={scrollViewRef}
            style={styles.chatArea}
            contentContainerStyle={styles.chatContent}
          >
            {messages.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.messageRow,
                  item.role === 'user' ? styles.userRow : styles.assistantRow,
                ]}
              >
                {item.role === 'assistant' && (
                  <View style={styles.assistantAvatar}>
                    <Ionicons name="sparkles" size={14} color="#10b981" />
                  </View>
                )}

                <View
                  style={[
                    styles.messageBubble,
                    item.role === 'user' ? styles.userBubble : styles.assistantBubble,
                  ]}
                >
                  {item.role === 'assistant' && (
                    <View style={styles.bubbleHeader}>
                      <Ionicons
                        name={item.source === 'database' ? 'server' : 'bulb'}
                        size={11}
                        color="#10b981"
                      />
                      <Text style={styles.bubbleSourceText}>
                        {item.source === 'database' ? 'Live System Database' : 'Sales Advisor AI'}
                      </Text>
                    </View>
                  )}
                  <Text
                    style={[
                      styles.messageText,
                      item.role === 'user' ? styles.userText : styles.assistantText,
                    ]}
                  >
                    {item.content}
                  </Text>
                  <Text style={styles.messageTime}>{item.timestamp}</Text>
                </View>
              </View>
            ))}

            {loading && (
              <View style={[styles.messageRow, styles.assistantRow]}>
                <View style={styles.assistantAvatar}>
                  <Ionicons name="sparkles" size={14} color="#10b981" />
                </View>
                <View style={[styles.messageBubble, styles.assistantBubble, styles.loadingBubble]}>
                  <ActivityIndicator size="small" color="#10b981" />
                  <Text style={styles.loadingText}>Mencari data ke database...</Text>
                </View>
              </View>
            )}
          </ScrollView>

          {/* Input Bar */}
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.textInput}
              value={inputText}
              onChangeText={setInputText}
              placeholder="Tanyakan penempatan, absensi, tips..."
              placeholderTextColor="#64748b"
              multiline
              maxLength={400}
            />
            <TouchableOpacity
              style={[
                styles.sendBtn,
                !inputText.trim() || loading ? styles.sendBtnDisabled : null,
              ]}
              onPress={() => handleSend()}
              disabled={!inputText.trim() || loading}
            >
              <Ionicons name="send" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#020617',
  },
  container: {
    flex: 1,
    backgroundColor: '#020617',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    backgroundColor: '#0f172a',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  botIconWrapper: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  badgeLive: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 0.5,
    borderColor: 'rgba(16, 185, 129, 0.4)',
  },
  badgeLiveText: {
    fontSize: 9,
    color: '#10b981',
    fontWeight: '700',
  },
  headerSub: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickBar: {
    backgroundColor: '#090d16',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    paddingVertical: 8,
  },
  quickScroll: {
    paddingHorizontal: 12,
    gap: 8,
  },
  quickChip: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#334155',
  },
  quickChipText: {
    fontSize: 11,
    color: '#cbd5e1',
    fontWeight: '500',
  },
  chatArea: {
    flex: 1,
  },
  chatContent: {
    padding: 16,
    gap: 12,
  },
  messageRow: {
    flexDirection: 'row',
    marginVertical: 4,
    alignItems: 'flex-end',
  },
  userRow: {
    justifyContent: 'flex-end',
  },
  assistantRow: {
    justifyContent: 'flex-start',
    gap: 8,
  },
  assistantAvatar: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  messageBubble: {
    maxWidth: '85%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  userBubble: {
    backgroundColor: '#059669',
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#1e293b',
    borderBottomLeftRadius: 4,
  },
  bubbleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  bubbleSourceText: {
    fontSize: 9,
    color: '#10b981',
    fontWeight: '600',
  },
  messageText: {
    fontSize: 13,
    lineHeight: 19,
  },
  userText: {
    color: '#ffffff',
  },
  assistantText: {
    color: '#e2e8f0',
  },
  messageTime: {
    fontSize: 9,
    color: '#64748b',
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  loadingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  loadingText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#0f172a',
    borderTopWidth: 1,
    borderTopColor: '#1e293b',
    gap: 8,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#020617',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 13,
    color: '#fff',
    maxHeight: 80,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#334155',
    opacity: 0.5,
  },
});
