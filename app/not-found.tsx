import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-xl font-semibold">That page does not exist</h1>
      <p className="text-sm text-muted-foreground">Check the address, or use the menu to find what you were looking for.</p>
      <Button asChild><Link href="/">Go to dashboard</Link></Button>
    </div>
  );
}
