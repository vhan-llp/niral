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

    let user = null;
    try {
      const { data } = await supabase.auth.getUser();
      user = data?.user ?? null;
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
