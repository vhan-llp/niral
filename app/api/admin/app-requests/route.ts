import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { createAdminClient } from '../../../../lib/supabase/admin';
import { isDeveloperAccount, isSuperAdmin, isTestOrg } from '../../../../lib/permissions';

function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'org'
  );
}

async function enableAppsForOrg(
  admin: ReturnType<typeof createAdminClient>,
  organizationId: string,
  appSlugs: string[]
) {
  const { data: apps } = await admin
    .from('apps')
    .select('id, slug')
    .in('slug', appSlugs);

  if (!apps || apps.length === 0) return;

  const { data: members } = await admin
    .from('organization_members')
    .select('id')
    .eq('organization_id', organizationId)
    .eq('status', 'approved');

  for (const app of apps) {
    const { data: orgApp } = await admin
      .from('organization_apps')
      .upsert(
        {
          organization_id: organizationId,
          app_id: app.id,
          enabled: true,
          enabled_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'organization_id,app_id' }
      )
      .select('id')
      .single();

    if (orgApp && members && members.length > 0) {
      await admin.from('member_app_access').upsert(
        members.map((m: { id: string }) => ({
          organization_member_id: m.id,
          organization_app_id: orgApp.id,
          enabled: true,
        })),
        { onConflict: 'organization_member_id,organization_app_id' }
      );
    }
  }
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const admin = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase;
    const superAdmin = isSuperAdmin(user);

    if (!superAdmin) {
      const { data: ownRequests } = await admin
        .from('organization_app_requests')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      return NextResponse.json({
        isSuperAdmin: false,
        requests: ownRequests ?? [],
        organizations: [],
        creationInvites: [],
      });
    }

    const [{ data: requests }, { data: orgs }, { data: orgApps }, { data: creationInvites }] =
      await Promise.all([
        admin
          .from('organization_app_requests')
          .select('*')
          .order('created_at', { ascending: false }),
        admin
          .from('organizations')
          .select('id, name, slug, is_disabled, created_at')
          .order('created_at', { ascending: false }),
        admin
          .from('organization_apps')
          .select('organization_id, enabled, apps(slug, name)'),
        admin
          .from('organization_creation_invites')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);

    const appMap = new Map<string, string[]>();
    (orgApps ?? []).forEach((oa: any) => {
      if (!oa.enabled || !oa.apps?.slug) return;
      const list = appMap.get(oa.organization_id) ?? [];
      list.push(oa.apps.slug);
      appMap.set(oa.organization_id, list);
    });

    const enrichedOrgs = (orgs ?? [])
      .filter((o: any) => isDeveloperAccount(user) || !isTestOrg(o))
      .map((o: any) => ({
        ...o,
        enabledApps: appMap.get(o.id) ?? [],
      }));

    return NextResponse.json({
      isSuperAdmin: true,
      requests: requests ?? [],
      organizations: enrichedOrgs,
      creationInvites: creationInvites ?? [],
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to load requests' },
      { status: 500 }
    );
  }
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
    const admin = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase;

    // Super Admin creating an organization creation invite
    if (body.action === 'create_invite') {
      if (!isSuperAdmin(user)) {
        return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
      }
      const { email, note = '', allowed_apps = ['crm', 'hrm'] } = body;
      if (!email || !String(email).trim()) {
        return NextResponse.json({ error: 'Invitee email is required' }, { status: 400 });
      }
      const validAllowed = Array.isArray(allowed_apps)
        ? allowed_apps.filter((a: string) => a === 'crm' || a === 'hrm')
        : ['crm', 'hrm'];
      if (validAllowed.length === 0) {
        return NextResponse.json({ error: 'Select at least one app (CRM or HRM)' }, { status: 400 });
      }
      const token = crypto.randomUUID().replace(/-/g, '');
      const { data: invite, error: invErr } = await admin
        .from('organization_creation_invites')
        .insert({
          email: String(email).trim().toLowerCase(),
          token,
          invited_by: user.id,
          note: note ? String(note).trim() : null,
          allowed_apps: validAllowed,
          status: 'pending',
        })
        .select('*')
        .single();

      if (invErr) {
        return NextResponse.json({ error: invErr.message }, { status: 500 });
      }
      return NextResponse.json({ invite });
    }

    // User submitting a request for CRM / HRM / Both
    const {
      organization_name,
      organization_id = null,
      requested_apps = ['crm'],
      note = '',
    } = body;

    if (!organization_name || !Array.isArray(requested_apps) || requested_apps.length === 0) {
      return NextResponse.json(
        { error: 'Organization name and at least one app (CRM or HRM) are required.' },
        { status: 400 }
      );
    }

    const validApps = requested_apps.filter((a: string) => a === 'crm' || a === 'hrm');
    if (validApps.length === 0) {
      return NextResponse.json({ error: 'Invalid app selection.' }, { status: 400 });
    }

    const { data: profile } = await admin
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle();

    const { data: created, error: insertErr } = await admin
      .from('organization_app_requests')
      .insert({
        user_id: user.id,
        requester_email: user.email || '',
        requester_name: profile?.full_name || user.email || 'User',
        organization_name: organization_name.trim(),
        organization_id,
        requested_apps: validApps,
        note: note || null,
        status: 'pending',
      })
      .select('*')
      .single();

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 });
    }

    return NextResponse.json({ request: created });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to submit request' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user || !isSuperAdmin(user)) {
      return NextResponse.json({ error: 'Super Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const admin = process.env.SUPABASE_SERVICE_ROLE_KEY ? createAdminClient() : supabase;

    // Update or revoke/reactivate a creation invite
    if (body.action === 'update_invite') {
      const { inviteId, note, status, allowed_apps } = body;
      if (!inviteId) {
        return NextResponse.json({ error: 'Missing inviteId' }, { status: 400 });
      }
      const updates: Record<string, any> = { updated_at: new Date().toISOString() };
      if (typeof note === 'string') updates.note = note.trim() || null;
      if (status && ['pending', 'revoked', 'expired'].includes(status)) {
        updates.status = status;
      }
      if (Array.isArray(allowed_apps)) {
        const validAllowed = allowed_apps.filter((a: string) => a === 'crm' || a === 'hrm');
        if (validAllowed.length > 0) updates.allowed_apps = validAllowed;
      }
      const { error: updErr } = await admin
        .from('organization_creation_invites')
        .update(updates)
        .eq('id', inviteId);
      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    // Delete a creation invite
    if (body.action === 'delete_invite') {
      const { inviteId } = body;
      if (!inviteId) {
        return NextResponse.json({ error: 'Missing inviteId' }, { status: 400 });
      }
      const { error: delErr } = await admin
        .from('organization_creation_invites')
        .delete()
        .eq('id', inviteId);
      if (delErr) {
        return NextResponse.json({ error: delErr.message }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    // Soft-disable or re-enable an organization without deleting it
    if (body.action === 'toggle_org_disabled') {
      const { organizationId, is_disabled } = body;
      if (!organizationId || typeof is_disabled !== 'boolean') {
        return NextResponse.json({ error: 'Missing organizationId or is_disabled' }, { status: 400 });
      }
      const { error: updErr } = await admin
        .from('organizations')
        .update({ is_disabled })
        .eq('id', organizationId);
      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    // Permanently delete an organization (cascades to members, apps, and workspace records)
    if (body.action === 'delete_org') {
      const { organizationId } = body;
      if (!organizationId) {
        return NextResponse.json({ error: 'Missing organizationId' }, { status: 400 });
      }
      const { error: rpcErr } = await admin.rpc('delete_organization_by_super_admin', {
        p_org_id: organizationId,
      });
      if (rpcErr) {
        return NextResponse.json({ error: rpcErr.message }, { status: 500 });
      }
      return NextResponse.json({ success: true });
    }

    // Direct toggle of an app for an existing organization
    if (body.action === 'toggle_org_app') {
      const { organizationId, appSlug, enabled } = body;
      if (!organizationId || !appSlug) {
        return NextResponse.json({ error: 'Missing organizationId or appSlug' }, { status: 400 });
      }
      if (enabled) {
        await enableAppsForOrg(admin, organizationId, [appSlug]);
      } else {
        const { data: appRow } = await admin
          .from('apps')
          .select('id')
          .eq('slug', appSlug)
          .single();
        if (appRow) {
          await admin
            .from('organization_apps')
            .update({ enabled: false, updated_at: new Date().toISOString() })
            .eq('organization_id', organizationId)
            .eq('app_id', appRow.id);
        }
      }
      return NextResponse.json({ success: true });
    }

    // Approve or reject a user's org/app access request
    const { requestId, status, reviewNote, approved_apps } = body;
    if (!requestId || !['approved', 'rejected'].includes(status)) {
      return NextResponse.json({ error: 'Invalid requestId or status' }, { status: 400 });
    }

    const { data: reqRow, error: fetchErr } = await admin
      .from('organization_app_requests')
      .select('*')
      .eq('id', requestId)
      .maybeSingle();

    if (fetchErr || !reqRow) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    }

    if (reqRow.status !== 'pending') {
      return NextResponse.json({ error: 'Request already reviewed' }, { status: 400 });
    }

    let targetOrgId = reqRow.organization_id as string | null;
    const appsToGrant: string[] =
      Array.isArray(approved_apps) && approved_apps.length > 0
        ? approved_apps.filter((a: string) => a === 'crm' || a === 'hrm')
        : reqRow.requested_apps || ['crm'];

    if (status === 'approved') {
      if (!targetOrgId) {
        const uniqueSlug = `${slugify(reqRow.organization_name)}-${Date.now().toString().slice(-4)}`;
        const { data: newOrg, error: orgErr } = await admin
          .from('organizations')
          .insert({
            name: reqRow.organization_name,
            slug: uniqueSlug,
            created_by: user.id,
          })
          .select('id')
          .single();

        if (orgErr || !newOrg) {
          return NextResponse.json(
            { error: orgErr?.message || 'Failed to create organization' },
            { status: 500 }
          );
        }
        targetOrgId = newOrg.id;

        await admin.from('organization_members').upsert(
          {
            organization_id: targetOrgId,
            user_id: reqRow.user_id,
            role: 'Owner',
            status: 'approved',
          },
          { onConflict: 'organization_id,user_id' }
        );
      }

      if (targetOrgId) {
        await enableAppsForOrg(admin, targetOrgId, appsToGrant);
        // If CRM wasn't granted, ensure it's disabled (in case trigger enabled it)
        if (!appsToGrant.includes('crm')) {
          const { data: crmApp } = await admin.from('apps').select('id').eq('slug', 'crm').single();
          if (crmApp) {
            await admin
              .from('organization_apps')
              .update({ enabled: false })
              .eq('organization_id', targetOrgId)
              .eq('app_id', crmApp.id);
          }
        }
      }
    }

    await admin
      .from('organization_app_requests')
      .update({
        status,
        requested_apps: status === 'approved' ? appsToGrant : reqRow.requested_apps,
        organization_id: targetOrgId,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        review_note: reviewNote || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', requestId);

    return NextResponse.json({ success: true, organizationId: targetOrgId });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to review request' },
      { status: 500 }
    );
  }
}
