'use client';

/**
 * /invite-login — ورود مستقیم دعوت (خواستهٔ مالک ۱-۲ نهایی).
 *
 * لینکی که کارشناس فروش برای فروشنده می‌فرستد توکن‌دار است (?t=…)؛ کلیک روی
 * آن همین صفحه را باز می‌کند و پشت صحنه POST /auth/inviteLogin توکن را
 * معتبر می‌کند → نشست صادر و ذخیره می‌شود → کاربر مستقیم به فهرست
 * محصولات خودش می‌رود و کالاهایش را حاضر و آماده می‌بیند (بدون شماره و
 * بدون رمز؛ در پنل، نوار قرمز امنیت، رمز موقتِ سیستم را به خودش نشان می‌دهد).
 *
 * لینک‌های قدیمیِ بدون توکن (?ref=کد) → صفحهٔ اصلی سایت تا کوکی دعوت
 * (ReferralCapture) نشیند و کاربر مثل بقیه با «ورود» و شمارهٔ خودش وارد شود.
 */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, ShieldAlert } from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { inviteTokenLogin } from '@/lib/mock/api';
import { useAuth } from '@/lib/mock/auth';

export default function InviteLoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('t');
    if (!t) {
      // لینک قدیمی بدون توکن → صفحهٔ اصلی (کد دعوت با ReferralCapture در کوکی می‌نشیند)
      const ref = params.get('ref') ?? '';
      router.replace(/^\d{3,8}$/.test(ref) ? `/?ref=${ref}` : '/');
      return;
    }
    let cancelled = false;
    void inviteTokenLogin(t)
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ورود خودکار فقط یک‌بار روی لود
  }, []);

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
