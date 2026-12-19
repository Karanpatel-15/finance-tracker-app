'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function SyncButton({ stale = false }: { stale?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const router = useRouter();

  async function sync() {
    setBusy(true);
    try {
      const r = await fetch('/api/sync', { method: 'POST' });
      const j = await r.json();
      const notes = (j.results ?? []).map((x: { note?: string }) => x.note).filter(Boolean);
      setMsg(notes.join(' ') || 'Up to date');
      router.refresh();
    } catch { setMsg('Sync failed'); }
    setBusy(false);
  }
  // Polling stopgap (no public webhook receiver locally): sync on open when data is stale.
  useEffect(() => { if (stale) void sync(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  return (
    <span className="inline-flex items-center gap-2">
      <Button variant="outline" size="sm" disabled={busy} onClick={sync}>
        <RefreshCw className={busy ? 'size-4 animate-spin' : 'size-4'} />{busy ? 'Syncing' : 'Refresh'}
      </Button>
      {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
    </span>
  );
}
