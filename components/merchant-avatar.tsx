import { sliceColor } from '@/lib/palette';
import { cn } from '@/lib/utils';

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function MerchantAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={cn('grid size-11 shrink-0 place-items-center rounded-full text-sm font-semibold text-white', className)} style={{ background: sliceColor(hash(name)) }}>
      {(name.trim()[0] ?? '?').toUpperCase()}
    </span>
  );
}
