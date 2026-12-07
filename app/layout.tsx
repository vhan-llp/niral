import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { WorkspaceProvider } from '../components/providers/workspace-provider';
import { SmoothScrollProvider } from '../components/providers/smooth-scroll-provider';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Niral — Connected Business Operations Suite',
  description: 'All your business apps in one connected workspace. Multi-tenant CRM, People (HRM), Support Desk, Billing, and Analytics.',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/niral-icon.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [
      { url: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`h-full antialiased ${inter.variable} ${plusJakarta.variable}`}>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans">
        <SmoothScrollProvider>
          <WorkspaceProvider>
            {children}
          </WorkspaceProvider>
        </SmoothScrollProvider>
      </body>
    </html>
  );
}
