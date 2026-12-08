import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

    // If variables are missing, malformed, or default placeholders, safely bypass middleware
    if (
      !supabaseUrl ||
      !supabaseKey ||
      !supabaseUrl.startsWith('http') ||
      supabaseUrl.includes('your-project') ||
      supabaseKey.includes('your-anon-key')
    ) {
      return supabaseResponse;
    }

    const pathname = request.nextUrl.pathname;

    // Skip auth network round-trips for Next.js link prefetches and webhooks
    const isPrefetch =
      request.headers.get('next-router-prefetch') === '1' ||
      request.headers.get('purpose') === 'prefetch';
    if (isPrefetch || pathname.startsWith('/api/webhooks')) {
      return supabaseResponse;
    }

    const hasAuthCookie = request.cookies
      .getAll()
      .some((c) => c.name.startsWith('sb-') && c.name.includes('auth-token'));

    // Fast-path: anonymous visitors on public pages need zero Supabase calls
    if (!hasAuthCookie) {
      const isPublicOrAuth =
        pathname === '/' ||
        pathname.startsWith('/auth') ||
        pathname.startsWith('/onboarding') ||
        pathname.startsWith('/api') ||
        pathname === '/login' ||
        pathname === '/register' ||
        pathname === '/forgot-password' ||
        pathname.startsWith('/invite') ||
        pathname.startsWith('/_next');
      if (isPublicOrAuth) {
        return supabaseResponse;
      }
      const url = request.nextUrl.clone();
      const originalTarget = `${pathname}${request.nextUrl.search}`;
      url.pathname = '/auth/login';
      url.searchParams.set('redirect', originalTarget);
      return NextResponse.redirect(url);
    }

    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    });

    // Fast-path: read session locally from cookie first; only hit Supabase Auth API
    // when the access token is missing or close to expiry (< 120s) so navigations
    // don't pay a 150-400ms auth network round-trip on every single click.
    let user = null;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const expiresAtMs = session?.expires_at ? session.expires_at * 1000 : 0;
      if (session?.user && expiresAtMs - Date.now() > 120_000) {
        user = session.user;
      } else {
        const { data } = await supabase.auth.getUser();
        user = data?.user ?? null;
      }
    } catch {
      // Supabase auth service unreachable or invalid session token
      user = null;
    }

    const isAuthEntryPage =
      request.nextUrl.pathname.startsWith('/auth/login') ||
      request.nextUrl.pathname.startsWith('/auth/register') ||
      request.nextUrl.pathname === '/login' ||
      request.nextUrl.pathname === '/register';

    if (user && isAuthEntryPage) {
      const redirectTo = request.nextUrl.searchParams.get('redirect');
      const url = request.nextUrl.clone();
      if (redirectTo && redirectTo.startsWith('/') && !redirectTo.startsWith('//')) {
        const [path, query] = redirectTo.split('?');
        url.pathname = path;
        url.search = query ? `?${query}` : '';
      } else {
        url.pathname = '/apps';
        url.search = '';
      }
      return NextResponse.redirect(url);
    }

    const isAuthPage =
      request.nextUrl.pathname.startsWith('/auth') ||
      request.nextUrl.pathname.startsWith('/onboarding') ||
      request.nextUrl.pathname.startsWith('/api') ||
      request.nextUrl.pathname === '/login' ||
      request.nextUrl.pathname === '/register' ||
      request.nextUrl.pathname === '/forgot-password' ||
      request.nextUrl.pathname.startsWith('/invite');

    if (
      !user &&
      !isAuthPage &&
      !request.nextUrl.pathname.startsWith('/_next') &&
      request.nextUrl.pathname !== '/'
    ) {
      const url = request.nextUrl.clone();
      const originalTarget = `${request.nextUrl.pathname}${request.nextUrl.search}`;
      url.pathname = '/auth/login';
      url.searchParams.set('redirect', originalTarget);
      return NextResponse.redirect(url);
    }
  } catch (err) {
    console.error('Error in updateSession middleware:', err);
  }

  return supabaseResponse;
}
