'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { flexRender, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, type ColumnDef, type SortingState } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { MerchantAvatar } from '@/components/merchant-avatar';

export interface TxnRow {
  id: string; date: string; name: string; account: string; accountId: string;
  category: string; overridden: boolean; pending: boolean; amount: number;
}
export interface CategoryOption { value: string; label: string }

const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const selectCls = 'h-10 rounded-full border bg-card px-3 text-sm md:h-8 md:rounded-md';

export function TransactionsTable({ rows, categories, accounts, initialCategory = '' }: { rows: TxnRow[]; categories: CategoryOption[]; accounts: { id: string; name: string }[]; initialCategory?: string }) {
  const router = useRouter();
  const [sorting, setSorting] = useState<SortingState>([{ id: 'date', desc: true }]);
  const [q, setQ] = useState('');
  const [account, setAccount] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const labelOf = useMemo(() => Object.fromEntries(categories.map((c) => [c.value, c.label])), [categories]);

  const data = useMemo(
    () => rows.filter((r) => (!account || r.accountId === account) && (!category || r.category === category)),
    [rows, account, category],
  );

  const setCat = async (id: string, value: string) => {
    await fetch(`/api/transactions/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ category: value || null }) });
    router.refresh();
  };

  const columns = useMemo<ColumnDef<TxnRow>[]>(() => [
    { id: 'date', accessorKey: 'date', header: 'Date', cell: (c) => <span className="text-muted-foreground tabular-nums">{c.getValue<string>()}</span> },
    { id: 'name', accessorKey: 'name', header: 'Description', cell: (c) => (
      <div className="min-w-0">
        <div className="truncate font-medium">{c.getValue<string>()}{c.row.original.pending && <Badge variant="outline" className="ml-2 text-xs">pending</Badge>}</div>
        <div className="truncate text-xs text-muted-foreground">{c.row.original.account}</div>
      </div>
    ) },
    { id: 'category', accessorKey: 'category', header: 'Category', cell: (c) => (
      <select className={cn(selectCls, c.row.original.overridden && 'border-primary')} value={c.getValue<string>()} onChange={(e) => setCat(c.row.original.id, e.target.value)} aria-label="Category">
        {categories.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    ) },
    { id: 'amount', accessorKey: 'amount', header: () => <span className="block text-right">Amount</span>, cell: (c) => {
      const v = c.getValue<number>();
      return <span className={cn('block text-right tabular-nums', v < 0 && 'text-good')}>{v < 0 ? '+' : ''}{usd(Math.abs(v))}</span>;
    } },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [categories]);

  const table = useReactTable({
    data, columns, state: { sorting, globalFilter: q },
    onSortingChange: setSorting, onGlobalFilterChange: setQ,
    globalFilterFn: (row, _id, v: string) => `${row.original.name} ${row.original.account} ${labelOf[row.original.category] ?? ''}`.toLowerCase().includes(v.toLowerCase()),
    getCoreRowModel: getCoreRowModel(), getFilteredRowModel: getFilteredRowModel(), getSortedRowModel: getSortedRowModel(), getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 40 } },
  });
  const { pageIndex } = table.getState().pagination;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Input placeholder="Search description, account or category" className="h-10 w-full rounded-full border bg-card px-4 shadow-sm" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={cn(selectCls, 'min-w-0 flex-1 truncate')} value={account} onChange={(e) => setAccount(e.target.value)} aria-label="Account filter">
          <option value="">All accounts</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select className={cn(selectCls, 'min-w-0 flex-1 truncate')} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category filter">
          <option value="">All categories</option>{categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>
      <div className="hidden rounded-3xl bg-card shadow-sm md:block">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id}>
                {hg.headers.map((h) => {
                  const sorted = h.column.getIsSorted();
                  return (
                    <TableHead key={h.id}>
                      <button className="inline-flex items-center gap-1" onClick={h.column.getToggleSortingHandler()}>
                        {flexRender(h.column.columnDef.header, h.getContext())}
                        {sorted === 'asc' ? <ArrowUp className="size-3" /> : sorted === 'desc' ? <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-40" />}
                      </button>
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((r) => (
              <TableRow key={r.id}>{r.getVisibleCells().map((c) => <TableCell key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</TableCell>)}</TableRow>
            ))}
            {table.getRowModel().rows.length === 0 && <TableRow><TableCell colSpan={4} className="py-10 text-center text-muted-foreground">No transactions match.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <div className="overflow-hidden rounded-3xl bg-card shadow-sm md:hidden">
        {table.getRowModel().rows.length === 0 && <p className="p-8 text-center text-sm text-muted-foreground">No transactions match.</p>}
        {table.getRowModel().rows.map((r, i, arr) => {
          const t = r.original;
          const head = i === 0 || arr[i - 1].original.date !== t.date;
          return (
            <div key={r.id}>
              {head && <div className="bg-muted/60 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{new Date(t.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</div>}
              <div className="flex items-center gap-3 border-b px-4 py-3 last:border-0">
                <MerchantAvatar name={t.name} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{t.name}{t.pending && <span className="ml-2 text-xs font-normal text-muted-foreground">pending</span>}</div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <select className={cn('-my-2.5 max-w-40 truncate rounded-md bg-transparent py-3 pr-1 text-xs', t.overridden && 'font-medium text-primary')} value={t.category} onChange={(e) => setCat(t.id, e.target.value)} aria-label={`Category for ${t.name}`}>
                      {categories.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <span className="truncate">· {t.account}</span>
                  </div>
                </div>
                <span className={cn('font-medium tabular-nums', t.amount < 0 && 'text-good')}>{t.amount < 0 ? '+' : ''}{usd(Math.abs(t.amount))}</span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{table.getFilteredRowModel().rows.length} transactions</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>Previous</Button>
          <span>Page {pageIndex + 1} of {Math.max(1, table.getPageCount())}</span>
          <Button variant="outline" size="sm" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>Next</Button>
        </div>
      </div>
    </div>
  );
}
