import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { PeriodStrip } from '@/components/period-strip';
import { BenefitActions } from '@/components/benefit-actions';
import { usd } from '@/lib/format';
import type { BenefitStatus } from '@/lib/benefits';
import { cn } from '@/lib/utils';

const RESET_LABEL: Record<string, string> = { monthly: 'Monthly', quarterly: 'Quarterly', semiannual: 'Semiannual', calendar_year: 'Calendar year', anniversary: 'Card year', once: 'One-time' };

export const urgency = (days: number | null) => (days == null ? '' : days <= 7 ? 'text-bad' : days <= 21 ? 'text-warn' : 'text-muted-foreground');
export const daysLabel = (d: number | null) => (d == null ? '' : d < 0 ? 'ended' : d === 0 ? 'ends today' : d === 1 ? '1 day left' : `${d} days left`);

export function BenefitRow({ s, cardKey, accountId, compact = false, cardName, emphasis = false }: { s: BenefitStatus; cardKey: string; accountId: string; compact?: boolean; cardName?: string; emphasis?: boolean }) {
  if (s.type === 'earning') {
    const cash = s.reward_unit === 'cashback';
    const rate = cash ? `${s.multiplier ?? 1}%` : `${s.multiplier ?? 1}x`;
    const est = cash ? `about ${usd(s.points ?? 0)} back` : `est. ${(s.points ?? 0).toLocaleString()} ${s.reward_unit ?? 'points'}`;
    return (
      <div className="flex items-center justify-between gap-3 py-2.5">
        <div className="min-w-0"><div className="font-medium">{s.name}</div><div className="text-xs text-muted-foreground">{est} this year from {usd(s.used, { cents: false })} spend</div></div>
        <Badge variant="secondary">{rate}</Badge>
      </div>
    );
  }
  if (s.type === 'welcome_bonus') {
    if (s.needs_open_date || !s.progress) return <div className="py-2.5 text-sm text-muted-foreground">{s.name}: set the card’s open date to track this.</div>;
    const pct = Math.min(100, (s.progress.spent / (s.progress.required || 1)) * 100);
    return (
      <div className="space-y-1.5 py-2.5">
        <div className="flex items-center justify-between gap-3"><span className="font-medium">{s.name}</span>
          <span className={cn('text-xs', s.progress.done ? 'text-good' : urgency(s.progress.days_left))}>{s.progress.done ? 'Earned' : s.progress.days_left != null && s.progress.days_left >= 0 ? daysLabel(s.progress.days_left) : 'Window ended'}</span></div>
        <Progress value={pct} className="h-2" />
        <div className="text-xs text-muted-foreground">{usd(s.progress.spent, { cents: false })} of {usd(s.progress.required, { cents: false })} spend{s.bonus_value ? ` · worth ${usd(s.bonus_value, { cents: false })}` : ''}</div>
      </div>
    );
  }
  if (s.needs_open_date) return <div className="py-2.5 text-sm text-muted-foreground">{s.name}: set the card’s open date to track its card-year reset.</div>;

  const done = s.face > 0 ? s.used >= s.face : s.used > 0;
  const pct = s.face > 0 ? Math.min(100, (s.used / s.face) * 100) : done ? 100 : 0;
  return (
    <div className="py-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-medium leading-tight">{s.name}</span>
            {s.requires_enrollment && <span className="text-xs text-muted-foreground">· enroll</span>}
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {cardName && <>{cardName} · </>}{RESET_LABEL[s.reset]}
            {s.face > 0 && <> · <span className="tabular-nums text-foreground/80">{usd(s.used, { cents: false })}</span> of {usd(s.face, { cents: false })}</>}
            {s.days_left != null && !done && <> · <span className={urgency(s.days_left)}>{daysLabel(s.days_left)}</span></>}
            {s.manual && <> · logged by hand</>}
          </div>
        </div>
        <BenefitActions accountId={accountId} cardKey={cardKey} benefitId={s.id} periodKey={s.period_key} face={s.face} used={s.used} manual={s.manual} name={s.name} emphasis={emphasis} />
      </div>
      {s.strip && !compact
        ? <div className="mt-2.5"><PeriodStrip accountId={accountId} cardKey={cardKey} benefitId={s.id} cells={s.strip} face={s.face} /></div>
        : s.face > 0 && <Progress value={pct} className={cn('mt-2.5 h-1', done && '[&>div]:bg-good')} />}
    </div>
  );
}
