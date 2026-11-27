import { create } from 'zustand';
import { apiClient } from '../../../lib/api-client';

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  source?: 'database' | 'gemini_ai' | 'knowledge_base';
  intent?: string;
  timestamp: string;
  suggestedQuestions?: string[];
}

interface AssistantState {
  isOpen: boolean;
  isMinimized: boolean;
  isLoading: boolean;
  messages: ChatMessageItem[];
  hasGeminiKey: boolean;
  setIsOpen: (open: boolean) => void;
  setIsMinimized: (min: boolean) => void;
  toggleOpen: () => void;
  clearMessages: () => void;
  sendMessage: (text: string) => Promise<void>;
  checkStatus: () => Promise<void>;
}

const INITIAL_WELCOME_MESSAGE: ChatMessageItem = {
  id: 'welcome-msg',
  role: 'assistant',
  content: `Halo! Saya **Virtual Assistant Sales Tracking & Attendance**.

Saya dapat membantu Anda mencari data langsung dari database sistem aplikasi atau menjawab pertanyaan seputar operasional ritel:
- 💰 **Omset & Performa Sales:** *"Berapa omset Isna bulan ini?"* atau *"Siapa sales dengan omset tertinggi?"*
- 📍 **Penempatan Toko:** *"Siapa yang saat ini ditempatkan di Grand Indonesia?"*
- 🕒 **Absensi Hari Ini:** *"Siapa saja sales yang sudah absen hari ini?"*
- 🎯 **Produk Fokus & Insentif:** *"Apa saja produk fokus dan ketentuan insentifnya?"*
- 🏢 **Retail Channel & Team Leader:** *"Daftar retail channel dan TL penanggung jawab"*
- 📊 **Target & Omset Toko:** *"Berapa omset toko Sahid Sudirman Centre?"*
- 💡 **Konsultasi Ritel:** Tips meningkatkan omset, teknik closing, dan penanganan customer.

Silakan klik contoh pertanyaan di bawah atau ketik langsung pertanyaan Anda!`,
  source: 'database',
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  suggestedQuestions: [
    'Berapa omset Isna bulan ini?',
    'Siapa yang saat ini ditempatkan di Grand Indonesia?',
    'Siapa sales dengan omset tertinggi bulan ini?',
    'Berapa omset toko Sahid Sudirman Centre?',
    'Apa saja produk fokus dan ketentuan insentifnya?',
  ],
};

export const useAssistantStore = create<AssistantState>((set, get) => ({
  isOpen: false,
  isMinimized: false,
  isLoading: false,
  messages: [INITIAL_WELCOME_MESSAGE],
  hasGeminiKey: false,

  setIsOpen: (isOpen) => set({ isOpen }),
  setIsMinimized: (isMinimized) => set({ isMinimized }),
  toggleOpen: () => set((state) => ({ isOpen: !state.isOpen, isMinimized: false })),

  clearMessages: () => set({ messages: [INITIAL_WELCOME_MESSAGE] }),

  checkStatus: async () => {
    try {
      const res: any = await apiClient.get('/assistant/status');
      if (res?.data) {
        set({ hasGeminiKey: !!res.data.has_gemini_key });
      }
    } catch {
      // Graceful fallback
    }
  },

  sendMessage: async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || get().isLoading) return;

    const userMsgId = 'user-' + Date.now();
    const userMsg: ChatMessageItem = {
      id: userMsgId,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    set((state) => ({
      messages: [...state.messages, userMsg],
      isLoading: true,
      isOpen: true,
    }));

    try {
      const history = get().messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res: any = await apiClient.post('/assistant/chat', {
        message: trimmed,
        history: history.slice(-6),
      });

      const replyData = res?.data || res;
      const botMsgId = 'bot-' + Date.now();
      const botMsg: ChatMessageItem = {
        id: botMsgId,
        role: 'assistant',
        content: replyData.reply || 'Maaf, saya tidak dapat memproses jawaban saat ini.',
        source: replyData.source || 'database',
        intent: replyData.intent,
        suggestedQuestions: replyData.suggested_questions || [],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      set((state) => ({
        messages: [...state.messages, botMsg],
        isLoading: false,
      }));
    } catch (err: any) {
      const botMsgId = 'bot-err-' + Date.now();
      const botMsg: ChatMessageItem = {
        id: botMsgId,
        role: 'assistant',
        content: `Terjadi kendala saat menghubungi server asisten: ${err?.message || 'Koneksi bermasalah'}. Silakan coba kembali.`,
        source: 'knowledge_base',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      set((state) => ({
        messages: [...state.messages, botMsg],
        isLoading: false,
      }));
    }
  },
}));
