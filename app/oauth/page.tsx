'use client';
import { useEffect, useState } from 'react';
import { usePlaidLink } from 'react-plaid-link';
import { useRouter } from 'next/navigation';

// OAuth return: resume Link with the SAME link_token and the full received redirect URL.
export default function OAuthReturn() {
  const [token, setToken] = useState<string | null>(null);
  const [msg, setMsg] = useState('Finishing connection…');
  const router = useRouter();
  useEffect(() => { try { setToken(localStorage.getItem('plaid_link_token')); } catch { /* ignore */ } }, []);
  const { open, ready } = usePlaidLink({
    token,
    receivedRedirectUri: typeof window !== 'undefined' ? window.location.href : undefined,
    onSuccess: async (public_token, metadata) => {
      if (!public_token) return;
      const r = await fetch('/api/link/exchange', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ public_token, metadata: { institution: metadata.institution, link_session_id: metadata.link_session_id } }) });
      const j = await r.json();
      if (r.ok) router.push('/'); else setMsg(j.error);
    },
    onExit: () => router.push('/'),
  });
  useEffect(() => { if (ready) open(); }, [ready, open]);
  return <p className="text-sm text-muted-foreground">{token ? msg : 'No saved Link session. Go back and try again.'}</p>;
}
