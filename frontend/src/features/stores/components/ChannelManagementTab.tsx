import React, { useState, useEffect, useCallback } from 'react';
import { 
  Building2, 
  Plus, 
  Search, 
  Pencil, 
  Trash2, 
  CheckCircle2, 
  AlertCircle, 
  X, 
  Users, 
  DollarSign, 
  Tag, 
  Loader2, 
  RefreshCw,
  Store,
  Layers
} from 'lucide-react';
import { supabase } from '../../../lib/supabase';

export interface RetailChannel {
  id: string;
  channel_code: string;
  channel_name: string;
  default_team_leader_id?: string | null;
  description?: string | null;
  is_active: boolean;
  created_at?: string;
  default_team_leader?: {
    id: string;
    full_name: string;
    email: string;
  } | null;
  store_count?: number;
}

interface TeamLeaderOption {
  id: string;
  full_name: string;
  email: string;
}

interface ChannelManagementTabProps {
  onOpenPricingMatrix?: (channelId: string) => void;
}

export const ChannelManagementTab: React.FC<ChannelManagementTabProps> = ({ onOpenPricingMatrix }) => {
  const [channels, setChannels] = useState<RetailChannel[]>([]);
  const [teamLeaders, setTeamLeaders] = useState<TeamLeaderOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Notification States
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingChannel, setEditingChannel] = useState<RetailChannel | null>(null);
  const [channelCode, setChannelCode] = useState('');
  const [channelName, setChannelName] = useState('');
  const [defaultTlId, setDefaultTlId] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

      // 1. Fetch team leaders
      const { data: tlData } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .eq('role', 'team_leader')
        .order('full_name', { ascending: true });
      setTeamLeaders(tlData || []);

      // 2. Fetch retail channels with team leader profile
      const { data: channelData, error: chErr } = await supabase
        .from('retail_channels')
        .select(`
          *,
          default_team_leader:default_team_leader_id (id, full_name, email)
        `)
        .order('channel_name', { ascending: true });

      if (chErr) throw chErr;

      // 3. Fetch count of stores per channel
      const { data: storeData } = await supabase
        .from('stores')
        .select('channel_id');

      const countMap: Record<string, number> = {};
      (storeData || []).forEach((st: any) => {
        if (st.channel_id) {
          countMap[st.channel_id] = (countMap[st.channel_id] || 0) + 1;
        }
      });

      const enriched = (channelData || []).map((ch: any) => ({
        ...ch,
        store_count: countMap[ch.id] || 0
      }));

      setChannels(enriched);
    } catch (err: any) {
      console.error('Error loading channels:', err);
      setErrorMessage(err.message || 'Gagal memuat master channel retail.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOpenAddModal = () => {
    setEditingChannel(null);
    setChannelCode('');
    setChannelName('');
    setDefaultTlId('');
    setDescription('');
    setShowModal(true);
  };

  const handleOpenEditModal = (ch: RetailChannel) => {
    setEditingChannel(ch);
    setChannelCode(ch.channel_code);
    setChannelName(ch.channel_name);
    setDefaultTlId(ch.default_team_leader_id || '');
    setDescription(ch.description || '');
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channelCode.trim() || !channelName.trim()) {
      alert('Kode Channel dan Nama Channel wajib diisi.');
      return;
    }

    try {
      setSubmitting(true);
      const payload: any = {
        channel_code: channelCode.trim().toUpperCase(),
        channel_name: channelName.trim(),
        default_team_leader_id: defaultTlId || null,
        description: description.trim() || null,
        updated_at: new Date().toISOString()
      };

      if (editingChannel) {
        const { error } = await supabase
          .from('retail_channels')
          .update(payload)
          .eq('id', editingChannel.id);
        if (error) throw error;
        setSuccessMessage(`Channel "${channelName}" berhasil diperbarui.`);
      } else {
        const { error } = await supabase
          .from('retail_channels')
          .insert([payload]);
        if (error) throw error;
        setSuccessMessage(`Channel baru "${channelName}" berhasil ditambahkan.`);
      }

      setShowModal(false);
      loadData();
    } catch (err: any) {
      alert('Gagal menyimpan channel: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Yakin ingin menghapus channel "${name}"? Toko yang terhubung ke channel ini akan diset tanpa channel.`)) return;
    try {
      const { error } = await supabase
        .from('retail_channels')
        .delete()
        .eq('id', id);
      if (error) throw error;
      setSuccessMessage(`Channel "${name}" berhasil dihapus.`);
      loadData();
    } catch (err: any) {
      alert('Gagal menghapus channel: ' + err.message);
    }
  };

  const filteredChannels = channels.filter(c => 
    c.channel_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.channel_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.default_team_leader?.full_name || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Messages */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between text-rose-300 text-xs">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="text-rose-400 hover:text-rose-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-emerald-300 text-xs">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{successMessage}</span>
          </div>
          <button onClick={() => setSuccessMessage(null)} className="text-emerald-400 hover:text-emerald-200">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Info Box */}
      <div className="p-4 bg-gradient-to-r from-sky-950/40 via-slate-900 to-emerald-950/30 rounded-2xl border border-sky-500/30 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start space-x-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-400 shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white flex items-center space-x-2">
              <span>Pengaturan Channel Retail & Akun (Watsons, Guardian, dsb.)</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30">
                Multi-Channel Support
              </span>
            </h3>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Memungkinkan satu cabang fisik (misal: <strong>Grand Indonesia</strong>) memiliki beberapa gerai channel berbeda (<strong>Watsons</strong> & <strong>Guardian</strong>) dengan <strong>sales berbeda</strong>, <strong>Team Leader berbeda</strong>, dan <strong>harga produk khusus berbeda</strong>.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenAddModal}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-colors cursor-pointer shrink-0 shadow-lg shadow-emerald-600/20"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Channel Baru</span>
        </button>
      </div>

      {/* Control Bar: Search & Summary */}
      <div className="glass-panel p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input 
            type="text" 
            placeholder="Cari kode channel, nama channel, atau nama TL..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center space-x-3 text-xs">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl flex items-center space-x-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
            <span>Refresh</span>
          </button>
          <span className="text-slate-400 font-mono">Total: {filteredChannels.length} Channel</span>
        </div>
      </div>

      {/* Cards Grid */}
      {loading && channels.length === 0 ? (
        <div className="glass-panel p-12 text-center text-slate-400 space-y-2">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-400 mx-auto" />
          <p className="text-xs font-mono">Memuat data channel retail...</p>
        </div>
      ) : filteredChannels.length === 0 ? (
        <div className="glass-panel p-12 text-center text-slate-500 text-xs">
          Tidak ada channel retail yang cocok dengan pencarian.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredChannels.map(ch => {
            const isWatsons = ch.channel_code.toUpperCase().includes('WATSONS');
            const isGuardian = ch.channel_code.toUpperCase().includes('GUARDIAN');
            const badgeColor = isWatsons 
              ? 'bg-teal-500/15 text-teal-300 border-teal-500/30' 
              : isGuardian 
              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
              : 'bg-sky-500/15 text-sky-300 border-sky-500/30';

            return (
              <div 
                key={ch.id}
                className="glass-panel p-5 rounded-2xl border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${badgeColor} mb-1.5`}>
                        {ch.channel_code}
                      </span>
                      <h4 className="text-sm font-bold text-white">{ch.channel_name}</h4>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded font-mono bg-slate-800 text-slate-300 flex items-center space-x-1">
                      <Store className="w-3 h-3 text-slate-400" />
                      <span>{ch.store_count} Toko</span>
                    </span>
                  </div>

                  <p className="text-xs text-slate-400 line-clamp-2">
                    {ch.description || 'Tidak ada deskripsi channel.'}
                  </p>

                  <div className="pt-2 border-t border-slate-800/80 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 flex items-center space-x-1">
                        <Users className="w-3.5 h-3.5 text-purple-400" />
                        <span>Team Leader Penanggung Jawab:</span>
                      </span>
                    </div>
                    <div className="p-2 bg-slate-900/80 rounded-xl border border-slate-800">
                      {ch.default_team_leader ? (
                        <div className="flex items-center space-x-2">
                          <div className="w-6 h-6 rounded-full bg-purple-500/20 text-purple-300 font-bold text-[10px] flex items-center justify-center">
                            {ch.default_team_leader.full_name.charAt(0)}
                          </div>
                          <div>
                            <span className="font-semibold text-white text-xs block">{ch.default_team_leader.full_name}</span>
                            <span className="text-[10px] text-slate-500 font-mono block">{ch.default_team_leader.email}</span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500 italic">Belum ditentukan</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  {onOpenPricingMatrix && (
                    <button
                      type="button"
                      onClick={() => onOpenPricingMatrix(ch.id)}
                      className="flex-1 py-1.5 px-2 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-semibold flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                    >
                      <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Atur Harga Produk</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(ch)}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors cursor-pointer"
                    title="Edit Channel"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(ch.id, ch.channel_name)}
                    className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-xl transition-colors cursor-pointer"
                    title="Hapus Channel"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Channel */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel max-w-md w-full p-6 rounded-3xl border border-slate-800 shadow-2xl space-y-4 animate-scale-up">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                <Tag className="w-4 h-4 text-emerald-400" />
                <span>{editingChannel ? 'Edit Channel Retail' : 'Tambah Channel Retail Baru'}</span>
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Kode Channel <span className="text-rose-400">*</span>
                </label>
                <input 
                  type="text" 
                  required 
                  placeholder="Contoh: WATSONS, GUARDIAN"
                  value={channelCode}
                  onChange={(e) => setChannelCode(e.target.value.toUpperCase())}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white uppercase font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nama Channel / Akun <span className="text-rose-400">*</span>
                </label>
                <input 
                  type="text" 
                  required 
                  placeholder="Contoh: Watsons, Guardian, Century"
                  value={channelName}
                  onChange={(e) => setChannelName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Default Team Leader (TL) Penanggung Jawab
                </label>
                <select
                  value={defaultTlId}
                  onChange={(e) => setDefaultTlId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500 cursor-pointer"
                >
                  <option value="">-- Pilih Team Leader (Opsional) --</option>
                  {teamLeaders.map(tl => (
                    <option key={tl.id} value={tl.id}>
                      {tl.full_name} ({tl.email})
                    </option>
                  ))}
                </select>
                <span className="text-[10px] text-slate-500 mt-1 block">
                  Toko yang memilih channel ini otomatis mewarisi TL ini (dapat dioverride per toko).
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Deskripsi / Keterangan
                </label>
                <textarea 
                  rows={3}
                  placeholder="Catatan channel ritel..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-lg shadow-emerald-600/20 disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan...' : editingChannel ? 'Simpan Perubahan' : 'Tambah Channel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

