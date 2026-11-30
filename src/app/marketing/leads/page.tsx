import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { LeadsBrowser } from '@/components/marketing/leads-browser';

/** سرنخ‌ها و استخر دعوت — فیلترها در URL می‌مانند */
export default function MarketingLeadsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-64 place-items-center text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      }
    >
      <LeadsBrowser />
    </Suspense>
  );
}
