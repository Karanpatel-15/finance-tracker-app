'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CreditCard, Home, Landmark, PieChart, Receipt } from 'lucide-react';
import { cn } from '@/lib/utils';

const NAV = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/budgets', label: 'Budgets', icon: PieChart },
  { href: '/cards', label: 'Cards', icon: CreditCard },
  { href: '/transactions', label: 'Transactions', icon: Receipt },
  { href: '/accounts', label: 'Accounts', icon: Landmark },
];

export function AppShell({ children, env = 'sandbox' }: { children: React.ReactNode; env?: string }) {
  const path = usePathname();
  const active = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  return (
    <div className="min-h-screen md:grid md:grid-cols-[220px_1fr]">
      <aside className="hidden md:flex md:flex-col gap-1 border-r bg-card p-4 sticky top-0 h-screen">
        <div className="px-2 pb-4 pt-1 text-sm font-semibold tracking-tight">Finance Tracker</div>
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={cn('flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground', active(href) && 'bg-accent text-accent-foreground font-medium')}>
            <Icon className="size-4" />{label}
          </Link>
        ))}
        <div className="mt-auto px-2 text-xs text-muted-foreground">Local only · Plaid {env === 'production' ? 'Production' : 'Sandbox'}</div>
      </aside>
      <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-6 md:px-8 md:pb-10">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t bg-card md:hidden">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={cn('flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground', active(href) && 'text-primary font-medium')}>
            <Icon className="size-5" />{label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
