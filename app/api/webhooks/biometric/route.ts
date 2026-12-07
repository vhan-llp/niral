import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      device_serial,
      webhook_secret,
      biometric_user_id,
      punch_time,
      punch_type = 'unknown',
    } = body;

    if (!device_serial || !webhook_secret || !biometric_user_id || !punch_time) {
      return NextResponse.json(
        { error: 'Missing required fields: device_serial, webhook_secret, biometric_user_id, punch_time' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }

    const supabase = createClient(supabaseUrl, serviceKey);

    const { data: device, error: deviceErr } = await supabase
      .from('hrm_biometric_devices')
      .select('id, organization_id, webhook_secret, is_active')
      .eq('device_serial', device_serial)
      .maybeSingle();

    if (deviceErr || !device || !device.is_active) {
      return NextResponse.json({ error: 'Device not found or inactive' }, { status: 404 });
    }

    if (device.webhook_secret !== webhook_secret) {
      return NextResponse.json({ error: 'Invalid webhook secret' }, { status: 401 });
    }

    const { data: emp } = await supabase
      .from('hrm_employee_profiles')
      .select('organization_member_id')
      .eq('organization_id', device.organization_id)
      .eq('biometric_user_id', String(biometric_user_id))
      .maybeSingle();

    const parsedDate = new Date(punch_time);
    const workDate = parsedDate.toISOString().slice(0, 10);

    const { error: insertErr } = await supabase.from('hrm_attendance_logs').insert({
      organization_id: device.organization_id,
      device_id: device.id,
      organization_member_id: emp?.organization_member_id ?? null,
      biometric_user_id: String(biometric_user_id),
      punch_time: parsedDate.toISOString(),
      work_date: workDate,
      punch_type: ['in', 'out', 'unknown'].includes(punch_type) ? punch_type : 'unknown',
      raw_payload: body,
    });

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }

    await supabase
      .from('hrm_biometric_devices')
      .update({ last_sync_at: new Date().toISOString() })
      .eq('id', device.id);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Invalid payload' }, { status: 400 });
  }
}
