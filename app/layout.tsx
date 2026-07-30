import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { Toaster } from 'sonner';

import { AppShell } from '@/components/layout/app-shell';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: {
    default: 'CasaVida Growth & Customer Value Engine',
    template: '%s · CasaVida Growth Engine',
  },
  description:
    'An AI-driven marketing decision-support platform for CasaVida — customer value, churn risk, governed next-best actions, initiative prioritisation and responsible-AI controls. Built on synthetic demonstration data.',
  applicationName: 'CasaVida Growth Engine',
  authors: [{ name: 'CasaVida Growth Engine contributors' }],
  keywords: [
    'customer lifetime value',
    'churn prediction',
    'customer segmentation',
    'next best action',
    'responsible AI',
    'marketing analytics',
  ],
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#123047',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={inter.variable} suppressHydrationWarning>
      <body className="font-sans">
        <AppShell>{children}</AppShell>
        <Toaster
          position="bottom-right"
          closeButton
          richColors
          toastOptions={{ className: 'text-sm' }}
        />
      </body>
    </html>
  );
}
