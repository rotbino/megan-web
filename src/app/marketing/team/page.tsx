import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { TeamPanel } from '@/components/marketing/team-panel';

/** زیرمجموعه من — ثبت‌نام‌شده‌ها با لینک دعوت کارشناس + درآمد از خریدهایشان */
export default function MarketingTeamPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-64 place-items-center text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      }
    >
      <TeamPanel />
    </Suspense>
  );
}
