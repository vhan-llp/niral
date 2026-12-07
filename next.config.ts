import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: '/login',
        destination: '/auth/login',
        permanent: true,
      },
      {
        source: '/register',
        destination: '/auth/register',
        permanent: true,
      },
      ...[
        'activities',
        'bharat-play',
        'contacts',
        'dashboard',
        'deals',
        'leads',
        'orders',
        'registrations',
        'tasks',
      ].flatMap((route) => [
        {
          source: `/${route}`,
          destination: `/crm/${route}`,
          permanent: false,
        },
        {
          source: `/${route}/:path*`,
          destination: `/crm/${route}/:path*`,
          permanent: false,
        },
      ]),
    ];
  },
};

export default nextConfig;
