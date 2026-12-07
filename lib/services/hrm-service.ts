import { createClient } from '../supabase/client';
import {
  HrmLeaveBalance,
  HrmLeaveRequest,
  HrmLeaveType,
  HrmWorkPolicy,
  LeaveRequestStatus,
} from '../types/hrm';

export const HRMService = {
  async bootstrapOrganization(organizationId: string): Promise<void> {
    const supabase = createClient();
    await supabase.rpc('bootstrap_hrm_for_org', { p_org_id: organizationId });
  },

  async getCurrentMemberId(organizationId: string, userId: string): Promise<string | null> {
    const supabase = createClient();
    const { data } = await supabase
      .from('organization_members')
      .select('id')
      .eq('organization_id', organizationId)
      .eq('user_id', userId)
      .maybeSingle();
    return data?.id ?? null;
  },

  async getWorkPolicy(organizationId: string, memberId?: string | null): Promise<HrmWorkPolicy | null> {
    const supabase = createClient();
    if (memberId) {
      const { data: emp } = await supabase
        .from('hrm_employee_profiles')
        .select('work_policy_id')
        .eq('organization_member_id', memberId)
        .maybeSingle();

      if (emp?.work_policy_id) {
        const { data: assigned } = await supabase
          .from('hrm_work_policies')
          .select('*')
          .eq('id', emp.work_policy_id)
          .maybeSingle();
        if (assigned) return assigned as HrmWorkPolicy;
      }
    }

    const { data } = await supabase
      .from('hrm_work_policies')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('is_active', true)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    return (data as HrmWorkPolicy) ?? null;
  },

  async getLeaveTypes(organizationId: string): Promise<HrmLeaveType[]> {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('hrm_leave_types')
      .select('*')
      .eq('organization_id', organizationId)
      .eq('is_active', true)
      .order('code');
    if (error) throw error;
    return data ?? [];
  },

  async getMemberBalances(
    organizationId: string,
    memberId: string,
    year: number
  ): Promise<HrmLeaveBalance[]> {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('hrm_leave_balances')
      .select('*, leave_type:hrm_leave_types(*)')
      .eq('organization_id', organizationId)
      .eq('organization_member_id', memberId)
      .eq('year', year);
    if (error) throw error;
    return (data as HrmLeaveBalance[]) ?? [];
  },

  async getLeaveRequests(
    organizationId: string,
    memberId?: string
  ): Promise<
    (HrmLeaveRequest & {
      member_name?: string;
      member_email?: string;
      reporting_manager_id?: string | null;
      reporting_manager_name?: string;
    })[]
  > {
    const supabase = createClient();
    let query = supabase
      .from('hrm_leave_requests')
      .select('*, leave_type:hrm_leave_types(*)')
      .eq('organization_id', organizationId)
      .order('created_at', { ascending: false });

    if (memberId) {
      query = query.eq('organization_member_id', memberId);
    }

    const { data, error } = await query;
    if (error) throw error;

    const rows = (data as HrmLeaveRequest[]) ?? [];
    if (rows.length === 0) return rows;

    const [{ data: members }, { data: empProfiles }] = await Promise.all([
      supabase
        .from('organization_members')
        .select('id, user_id')
        .eq('organization_id', organizationId),
      supabase
        .from('hrm_employee_profiles')
        .select('organization_member_id, reporting_manager_id')
        .eq('organization_id', organizationId),
    ]);

    const userIds = Array.from(new Set((members ?? []).map((m: any) => m.user_id).filter(Boolean)));
    const { data: profiles } = userIds.length
      ? await supabase.from('profiles').select('id, full_name, email').in('id', userIds)
      : { data: [] };

    const profMap = new Map<string, any>();
    (profiles ?? []).forEach((p: any) => profMap.set(p.id, p));

    const memberProfMap = new Map<string, any>();
    (members ?? []).forEach((m: any) => memberProfMap.set(m.id, profMap.get(m.user_id)));

    const managerByMemberMap = new Map<string, string | null>();
    (empProfiles ?? []).forEach((ep: any) =>
      managerByMemberMap.set(ep.organization_member_id, ep.reporting_manager_id ?? null)
    );

    return rows.map((row) => {
      const p = memberProfMap.get(row.organization_member_id);
      const mgrId = managerByMemberMap.get(row.organization_member_id) ?? null;
      const mgrProf = mgrId ? memberProfMap.get(mgrId) : null;
      return {
        ...row,
        member_name: p?.full_name ?? undefined,
        member_email: p?.email ?? undefined,
        reporting_manager_id: mgrId,
        reporting_manager_name: mgrProf?.full_name || mgrProf?.email || undefined,
      };
    });
  },

  async submitLeaveRequest(payload: {
    organization_id: string;
    leave_type_id: string;
    start_date: string;
    end_date: string;
    total_days: number;
    is_half_day: boolean;
    half_day_session?: 'first_half' | 'second_half' | null;
    is_emergency: boolean;
    is_advance_credit: boolean;
    reason?: string;
  }): Promise<HrmLeaveRequest> {
    const res = await fetch('/api/hrm/leaves', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to submit leave request');
    return json.request as HrmLeaveRequest;
  },

  async reviewLeaveRequest(
    requestId: string,
    status: Extract<LeaveRequestStatus, 'approved' | 'rejected' | 'cancelled'>,
    reviewNote?: string
  ): Promise<void> {
    const res = await fetch('/api/hrm/leaves', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId, status, reviewNote }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Failed to update leave request');
  },
};
