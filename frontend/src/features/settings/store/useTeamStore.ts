import { create } from 'zustand';
import { supabase } from '../../../lib/supabase';
import { UserProfile } from '../../auth/store/useAuthStore';

export interface TeamMember {
  user_id: string;
  full_name: string;
  email: string;
  role: string;
}

export interface TeamItem {
  id: string;
  name: string;
  leader_id: string | null;
  leader?: {
    id: string;
    full_name: string;
    email: string;
  };
  description?: string;
  is_active: boolean;
  members: TeamMember[];
  created_at?: string;
}

interface TeamState {
  teams: TeamItem[];
  isLoading: boolean;
  error: string | null;
  fetchTeams: () => Promise<void>;
  createTeam: (data: {
    name: string;
    leader_id: string | null;
    description: string;
    member_ids: string[];
  }) => Promise<boolean>;
  updateTeam: (
    id: string,
    data: {
      name: string;
      leader_id: string | null;
      description: string;
      member_ids: string[];
    }
  ) => Promise<boolean>;
  deleteTeam: (id: string) => Promise<boolean>;
  getScopedSalesUserIds: (currentUser: UserProfile | null) => Promise<string[] | null>;
}

export const useTeamStore = create<TeamState>((set, get) => ({
  teams: [],
  isLoading: false,
  error: null,

  fetchTeams: async () => {
    try {
      set({ isLoading: true, error: null });

      // Fetch teams with leaders
      const { data: teamsData, error: teamsError } = await supabase
        .from('teams')
        .select(`
          id,
          name,
          leader_id,
          description,
          is_active,
          created_at,
          leader:profiles!teams_leader_id_fkey(id, full_name, email)
        `)
        .order('name', { ascending: true });

      if (teamsError) throw teamsError;

      // Fetch team members with profile details
      const { data: membersData, error: membersError } = await supabase
        .from('team_members')
        .select(`
          team_id,
          user_id,
          profile:profiles!team_members_user_id_fkey(id, full_name, email, role)
        `);

      if (membersError) throw membersError;

      const membersByTeam: Record<string, TeamMember[]> = {};
      (membersData || []).forEach((row: any) => {
        if (!membersByTeam[row.team_id]) {
          membersByTeam[row.team_id] = [];
        }
        if (row.profile) {
          membersByTeam[row.team_id].push({
            user_id: row.profile.id,
            full_name: row.profile.full_name,
            email: row.profile.email,
            role: row.profile.role,
          });
        }
      });

      const formattedTeams: TeamItem[] = (teamsData || []).map((t: any) => ({
        id: t.id,
        name: t.name,
        leader_id: t.leader_id,
        leader: t.leader,
        description: t.description || '',
        is_active: t.is_active,
        created_at: t.created_at,
        members: membersByTeam[t.id] || [],
      }));

      set({ teams: formattedTeams, isLoading: false });
    } catch (err: any) {
      console.error('fetchTeams error:', err);
      set({ isLoading: false, error: err.message });
    }
  },

  createTeam: async ({ name, leader_id, description, member_ids }) => {
    try {
      set({ isLoading: true, error: null });

      const { data: newTeam, error: teamErr } = await supabase
        .from('teams')
        .insert([
          {
            name: name.trim(),
            leader_id: leader_id || null,
            description: description.trim(),
            is_active: true,
          },
        ])
        .select()
        .single();

      if (teamErr) throw teamErr;

      if (member_ids && member_ids.length > 0) {
        const memberRows = member_ids.map((uid) => ({
          team_id: newTeam.id,
          user_id: uid,
        }));
        const { error: memErr } = await supabase
          .from('team_members')
          .insert(memberRows);
        if (memErr) throw memErr;
      }

      await get().fetchTeams();
      return true;
    } catch (err: any) {
      console.error('createTeam error:', err);
      set({ isLoading: false, error: err.message });
      return false;
    }
  },

  updateTeam: async (id, { name, leader_id, description, member_ids }) => {
    try {
      set({ isLoading: true, error: null });

      const { error: teamErr } = await supabase
        .from('teams')
        .update({
          name: name.trim(),
          leader_id: leader_id || null,
          description: description.trim(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (teamErr) throw teamErr;

      // Replace members
      await supabase.from('team_members').delete().eq('team_id', id);

      if (member_ids && member_ids.length > 0) {
        const memberRows = member_ids.map((uid) => ({
          team_id: id,
          user_id: uid,
        }));
        await supabase.from('team_members').insert(memberRows);
      }

      await get().fetchTeams();
      return true;
    } catch (err: any) {
      console.error('updateTeam error:', err);
      set({ isLoading: false, error: err.message });
      return false;
    }
  },

  deleteTeam: async (id) => {
    try {
      set({ isLoading: true, error: null });
      const { error } = await supabase.from('teams').delete().eq('id', id);
      if (error) throw error;
      await get().fetchTeams();
      return true;
    } catch (err: any) {
      console.error('deleteTeam error:', err);
      set({ isLoading: false, error: err.message });
      return false;
    }
  },

  // Helper determining accessible sales user IDs according to Role Scoping:
  // - Admin: null (all users accessible)
  // - Team Leader: array of team member user IDs + leader's own ID
  // - Sales: array containing ONLY their own user ID
  getScopedSalesUserIds: async (currentUser: UserProfile | null) => {
    if (!currentUser) return [];

    if (currentUser.role === 'admin') {
      return null; // Null means unrestricted access to all data
    }

    if (currentUser.role === 'sales') {
      return [currentUser.id]; // Strictly own data only
    }

    if (currentUser.role === 'team_leader') {
      // Find all teams where this user is the leader
      const { data: teamRows, error: teamErr } = await supabase
        .from('teams')
        .select('id')
        .eq('leader_id', currentUser.id);

      if (teamErr || !teamRows || teamRows.length === 0) {
        // Fallback: If not assigned as leader yet, can see self
        return [currentUser.id];
      }

      const teamIds = teamRows.map((t) => t.id);

      const { data: memRows } = await supabase
        .from('team_members')
        .select('user_id')
        .in('team_id', teamIds);

      const memberIds = (memRows || []).map((m: any) => m.user_id);
      // Include the leader themselves
      return Array.from(new Set([currentUser.id, ...memberIds]));
    }

    return [currentUser.id];
  },
}));

