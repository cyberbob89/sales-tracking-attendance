import { supabase } from '../../../lib/supabase';

export interface ApproverResolution {
  approverId: string | null;
  approverName: string;
  approverRole: 'admin' | 'team_leader';
  teamName: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'leave_request' | 'leave_approved' | 'leave_rejected' | 'reimbursement_request' | 'reimbursement_approved' | 'reimbursement_rejected' | 'general' | 'system';
  reference_id: string | null;
  is_read: boolean;
  created_at: string;
}

/**
 * Resolves the designated approver following "Manajemen Tim Sales & Kepemimpinan":
 * 1. Sales -> 1 level up to their respective Team Leader (via team_members & teams.leader_id)
 * 2. Team Leader -> 1 level up to Administrator (Super Admin)
 * 3. Fallback -> Administrator
 */
export async function resolveHierarchyApprover(
  userId: string,
  userRole: string
): Promise<ApproverResolution> {
  try {
    if (userRole === 'sales') {
      const { data: memberData } = await supabase
        .from('team_members')
        .select(`
          team_id,
          teams:team_id (
            id,
            name,
            leader_id,
            leader:leader_id (
              id,
              full_name,
              role
            )
          )
        `)
        .eq('user_id', userId)
        .maybeSingle();

      const team = (memberData as any)?.teams;
      if (team && team.leader_id && team.leader?.full_name) {
        return {
          approverId: team.leader_id,
          approverName: team.leader.full_name,
          approverRole: 'team_leader',
          teamName: team.name || 'Tim Sales Lapangan',
        };
      }
    }

    const { data: adminList } = await supabase
      .from('profiles')
      .select('id, full_name, role')
      .eq('role', 'admin')
      .order('created_at', { ascending: true })
      .limit(1);

    const firstAdmin = adminList && adminList.length > 0 ? adminList[0] : null;

    if (firstAdmin) {
      return {
        approverId: firstAdmin.id,
        approverName: firstAdmin.full_name,
        approverRole: 'admin',
        teamName: userRole === 'team_leader' ? 'Manajemen Kepemimpinan' : 'Kantor Pusat',
      };
    }

    return {
      approverId: null,
      approverName: 'Administrator',
      approverRole: 'admin',
      teamName: 'Pusat',
    };
  } catch (err) {
    console.warn('Error resolving hierarchy approver:', err);
    return {
      approverId: null,
      approverName: 'Administrator',
      approverRole: 'admin',
      teamName: 'Pusat',
    };
  }
}

/**
 * Creates an in-app notification in Supabase
 */
export async function createNotification(params: {
  userId: string;
  title: string;
  message: string;
  type?: 'leave_request' | 'leave_approved' | 'leave_rejected' | 'reimbursement_request' | 'reimbursement_approved' | 'reimbursement_rejected' | 'general' | 'system';
  referenceId?: string;
}): Promise<boolean> {
  try {
    const { error } = await supabase.from('notifications').insert([
      {
        user_id: params.userId,
        title: params.title,
        message: params.message,
        type: params.type || 'leave_request',
        reference_id: params.referenceId || null,
        is_read: false,
      },
    ]);
    if (error) {
      console.warn('createNotification error:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('createNotification exception:', err);
    return false;
  }
}

/**
 * Fetches notifications for a specific user
 */
export async function fetchUserNotifications(userId: string): Promise<NotificationItem[]> {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error) throw error;
    return (data || []) as NotificationItem[];
  } catch (err) {
    console.warn('fetchUserNotifications error:', err);
    return [];
  }
}

/**
 * Marks single notification as read
 */
export async function markNotificationAsRead(id: string): Promise<void> {
  try {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  } catch (err) {
    console.warn('markNotificationAsRead error:', err);
  }
}

/**
 * Marks all notifications for a user as read
 */
export async function markAllNotificationsAsRead(userId: string): Promise<void> {
  try {
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId);
  } catch (err) {
    console.warn('markAllNotificationsAsRead error:', err);
  }
}

