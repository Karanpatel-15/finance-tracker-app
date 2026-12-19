'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EyeOff, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function RecurringHide({ k, hidden, name }: { k: string; hidden: boolean; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="ghost" size="icon" className="size-9 text-muted-foreground" disabled={busy} aria-label={hidden ? `Show ${name} again` : `Hide ${name}: not a recurring charge`}
      onClick={async () => {
        setBusy(true);
        await fetch('/api/recurring/hide', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: k, hidden: !hidden }) });
        setBusy(false); router.refresh();
      }}>
      {hidden ? <Undo2 className="size-4" /> : <EyeOff className="size-4" />}
    </Button>
  );
}
