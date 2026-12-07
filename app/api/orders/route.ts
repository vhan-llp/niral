import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '../../../lib/supabase/server';
import { createAdminClient } from '../../../lib/supabase/admin';
import { isBharatPlay, isSuperAdmin } from '../../../lib/permissions';

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

export async function OPTIONS() {
  return NextResponse.json({}, { headers: corsHeaders() });
}

/**
 * GET /api/orders?orgId=<orgId>
 * Strictly multi-tenant & secure:
 * 1. Verifies the user is authenticated.
 * 2. Verifies the user is an approved member of Bharat Play or a Super Admin.
 * 3. Returns the list of orders from Supabase.
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized. Please sign in to view orders.' },
        { status: 401, headers: corsHeaders() }
      );
    }

    const { searchParams } = new URL(request.url);
    let targetOrgId = searchParams.get('orgId') || searchParams.get('org_id');

    // If no orgId provided, resolve user's primary approved membership
    if (!targetOrgId) {
      const { data: userMembership } = await supabase
        .from('organization_members')
        .select('organization_id')
        .eq('user_id', user.id)
        .eq('status', 'approved')
        .limit(1)
        .maybeSingle();

      targetOrgId = userMembership?.organization_id || null;
    }

    if (!targetOrgId) {
      return NextResponse.json(
        { success: false, error: 'No organization specified or active membership found.' },
        { status: 400, headers: corsHeaders() }
      );
    }

    // Check membership or super admin
    const isUserSuperAdmin = isSuperAdmin(user);
    if (!isUserSuperAdmin) {
      const { data: membership, error: memberErr } = await supabase
        .from('organization_members')
        .select('role, status')
        .eq('organization_id', targetOrgId)
        .eq('user_id', user.id)
        .eq('status', 'approved')
        .maybeSingle();

      if (memberErr || !membership) {
        return NextResponse.json(
          {
            success: false,
            error: 'Access denied: You are not an approved member of this organization.',
          },
          { status: 403, headers: corsHeaders() }
        );
      }
    }

    // Verify organization is Bharat Play (Orders module is exclusive to Bharat Play)
    const { data: orgData } = await supabase
      .from('organizations')
      .select('id, name, slug')
      .eq('id', targetOrgId)
      .maybeSingle();

    if (!isBharatPlay(orgData)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Orders module is only available for Bharat Play workspace.',
          orders: [],
        },
        { status: 400, headers: corsHeaders() }
      );
    }

    // Query orders strictly for targetOrgId from Supabase using admin client
    const adminClient = createAdminClient();
    const { data: orders, error: ordersError } = await adminClient
      .from('orders')
      .select('*')
      .eq('organization_id', targetOrgId)
      .order('created_at', { ascending: false });

    if (ordersError) {
      console.error('Failed to query orders:', ordersError);
      return NextResponse.json(
        { success: false, error: ordersError.message },
        { status: 500, headers: corsHeaders() }
      );
    }

    return NextResponse.json(
      {
        success: true,
        organizationId: targetOrgId,
        orders: orders || [],
      },
      { headers: corsHeaders() }
    );
  } catch (error: any) {
    console.error('API /api/orders GET error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error' },
      { status: 500, headers: corsHeaders() }
    );
  }
}

/**
 * PATCH /api/orders
 * Updates fulfillment / delivery status, tracking number, or notes.
 * RBAC: Owner, Admin, Manager only.
 */
