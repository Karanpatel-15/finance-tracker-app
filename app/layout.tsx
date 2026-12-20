import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppShell } from '@/components/app-shell';
import { plaidEnv } from '@/lib/plaid';

export const metadata: Metadata = {
  title: 'Finance Tracker',
  description: 'Local budgets and credit card benefits tracker',
  appleWebApp: { capable: true, title: 'Finance', statusBarStyle: 'black-translucent' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: [{ media: '(prefers-color-scheme: dark)', color: '#15174a' }, { media: '(prefers-color-scheme: light)', color: '#3f3fb5' }] };

/** Runs before first paint so the page never flashes the wrong theme. Saved choice wins; otherwise follow the system. */
const THEME_INIT = `try{var t=localStorage.getItem('theme');var d=t==='dark'||((t===null||t==='system')&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_INIT }} /></head>
      <body className="font-sans" suppressHydrationWarning><AppShell env={plaidEnv()}>{children}</AppShell></body>
    </html>
  );
}
