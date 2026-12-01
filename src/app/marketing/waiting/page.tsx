import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { UsersAndInvites } from '@/components/marketing/waiting';

/** «کاربران و دعوت» — تب‌دار: منتظر دعوت / وارد نشده / وارد شده / فعال شده / بدون پکیج / ویژه */
export default function MarketingWaitingPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-64 place-items-center text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      }
    >
      <UsersAndInvites />
    </Suspense>
  );
}
