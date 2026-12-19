'use client';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

export function DisconnectButton({ itemId, name }: { itemId: string; name: string }) {
  const router = useRouter();
  return (
    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={async () => {
      if (!confirm(`Disconnect ${name}? Its synced data will be deleted.`)) return;
      await fetch(`/api/items/${itemId}`, { method: 'DELETE' });
      router.refresh();
    }}>Disconnect</Button>
  );
}
