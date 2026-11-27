import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, 
  Sparkles, 
  X, 
  Minus, 
  Maximize2, 
  Send, 
  Trash2, 
  Copy, 
  Check, 
  Database, 
  Cpu, 
  HelpCircle,
  ChevronDown
} from 'lucide-react';
import { useAssistantStore, ChatMessageItem } from '../store/useAssistantStore';

export const VirtualAssistantWidget: React.FC = () => {
  const { 
    isOpen, 
    isMinimized, 
    isLoading, 
    messages, 
    setIsOpen, 
    setIsMinimized, 
    toggleOpen, 
    clearMessages, 
    sendMessage,
    checkStatus 
  } = useAssistantStore();

  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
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

  // Simple Markdown renderer
  const renderFormattedContent = (content: string) => {
    const lines = content.split('\n');
    return lines.map((line, idx) => {
      // Empty line
      if (!line.trim()) {
        return <div key={idx} className="h-2" />;
      }

      // Check header or bullet
      let lineStyle = 'text-sm leading-relaxed';
      if (line.startsWith('### ')) {
        return <h4 key={idx} className="font-bold text-emerald-400 mt-2 mb-1">{line.replace('### ', '')}</h4>;
      }
      if (line.startsWith('## ') || line.startsWith('📍 ') || line.startsWith('🕒 ') || line.startsWith('🎯 ') || line.startsWith('🏢 ') || line.startsWith('📊 ') || line.startsWith('💡 ')) {
        return <h3 key={idx} className="font-semibold text-slate-100 mt-2 mb-1 flex items-center gap-1.5">{line}</h3>;
      }

      // Bullet points
      const isBullet = line.trim().startsWith('- ') || line.trim().startsWith('* ');
      const isNumbered = /^\d+\.\s/.test(line.trim());
      const isIndented = line.startsWith('   ') || line.startsWith('\t');

      // Format bold (**text**), italics (*text*), and backtick code (`code`)
      const formattedParts = formatInlineText(line);

      return (
        <div 
          key={idx} 
          className={`${lineStyle} ${isIndented ? 'pl-5 text-slate-300' : ''} ${isBullet ? 'flex items-start gap-1.5' : ''} ${isNumbered ? 'font-medium text-slate-200 mt-1.5' : ''}`}
        >
          {formattedParts}
        </div>
      );
    });
  };

  const formatInlineText = (text: string) => {
    // Regex for bold, backticks, italic
    const regex = /(\*\*.*?\*\*|`.*?`|\*.*?\*)/g;
    const parts = text.split(regex);

    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i} className="font-semibold text-emerald-300">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={i} className="bg-slate-800/80 border border-slate-700/60 text-emerald-400 px-1.5 py-0.5 rounded text-xs font-mono">
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('*') && part.endsWith('*') && !part.startsWith('**')) {
        return <em key={i} className="italic text-slate-400">{part.slice(1, -1)}</em>;
      }
      return part;
    });
  };

  return (
    <>
      {/* Floating Action Button (Always visible on bottom-right when closed or minimized) */}
      {(!isOpen || isMinimized) && (
        <div className="fixed bottom-6 right-6 z-[9999] flex items-center gap-2 group">
          {/* Floating Pill Label with Quick Status */}
          <button
            onClick={toggleOpen}
            className="hidden sm:flex items-center gap-2 bg-slate-900/95 hover:bg-slate-850 border border-emerald-500/40 text-slate-100 px-3.5 py-2 rounded-full text-xs font-semibold shadow-2xl backdrop-blur-md transition-all duration-300 hover:border-emerald-400 hover:scale-105 active:scale-95 cursor-pointer"
            style={{ boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 0 15px rgba(16, 185, 129, 0.25)' }}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-300 font-bold">Virtual Assistant</span>
            <span className="text-slate-400 text-[11px] font-normal">| Tanya AI</span>
          </button>

          {/* Floating Logo Circle Button */}
          <button
            onClick={toggleOpen}
            aria-label="Start Chat dengan Virtual Assistant"
            className="relative flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-tr from-emerald-600 via-teal-600 to-indigo-600 text-white shadow-2xl hover:scale-110 active:scale-95 transition-all duration-300 border-2 border-emerald-300/50 focus:outline-none focus:ring-4 focus:ring-emerald-500/30 cursor-pointer"
            style={{ boxShadow: '0 12px 30px rgba(16, 185, 129, 0.35), 0 0 20px rgba(16, 185, 129, 0.2)' }}
          >
            {/* Glowing animated halo */}
            <div className="absolute inset-0 rounded-full bg-emerald-400/30 animate-ping group-hover:block" />
            <div className="relative flex items-center justify-center">
              <Bot className="w-6 h-6 text-white group-hover:scale-110 transition-transform" />
              <Sparkles className="w-3.5 h-3.5 text-amber-300 absolute -top-1 -right-2 animate-bounce" />
            </div>
            {/* AI badge */}
            <span className="absolute -top-1 -right-1 px-1.5 py-0.5 bg-emerald-400 border border-slate-950 rounded-full text-[9px] font-extrabold text-slate-950 shadow-sm leading-none">
              AI
            </span>
          </button>
        </div>
      )}

      {/* Main Interactive Chat Window */}
      {isOpen && !isMinimized && (
        <div 
          className="fixed bottom-6 right-6 z-[9999] w-[440px] max-w-[94vw] h-[640px] max-h-[88vh] bg-slate-950/95 border border-slate-800 rounded-2xl shadow-2xl backdrop-blur-xl flex flex-col overflow-hidden animate-scale-up"
          style={{ boxShadow: '0 25px 60px -15px rgba(0, 0, 0, 0.7), 0 0 25px 0 rgba(16, 185, 129, 0.15)' }}
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-slate-900 via-slate-900 to-emerald-950/60 border-b border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 p-0.5 shadow-md flex items-center justify-center">
                  <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                    <Bot className="w-5 h-5 text-emerald-400" />
                  </div>
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-slate-950 rounded-full animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white tracking-wide">Sales Assistant AI</h3>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono">
                    Live DB
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">Context-Aware Database & Retail AI</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={clearMessages}
                title="Bersihkan Percakapan"
                className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800/60 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsMinimized(true)}
                title="Minimalkan"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800/60 rounded-lg transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                title="Tutup"
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800/60 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Filter Bar / Database Indicator */}
          <div className="px-4 py-2 bg-slate-900/60 border-b border-slate-800/50 flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span>Tersinkron Database PostgreSQL Supabase</span>
            </span>
            <span className="text-slate-500 font-mono">v1.2</span>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((msg) => (
              <div 
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                {/* Bubble Container */}
                <div 
                  className={`max-w-[90%] rounded-2xl px-4 py-3 shadow-md ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-br from-emerald-600 to-teal-700 text-white rounded-br-none'
                      : 'bg-slate-900/90 border border-slate-800/80 text-slate-200 rounded-bl-none'
                  }`}
                >
                  {/* Assistant Source Badge */}
                  {msg.role === 'assistant' && (
                    <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-800/60 text-[10px]">
                      <span className="flex items-center gap-1 text-emerald-400 font-medium">
                        {msg.source === 'database' && <Database className="w-3 h-3" />}
                        {msg.source === 'gemini_ai' && <Cpu className="w-3 h-3" />}
                        {msg.source === 'knowledge_base' && <Sparkles className="w-3 h-3" />}
                        {msg.source === 'database' ? 'Live System Database' : msg.source === 'gemini_ai' ? 'Gemini AI Engine' : 'Retail Knowledge Base'}
                      </span>
                      <button
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="text-slate-400 hover:text-slate-200 flex items-center gap-1 transition-colors"
                        title="Salin jawaban"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span className="text-[10px] text-emerald-400">Disalin</span>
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

                  {/* Message Content */}
                  <div>
                    {renderFormattedContent(msg.content)}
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
                          className="text-left text-xs px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-emerald-400 hover:border-emerald-500/40 hover:bg-slate-850 transition-all"
                        >
                          {sq}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* Loading Indicator */}
            {isLoading && (
              <div className="flex items-start gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-emerald-400 animate-pulse" />
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-2xl rounded-bl-none px-4 py-3 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                  <span className="text-xs text-slate-400 ml-2">Mencari data ke database...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input & Action Footer */}
          <div className="p-3 bg-slate-900/90 border-t border-slate-800">
            <div className="relative flex items-end gap-2 bg-slate-950 border border-slate-800 rounded-xl p-2 focus-within:border-emerald-500/50 transition-colors">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Tanyakan penempatan toko, absensi, produk fokus, tips sales..."
                rows={1}
                className="flex-1 bg-transparent text-slate-200 text-xs sm:text-sm placeholder-slate-500 resize-none max-h-24 focus:outline-none p-1"
                disabled={isLoading}
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                aria-label="Kirim Pesan"
                className="w-9 h-9 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white disabled:text-slate-600 flex items-center justify-center transition-all flex-shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center justify-between mt-2 text-[10px] text-slate-500 px-1">
              <span>Tekan <strong>Enter</strong> untuk mengirim</span>
              <span className="flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5 text-emerald-400" />
                Dukungan Tanya Jawab AI
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
