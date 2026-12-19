'use client';
import { useCallback, useEffect, useState } from 'react';
import { usePlaidLink, type PlaidLinkOnSuccessMetadata, type PlaidLinkOnExitMetadata, type PlaidLinkError } from 'react-plaid-link';
import { useRouter } from 'next/navigation';
import { Plus, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

const post = (url: string, body: unknown) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/** Plaid Link. itemId switches to update mode (reconnect). All Plaid API calls happen in route handlers. */
export function ConnectButton({ itemId, label = 'Add account', variant = 'default', addInvestments = false }: { itemId?: string; label?: string; variant?: 'default' | 'outline'; addInvestments?: boolean }) {
  const [token, setToken] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  // Pre-initialize: fetch a link_token on mount, open only on click.
  useEffect(() => {
    let live = true;
    post('/api/link/token', { item_id: itemId, add_investments: addInvestments }).then(async (r) => {
      const j = await r.json();
      if (!live) return;
      if (j.link_token) {
        setToken(j.link_token);
        try { localStorage.setItem('plaid_link_token', j.link_token); } catch { /* optional, used for OAuth return */ }
      } else setMsg(j.error ?? 'Could not start Plaid Link');
    });
    return () => { live = false; };
  }, [itemId, addInvestments]);

  const onSuccess = useCallback(async (public_token: string | null, metadata: PlaidLinkOnSuccessMetadata) => {
    if (!itemId && !public_token) return;
    setBusy(true);
    post('/api/link/event', { kind: 'success', link_session_id: metadata.link_session_id, institution_id: metadata.institution?.institution_id });
    const r = await post('/api/link/exchange', itemId ? { item_id: itemId } : { public_token, metadata: { institution: metadata.institution, link_session_id: metadata.link_session_id } });
    const j = await r.json();
    setBusy(false);
    setMsg(r.ok ? (j.note ?? `Connected ${j.institution ?? ''}`.trim()) : j.error);
    router.refresh();
  }, [itemId, router]);

  const onExit = useCallback((err: PlaidLinkError | null, metadata: PlaidLinkOnExitMetadata) => {
    post('/api/link/event', {
      kind: 'exit', link_session_id: metadata.link_session_id, institution_id: metadata.institution?.institution_id,
      error_type: err?.error_type, error_code: err?.error_code, request_id: metadata.request_id,
    });
    if (err) setMsg(err.display_message || err.error_message || 'Link closed with an error');
  }, []);

  const { open, ready } = usePlaidLink({ token, onSuccess, onExit });
  return (
    <span className="inline-flex items-center gap-2">
      <Button variant={variant} size="sm" disabled={!ready || busy} onClick={() => open()}>
        {itemId ? <RefreshCw className="size-4" /> : <Plus className="size-4" />}{busy ? 'Importing…' : label}
      </Button>
      {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
    </span>
  );
}
