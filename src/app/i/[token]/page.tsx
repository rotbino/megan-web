'use client';

/**
 * /i/[token] — ورود مستقیم دعوت با لینک کوتاه (خواستهٔ مالک ۱-۱۲).
 *
 * لینک دعوت کوتاه شد تا هزینهٔ پیامک پایین بیاید و کاربر از لینکِ بلند
 * نترسد: https://imach.ir/i/<توکن ۴۰ کاراکتری> — این کوچک‌ترین مسیر ممکن
 * است. کلیک روی آن همین صفحه را باز می‌کند و پشت صحنه POST
 * /auth/inviteLogin توکن را معتبر می‌کند → نشست صادر و ذخیره می‌شود →
 * کاربر مستقیم به فهرست محصولات خودش می‌رود و کالاهایش را حاضر و آماده
 * می‌بیند (بدون شماره و بدون رمز؛ در پنل، نوار قرمز امنیت، رمز موقتِ
 * سیستم را به خودش نشان می‌دهد).
 */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, ShieldAlert } from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { inviteTokenLogin } from '@/lib/mock/api';
import { useAuth } from '@/lib/mock/auth';

export default function InviteLoginPage({ params }: { params: Promise<{ token: string }> }) {
  const router = useRouter();
  const { login } = useAuth();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void params
      .then((p) => inviteTokenLogin(p.token))
      .then((res) => {
        if (cancelled) return;
        if (res.ok && res.user) {
          login(res.user);
          // مستقیم به فهرست محصولات خودش — بدون هیچ صفحهٔ واسط (خواستهٔ مالک)
          router.replace('/panel/products');
        } else {
          setFailed(true);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [params]);

  if (failed) {
    return (
      <>
        <Header />
        <main className="grid min-h-[60vh] place-items-center px-4 py-10">
          <div className="w-full max-w-sm space-y-3 rounded-md border bg-card p-6 text-center shadow-sm">
            <span className="mx-auto grid size-12 place-items-center rounded-md bg-destructive/10 text-destructive">
              <ShieldAlert size={22} />
            </span>
            <h1 className="text-base font-bold">لینک دعوت اعتبار ندارد</h1>
            <p className="text-xs leading-6 text-muted-foreground">
              این لینک منقضی یا نامعتبر است. می‌توانید مثل همیشه با شمارهٔ موبایل خودتان وارد آیمچ شوید.
            </p>
            <Button asChild size="sm" className="w-full rounded-md text-xs">
              <Link href="/">رفتن به صفحهٔ اصلی آیمچ</Link>
            </Button>
          </div>
        </main>
      </>
    );
  }

  return (
    <div className="grid min-h-[50vh] place-items-center" aria-live="polite">
      <Loader2 className="h-7 w-7 animate-spin text-primary" />
    </div>
  );
}
