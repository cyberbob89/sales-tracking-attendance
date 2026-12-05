import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { 
  MessageSquare, 
  BookOpen, 
  X, 
  Minus, 
  Maximize2, 
  Minimize2,
  Send, 
  Trash2, 
  Copy, 
  Check, 
  Database, 
  Cpu, 
  HelpCircle,
  ChevronDown,
  Terminal,
  Zap,
  SlidersHorizontal,
  Search,
  ArrowUpRight,
  Package,
  Clock,
  Coins
} from 'lucide-react';
import { useAssistantStore } from '../store/useAssistantStore';

const FALLBACK_MCP_TOOLS = [
  {
    name: 'get_sales_target_achievement',
    server: 'retail-pos',
    description: 'Ambil dan hitung detail pencapaian target bulanan sales (omset aktual vs target bulanan Rp 15.000.000, persentase pencapaian, sisa target, gap, toko penempatan)',
    sample: 'Berapa omset Isna bulan ini?',
    params: ['sales_name (string)']
  },
  {
    name: 'get_sales_performance',
    server: 'retail-pos',
    description: 'Ambil data omset penjualan aktual, total nilai penjualan, dan riwayat transaksi staf sales tertentu',
    sample: 'Berapa total transaksi Imam?',
    params: ['sales_name (string)']
  },
  {
    name: 'get_top_sales_leaderboard',
    server: 'retail-pos',
    description: 'Ambil peringkat sales terbaik (top sales) dengan omset tertinggi dan transaksi terbanyak saat ini',
    sample: 'Siapa sales dengan omset tertinggi bulan ini?',
    params: ['limit (integer, opsional)']
  },
  {
    name: 'get_store_sales_and_staff',
    server: 'retail-pos',
    description: 'Ambil data omset toko cabang dan daftar staf sales yang ditempatkan di toko/cabang tersebut',
    sample: 'Berapa omset toko Sahid Sudirman Centre?',
    params: ['store_name (string)']
  },
  {
    name: 'get_focus_products_and_incentives',
    server: 'retail-pos',
    description: 'Ambil daftar program produk fokus aktif, target kuantiti minimum, dan bonus reward insentif per unit',
    sample: 'Apa saja produk fokus dan ketentuan insentifnya?',
    params: []
  },
  {
    name: 'get_realtime_attendance_summary',
    server: 'attendance-service',
    description: 'Mengambil ringkasan statistik kehadiran karyawan hari ini (total hadir, on-time, terlambat, cuti, alpha)',
    sample: 'Berapa total karyawan yang hadir hari ini?',
    params: ['category (string: all, sales, backoffice)']
  },
  {
    name: 'get_late_checkins_report',
    server: 'attendance-service',
    description: 'Mengambil daftar karyawan atau sales yang terlambat check-in presensi hari ini beserta durasi keterlambatan',
    sample: 'Siapa saja yang terlambat check-in hari ini?',
    params: []
  },
  {
    name: 'get_store_inventory_stock',
    server: 'store-inventory',
    description: 'Cek ketersediaan stok fisik barang di toko cabang ritel, varian produk, jumlah stok awal, unit terjual, dan sisa stok fisik riil',
    sample: 'Cek ketersediaan stok fisik di toko ini',
    params: ['store_name (string, opsional)', 'product_name (string, opsional)']
  },
  {
    name: 'get_stock_opname_status',
    server: 'store-inventory',
    description: 'Cek status hasil rekonsiliasi stock opname fisik toko, variansi selisih kuantiti sistem vs fisik, nilai selisih kerugian/kelebihan, dan nomor dokumen SO',
    sample: 'Lihat riwayat stock opname toko cabang',
    params: ['store_name (string, opsional)']
  }
];

