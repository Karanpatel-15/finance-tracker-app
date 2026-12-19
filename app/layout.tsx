import type { Metadata } from 'next';
import './globals.css';
import { AppShell } from '@/components/app-shell';
import { plaidEnv } from '@/lib/plaid';

export const metadata: Metadata = { title: 'Finance Tracker', description: 'Local budgets and credit card benefits tracker' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans" suppressHydrationWarning><AppShell env={plaidEnv()}>{children}</AppShell></body>
    </html>
  );
}
