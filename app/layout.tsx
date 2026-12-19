import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppShell } from '@/components/app-shell';
import { plaidEnv } from '@/lib/plaid';

export const metadata: Metadata = {
  title: 'Finance Tracker',
  description: 'Local budgets and credit card benefits tracker',
  appleWebApp: { capable: true, title: 'Finance', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#3f3fb5' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans" suppressHydrationWarning><AppShell env={plaidEnv()}>{children}</AppShell></body>
    </html>
  );
}
