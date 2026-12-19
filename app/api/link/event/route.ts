import { NextResponse } from 'next/server';
import { run } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Stores Link onEvent/onExit metadata (no tokens) so link_session_id is available for debugging/support.
export async function POST(req: Request) {
  const b = (await req.json()) as {
    kind?: string; event_name?: string; link_session_id?: string; institution_id?: string;
    error_type?: string; error_code?: string; request_id?: string;
  };
  run(
    'INSERT INTO link_events (link_session_id,kind,event_name,institution_id,error_type,error_code,request_id) VALUES (?,?,?,?,?,?,?)',
    b.link_session_id ?? null, b.kind ?? null, b.event_name ?? null, b.institution_id ?? null,
    b.error_type ?? null, b.error_code ?? null, b.request_id ?? null,
  );
  return NextResponse.json({ ok: true });
}
