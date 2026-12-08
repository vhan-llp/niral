import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient } from '../../../../lib/supabase/admin';

function isOrgAdminRole(role?: string | null) {
  const r = (role ?? '').toLowerCase();
  return r === 'owner' || r === 'admin' || r === 'hr' || r === 'manager' || r === 'org_admin' || r === 'super_admin';
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      organization_id,
      leave_type_id,
      start_date,
      end_date,
      total_days,
      is_half_day = false,
      half_day_session = null,
      is_emergency = false,
      is_advance_credit = false,
      reason = '',
    } = body;

    if (!organization_id || !leave_type_id || !start_date || !end_date || !total_days) {
      return NextResponse.json({ error: 'Missing required leave fields.' }, { status: 400 });
    }

    if (new Date(end_date) < new Date(start_date)) {
      return NextResponse.json({ error: 'End date cannot be before start date.' }, { status: 400 });
    }

    const admin = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase;

    // Verify membership
    const { data: member } = await admin
      .from('organization_members')
      .select('id, status')
      .eq('organization_id', organization_id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!member || member.status !== 'approved') {
      return NextResponse.json({ error: 'Not an approved member of this organization.' }, { status: 403 });
    }

    // Verify organization has HRM enabled
    const { data: hrmApp } = await admin
      .from('organization_apps')
      .select('enabled, apps!inner(slug)')
      .eq('organization_id', organization_id)
      .eq('enabled', true)
      .eq('apps.slug', 'hrm')
      .maybeSingle();

    if (!hrmApp) {
      return NextResponse.json(
        { error: 'HRM is not enabled for this organization.' },
        { status: 403 }
      );
    }

    // Fetch employee's assigned policy (or org default active policy) & leave type
    const [{ data: empProfile }, { data: defaultPolicy }, { data: leaveType }] = await Promise.all([
      admin
        .from('hrm_employee_profiles')
        .select('work_policy_id, reporting_manager_id')
        .eq('organization_member_id', member.id)
        .maybeSingle(),
      admin
        .from('hrm_work_policies')
        .select('advance_notice_days, work_days, count_sandwich_days')
        .eq('organization_id', organization_id)
        .eq('is_active', true)
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle(),
      admin
        .from('hrm_leave_types')
        .select('*')
        .eq('id', leave_type_id)
        .eq('organization_id', organization_id)
        .maybeSingle(),
    ]);

    let policy = defaultPolicy as {
      advance_notice_days?: number;
      work_days?: number[];
      count_sandwich_days?: boolean;
    } | null;

    if (empProfile?.work_policy_id) {
      const { data: assignedPolicy } = await admin
        .from('hrm_work_policies')
        .select('advance_notice_days, work_days, count_sandwich_days')
        .eq('id', empProfile.work_policy_id)
        .maybeSingle();
      if (assignedPolicy) policy = assignedPolicy as typeof policy;
    }

    if (!leaveType || !leaveType.is_active) {
      return NextResponse.json({ error: 'Invalid or inactive leave type.' }, { status: 400 });
    }

    // Fetch holidays and validate working days using policy.work_days (even for half-day)
    const effectiveEndDate = is_half_day ? start_date : end_date;
    const { data: holidayRows } = await admin
      .from('hrm_holidays')
      .select('holiday_date')
      .eq('organization_id', organization_id)
      .gte('holiday_date', start_date)
      .lte('holiday_date', effectiveEndDate);

    const holidaySet = new Set(
      (holidayRows ?? []).map((h: { holiday_date: string }) => h.holiday_date)
    );
    const workDaysSet = new Set<number>(
      Array.isArray(policy?.work_days) && policy.work_days.length > 0
        ? policy.work_days
        : [1, 2, 3, 4, 5]
    );
    const countSandwich = Boolean(policy?.count_sandwich_days);

    let computedDays = Number(total_days);
    if (is_half_day) {
      const target = new Date(start_date + 'T00:00:00');
      const jsDay = target.getDay();
      const isoDay = jsDay === 0 ? 7 : jsDay;
      if (!workDaysSet.has(isoDay) || holidaySet.has(start_date)) {
        return NextResponse.json(
          { error: 'Selected date falls on a non-working day or public holiday.' },
          { status: 400 }
        );
      }
      computedDays = 0.5;
    } else {
      const cur = new Date(start_date + 'T00:00:00');
      const end = new Date(effectiveEndDate + 'T00:00:00');
      let workingDays = 0;
      let actualWorkingDays = 0;
      while (cur <= end) {
        const jsDay = cur.getDay(); // 0=Sun..6=Sat
        const isoDay = jsDay === 0 ? 7 : jsDay; // 1=Mon..7=Sun
        const yyyy = cur.getFullYear();
        const mm = String(cur.getMonth() + 1).padStart(2, '0');
        const dd = String(cur.getDate()).padStart(2, '0');
        const iso = `${yyyy}-${mm}-${dd}`;
        const isActualWorkday = workDaysSet.has(isoDay) && !holidaySet.has(iso);
        if (isActualWorkday) actualWorkingDays += 1;
        if (countSandwich || isActualWorkday) {
          workingDays += 1;
        }
        cur.setDate(cur.getDate() + 1);
      }
      if (actualWorkingDays <= 0 || workingDays <= 0) {
        return NextResponse.json(
          { error: 'Selected date range contains only non-working days or public holidays.' },
          { status: 400 }
        );
      }
      computedDays = workingDays;
    }

    // Prevent overlapping duplicate leave/WFH requests for the same member
    const { data: overlapping } = await admin
      .from('hrm_leave_requests')
      .select('id, start_date, end_date, status')
      .eq('organization_id', organization_id)
      .eq('organization_member_id', member.id)
      .in('status', ['pending', 'approved'])
      .lte('start_date', effectiveEndDate)
      .gte('end_date', start_date)
      .limit(1);

    if (overlapping && overlapping.length > 0) {
      return NextResponse.json(
        { error: 'You already have an approved or pending request overlapping these dates.' },
        { status: 409 }
      );
    }

    if (is_half_day && !leaveType.allow_half_day) {
      return NextResponse.json(
        { error: `${leaveType.name} does not allow half-day applications.` },
        { status: 400 }
      );
    }

    // Enforce advance notice policy (e.g. 1 day in advance unless emergency)
    const noticeDays = policy?.advance_notice_days ?? 1;
    if (!is_emergency && noticeDays > 0) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const minDate = new Date(today);
      minDate.setDate(minDate.getDate() + noticeDays);
      const reqStart = new Date(start_date + 'T00:00:00');
      if (reqStart < minDate) {
        return NextResponse.json(
          {
            error: `Policy requires applying at least ${noticeDays} day(s) in advance. Check "Emergency" if this is urgent.`,
          },
          { status: 400 }
        );
      }
    }

    // Check balance if paid/quota-limited leave (skip for LOP, unpaid, or unlimited)
    const year = Number(start_date.slice(0, 4));
    const isUnlimited = Boolean(leaveType.is_unlimited);
    const isUnpaid = leaveType.category === 'unpaid' || leaveType.code === 'LOP';
    if (!isUnlimited && !isUnpaid && Number(leaveType.annual_quota) > 0) {
      const { data: balance } = await admin
        .from('hrm_leave_balances')
        .select('*')
        .eq('organization_member_id', member.id)
        .eq('leave_type_id', leave_type_id)
        .eq('year', year)
        .maybeSingle();

      const allocated = Number(balance?.allocated_days ?? 0);
      const carried = Number(balance?.carried_forward_days ?? 0);
      const used = Number(balance?.used_days ?? 0);
      const available = allocated + carried - used;

      if (Number(computedDays) > available) {
        if (is_advance_credit && leaveType.allow_advance_credit) {
          const maxYearRemaining = Number(leaveType.annual_quota) + carried - used;
          if (Number(computedDays) > maxYearRemaining) {
            return NextResponse.json(
              {
                error: `Exceeds maximum annual entitlement (${maxYearRemaining} day(s) remaining for ${year}).`,
              },
              { status: 400 }
            );
          }
        } else {
          return NextResponse.json(
            {
              error: `Insufficient ${leaveType.code} balance (Available: ${available} day(s), Requested: ${computedDays} day(s)).`,
            },
            { status: 400 }
          );
        }
      }
    }

    const { data: created, error: insertErr } = await admin
      .from('hrm_leave_requests')
      .insert({
        organization_id,
        organization_member_id: member.id,
        leave_type_id,
        start_date,
        end_date,
        total_days: computedDays,
        is_half_day,
        half_day_session: is_half_day ? half_day_session : null,
        is_emergency,
        is_advance_credit,
        reason: reason || null,
        status: 'pending',
      })
      .select('*, leave_type:hrm_leave_types(*)')
      .single();

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }

    // Notify the reporting manager (or org owners/admins if no reporting manager is assigned)
    try {
      const { data: requesterProfile } = await admin
        .from('profiles')
        .select('full_name, email')
        .eq('id', user.id)
        .maybeSingle();
      const requesterName = requesterProfile?.full_name || requesterProfile?.email || 'An employee';

      let targetUserIds: string[] = [];
      if (empProfile?.reporting_manager_id) {
        const { data: mgr } = await admin
          .from('organization_members')
          .select('user_id')
          .eq('id', empProfile.reporting_manager_id)
          .eq('status', 'approved')
          .maybeSingle();
        if (mgr?.user_id && mgr.user_id !== user.id) {
          targetUserIds = [mgr.user_id];
        }
      }

      if (targetUserIds.length === 0) {
        const { data: admins } = await admin
          .from('organization_members')
          .select('user_id, role')
          .eq('organization_id', organization_id)
          .eq('status', 'approved');
        targetUserIds = (admins ?? [])
          .filter((a: any) => ['owner', 'admin'].includes((a.role ?? '').toLowerCase()) && a.user_id !== user.id)
          .map((a: any) => a.user_id);
      }

      if (targetUserIds.length > 0) {
        await admin.from('notifications').insert(
          targetUserIds.map((uid) => ({
            organization_id,
            user_id: uid,
            title: `New ${leaveType.name} Request`,
            message: `${requesterName} requested ${computedDays}d (${start_date} to ${end_date})${is_emergency ? ' [Emergency]' : ''}.`,
            type: 'system',
            link: '/hrm/team-requests',
          }))
        );
      }
    } catch {
      // Non-fatal: notification failure should not block leave submission
    }

    return NextResponse.json({ request: created });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to submit leave request' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { requestId, status, reviewNote } = await req.json();
    if (!requestId || !['approved', 'rejected', 'cancelled'].includes(status)) {
      return NextResponse.json({ error: 'Invalid requestId or status.' }, { status: 400 });
    }

    const admin = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase;

    const { data: leaveReq, error: fetchErr } = await admin
      .from('hrm_leave_requests')
      .select('*, leave_type:hrm_leave_types(*)')
      .eq('id', requestId)
      .maybeSingle();

    if (fetchErr || !leaveReq) {
      return NextResponse.json({ error: 'Leave request not found.' }, { status: 404 });
    }

    const { data: actor } = await admin
      .from('organization_members')
      .select('id, role, status')
      .eq('organization_id', leaveReq.organization_id)
      .eq('user_id', user.id)
      .maybeSingle();

    if (!actor || actor.status !== 'approved') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const isRequester = actor.id === leaveReq.organization_member_id;
    let isReportingManager = false;
    if (!isOrgAdminRole(actor.role)) {
      const { data: empProfile } = await admin
        .from('hrm_employee_profiles')
        .select('reporting_manager_id')
        .eq('organization_member_id', leaveReq.organization_member_id)
        .maybeSingle();
      isReportingManager = empProfile?.reporting_manager_id === actor.id;
    }

    const canApprove = isOrgAdminRole(actor.role) || isReportingManager;

    if (status === 'cancelled') {
      if (!isRequester && !canApprove) {
        return NextResponse.json({ error: 'You cannot cancel this request.' }, { status: 403 });
      }
      if (leaveReq.status === 'rejected' || leaveReq.status === 'cancelled') {
        return NextResponse.json({ error: 'Request is already closed.' }, { status: 400 });
      }
    } else {
      if (!canApprove) {
        return NextResponse.json({ error: 'Only admins or reporting managers can review requests.' }, { status: 403 });
      }
      if (isRequester && actor.role.toLowerCase() !== 'owner') {
        return NextResponse.json({ error: 'You cannot approve or reject your own leave request.' }, { status: 403 });
      }
      if (leaveReq.status !== 'pending') {
        return NextResponse.json({ error: 'Only pending requests can be reviewed.' }, { status: 400 });
      }
    }

    const year = Number(String(leaveReq.start_date).slice(0, 4));
    const days = Number(leaveReq.total_days);

    // Update leave request FIRST with an optimistic status lock so concurrent calls cannot double-mutate balances
    let updateQuery = admin
      .from('hrm_leave_requests')
      .update({
        status,
        reviewed_by: status === 'cancelled' ? leaveReq.reviewed_by : actor.id,
        reviewed_at: status === 'cancelled' ? leaveReq.reviewed_at : new Date().toISOString(),
        review_note: reviewNote ?? leaveReq.review_note,
        updated_at: new Date().toISOString(),
      })
      .eq('id', requestId);

    if (status === 'cancelled') {
      updateQuery = updateQuery.in('status', ['pending', 'approved']);
    } else {
      updateQuery = updateQuery.eq('status', 'pending');
    }

    const { data: updatedRow, error: updateErr } = await updateQuery
      .select('id')
      .maybeSingle();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }
    if (!updatedRow) {
      return NextResponse.json(
        { error: 'Unable to update leave request (already reviewed or permission denied).' },
        { status: 409 }
      );
    }

    // Update balance only after the leave request status transition succeeded
    if (status === 'approved' || (status === 'cancelled' && leaveReq.status === 'approved')) {
      const delta = status === 'approved' ? days : -days;
      const { data: bal } = await admin
        .from('hrm_leave_balances')
        .select('*')
        .eq('organization_member_id', leaveReq.organization_member_id)
        .eq('leave_type_id', leaveReq.leave_type_id)
        .eq('year', year)
        .maybeSingle();

      if (bal) {
        const nextUsed = Math.max(0, Number(bal.used_days) + delta);
        const nextAdvance = leaveReq.is_advance_credit
          ? Math.max(0, Number(bal.advance_borrowed_days) + delta)
          : Number(bal.advance_borrowed_days);

        await admin
          .from('hrm_leave_balances')
          .update({
            used_days: nextUsed,
            advance_borrowed_days: nextAdvance,
            updated_at: new Date().toISOString(),
          })
          .eq('id', bal.id);
      } else if (status === 'approved') {
        await admin.from('hrm_leave_balances').insert({
          organization_id: leaveReq.organization_id,
          organization_member_id: leaveReq.organization_member_id,
          leave_type_id: leaveReq.leave_type_id,
          year,
          allocated_days: 0,
          carried_forward_days: 0,
          used_days: days,
          advance_borrowed_days: leaveReq.is_advance_credit ? days : 0,
        });
      }
    }

    // Notify requester when their leave/WFH request is approved or rejected
    if (status === 'approved' || status === 'rejected') {
      try {
        const { data: reqMember } = await admin
          .from('organization_members')
          .select('user_id')
          .eq('id', leaveReq.organization_member_id)
          .maybeSingle();
        if (reqMember?.user_id && reqMember.user_id !== user.id) {
          await admin.from('notifications').insert({
            organization_id: leaveReq.organization_id,
            user_id: reqMember.user_id,
            title: `Leave Request ${status === 'approved' ? 'Approved' : 'Rejected'}`,
            message: `Your ${leaveReq.leave_type?.name || 'Leave'} request (${leaveReq.start_date} to ${leaveReq.end_date}) was ${status}.`,
            type: 'system',
            link: '/hrm',
          });
        }
      } catch {
        // Non-fatal
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update leave request' }, { status: 500 });
  }
}