export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized.' },
        { status: 401, headers: corsHeaders() }
      );
    }

    const body = await request.json();
    const { id, orgId, delivery_status, tracking_number, notes, payment_status } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Missing order ID' },
        { status: 400, headers: corsHeaders() }
      );
    }

    const adminClient = createAdminClient();
    const { data: existingOrder, error: orderFetchErr } = await adminClient
      .from('orders')
      .select('id, organization_id')
      .eq('id', id)
      .maybeSingle();

    if (orderFetchErr || !existingOrder) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404, headers: corsHeaders() }
      );
    }

    const targetOrgId = orgId || existingOrder.organization_id;
    const isUserSuperAdmin = isSuperAdmin(user);
    if (!isUserSuperAdmin) {
      if (!targetOrgId || existingOrder.organization_id !== targetOrgId) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: Invalid organization scope.' },
          { status: 403, headers: corsHeaders() }
        );
      }

      const { data: membership } = await supabase
        .from('organization_members')
        .select('role, status')
        .eq('organization_id', targetOrgId)
        .eq('user_id', user.id)
        .eq('status', 'approved')
        .maybeSingle();

      if (!membership || !['Owner', 'Admin', 'Manager'].includes(membership.role)) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: Insufficient permissions.' },
          { status: 403, headers: corsHeaders() }
        );
      }
    }

    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (delivery_status !== undefined) updates.delivery_status = delivery_status;
    if (tracking_number !== undefined) updates.tracking_number = tracking_number;
    if (notes !== undefined) updates.notes = notes;
    if (payment_status !== undefined) {
      updates.payment_status = payment_status;
      updates.is_paid = payment_status === 'PAID';
      if (payment_status === 'PAID') {
        updates.paid_at = new Date().toISOString();
      }
    }

    const { data: updatedOrder, error: updateErr } = await adminClient
      .from('orders')
      .update(updates)
      .eq('id', id)
      .eq('organization_id', existingOrder.organization_id)
      .select('*')
      .single();

    if (updateErr) {
      return NextResponse.json(
        { success: false, error: updateErr.message },
        { status: 500, headers: corsHeaders() }
      );
    }

    return NextResponse.json(
      { success: true, order: updatedOrder },
      { headers: corsHeaders() }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update order' },
      { status: 500, headers: corsHeaders() }
    );
  }
}

/**
 * DELETE /api/orders?id=<orderId>&orgId=<orgId>
 * Deletes an order record.
 * RBAC: Owner, Admin, Manager only.
 */
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized.' },
        { status: 401, headers: corsHeaders() }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const orgId = searchParams.get('orgId') || searchParams.get('org_id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Missing order ID' },
        { status: 400, headers: corsHeaders() }
      );
    }

    const adminClient = createAdminClient();
    const { data: existingOrder, error: orderFetchErr } = await adminClient
      .from('orders')
      .select('id, organization_id')
      .eq('id', id)
      .maybeSingle();

    if (orderFetchErr || !existingOrder) {
      return NextResponse.json(
        { success: false, error: 'Order not found' },
        { status: 404, headers: corsHeaders() }
      );
    }

    const targetOrgId = orgId || existingOrder.organization_id;
    const isUserSuperAdmin = isSuperAdmin(user);
    if (!isUserSuperAdmin) {
      if (!targetOrgId || existingOrder.organization_id !== targetOrgId) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: Invalid organization scope.' },
          { status: 403, headers: corsHeaders() }
        );
      }

      const { data: membership } = await supabase
        .from('organization_members')
        .select('role, status')
        .eq('organization_id', targetOrgId)
        .eq('user_id', user.id)
        .eq('status', 'approved')
        .maybeSingle();

      if (!membership || !['Owner', 'Admin', 'Manager'].includes(membership.role)) {
        return NextResponse.json(
          {
            success: false,
            error: 'Forbidden: Only Owners, Admins, and Managers can delete orders.',
          },
          { status: 403, headers: corsHeaders() }
        );
      }
    }

    const { error: deleteErr } = await adminClient
      .from('orders')
      .delete()
      .eq('id', id)
      .eq('organization_id', existingOrder.organization_id);

    if (deleteErr) {
      return NextResponse.json(
        { success: false, error: deleteErr.message },
        { status: 500, headers: corsHeaders() }
      );
    }

    return NextResponse.json(
      { success: true, message: 'Order deleted successfully' },
      { headers: corsHeaders() }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete order' },
      { status: 500, headers: corsHeaders() }
    );
  }
}
