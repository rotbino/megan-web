'use client';

/**
 * هدر اختصاصی کاتالوگ (خواستهٔ مالک ۱۰-۱۱ دور ۳) — به‌جای هدر بزرگ آیمچ
 * (جستجو/لینک‌ها) در صفحهٔ کاتالوگ کاربر می‌آید؛ این صفحه سند بازاریابی
 * خودِ فروشنده است و نباید کاربرِ مشتری را به جستجوی آیمچ دعوت کند.
 *  • سمت راست: لوگوی آیمچ (کلیک → صفحهٔ اول سایت؛ خواستهٔ مالک ۲۸-۱۲:
 *    «آیکون آیمچ به جای آیکون فروشنده قرار بگیرد و کلیکش برود به صفحهٔ
 *    اول آیمچ؛ لوگوی فروشنده جای دیگری دارد») + نام برند + بج «کاتالوگ»
 *  • سمت چپ: اشتراک‌گذاری (Web Share / کپی)
 *  • (۲۸-۱۲) دکمهٔ بازگشت حذف شد — «جای خیلی بد و غلطی» بود؛ مرورگر
 *    خودش دکمهٔ Back دارد و این‌جا صفحهٔ مقصدِ لینک‌های اشتراک‌گذاری است،
 *    نه صفحهٔ واسط.
 * (۲۸-۱۲ برندبوک v8) لهجهٔ رنگی همیشه رنگ برند آیمچ است — توکن CSS
 * ‏--catalog-accent که globals.css روی var(--primary) (قرمز دیواری)
 * ثابت کرده؛ دیگر رنگ دلخواه فروشنده‌ای وجود ندارد.
 */

import { BrandLogo } from '@/components/shared/brand';
import { CatalogSaveButton } from '@/components/products/catalog-save-button';
import { useToast } from '@/hooks/use-toast';
import { BookOpen, Share2 } from 'lucide-react';
import Link from 'next/link';
import { absoluteUrl } from '@/lib/use-origin';

export function CatalogHeader({
  brandName,
  brandIcon,
  brandLogo,
  sellerUserName,
  sharePath,
}: {
  brandName: string;
  brandIcon: string;
  /** (۲۸-۱۲) لوگوی دلخواه فروشنده — جای آیکون فروشنده در هدر کاتالوگ */
  brandLogo?: string | null;
  /** (۳۱-۱۲) userName صاحب کاتالوگ — کلید «ذخیره کاتالوگ» در هدر */
  sellerUserName: string;
  /** مسیر نسبی کاتالوگ (مثل /c/{id}) — موقع اشتراک‌گذاری با
   *  location صفحهٔ فعلی مطلق می‌شود (خواستهٔ مالک ۱۰-۱۱ دور ۴) */
  sharePath?: string;
}) {
  const { toast } = useToast();

  const share = async () => {
    // لینک از location میزبانیِ فعلی ساخته می‌شود — نه دامنهٔ کانفیگ
    const url = sharePath ? absoluteUrl(sharePath) : (typeof window !== 'undefined' ? window.location.href : '');
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: brandName, url });
        return;
      } catch {
        return; // کاربر لغو کرد
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url).catch(() => {});
      toast({ description: 'لینک کاتالوگ کپی شد.' });
    }
  };

  return (
    <header
      className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85"
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 lg:px-6">
        {/* هویت برند — لوگوی آیمچ (کلیک → خانه) + نام برند + بج کاتالوگ */}
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/"
            title="آیمچ — صفحهٔ اول"
            aria-label="آیمچ — صفحهٔ اول"
            className="shrink-0 rounded-lg transition-opacity hover:opacity-80"
          >
            <BrandLogo size="sm" className="h-8" />
          </Link>
          <div className="hidden h-8 w-px shrink-0 bg-border sm:block" aria-hidden />
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-2">
              {/* لوگوی دلخواه فروشنده (۲۸-۱۲) — به‌جای آیکون برند؛ بدون لوگو
                  فقط نام برند می‌ماند (لوگوی آیمچ خودش سمت راست هست) */}
              {brandLogo && (
                <img
                  src={brandLogo}
                  alt=""
                  aria-hidden
                  className="h-8 w-auto max-w-28 shrink-0 rounded object-contain"
                />
              )}
              <p className="truncate text-sm font-extrabold sm:text-[15px]">{brandName}</p>
            </div>
            <p
              className="mt-0.5 hidden items-center gap-1 text-[10.5px] font-medium text-muted-foreground sm:inline-flex"
            >
              <BookOpen size={11} />
              کاتالوگ آنلاین
            </p>
          </div>
        </div>

        {/* اقدام‌ها — (۳۱-۱۲ خواستهٔ مالک) «ذخیره کاتالوگ» روی هدر، کنار
            اشتراک‌گذاری، کاملاً واضح و در دسترس؛ آبی پیش از ذخیره، سبز پس
            از آن — صاحب کاتالوگ دکمه را نمی‌بیند (CatalogSaveButton) */}
        <div className="flex shrink-0 items-center gap-1.5">
          <CatalogSaveButton sellerUserName={sellerUserName} variant="header" />
          <button
            type="button"
            onClick={share}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold text-white shadow-sm transition-[filter] hover:brightness-95"
          >
            <Share2 size={15} />
            <span className="hidden sm:inline">اشتراک گذاری</span>
          </button>
        </div>
      </div>
    </header>
  );
}
