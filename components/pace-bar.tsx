import { cn } from '@/lib/utils';
import type { Pace } from '@/lib/budget';

const FILL: Record<Pace, string> = { none: 'bg-muted-foreground/40', good: 'bg-good', warn: 'bg-warn', bad: 'bg-bad' };

/** Spend bar with a tick marking where spending "should" be by today. */
export function PaceBar({ spent, limit, progress, pace, className }: { spent: number; limit: number; progress: number; pace: Pace; className?: string }) {
  const pct = Math.min(100, (spent / (limit || 1)) * 100);
  return (
    <div className={cn('relative h-2 w-full rounded-full bg-muted', className)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-all', FILL[pace])} style={{ width: `${pct}%` }} />
      {progress > 0 && progress < 1 && <div className="absolute -top-1 h-4 w-0.5 rounded bg-foreground/60" style={{ left: `${progress * 100}%` }} title="Expected by today" />}
    </div>
  );
}
