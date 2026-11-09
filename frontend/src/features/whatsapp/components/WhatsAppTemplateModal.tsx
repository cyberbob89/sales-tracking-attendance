import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Check, 
  RotateCcw, 
  Sparkles, 
  MessageSquare, 
  HelpCircle, 
  Eye, 
  Loader2,
  Lock
} from 'lucide-react';
import { 
  WhatsAppTemplateKey, 
  DEFAULT_TEMPLATES, 
  getWhatsAppTemplate, 
  saveWhatsAppTemplate, 
  formatWhatsAppMessage 
} from '../services/whatsappTemplateService';

interface PlaceholderItem {
  tag: string;
  label: string;
  sample: string;
}

interface WhatsAppTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  templateKey: WhatsAppTemplateKey;
  title?: string;
  readOnly?: boolean;
  onTemplateSaved?: (savedTemplate: string) => void;
}

export const WhatsAppTemplateModal: React.FC<WhatsAppTemplateModalProps> = ({
  isOpen,
  onClose,
  templateKey,
  title,
  readOnly = false,
  onTemplateSaved
}) => {
  const [templateText, setTemplateText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isCustomer = templateKey === 'wa_template_customer';

  const placeholders: PlaceholderItem[] = isCustomer
    ? [
        { tag: '{customer_name}', label: 'Nama Customer', sample: 'Hj. Farida Nur Aini' },
        { tag: '{sales_name}', label: 'Nama Sales', sample: 'Zulfikar Sandi' },
        { tag: '{store_name}', label: 'Nama Toko', sample: 'Grand Indonesia Store' },
        { tag: '{phone}', label: 'No. Telepon', sample: '081289123456' },
      ]
    : [
        { tag: '{user_name}', label: 'Nama User Tujuan', sample: 'Bambang Sugianto' },
        { tag: '{sender_name}', label: 'Nama Pengirim', sample: 'Zulfikar Sandi' },
        { tag: '{sender_role}', label: 'Role Pengirim', sample: 'Administrator' },
        { tag: '{role}', label: 'Role Tujuan', sample: 'Sales Staff' },
        { tag: '{email}', label: 'Email User', sample: 'bambang@company.com' },
        { tag: '{phone}', label: 'No. Telepon', sample: '085714657100' },
      ];

  // Load existing template
  useEffect(() => {
    if (!isOpen) return;
    const load = async () => {
      try {
        setLoading(true);
        const t = await getWhatsAppTemplate(templateKey);
        setTemplateText(t);
      } catch (err) {
        console.error('Error loading wa template:', err);
        setTemplateText(DEFAULT_TEMPLATES[templateKey]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isOpen, templateKey]);

  if (!isOpen) return null;

  // Insert placeholder at cursor or append
  const handleInsertPlaceholder = (tag: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setTemplateText((prev) => prev + tag);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const before = templateText.substring(0, start);
    const after = templateText.substring(end);
    const newText = before + tag + after;
    setTemplateText(newText);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + tag.length, start + tag.length);
    }, 50);
  };

  // Reset to default
  const handleResetDefault = () => {
    setTemplateText(DEFAULT_TEMPLATES[templateKey]);
    setNoticeMsg('Template dikembalikan ke format bawaan.');
    setTimeout(() => setNoticeMsg(null), 3000);
  };

  // Save template
  const handleSave = async () => {
    try {
      setSaving(true);
      await saveWhatsAppTemplate(templateKey, templateText);
      onTemplateSaved?.(templateText);
      onClose();
    } catch (err: any) {
      console.error('Failed to save wa template:', err);
      alert('Gagal menyimpan template WhatsApp: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Generate sample preview
  const sampleVariables: Record<string, string> = {};
  placeholders.forEach((p) => {
    const rawKey = p.tag.replace(/[{}]/g, '');
    sampleVariables[rawKey] = p.sample;
  });
  const previewMessage = formatWhatsAppMessage(templateText, sampleVariables);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden my-6 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-850 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                {title || (isCustomer ? 'Edit Template WhatsApp Customer' : 'Edit Template WhatsApp User')}
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                  CUSTOM CHAT
                </span>
              </h4>
              <p className="text-[11px] text-slate-400">
                Sesuaikan teks pesan otomatis yang muncul saat mengklik ikon WhatsApp.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
          {/* Notice Banner */}
          {readOnly && (
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-300 flex items-center space-x-2 text-xs">
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Mode Hanya Baca: Anda dapat melihat dan menggunakan template ini. Pengubahan template dibatasi oleh izin RBAC (hanya Administrator).</span>
            </div>
          )}

          {noticeMsg && !readOnly && (
            <div className="p-2.5 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-300 flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-blue-400 shrink-0" />
              <span>{noticeMsg}</span>
            </div>
          )}

          {/* Quick-Insert Tags Bar */}
          {!readOnly && (
            <div>
              <label className="block text-slate-300 font-semibold mb-1.5 flex items-center justify-between">
                <span>Klik Placeholder untuk Menyisipkan:</span>
                <span className="text-[10px] text-slate-400 font-normal">Otomatis terisi data saat diklik</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {placeholders.map((p) => (
                  <button
                    type="button"
                    key={p.tag}
                    onClick={() => handleInsertPlaceholder(p.tag)}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-teal-500/20 border border-slate-700 hover:border-teal-500/40 text-teal-300 rounded-lg text-[11px] font-mono font-semibold transition-all cursor-pointer flex items-center gap-1 active:scale-95"
                    title={`Sisipkan ${p.label}`}
                  >
                    <span>{p.tag}</span>
                    <span className="text-[10px] text-slate-400 font-sans font-normal">({p.label})</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Textarea Template Editor */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1">
              Format Teks Template WhatsApp <span className="text-rose-400">*</span>
            </label>
            {loading ? (
              <div className="py-12 text-center text-slate-400 flex items-center justify-center space-x-2">
                <Loader2 className="w-4 h-4 animate-spin text-teal-500" />
                <span>Memuat template...</span>
              </div>
            ) : (
              <textarea
                ref={textareaRef}
                rows={5}
                disabled={readOnly}
                value={templateText}
                onChange={(e) => setTemplateText(e.target.value)}
                placeholder="Tuliskan format pesan WhatsApp..."
                className={`w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-white text-xs leading-relaxed focus:outline-none focus:border-emerald-500 resize-none font-sans ${
                  readOnly ? 'opacity-70 cursor-not-allowed bg-slate-900/50' : ''
                }`}
              />
            )}
          </div>

          {/* Live Preview Card */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3.5 space-y-2">
            <div className="flex items-center space-x-1.5 text-emerald-400 font-semibold text-[11px]">
              <Eye className="w-3.5 h-3.5" />
              <span>Pratinjau Pesan yang Akan Diterima Customer / User:</span>
            </div>
            <div className="bg-emerald-950/20 border border-emerald-500/20 p-3 rounded-xl text-xs text-slate-200 leading-relaxed font-sans shadow-inner">
              {previewMessage || <span className="text-slate-500 italic">Template kosong</span>}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 border-t border-slate-800 bg-slate-850 flex items-center justify-between shrink-0">
          {!readOnly ? (
            <button
              type="button"
              onClick={handleResetDefault}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span>Reset ke Default</span>
            </button>
          ) : <div />}

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
            >
              {readOnly ? 'Tutup' : 'Batal'}
            </button>
            {!readOnly && (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-xs flex items-center space-x-1.5 transition-colors cursor-pointer disabled:opacity-50 shadow-md shadow-emerald-500/20"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                <span>Simpan Template</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

