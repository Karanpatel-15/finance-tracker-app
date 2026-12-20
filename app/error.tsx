'use client';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-xl font-semibold">This page could not load</h1>
      <p className="text-sm text-muted-foreground">
        The app could not read its data{error.digest ? ` (error ${error.digest})` : ''}. Your accounts and settings are untouched. Try again; if it keeps failing, restart the server and check its terminal for the cause.
      </p>
      <div className="flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline"><Link href="/">Go to dashboard</Link></Button>
      </div>
    </div>
  );
}
