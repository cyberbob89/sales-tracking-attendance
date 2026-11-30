import { create } from 'zustand';
import { apiClient } from '../../../lib/api-client';

export type AssistantMode = 'mcp' | 'gemini';

export interface MCPConnectorMeta {
  server_name: string;
  tool_name: string;
  arguments: Record<string, any>;
  execution_time_ms: number;
  status: string;
  raw_summary?: Record<string, any>;
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  source?: 'database' | 'gemini_ai' | 'knowledge_base' | 'mcp_connector';
  intent?: string;
  timestamp: string;
  suggestedQuestions?: string[];
  mcpConnector?: MCPConnectorMeta;
}

export interface MCPToolItem {
  name: string;
  description: string;
  server: string;
  parameters: Record<string, any>;
}

export interface MCPServerItem {
  name: string;
  display_name: string;
  status: string;
  tools_count: number;
  description: string;
}

interface AssistantState {
  isOpen: boolean;
  isMinimized: boolean;
  isLoading: boolean;
  mode: AssistantMode;
  messages: ChatMessageItem[];
  hasGeminiKey: boolean;
  mcpTools: MCPToolItem[];
  mcpServers: MCPServerItem[];
  isLoadingTools: boolean;
  setIsOpen: (open: boolean) => void;
  setIsMinimized: (min: boolean) => void;
  setMode: (mode: AssistantMode) => void;
  toggleOpen: () => void;
  clearMessages: () => void;
  sendMessage: (text: string) => Promise<void>;
  checkStatus: () => Promise<void>;
  fetchMcpTools: () => Promise<void>;
}

const INITIAL_WELCOME_MESSAGE: ChatMessageItem = {
  id: 'welcome-msg',
  role: 'assistant',
  content: `Halo, saya siap membantu pencarian data operasional dari database sistem dan konsultasi penjualan ritel:

- **Omset & Performa Sales:** "Berapa omset Isna bulan ini?" atau "Siapa sales dengan omset tertinggi?"
- **Penempatan Toko:** "Siapa yang saat ini ditempatkan di Grand Indonesia?"
- **Stok Fisik & Opname:** "Cek ketersediaan stok fisik di toko ini" atau "Lihat riwayat stock opname toko cabang"
- **Absensi Hari Ini:** "Siapa saja sales yang sudah absen hari ini?" atau "Siapa yang terlambat check-in?"
- **Produk Fokus & Insentif:** "Apa saja produk fokus dan ketentuan insentifnya?"
- **Target & Omset Toko:** "Berapa omset toko Sahid Sudirman Centre?"

Pilih salah satu contoh pertanyaan di bawah atau ketik pertanyaan spesifik Anda.`,
  source: 'mcp_connector',
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  suggestedQuestions: [
    'Cek ketersediaan stok fisik di toko ini',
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
  mode: 'mcp',
  messages: [INITIAL_WELCOME_MESSAGE],
  hasGeminiKey: false,
  mcpTools: [],
  mcpServers: [],
  isLoadingTools: false,

  setIsOpen: (isOpen) => set({ isOpen }),
  setIsMinimized: (isMinimized) => set({ isMinimized }),
  setMode: (mode) => set({ mode }),
  toggleOpen: () => set((state) => ({ isOpen: !state.isOpen, isMinimized: false })),

  clearMessages: () => set({ messages: [INITIAL_WELCOME_MESSAGE] }),

  fetchMcpTools: async () => {
    set({ isLoadingTools: true });
    try {
      const aiUrl = import.meta.env.VITE_AI_SERVICE_URL || 'http://localhost:8000/api/v1/ai';
      const resp = await fetch(`${aiUrl}/assistant/mcp/tools`);
      if (resp.ok) {
        const data = await resp.json();
        set({
          mcpTools: data.tools || [],
          mcpServers: data.connected_servers || [],
        });
      }
    } catch (e) {
      console.warn('Failed to load MCP tools:', e);
    } finally {
      set({ isLoadingTools: false });
    }
  },

  checkStatus: async () => {
    try {
      get().fetchMcpTools();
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

      const currentMode = get().mode;
      let replyContent = '';
      let replySource: 'database' | 'gemini_ai' | 'knowledge_base' = 'database';
      let replyIntent: string | undefined = undefined;
      let replyQuestions: string[] = [];
      let replyMcp: MCPConnectorMeta | undefined = undefined;

      if (currentMode === 'mcp') {
        // Direct query to high-performance Python AI microservice (port 8000)
        try {
          const aiUrl = import.meta.env.VITE_AI_SERVICE_URL || 'http://localhost:8000/api/v1/ai';
          const resp = await fetch(`${aiUrl}/assistant/query`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: trimmed }),
          });

          if (resp.ok) {
            const data = await resp.json();
            replyContent = data.answer || 'Data tidak ditemukan.';
            replySource = (data.source as any) || 'mcp_connector';
            replyIntent = data.intent;
            replyQuestions = data.suggested_actions || [];
            replyMcp = data.mcp_connector;
          } else {
            throw new Error(`AI Service returned ${resp.status}`);
          }
        } catch {
          // Fallback to backend Go assistant API
          const res: any = await apiClient.post('/assistant/chat', {
            message: trimmed,
            history: history.slice(-6),
          });
          const replyData = res?.data || res;
          replyContent = replyData.reply || 'Data tidak tersedia.';
          replySource = replyData.source || 'database';
          replyIntent = replyData.intent;
          replyQuestions = replyData.suggested_questions || [];
        }
      } else {
        // Gemini Generative Mode via backend API
        const res: any = await apiClient.post('/assistant/chat', {
          message: trimmed,
          history: history.slice(-6),
        });
        const replyData = res?.data || res;
        replyContent = replyData.reply || 'Maaf, sistem tidak dapat memproses jawaban saat ini.';
        replySource = (replyData.source as any) || 'gemini_ai';
        replyIntent = replyData.intent;
        replyQuestions = replyData.suggested_questions || [];
      }

      const botMsgId = 'bot-' + Date.now();
      const botMsg: ChatMessageItem = {
        id: botMsgId,
        role: 'assistant',
        content: replyContent,
        source: replySource,
        intent: replyIntent,
        suggestedQuestions: replyQuestions,
        mcpConnector: replyMcp,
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
