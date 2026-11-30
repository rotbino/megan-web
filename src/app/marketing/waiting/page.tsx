import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { WaitingList } from '@/components/marketing/waiting';

/** کاربران منتظر دعوت — فیلتر استان/شهر در مرورگر کارشناس فروش می‌ماند */
export default function MarketingWaitingPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-64 place-items-center text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      }
    >
      <WaitingList />
    </Suspense>
  );
}
