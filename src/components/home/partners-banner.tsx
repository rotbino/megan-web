'use client';

/**
 * بنر «همکاران فروش» صفحهٔ اول (۳۱-۱۲) — پل نقش سوم آیمچ. مینیمال: دو
 * نیمهٔ یک نوار؛ فروشندگان به بازار همکاران، صاحبان شبکه به درخواست نقش
 * (خواستهٔ مالک: معرفی مفهوم جدید به کاربران از صفحهٔ اول).
 */

import Link from 'next/link';
import { Handshake, Store } from 'lucide-react';
import { useAuth } from '@/lib/mock/auth';

export function PartnersBanner() {
  const { user } = useAuth();

  return (
    <section className="mx-auto max-w-7xl px-4 pt-8 lg:px-6" aria-label="همکاران فروش آیمچ">
      <div className="grid overflow-hidden rounded-lg border sm:grid-cols-2">
        {/* فروشندگان — به لیست همکاران */}
        <Link
          href="/partners"
          className="group flex items-center gap-4 border-b bg-card p-5 transition-colors hover:bg-secondary/60 sm:border-b-0 sm:border-e"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary/10 text-primary ring-1 ring-primary/15">
            <Store size={21} strokeWidth={1.8} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-extrabold">دنبال خریدار بیشتر هستید؟</span>
            <span className="mt-0.5 block text-[11px] leading-5 text-muted-foreground">
              همکاران فروش آیمچ شبکهٔ خریداران صنف شما را دارند؛ آن‌ها را پیدا کنید و پیشنهاد
              همکاری بدهید.
            </span>
          </span>
        </Link>

        {/* صاحبان شبکه — به درخواست نقش */}
        <Link
          href={user ? '/panel/sales-partner' : '/partners'}
          className="group flex items-center gap-4 bg-card p-5 transition-colors hover:bg-secondary/60"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-emphasis/10 text-emphasis ring-1 ring-emphasis/20">
            <Handshake size={21} strokeWidth={1.8} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-extrabold">شبکهٔ خریداران دارید؟</span>
            <span className="mt-0.5 block text-[11px] leading-5 text-muted-foreground">
              همکار فروش شوید؛ شبکهٔ خود را بسازید و از فروش کالاهای تأمین‌کنندگان پورسانت
              بگیرید.
            </span>
          </span>
        </Link>
      </div>
    </section>
  );
}