export const VirtualAssistantWidget: React.FC = () => {
  const { 
    isOpen, 
    isMinimized, 
    isLoading, 
    messages, 
    mcpTools,
    mcpServers,
    fetchMcpTools,
    setIsOpen, 
    setIsMinimized, 
    toggleOpen, 
    clearMessages, 
    sendMessage,
    checkStatus 
  } = useAssistantStore();

  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showMcpModal, setShowMcpModal] = useState(false);
  const [expandedToolIds, setExpandedToolIds] = useState<Record<string, boolean>>({});
  const [mcpSearchQuery, setMcpSearchQuery] = useState('');
  const [selectedServerFilter, setSelectedServerFilter] = useState('all');

  // Draggable floating button position (persisted in localStorage)
  const FAB_SIZE = 48;
  const FAB_MARGIN = 12;
  const [fabPos, setFabPos] = useState<{ x: number; y: number }>(() => {
    const fallbackX = typeof window !== 'undefined' ? window.innerWidth - FAB_SIZE - 24 : 24;
    const fallbackY = typeof window !== 'undefined' ? window.innerHeight - FAB_SIZE - 24 : 24;
    if (typeof window === 'undefined') return { x: fallbackX, y: fallbackY };
    try {
      const saved = localStorage.getItem('sales_assistant_fab_pos');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          return {
            x: Math.min(Math.max(FAB_MARGIN, parsed.x), window.innerWidth - FAB_SIZE - FAB_MARGIN),
            y: Math.min(Math.max(FAB_MARGIN, parsed.y), window.innerHeight - FAB_SIZE - FAB_MARGIN),
          };
        }
      }
    } catch {
      // Ignore malformed storage
    }
    return { x: fallbackX, y: fallbackY };
  });
  const [isDraggingFab, setIsDraggingFab] = useState(false);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const clampToViewport = () => {
      setFabPos((prev) => ({
        x: Math.min(Math.max(FAB_MARGIN, prev.x), window.innerWidth - FAB_SIZE - FAB_MARGIN),
        y: Math.min(Math.max(FAB_MARGIN, prev.y), window.innerHeight - FAB_SIZE - FAB_MARGIN),
      }));
    };
    window.addEventListener('resize', clampToViewport);
    return () => window.removeEventListener('resize', clampToViewport);
  }, []);

  const handleFabPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: fabPos.x,
      originY: fabPos.y,
      moved: false,
    };
    setIsDraggingFab(true);
  };

  const handleFabPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 5) {
      drag.moved = true;
    }
    if (drag.moved) {
      const nextX = Math.min(
        Math.max(FAB_MARGIN, drag.originX + dx),
        window.innerWidth - FAB_SIZE - FAB_MARGIN
      );
      const nextY = Math.min(
        Math.max(FAB_MARGIN, drag.originY + dy),
        window.innerHeight - FAB_SIZE - FAB_MARGIN
      );
      setFabPos({ x: nextX, y: nextY });
    }
  };

  const handleFabPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current = null;
    setIsDraggingFab(false);
    if (drag.moved) {
      try {
        localStorage.setItem('sales_assistant_fab_pos', JSON.stringify(fabPos));
      } catch {
        // Ignore storage quota errors
      }
      return;
    }
    toggleOpen();
  };

  const handleFabPointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current = null;
    setIsDraggingFab(false);
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimized, isLoading]);

  useEffect(() => {
    if (isOpen && !isMinimized) {
      inputRef.current?.focus();
    }
  }, [isOpen, isMinimized]);

  const handleSend = () => {
    if (!input.trim() || isLoading) return;
    sendMessage(input);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleToolCard = (msgId: string) => {
    setExpandedToolIds(prev => ({
      ...prev,
      [msgId]: !prev[msgId]
    }));
  };

  const runSamplePrompt = (sample: string) => {
    setShowMcpModal(false);
    sendMessage(sample);
  };

  const activeTools = (mcpTools && mcpTools.length > 0) ? mcpTools.map(t => ({
    name: t.name,
    server: t.server || 'retail-pos',
    description: t.description,
    sample: FALLBACK_MCP_TOOLS.find(f => f.name === t.name)?.sample || 'Tanyakan data operasional ini',
    params: t.parameters?.properties ? Object.keys(t.parameters.properties).map(k => `${k} (${t.parameters.properties[k]?.type?.toLowerCase() || 'string'})`) : []
  })) : FALLBACK_MCP_TOOLS;

  const filteredTools = activeTools.filter(t => {
    const matchServer = selectedServerFilter === 'all' || t.server === selectedServerFilter;
    const matchQuery = !mcpSearchQuery || 
      t.name.toLowerCase().includes(mcpSearchQuery.toLowerCase()) || 
      t.description.toLowerCase().includes(mcpSearchQuery.toLowerCase());
    return matchServer && matchQuery;
  });

  const MarkdownContent: React.FC<{ content: string }> = ({ content }) => {
    return (
      <div className="prose-chat text-xs sm:text-sm text-slate-200 leading-relaxed break-words">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            h1: ({ ...props }) => <h1 className="text-base font-semibold text-slate-100 mt-3 mb-1.5 border-b border-slate-800 pb-1" {...props} />,
            h2: ({ ...props }) => <h2 className="text-sm font-semibold text-slate-100 mt-2.5 mb-1" {...props} />,
            h3: ({ ...props }) => <h3 className="text-xs sm:text-sm font-semibold text-slate-200 mt-2 mb-1" {...props} />,
            h4: ({ ...props }) => <h4 className="text-xs font-semibold text-slate-300 mt-1.5 mb-0.5" {...props} />,
            p: ({ ...props }) => <p className="leading-relaxed text-slate-200 my-1.5 last:mb-0" {...props} />,
            ul: ({ ...props }) => <ul className="list-disc list-outside pl-4 my-1.5 space-y-1 text-slate-300" {...props} />,
            ol: ({ ...props }) => <ol className="list-decimal list-outside pl-4 my-1.5 space-y-1 text-slate-300" {...props} />,
            li: ({ ...props }) => <li className="leading-relaxed text-slate-200" {...props} />,
            strong: ({ ...props }) => <strong className="font-semibold text-slate-100" {...props} />,
            em: ({ ...props }) => <em className="text-slate-300 italic" {...props} />,
            code: ({ inline, className, children, ...props }: any) => {
              return inline ? (
                <code className="bg-slate-800 border border-slate-700 text-cyan-300 px-1.5 py-0.5 rounded text-[11px] font-mono" {...props}>
                  {children}
                </code>
              ) : (
                <div className="my-2 rounded-lg bg-slate-950 border border-slate-800 overflow-x-auto p-3">
                  <code className="text-xs font-mono text-slate-200 leading-relaxed" {...props}>
                    {children}
                  </code>
                </div>
              );
            },
            table: ({ ...props }) => (
              <div className="my-3 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950/60 shadow-xs">
                <table className="min-w-full divide-y divide-slate-800 text-left text-xs" {...props} />
              </div>
            ),
            thead: ({ ...props }) => <thead className="bg-slate-950 text-slate-300 text-[11px] font-semibold tracking-wider" {...props} />,
            tbody: ({ ...props }) => <tbody className="divide-y divide-slate-800/60 bg-slate-900/40" {...props} />,
            tr: ({ ...props }) => <tr className="hover:bg-slate-800/30 transition-colors" {...props} />,
            th: ({ ...props }) => <th className="px-3 py-2 border-r border-slate-800/60 last:border-r-0 font-medium text-slate-200" {...props} />,
            td: ({ ...props }) => <td className="px-3 py-2 border-r border-slate-800/60 last:border-r-0 text-slate-300 align-top" {...props} />,
            blockquote: ({ ...props }) => (
              <blockquote className="border-l-2 border-slate-700 pl-3 my-2 text-slate-400 italic" {...props} />
            ),
            hr: () => <hr className="my-3 border-slate-800" />,
          }}
        >
          {content}
        </ReactMarkdown>
      </div>
    );
  };

  return (
    <>
      {/* Floating Draggable Circular Action Button */}
      {(!isOpen || isMinimized) && (
        <button
          type="button"
          onPointerDown={handleFabPointerDown}
          onPointerMove={handleFabPointerMove}
          onPointerUp={handleFabPointerUp}
          onPointerCancel={handleFabPointerCancel}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleOpen();
            }
          }}
          style={{ left: `${fabPos.x}px`, top: `${fabPos.y}px` }}
          title="Sales Assistant (klik untuk chat, geser untuk pindah posisi)"
          aria-label="Buka Sales Assistant"
          className={`fixed z-50 w-12 h-12 rounded-full bg-slate-900 border-2 border-slate-700 hover:border-cyan-400/70 shadow-lg overflow-hidden flex items-center justify-center touch-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            isDraggingFab ? 'cursor-grabbing scale-105 border-cyan-400' : 'cursor-grab transition-colors'
          }`}
        >
          <img
            src="/favicon.png"
            alt="Sales Tracking Assistant"
            draggable={false}
            className="w-full h-full object-cover pointer-events-none"
          />
        </button>
      )}

      {/* Main Interactive Chat Window */}
      {isOpen && !isMinimized && (
        <div 
          className={
            isFullScreen
              ? "fixed inset-2 sm:inset-4 z-[9999] bg-slate-900/98 backdrop-blur-xl border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100 transition-all duration-300 ease-in-out"
              : "fixed bottom-6 right-6 z-[9999] w-[500px] max-w-[95vw] h-[670px] max-h-[88vh] bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100 transition-all duration-300 ease-in-out"
          }
        >
          {/* Header */}
          <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-semibold text-slate-100 text-xs sm:text-sm">Sales Assistant</h3>
                  <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-cyan-950/60 text-cyan-300 border border-cyan-800/60">
                    Gemini (MCP)
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">Retail, Attendance &amp; Inventory AI Connector</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowMcpModal(true)}
                title="Lihat Daftar Tool MCP Terkoneksi"
                className="p-1.5 text-slate-400 hover:text-cyan-300 hover:bg-slate-800/60 rounded-lg transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
              <button
                onClick={clearMessages}
                title="Bersihkan Percakapan"
                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800/60 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsFullScreen(!isFullScreen)}
                title={isFullScreen ? "Kecilkan Tampilan" : "Layar Penuh (Full Screen)"}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800/60 rounded-lg transition-colors cursor-pointer"
              >
                {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setIsMinimized(true)}
                title="Minimalkan"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800/60 rounded-lg transition-colors cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                title="Tutup"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800/60 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Active Gemini (MCP) Connector Status Bar - Claude AI Style */}
          <div className="px-3.5 py-2 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 overflow-x-auto">
              <div className="flex items-center gap-1.5 px-2.5 py-0.8 rounded-md bg-slate-900 border border-slate-800 text-[11px] font-medium text-slate-200 shrink-0">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                <span className="font-semibold text-slate-100">MCP Services:</span>
              </div>
              <div className="flex items-center gap-1 text-[10.5px] font-mono text-slate-300 shrink-0">
                <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">retail-pos</span>
                <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">attendance-service</span>
                <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">store-inventory</span>
              </div>
            </div>

            <button
              onClick={() => setShowMcpModal(true)}
              className="text-[10px] font-mono text-cyan-300 hover:text-cyan-200 bg-cyan-950/60 hover:bg-cyan-950/90 border border-cyan-800/60 px-2 py-0.8 rounded-md flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
            >
              <Zap className="w-3 h-3 text-cyan-400" />
              <span>9 Tools Active</span>
            </button>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            <div className={isFullScreen ? "max-w-3xl lg:max-w-4xl mx-auto w-full space-y-5" : "space-y-4"}>
              {messages.map((msg) => {
                const isExpanded = !!expandedToolIds[msg.id];
                return (
                  <div 
                    key={msg.id}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    {/* Bubble Container */}
                    <div 
                      className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-4 py-3.5 shadow-xs ${
                        msg.role === 'user'
                          ? 'bg-slate-800 text-slate-100 border border-slate-700/80 rounded-br-xs'
                          : 'bg-slate-950/80 border border-slate-800 text-slate-100 rounded-bl-xs w-full'
                      }`}
                    >
                      {/* Assistant Source Badge */}
                      {msg.role === 'assistant' && (
                        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 text-[10px]">
                          <span className="flex items-center gap-1.5 text-slate-300 font-medium">
                            {msg.source === 'mcp_connector' ? (
                              <>
                                <Zap className="w-3 h-3 text-cyan-400" />
                                <span className="text-cyan-300 font-medium">MCP Connector (Gemini 3.5)</span>
                              </>
                            ) : (msg.source === 'gemini_ai' || (msg.source as string) === 'gemini_ai_model') ? (
                              <>
                                <Cpu className="w-3 h-3 text-cyan-400" />
                                <span className="text-slate-200 font-medium">Gemini AI Model (3.5 Flash)</span>
                              </>
                            ) : msg.source === 'database' ? (
                              <>
                                <Database className="w-3 h-3 text-emerald-400" />
                                <span>Database Sistem</span>
                              </>
                            ) : (
                              <>
                                <BookOpen className="w-3 h-3 text-slate-400" />
                                <span>Basis Pengetahuan</span>
                              </>
                            )}
                          </span>
                          <button
                            onClick={() => handleCopy(msg.id, msg.content)}
                            className="text-slate-400 hover:text-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                            title="Salin jawaban"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-slate-300" />
                                <span className="text-[10px] text-slate-300">Disalin</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span className="text-[10px]">Salin</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      {/* Claude Code-style Collapsible MCP Tool Call Card */}
                      {msg.mcpConnector && (
                        <div className="mb-2.5 rounded-lg bg-slate-950 border border-slate-800/90 text-[11px] font-mono shadow-xs overflow-hidden">
                          <button
                            type="button"
                            onClick={() => toggleToolCard(msg.id)}
                            className="w-full flex items-center justify-between text-slate-300 px-2.5 py-1.5 hover:bg-slate-900/60 transition-colors text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5 font-semibold text-slate-200 truncate">
                              <Terminal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                              <span className="text-slate-400 text-[10.5px]">MCP Tool:</span>
                              <code className="text-cyan-300 font-mono text-[10.5px] bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">
                                {msg.mcpConnector.tool_name}
                              </code>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[10px] text-slate-500 font-mono">{msg.mcpConnector.execution_time_ms} ms</span>
                              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                            </div>
                          </button>

                          {/* Collapsible Details */}
                          {isExpanded && (
                            <div className="px-2.5 py-2 border-t border-slate-800/80 text-[10.5px] text-slate-400 flex flex-col gap-1.5 bg-slate-900/40">
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-500 font-mono">Service:</span>
                                <span className="text-slate-200 font-mono bg-slate-950 px-1.5 py-0.2 rounded border border-slate-800">
                                  {msg.mcpConnector.server_name}
                                </span>
                              </div>
                              {msg.mcpConnector.arguments && Object.keys(msg.mcpConnector.arguments).length > 0 ? (
                                <div>
                                  <span className="text-slate-500 font-mono">Params:</span>
                                  <pre className="mt-1 p-2 bg-slate-950 rounded border border-slate-800 text-slate-300 font-mono text-[10px] overflow-x-auto">
                                    {JSON.stringify(msg.mcpConnector.arguments, null, 2)}
                                  </pre>
                                </div>
                              ) : (
                                <div className="text-slate-500 italic text-[10px]">No parameters passed (System snapshot)</div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Message Content */}
                      <div>
                        <MarkdownContent content={msg.content} />
                      </div>
                    </div>

                    {/* Timestamp */}
                    <span className="text-[10px] text-slate-500 mt-1 px-1">
                      {msg.timestamp}
                    </span>

                    {/* Follow-up Suggested Questions from AI */}
                    {msg.role === 'assistant' && msg.suggestedQuestions && msg.suggestedQuestions.length > 0 && (
                      <div className="mt-2 space-y-1.5 max-w-[95%]">
                        <p className="text-[10px] text-slate-500 flex items-center gap-1">
                          <HelpCircle className="w-3 h-3 text-slate-400" />
                          Pertanyaan Lanjutan Terkait:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.suggestedQuestions.map((sq, sqIdx) => (
                            <button
                              key={sqIdx}
                              onClick={() => sendMessage(sq)}
                              disabled={isLoading}
                              className="text-left text-xs px-2.5 py-1 rounded-md bg-slate-950 border border-slate-800 text-slate-300 hover:text-slate-100 hover:border-slate-700 hover:bg-slate-900 transition-colors cursor-pointer"
                            >
                              {sq}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Loading Indicator */}
              {isLoading && (
                <div className="flex items-start gap-2">
                  <div className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center">
                    <MessageSquare className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl rounded-bl-none px-4 py-3 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                    <span className="text-xs text-slate-400 ml-2 font-mono">Gemini (MCP) memanggil fungsi tool...</span>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Input & Action Footer */}
          <div className="p-3.5 sm:p-4 bg-slate-950/90 border-t border-slate-800">
            <div className={isFullScreen ? "max-w-3xl lg:max-w-4xl mx-auto w-full" : "w-full"}>
              <div className="relative flex items-end gap-2 bg-slate-950 border border-slate-800 rounded-xl p-2.5 focus-within:border-slate-700 focus-within:ring-1 focus-within:ring-slate-700 transition-colors shadow-xs">
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Tanyakan penempatan toko, stok fisik, absensi, produk fokus, tips sales..."
                  rows={isFullScreen ? 2 : 1}
                  className="flex-1 bg-transparent text-slate-200 text-xs sm:text-sm placeholder-slate-500 resize-none max-h-36 focus:outline-none p-1 leading-relaxed"
                  disabled={isLoading}
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim() || isLoading}
                  aria-label="Kirim Pesan"
                  className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 text-slate-200 disabled:text-slate-600 border border-slate-700 disabled:border-slate-800 flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-between mt-2 text-[10.5px] text-slate-500 px-1 font-sans">
                <span>Tekan <strong className="text-slate-400">Enter</strong> untuk kirim, <strong className="text-slate-400">Shift+Enter</strong> baris baru</span>
                <button
                  onClick={() => setShowMcpModal(true)}
                  className="flex items-center gap-1.5 text-slate-400 hover:text-cyan-300 font-mono text-[10px] transition-colors cursor-pointer"
                >
                  <Zap className="w-3 h-3 text-cyan-400" />
                  <span>Gemini (MCP) • 9 Tools</span>
                </button>
              </div>
            </div>
          </div>

          {/* Claude AI-Style "MCP Tools & Connectors" Modal / Sliding Sheet */}
          {showMcpModal && (
            <div className="absolute inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col overflow-hidden animate-in fade-in duration-200">
              {/* Modal Header */}
              <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/90">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-cyan-950/60 border border-cyan-800/80 text-cyan-300 flex items-center justify-center">
                    <SlidersHorizontal className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-100 text-sm">MCP Tools &amp; Connectors</h3>
                    <p className="text-[11px] text-slate-400">Gemini Function Calling Integrations (3 Active Services)</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowMcpModal(false)}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Connected Services Banner */}
              <div className="p-4 border-b border-slate-800 bg-slate-950/60 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-slate-200 font-mono">retail-pos</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  </div>
                  <p className="text-[11px] text-slate-400">Target omset, sales leaderboard &amp; produk fokus</p>
                  <span className="inline-block mt-1 text-[10px] text-cyan-400 font-mono">4 tools connected</span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-slate-200 font-mono">attendance-service</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  </div>
                  <p className="text-[11px] text-slate-400">Presensi harian, check-in staf &amp; keterlambatan</p>
                  <span className="inline-block mt-1 text-[10px] text-cyan-400 font-mono">2 tools connected</span>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-slate-200 font-mono">store-inventory</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  </div>
                  <p className="text-[11px] text-slate-400">Stok fisik toko cabang riil &amp; rekonsiliasi SO</p>
                  <span className="inline-block mt-1 text-[10px] text-cyan-400 font-mono">2 tools connected</span>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="p-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-900/40">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={mcpSearchQuery}
                    onChange={(e) => setMcpSearchQuery(e.target.value)}
                    placeholder="Cari tool function atau deskripsi..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-600"
                  />
                </div>

                <div className="flex items-center gap-1 text-[11px]">
                  {['all', 'retail-pos', 'attendance-service', 'store-inventory'].map(srv => (
                    <button
                      key={srv}
                      onClick={() => setSelectedServerFilter(srv)}
                      className={`px-2.5 py-1 rounded-md font-mono text-[10.5px] transition-colors cursor-pointer ${
                        selectedServerFilter === srv
                          ? 'bg-cyan-950 text-cyan-300 border border-cyan-800'
                          : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {srv === 'all' ? 'Semua' : srv}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tools List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {filteredTools.map((tool) => (
                  <div
                    key={tool.name}
                    className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-slate-700 transition-colors flex flex-col gap-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Terminal className="w-4 h-4 text-cyan-400 shrink-0" />
                        <code className="text-xs font-semibold font-mono text-cyan-300 bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                          {tool.name}
                        </code>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800">
                        {tool.server}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      {tool.description}
                    </p>

                    {tool.params && tool.params.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[10px] text-slate-500">Parameters:</span>
                        {tool.params.map((param, pIdx) => (
                          <span
                            key={pIdx}
                            className="text-[10px] font-mono text-slate-400 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800"
                          >
                            {param}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 mt-1">
                      <div className="text-[11px] text-slate-400 truncate max-w-[70%]">
                        <span className="text-slate-500">Contoh:</span> &quot;{tool.sample}&quot;
                      </div>
                      <button
                        onClick={() => runSamplePrompt(tool.sample)}
                        className="flex items-center gap-1 text-[11px] font-medium text-cyan-400 hover:text-cyan-300 hover:underline cursor-pointer"
                      >
                        <span>Coba Kueri Ini</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {filteredTools.length === 0 && (
                  <div className="text-center py-8 text-slate-500 text-xs">
                    Tidak ada tool yang cocok dengan filter pencarian.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
