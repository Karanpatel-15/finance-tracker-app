import Link from 'next/link';
import { ChevronRight, Landmark, PieChart, Receipt, TrendingUp } from 'lucide-react';
import { all } from '@/lib/db';
import { plaidEnv } from '@/lib/plaid';
import { Body, PageHeader, SectionLabel } from '@/components/page-header';
import { ConnectButton } from '@/components/connect-button';
import { SyncButton } from '@/components/sync-button';
import { ThemeToggle } from '@/components/theme-toggle';

export const dynamic = 'force-dynamic';

const LINKS = [
  { href: '/transactions', label: 'Transactions', hint: 'Search, filter and recategorize', icon: Receipt },
  { href: '/budgets', label: 'Budgets', hint: 'Monthly limits and pace', icon: PieChart },
  { href: '/investments', label: 'Investments', hint: '401(k), IRA, brokerage and HSA', icon: TrendingUp },
  { href: '/accounts', label: 'Accounts', hint: 'Connections, balances, net worth', icon: Landmark },
];

export default function More() {
  const items = all<{ n: number }>('SELECT COUNT(*) n FROM items')[0].n;
  const env = plaidEnv();
  return (
    <>
      <PageHeader title="More" narrow />
      <Body narrow>
        <section className="overflow-hidden rounded-3xl bg-card shadow-sm">
          {LINKS.map(({ href, label, hint, icon: Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-4 border-b px-4 py-4 transition-colors last:border-0 active:bg-muted">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-muted"><Icon className="size-5" /></span>
              <span className="min-w-0 flex-1"><span className="block font-medium">{label}</span><span className="block text-sm text-muted-foreground">{hint}</span></span>
              <ChevronRight className="size-5 text-muted-foreground" />
            </Link>
          ))}
        </section>
        <SectionLabel>Appearance</SectionLabel>
        <section className="rounded-3xl bg-card p-5 shadow-sm"><ThemeToggle /></section>
        <SectionLabel>Data</SectionLabel>
        <section className="space-y-3 rounded-3xl bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2"><ConnectButton variant="outline" /><span className="text-foreground [&_span]:!text-muted-foreground"><SyncButton /></span></div>
          <p className="text-sm text-muted-foreground">{items} connection{items === 1 ? '' : 's'} · Plaid {env === 'production' ? 'Production (real accounts)' : 'Sandbox (test data)'} · stored only on the computer running this app.</p>
        </section>
      </Body>
    </>
  );
}
