'use client';

/**
 * کادر «همکاران فروش» در صفحهٔ اول (خواستهٔ مالک ۲۷-۱۲): تبلیغ همکاران
 * فروش برای فروشندگان — «تامین‌کننده هستی اما زمان کافی برای مدیریت
 * محصولات و فروش در آیمچ نداری؟ از همکاران فروش آیمچ کمک بگیر.»
 * با تصویر اختصاصی + دکمهٔ رفتن به لیست همکاران.
 */

import Link from 'next/link';
import { ArrowLeft, Handshake, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function SalesPartnerBanner() {
  return (
    <section aria-labelledby="sp-banner" className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
      <div className="grid overflow-hidden rounded-xl border bg-card shadow-[0_1px_3px_rgba(0,0,0,0.05)] sm:grid-cols-2">
        {/* متن — راست (RTL: اول) */}
        <div className="flex flex-col justify-center p-5 sm:p-8">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-primary">
            <Handshake size={14} />
            همکاران فروش آیمچ
          </p>
          <h2 id="sp-banner" className="mt-2 text-base font-extrabold leading-7 sm:text-xl sm:leading-9">
            تامین‌کننده هستی، اما خودت زمانِ کافی برای مدیریت محصولات و فروش در آیمچ نداری؟
          </h2>
          <p className="mt-2.5 text-xs leading-6 text-muted-foreground sm:text-[13px] sm:leading-7">
            از همکاران فروش آیمچ کمک بگیر؛ ویزیتورهای بازار که این‌بار آنلاین هم برای تو بازاریابی می‌کنند —
            با شبکهٔ مشتریان در شهرها و صنف‌های مختلف. هم برای خودشان درآمد می‌سازند و هم فروش تو را چند برابر
            می‌کنند. میزان پورسانت هم با توافق خودتان تعیین می‌شود.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button asChild className="rounded-md">
              <Link href="/sales-partners">
                <Store size={15} />
                مشاهدهٔ همکاران فروش
                <ArrowLeft size={14} />
              </Link>
            </Button>
            <Button asChild variant="ghost" className="rounded-md text-xs text-muted-foreground">
              <Link href="/panel/partner">شبکهٔ مشتریان دارم؛ همکار فروش می‌شوم</Link>
            </Button>
          </div>
        </div>

        {/* تصویر — چپ */}
        <div className="relative order-first h-40 bg-gradient-to-l from-primary/10 to-secondary/40 sm:order-none sm:h-full sm:min-h-56">
          <img
            src="/images/home/sales-partner-banner.webp"
            alt="همکار فروش آیمچ در حال معرفی کالا به شبکهٔ مشتریان"
            className="absolute inset-0 size-full object-cover"
            loading="lazy"
          />
        </div>
      </div>
    </section>
  );
}
