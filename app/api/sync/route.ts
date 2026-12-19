import { NextResponse } from 'next/server';
import { syncAll } from '@/lib/sync';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

let running: ReturnType<typeof syncAll> | null = null;

export async function POST() {
  // One sync at a time (limits are per-Item; avoid overlapping auto + manual refreshes).
  running ??= syncAll().finally(() => { running = null; });
  return NextResponse.json({ results: await running });
}
