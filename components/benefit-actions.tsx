'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { BenefitDialog } from '@/components/benefit-dialog';

/** One primary action ("Mark used"), everything else tucked into a menu that opens the full dialog. */
export function BenefitActions({ accountId, cardKey, benefitId, periodKey, face, used, manual, name, emphasis = false }: {
  accountId: string; cardKey: string; benefitId: string; periodKey: string; face: number; used: number; manual: boolean; name: string; emphasis?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const done = face > 0 ? used >= face : used > 0;
  const set = async (amount: number | null) => {
    setBusy(true);
    await fetch('/api/benefits/usage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ card_key: cardKey, benefit_id: benefitId, period_key: periodKey, used_amount: amount }) });
    setBusy(false); router.refresh();
  };
  return (
    <div className="flex shrink-0 items-center gap-1">
      {done
        ? <span className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm font-medium text-good"><Check className="size-4" aria-hidden />Used</span>
        : <Button size="sm" variant={emphasis ? 'default' : 'outline'} className="h-8" disabled={busy} onClick={() => set(face > 0 ? face : 1)}>Mark used</Button>}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon" variant="ghost" className="size-8 text-muted-foreground" aria-label={`More options for ${name}`}><MoreHorizontal className="size-4" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onSelect={() => setOpen(true)}>{face > 0 ? 'Log a different amount…' : 'Details…'}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setOpen(true)}>Link transactions…</DropdownMenuItem>
          {(used > 0 || manual) && <DropdownMenuSeparator />}
          {used > 0 && <DropdownMenuItem onSelect={() => set(0)}>Mark as not used</DropdownMenuItem>}
          {manual && <DropdownMenuItem onSelect={() => set(null)}>Go back to automatic</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
      <BenefitDialog hideTrigger open={open} onOpenChange={setOpen} accountId={accountId} cardKey={cardKey} benefitId={benefitId} used={used} face={face} manual={manual} />
    </div>
  );
}
