'use client';

/**
 * صفحهٔ توضیحات اولیهٔ دعوت‌شده (/invite-welcome — خواستهٔ مالک ۱-۱۲ شب):
 * بعد از ورود از /invite-login این صفحه می‌آید — متن خوش‌آمد مالک + راهنمای
 * «فقط در یک دقیقه محصولات خود را ثبت کنید» (موتور ایمپورت خودکار آیمچ) و
 * دکمهٔ ورود به /panel/products. اگر ورود نیست → همان صفحهٔ ورود مخصوص دعوت.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Boxes, Import, Loader2, PackageCheck, Sparkles } from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/mock/auth';

export default function InviteWelcomePage() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const [ready, setReady] = useState(false);

  // اگر ورود نیست → صفحهٔ ورود مخصوص دعوت
  useEffect(() => {
    void refreshUser().then((u) => {
      if (!u) router.replace('/invite-login');
      else setReady(true);
    });
  }, [router, refreshUser]);

  const firstName = (user?.firstName ?? '').trim();
  const greeting = firstName ? `${firstName} عزیز` : 'دوست تاجر';

  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-2xl px-4 py-8">
        {!ready ? (
          <div className="grid min-h-64 place-items-center">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-4">
            {/* سلام و خوش‌آمد */}
            <div className="rounded-xl border bg-gradient-to-l from-emerald-50/70 to-background p-5">
              <p className="flex items-center gap-2 text-lg font-extrabold">
                <Sparkles size={19} className="text-emerald-600" />
                سلام {greeting}، به آیمچ خوش آمدید.
              </p>
              <p className="mt-2 text-sm leading-7 text-foreground/90">
                آیمچ یک بازار خرید و فروش عمده است که شما می‌توانید در آن به‌رایگان کالاهای خود را تبلیغ و بازاریابی کنید و
                به درخواست‌های خرید دوره‌ای و فوریِ خریداران بزرگ و کوچک دسترسی داشته باشید و برای آنها درخواست تامین ارسال کنید.
              </p>
            </div>

            {/* فقط در یک دقیقه — موتور ایمپورت خودکار */}
            <div className="rounded-xl border p-5">
              <p className="flex items-center gap-2 text-base font-extrabold">
                <Boxes size={17} className="text-primary" /> فقط در یک دقیقه محصولات خود را ثبت کنید.
              </p>
              <p className="mt-2 text-sm leading-7 text-foreground/90">
                آیمچ یک موتور ثبت محصول دارد که به‌صورت خودکار محصولات شما را از سایت‌های دیگر جمع‌آوری کرده و لیست
                می‌کند؛ نیازی نیست خودتان تک‌تک وارد کنید.
              </p>
              <ol className="mt-3 space-y-2 text-sm leading-7 text-foreground/90">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">۱</span>
                  روی لینک زیر بزنید و وارد صفحهٔ مدیریت محصولات شوید.
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">۲</span>
                  بعد از زدن دکمهٔ «ثبت محصول»، دکمهٔ <b>ایمپورت</b> را بزنید تا لیست محصولات شما به‌صورت خودکار تشکیل شود.
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">۳</span>
                  بعد از آن فقط قیمت‌ها و موجودی و حداقل سفارش خود را به‌روز کنید.
                </li>
              </ol>
              <p className="mt-3 text-sm leading-7 text-foreground/90">
                و بلافاصله محصولات شما در معرض دید هزاران خریدار آیمچ قرار می‌گیرند. همیشه قیمت‌های خود را آپدیت نگه دارید تا
                بیشتر در معرض دید خریداران قرار بگیرید — قیمت‌های آپدیت‌شده همیشه بالاتر از رقبا در شرایط مشابه دیده می‌شوند.
              </p>
            </div>

            {/* دکمهٔ ورود به پنل محصولات */}
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-5">
              <Button size="lg" className="h-12 w-full max-w-sm gap-2 rounded-md bg-emerald-600 text-sm hover:bg-emerald-700 md:h-13" asChild>
                <Link href="/panel/products">
                  <PackageCheck size={17} /> ورود به صفحهٔ مدیریت محصولات من
                </Link>
              </Button>
              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Import size={12} /> همان‌جا بعد از «ثبت محصول»، دکمهٔ ایمپورت خودکار را می‌بینید.
              </p>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
