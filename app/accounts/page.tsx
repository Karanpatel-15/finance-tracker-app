import { AlertTriangle } from 'lucide-react';
import { all } from '@/lib/db';
import { usd } from '@/lib/format';
import { currentTotals, netWorthSeries } from '@/lib/networth';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConnectButton } from '@/components/connect-button';
import { SyncButton } from '@/components/sync-button';
import { DisconnectButton } from '@/components/account-actions';
import { NetWorthArea } from '@/components/charts';
import { EmptyState, PageHeader, Body } from '@/components/page-header';

export const dynamic = 'force-dynamic';

interface Item { item_id: string; institution_name: string | null; status: string; last_synced_at: string | null }
interface Acct { account_id: string; item_id: string; name: string; mask: string | null; type: string; subtype: string | null; balance_current: number | null }

export default function Accounts() {
  const items = all<Item>('SELECT item_id,institution_name,status,last_synced_at FROM items ORDER BY created_at');
  const accts = all<Acct>('SELECT account_id,item_id,name,mask,type,subtype,balance_current FROM accounts ORDER BY type,name');
  const totals = currentTotals();
  const series = netWorthSeries();
  return (
    <>
      <PageHeader title="Accounts" subtitle="Connections and balances" actions={<><SyncButton /><ConnectButton variant="outline" /></>} />
      <Body>
      {items.length === 0 ? <EmptyState title="No connections yet">Use “Add account”. In Sandbox sign in with <code>user_good</code> / <code>pass_good</code>.</EmptyState> : (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardDescription>Net worth</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{usd(totals.netWorth, { cents: false })}</CardTitle>
              <CardDescription>{usd(totals.assets, { cents: false })} assets · {usd(totals.liabilities, { cents: false })} owed (cards and loans)</CardDescription>
            </CardHeader>
            <CardContent>{series.length > 1 ? <NetWorthArea points={series} /> : <p className="text-sm text-muted-foreground">Plaid only returns today’s balances, so history starts from your first sync.</p>}</CardContent>
          </Card>
          <div className="space-y-4 lg:block lg:columns-2 lg:gap-4 lg:space-y-0">
          {items.map((it) => (
            <Card key={it.item_id} className="lg:mb-4 lg:break-inside-avoid">
              <CardHeader className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">{it.institution_name ?? 'Institution'}{it.status === 'login_required' && <Badge variant="outline" className="border-warn text-warn"><AlertTriangle className="mr-1 size-3" />Reconnect needed</Badge>}</CardTitle>
                  <CardDescription>{it.last_synced_at ? `Last synced ${it.last_synced_at} UTC` : 'Not synced yet'}</CardDescription>
                </div>
                <div className="flex items-center gap-1">
                  {it.status === 'login_required' && <ConnectButton itemId={it.item_id} label="Reconnect" />}
                  <DisconnectButton itemId={it.item_id} name={it.institution_name ?? 'this institution'} />
                </div>
              </CardHeader>
              <CardContent className="divide-y">
                {accts.filter((a) => a.item_id === it.item_id).map((a) => (
                  <div key={a.account_id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div><div className="font-medium">{a.name} {a.mask && <span className="font-normal text-muted-foreground">••{a.mask}</span>}</div><div className="text-xs text-muted-foreground">{a.subtype ?? a.type}</div></div>
                    <div className="tabular-nums">{usd(a.balance_current)}</div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
          </div>
        </div>
      )}
    </Body>
    </>
  );
}
