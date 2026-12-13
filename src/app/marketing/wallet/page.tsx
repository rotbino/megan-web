'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { WalletPanel } from '@/components/marketing/wallet-panel';
import { marketingApi } from '@/lib/marketing/client';

/** کیف پول — کارشناس: موجودی + برداشت؛ مدیر: صف تأیید برداشت‌ها */
export default function MarketingWalletPage() {
  const me = useQuery({ queryKey: ['marketing', 'me'], queryFn: marketingApi.me });

  if (me.isLoading) {
    return (
      <div className="grid min-h-64 place-items-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  const role: 'MANAGER' | 'SUPPORTER' = me.data?.role ?? 'SUPPORTER';
  return <WalletPanel role={role} />;
}
