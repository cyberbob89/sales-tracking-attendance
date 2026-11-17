import { supabase } from './supabase';
import { BenefitType, ReimbursementClaim } from '../types';
import { resolveHierarchyApprover, createNotification } from './approval';

/**
 * Fetch all active benefit types eligible for the user's role
 */
export async function fetchEligibleBenefitTypes(userRole: string): Promise<BenefitType[]> {
  try {
    const { data, error } = await supabase
      .from('benefit_types')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (error) {
      console.warn('fetchEligibleBenefitTypes error:', error);
      return [];
    }

    const all = (data || []) as BenefitType[];
    return all.filter((b) => b.allowed_roles.includes(userRole));
  } catch (err) {
    console.warn('fetchEligibleBenefitTypes exception:', err);
    return [];
  }
}

/**
 * Fetch claims submitted by a specific user
 */
export async function fetchUserReimbursements(userId: string): Promise<ReimbursementClaim[]> {
  try {
    const { data, error } = await supabase
      .from('reimbursements')
      .select(`
        *,
        benefit_type:benefit_types!reimbursements_benefit_type_id_fkey(name, code, max_amount),
        approver:profiles!reimbursements_approved_by_fkey(full_name),
        designated_approver:profiles!reimbursements_designated_approver_id_fkey(full_name)
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return (data || []).map((c: any) => ({
      id: c.id,
      user_id: c.user_id,
      benefit_type_id: c.benefit_type_id,
      benefit_type_name: c.benefit_type?.name || 'Benefit',
      benefit_type_code: c.benefit_type?.code || '',
      claim_date: c.claim_date,
      amount: Number(c.amount) || 0,
      description: c.description,
      receipt_url: c.receipt_url,
      status: c.status,
      designated_approver_id: c.designated_approver_id,
      designated_approver_name: c.designated_approver?.full_name,
      approved_by_name: c.approver?.full_name,
      approved_at: c.approved_at,
      rejection_reason: c.rejection_reason,
      created_at: c.created_at,
    }));
  } catch (err) {
    console.warn('fetchUserReimbursements exception:', err);
    return [];
  }
}

/**
 * Fetch inbox reimbursement claims for approvers (Team Leader / Admin)
 */
export async function fetchInboxReimbursements(
  approverId: string,
  teamMemberIds: string[],
  isAdmin: boolean
): Promise<ReimbursementClaim[]> {
  try {
    let query = supabase
      .from('reimbursements')
      .select(`
        *,
        user:profiles!reimbursements_user_id_fkey(full_name, email, role),
        benefit_type:benefit_types!reimbursements_benefit_type_id_fkey(name, code, max_amount),
        approver:profiles!reimbursements_approved_by_fkey(full_name),
        designated_approver:profiles!reimbursements_designated_approver_id_fkey(full_name)
      `)
      .order('created_at', { ascending: false });

    if (!isAdmin) {
      if (teamMemberIds.length > 0) {
        query = query.or(`designated_approver_id.eq.${approverId},user_id.in.(${teamMemberIds.join(',')})`);
      } else {
        query = query.eq('designated_approver_id', approverId);
      }
    }

    const { data, error } = await query;
    if (error) throw error;

    return (data || [])
      .filter((c: any) => c.user_id !== approverId) // exclude own
      .map((c: any) => ({
        id: c.id,
        user_id: c.user_id,
        user_name: c.user?.full_name || 'Karyawan',
        user_email: c.user?.email || '',
        user_role: c.user?.role || 'sales',
        benefit_type_id: c.benefit_type_id,
        benefit_type_name: c.benefit_type?.name || 'Benefit',
        benefit_type_code: c.benefit_type?.code || '',
        claim_date: c.claim_date,
        amount: Number(c.amount) || 0,
        description: c.description,
        receipt_url: c.receipt_url,
        status: c.status,
        designated_approver_id: c.designated_approver_id,
        designated_approver_name: c.designated_approver?.full_name,
        approved_by_name: c.approver?.full_name,
        approved_at: c.approved_at,
        rejection_reason: c.rejection_reason,
        created_at: c.created_at,
      }));
  } catch (err) {
    console.warn('fetchInboxReimbursements exception:', err);
    return [];
  }
}

/**
 * Submit reimbursement claim with hierarchy routing and notifications
 */
export async function submitReimbursementClaim(params: {
  userId: string;
  userRole: string;
  userName: string;
  benefitTypeId: string;
  benefitName: string;
  claimDate: string;
  amount: number;
  description: string;
  receiptUrl?: string | null;
}): Promise<{ success: boolean; message: string }> {
  try {
    // 1. Resolve hierarchy approver
    const approver = await resolveHierarchyApprover(params.userId, params.userRole);

    // 2. Insert claim
    const { data: newRec, error } = await supabase
      .from('reimbursements')
      .insert({
        user_id: params.userId,
        benefit_type_id: params.benefitTypeId,
        claim_date: params.claimDate,
        amount: params.amount,
        description: params.description,
        receipt_url: params.receiptUrl || null,
        status: 'pending',
        designated_approver_id: approver.approverId || null,
      })
      .select()
      .single();

    if (error) throw error;

    // 3. Send Notification to Approver
    if (approver.approverId) {
      await createNotification({
        userId: approver.approverId,
        title: 'Pengajuan Reimbursement Baru 💳',
        message: `${params.userName} (${params.userRole.toUpperCase()}) mengajukan klaim ${params.benefitName} sebesar Rp ${params.amount.toLocaleString('id-ID')}. Menunggu persetujuan Anda.`,
        type: 'reimbursement_request',
        referenceId: newRec?.id,
      });
    }

    return {
      success: true,
      message: `Klaim reimbursement berhasil diajukan dan diteruskan ke ${approver.approverName} (${approver.approverRole.toUpperCase()}).`,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'Gagal mengajukan reimbursement',
    };
  }
}

/**
 * Approve reimbursement claim
 */
export async function approveReimbursement(params: {
  claimId: string;
  requesterId: string;
  approverId: string;
  approverName: string;
  benefitName: string;
  amount: number;
}): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('reimbursements')
      .update({
        status: 'approved',
        approved_by: params.approverId,
        approved_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.claimId);

    if (error) throw error;

    // Send notification to employee
    await createNotification({
      userId: params.requesterId,
      title: 'Reimbursement Disetujui ✅',
      message: `Klaim reimbursement Anda sebesar Rp ${params.amount.toLocaleString('id-ID')} (${params.benefitName}) telah disetujui oleh ${params.approverName}.`,
      type: 'reimbursement_approved',
      referenceId: params.claimId,
    });

    return true;
  } catch (err) {
    console.warn('approveReimbursement error:', err);
    return false;
  }
}

/**
 * Reject reimbursement claim with reason
 */
export async function rejectReimbursement(params: {
  claimId: string;
  requesterId: string;
  approverId: string;
  approverName: string;
  amount: number;
  reason: string;
}): Promise<boolean> {
  try {
    const { error } = await supabase
      .from('reimbursements')
      .update({
        status: 'rejected',
        approved_by: params.approverId,
        approved_at: new Date().toISOString(),
        rejection_reason: params.reason,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.claimId);

    if (error) throw error;

    // Send notification to employee
    await createNotification({
      userId: params.requesterId,
      title: 'Reimbursement Ditolak ❌',
      message: `Pengajuan reimbursement Anda sebesar Rp ${params.amount.toLocaleString('id-ID')} ditolak oleh ${params.approverName}. Catatan: ${params.reason}`,
      type: 'reimbursement_rejected',
      referenceId: params.claimId,
    });

    return true;
  } catch (err) {
    console.warn('rejectReimbursement error:', err);
    return false;
  }
}

/**
 * Delete / cancel reimbursement claim
 */
export async function deleteReimbursement(claimId: string): Promise<boolean> {
  try {
    const { error } = await supabase.from('reimbursements').delete().eq('id', claimId);
    return !error;
  } catch {
    return false;
  }
}
