'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Banknote, CalendarSync, CreditCard, LayoutGrid, Landmark, Menu, PieChart, Receipt, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';

const TABS = [
  { href: '/', label: 'Dashboard', icon: LayoutGrid },
  { href: '/recurring', label: 'Recurring', icon: CalendarSync },
  { href: '/spending', label: 'Spending', icon: Banknote },
  { href: '/cards', label: 'Cards', icon: CreditCard },
  { href: '/more', label: 'More', icon: Menu, also: ['/investments', '/transactions', '/budgets', '/accounts'] },
];
const SIDE = [
  ...TABS.slice(0, 4),
  { href: '/transactions', label: 'Transactions', icon: Receipt },
  { href: '/budgets', label: 'Budgets', icon: PieChart },
  { href: '/investments', label: 'Investments', icon: TrendingUp },
  { href: '/accounts', label: 'Accounts', icon: Landmark },
];

export function AppShell({ children, env = 'sandbox' }: { children: React.ReactNode; env?: string }) {
  const path = usePathname();
  const on = (href: string, also: string[] = []) => (href === '/' ? path === '/' : [href, ...also].some((h) => path.startsWith(h)));
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[224px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-1 border-r bg-card p-4 md:flex">
        <div className="px-2 pb-4 pt-1 text-sm font-semibold tracking-tight">Finance Tracker</div>
        {SIDE.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={cn('flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground', on(href) && 'bg-accent font-medium text-accent-foreground')}>
            <Icon className="size-4" />{label}
          </Link>
        ))}
        <div className="mt-auto px-2 text-xs text-muted-foreground">Local only · Plaid {env === 'production' ? 'Production' : 'Sandbox'}</div>
      </aside>
      <main className="min-w-0 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-12">{children}</main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
        {TABS.map(({ href, label, icon: Icon, also }) => {
          const active = on(href, also);
          return (
            <Link key={href} href={href} aria-current={active ? 'page' : undefined}
              className={cn('relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs text-muted-foreground transition-colors active:bg-muted', active && 'font-medium text-primary')}>
              {active && <span className="absolute inset-x-3 top-0 h-0.5 rounded-b bg-primary" />}
              <Icon className="size-6" strokeWidth={active ? 2.2 : 1.7} />{label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
