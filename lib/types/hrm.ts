export type AccrualCadence = 'monthly' | 'quarterly' | 'annual_upfront' | 'none';
export type LeaveCategory = 'leave' | 'wfh' | 'unpaid';

export interface HrmWorkPolicy {
  id: string;
  organization_id: string;
  name: string;
  work_days: number[]; // 1=Mon .. 7=Sun (ISO weekday)
  standard_day_hours: number;
  break_hours: number;
  net_work_hours: number;
  permitted_variation_hours: number;
  shortfall_half_day_min_hours: number;
  shortfall_half_day_max_hours: number;
  shortfall_full_day_min_hours: number;
  advance_notice_days: number;
  joining_cutoff_day: number;
  policy_year_start_month: number;
  count_sandwich_days?: boolean;
  is_active: boolean;
}

export interface HrmLeaveType {
  id: string;
  organization_id: string;
  code: string;
  name: string;
  annual_quota: number;
  monthly_accrual: number;
  max_carry_forward: number;
  allow_half_day: boolean;
  allow_advance_credit: boolean;
  is_paid: boolean;
  is_active: boolean;
  accrual_cadence?: AccrualCadence;
  is_unlimited?: boolean;
  category?: LeaveCategory;
  work_policy_id?: string | null;
}

export interface HrmLeaveBalance {
  id: string;
  organization_id: string;
  organization_member_id: string;
  leave_type_id: string;
  year: number;
  allocated_days: number;
  carried_forward_days: number;
  used_days: number;
  advance_borrowed_days: number;
  leave_type?: HrmLeaveType;
}

export type LeaveRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface HrmLeaveRequest {
  id: string;
  organization_id: string;
  organization_member_id: string;
  leave_type_id: string;
  start_date: string;
  end_date: string;
  total_days: number;
  is_half_day: boolean;
  half_day_session?: 'first_half' | 'second_half' | null;
  is_emergency: boolean;
  is_advance_credit: boolean;
  reason?: string | null;
  status: LeaveRequestStatus;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  review_note?: string | null;
  created_at: string;
  leave_type?: HrmLeaveType;
}
