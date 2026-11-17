import React, { useEffect, useState, useMemo } from 'react';
import { 
  Users, 
  UserPlus, 
  Plus, 
  Trash2, 
  Edit, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  X, 
  Search, 
  User, 
  Crown,
  Briefcase,
  Building2,
  Store
} from 'lucide-react';
import { useTeamStore, TeamItem } from '../store/useTeamStore';
import { supabase } from '../../../lib/supabase';

interface UserOption {
  id: string;
  full_name: string;
  email: string;
  role: string;
}

interface RetailChannel {
  id: string;
  channel_code: string;
  channel_name: string;
  default_team_leader_id?: string | null;
}

interface StoreItemSummary {
  id: string;
  store_name: string;
  store_code: string;
  channel_id?: string | null;
  team_leader_id?: string | null;
}

interface UserStoreMap {
  user_id: string;
  store_id: string;
}

export const TeamManagementTab: React.FC = () => {
  const { teams, isLoading, error, fetchTeams, createTeam, updateTeam, deleteTeam } = useTeamStore();
  const [allUsers, setAllUsers] = useState<UserOption[]>([]);
  const [channels, setChannels] = useState<RetailChannel[]>([]);
  const [stores, setStores] = useState<StoreItemSummary[]>([]);
  const [assignments, setAssignments] = useState<UserStoreMap[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Filters: Search & Channel (Watsons, Guardian, etc.)
  const [searchTerm, setSearchTerm] = useState('');
  const [channelFilter, setChannelFilter] = useState<string>('ALL');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [teamName, setTeamName] = useState('');
  const [leaderId, setLeaderId] = useState('');
  const [description, setDescription] = useState('');
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [memberSearchTerm, setMemberSearchTerm] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchTeams();
    loadUsers();
    loadChannelData();
  }, [fetchTeams]);

  const loadChannelData = async () => {
    try {
      const [chRes, stRes, assignRes] = await Promise.all([
        supabase.from('retail_channels').select('id, channel_code, channel_name, default_team_leader_id').eq('is_active', true).order('channel_name'),
        supabase.from('stores').select('id, store_name, store_code, channel_id, team_leader_id').eq('is_active', true),
        supabase.from('user_store_assignments').select('user_id, store_id').eq('is_active', true),
      ]);

      if (chRes.data) setChannels(chRes.data);
      if (stRes.data) setStores(stRes.data);
      if (assignRes.data) setAssignments(assignRes.data);
    } catch (err) {
      console.error('loadChannelData error:', err);
    }
  };

  const loadUsers = async () => {
    try {
      setLoadingUsers(true);
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, role')
        .order('full_name', { ascending: true });

      if (error) throw error;
      setAllUsers(data || []);
    } catch (err: any) {
      console.error('loadUsers error:', err);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleOpenCreateModal = () => {
    setEditingTeamId(null);
    setTeamName('');
    setLeaderId('');
    setDescription('');
    setSelectedMemberIds([]);
    setMemberSearchTerm('');
    setFormError(null);
    setShowModal(true);
  };

  const handleOpenEditModal = (team: TeamItem) => {
    setEditingTeamId(team.id);
    setTeamName(team.name);
    setLeaderId(team.leader_id || '');
    setDescription(team.description || '');
    setSelectedMemberIds(team.members.map(m => m.user_id));
    setMemberSearchTerm('');
    setFormError(null);
    setShowModal(true);
  };

  const handleToggleMember = (userId: string) => {
    setSelectedMemberIds(prev => 
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!teamName.trim()) {
      setFormError('Nama tim wajib diisi.');
      return;
    }

    try {
      setSubmitting(true);
      let ok = false;

      if (editingTeamId) {
        ok = await updateTeam(editingTeamId, {
          name: teamName,
          leader_id: leaderId || null,
          description,
          member_ids: selectedMemberIds,
        });
      } else {
        ok = await createTeam({
          name: teamName,
          leader_id: leaderId || null,
          description,
          member_ids: selectedMemberIds,
        });
      }

      if (ok) {
        setSuccessMessage(
          editingTeamId ? 'Data tim berhasil diperbarui.' : 'Tim baru berhasil dibentuk.'
        );
        setShowModal(false);
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setFormError('Terjadi kesalahan saat menyimpan data tim.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTeam = async (id: string, name: string) => {
    if (!window.confirm(`Yakin ingin membubarkan/menghapus tim "${name}"?`)) return;
    const ok = await deleteTeam(id);
    if (ok) {
      setSuccessMessage(`Tim "${name}" berhasil dihapus.`);
      setTimeout(() => setSuccessMessage(null), 3000);
    }
  };

  // Potential team leaders: users with role 'team_leader' or 'admin'
  const leaderOptions = allUsers.filter(u => u.role === 'team_leader' || u.role === 'admin');

  // Sales members: users with role 'sales'
  const salesOptions = allUsers.filter(u => u.role === 'sales');
  const filteredSalesOptions = salesOptions.filter(u => 
    u.full_name.toLowerCase().includes(memberSearchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(memberSearchTerm.toLowerCase())
  );

  // Helper to resolve channel affiliations for each team
  const getTeamChannels = (team: TeamItem): RetailChannel[] => {
    const channelIds = new Set<string>();

    if (team.leader_id) {
      channels.forEach(ch => {
        if (ch.default_team_leader_id === team.leader_id) {
          channelIds.add(ch.id);
        }
      });
      stores.forEach(st => {
        if (st.team_leader_id === team.leader_id && st.channel_id) {
          channelIds.add(st.channel_id);
        }
      });
    }

    const memberUserIds = new Set(team.members.map(m => m.user_id));
    assignments.forEach(a => {
      if (memberUserIds.has(a.user_id)) {
        const store = stores.find(s => s.id === a.store_id);
        if (store?.channel_id) {
          channelIds.add(store.channel_id);
        }
      }
    });

    return channels.filter(ch => channelIds.has(ch.id));
  };

  const filteredTeams = useMemo(() => {
    return teams.filter(team => {
      const term = searchTerm.toLowerCase();
      const matchesSearch = 
        team.name.toLowerCase().includes(term) ||
        (team.description && team.description.toLowerCase().includes(term)) ||
        (team.leader && team.leader.full_name.toLowerCase().includes(term)) ||
        team.members.some(m => m.full_name.toLowerCase().includes(term));

      if (!matchesSearch) return false;

      if (channelFilter === 'ALL') return true;

      const teamChs = getTeamChannels(team);
      return teamChs.some(ch => ch.id === channelFilter);
    });
  }, [teams, searchTerm, channelFilter, channels, stores, assignments]);

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Users className="w-5 h-5 text-teal-400" />
              <span>Manajemen Tim Sales & Kepemimpinan</span>
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-blue-500/20 text-blue-300 border border-blue-500/30">
              {teams.length} Tim Terdaftar
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Bentuk tim sales, tunjuk Team Leader untuk masing-masing channel ritel (Watsons, Guardian, dll), dan kelompokkan sales promotor.
          </p>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-teal-600/20 transition-all flex items-center space-x-2 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Bentuk Tim Baru</span>
        </button>
      </div>

      {successMessage && (
        <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center space-x-2 text-xs text-emerald-300 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center space-x-2 text-xs text-rose-300 animate-fade-in">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Channel Filter Bar */}
      <div className="glass-panel p-4 rounded-2xl border border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input 
              type="text" 
              placeholder="Cari nama tim, team leader, atau anggota..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-500"
            />
          </div>

          <span className="text-slate-400 text-xs font-mono">
            Tampil: {filteredTeams.length} dari {teams.length} Tim
          </span>
        </div>

        {/* Channel Filter Pills: Watson, Guardian, Century, dll */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-none pt-1 border-t border-slate-800/60">
          <span className="text-[11px] font-semibold text-slate-400 shrink-0 flex items-center space-x-1">
            <Building2 className="w-3.5 h-3.5 text-teal-400" />
            <span>Filter Channel:</span>
          </span>
          <button
            type="button"
            onClick={() => setChannelFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
              channelFilter === 'ALL'
                ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30'
                : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800'
            }`}
          >
            Semua Channel ({teams.length})
          </button>
          {channels.map((ch) => {
            const count = teams.filter(t => getTeamChannels(t).some(c => c.id === ch.id)).length;
            const isSelected = channelFilter === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setChannelFilter(ch.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center space-x-1.5 ${
                  isSelected
                    ? 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-md shadow-teal-600/30'
                    : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800'
                }`}
              >
                <span>{ch.channel_name}</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Teams Grid Cards */}
      {isLoading ? (
        <div className="p-12 flex flex-col items-center justify-center space-y-3 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-teal-400" />
          <p className="text-xs font-mono">Memuat daftar tim sales...</p>
        </div>
      ) : filteredTeams.length === 0 ? (
        <div className="glass-panel p-12 text-center text-slate-400 text-xs rounded-2xl border border-slate-800 space-y-3">
          <Users className="w-8 h-8 text-slate-500 mx-auto" />
          <p>Tidak ada tim sales yang cocok dengan kriteria pencarian atau filter channel.</p>
          <button
            onClick={handleOpenCreateModal}
            className="px-4 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold inline-flex items-center space-x-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Tim Baru</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTeams.map((team) => {
            const teamChannels = getTeamChannels(team);
            return (
            <div
              key={team.id}
              className="glass-panel p-5 rounded-2xl border border-slate-800 hover:border-slate-700 transition-all flex flex-col justify-between space-y-4 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-white">{team.name}</h4>
                    {team.description && (
                      <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{team.description}</p>
                    )}
                    {/* Channel Badges */}
                    {teamChannels.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {teamChannels.map(ch => (
                          <span key={ch.id} className="px-2 py-0.5 rounded text-[10px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                            {ch.channel_name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center space-x-1">
                    <button
                      onClick={() => handleOpenEditModal(team)}
                      className="p-1.5 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                      title="Edit Tim"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteTeam(team.id, team.name)}
                      className="p-1.5 hover:bg-rose-500/10 text-slate-400 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                      title="Hapus Tim"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Team Leader Chip */}
                <div className="mt-3 p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center space-x-2.5">
                  <div className="w-7 h-7 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                    <Crown className="w-3.5 h-3.5" />
                  </div>
                  <div className="truncate">
                    <span className="text-[10px] text-slate-500 uppercase font-mono block">Team Leader</span>
                    <span className="text-xs font-bold text-white truncate block">
                      {team.leader ? team.leader.full_name : <span className="text-amber-400 font-normal italic">Belum ditentukan</span>}
                    </span>
                  </div>
                </div>

                {/* Members Count & List */}
                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-semibold text-slate-300">Anggota Sales</span>
                    <span className="font-mono text-[11px] bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                      {team.members.length} Orang
                    </span>
                  </div>

                  {team.members.length === 0 ? (
                    <p className="text-[11px] text-slate-500 italic py-1">Belum ada anggota sales ditugaskan.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                      {team.members.map((m) => (
                        <span
                          key={m.user_id}
                          className="px-2 py-0.5 rounded-lg bg-slate-900/90 border border-slate-800 text-[10px] text-slate-300 flex items-center space-x-1"
                        >
                          <Briefcase className="w-2.5 h-2.5 text-teal-400" />
                          <span className="truncate max-w-[120px]">{m.full_name}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-500">
                <span>Status: {team.is_active ? 'Aktif Beroperasi' : 'Nonaktif'}</span>
                <button
                  onClick={() => handleOpenEditModal(team)}
                  className="text-teal-400 hover:text-teal-300 font-bold cursor-pointer"
                >
                  Kelola Anggota &rarr;
                </button>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* Modal Form: Create / Edit Team */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="glass-panel p-6 rounded-3xl max-w-lg w-full border border-slate-700 shadow-2xl animate-scale-up space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-teal-500/10 flex items-center justify-center text-teal-400">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {editingTeamId ? 'Ubah Data Tim Sales' : 'Bentuk Tim Sales Baru'}
                  </h3>
                  <p className="text-[11px] text-slate-400">Tentukan nama tim, ketua tim, dan anggota sales.</p>
                </div>
              </div>
              <button 
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nama Tim *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Tim Alpha Jakarta, Tim Retail Surabaya..."
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Pimpinan Tim (Team Leader)
                </label>
                <select
                  value={leaderId}
                  onChange={(e) => setLeaderId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 cursor-pointer"
                >
                  <option value="">-- Pilih Team Leader --</option>
                  {leaderOptions.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.full_name} ({l.role === 'team_leader' ? 'Team Leader' : 'Administrator'}) - {l.email}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  Team Leader ini akan dapat memantau data seluruh anggota tim yang dipilih di bawah.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Deskripsi Tim</label>
                <textarea
                  rows={2}
                  placeholder="Catatan wilayah kerja atau target fokus tim..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-teal-500 resize-none"
                />
              </div>

              {/* Members Checklist with search */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                  <span>Pilih Anggota Sales ({selectedMemberIds.length} dipilih)</span>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Cari nama sales..."
                    value={memberSearchTerm}
                    onChange={(e) => setMemberSearchTerm(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div className="max-h-40 overflow-y-auto space-y-1 p-2 bg-slate-900/60 rounded-xl border border-slate-800">
                  {filteredSalesOptions.length === 0 ? (
                    <p className="text-[11px] text-slate-500 italic text-center py-3">
                      Tidak ada sales ditemukan.
                    </p>
                  ) : (
                    filteredSalesOptions.map((sales) => {
                      const isChecked = selectedMemberIds.includes(sales.id);
                      return (
                        <label
                          key={sales.id}
                          className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                            isChecked ? 'bg-teal-500/15 border border-teal-500/30' : 'hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="flex items-center space-x-2">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleMember(sales.id)}
                              className="w-3.5 h-3.5 rounded text-teal-500 accent-teal-500"
                            />
                            <div>
                              <span className="text-xs font-semibold text-white block">{sales.full_name}</span>
                              <span className="text-[10px] text-slate-400 font-mono">{sales.email}</span>
                            </div>
                          </div>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-teal-300 font-mono">
                            Sales
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-teal-600/20 transition-all cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingTeamId ? 'Simpan Perubahan' : 'Bentuk Tim'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

