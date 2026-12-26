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
 * رنگ برند از CSS var ‏--catalog-accent می‌آید که ریشهٔ صفحه ست کرده؛
 * بدون رنگ دلخواه، همان تم نقره‌ای آیمچ برقرار می‌ماند.
 */

import { BrandLogo } from '@/components/shared/brand';
import { catalogIcon } from '@/lib/catalog-brand';
import { useToast } from '@/hooks/use-toast';
import { BookOpen, Share2 } from 'lucide-react';
import Link from 'next/link';
import { absoluteUrl } from '@/lib/use-origin';

export function CatalogHeader({
  brandName,
  brandIcon,
  brandColor,
  brandLogo,
  sharePath,
}: {
  brandName: string;
  brandIcon: string;
  brandColor: string | null;
  /** (۲۸-۱۲) لوگوی دلخواه فروشنده — جای آیکون فروشنده در هدر کاتالوگ */
  brandLogo?: string | null;
  /** مسیر نسبی کاتالوگ (مثل /c/{id}) — موقع اشتراک‌گذاری با
   *  location صفحهٔ فعلی مطلق می‌شود (خواستهٔ مالک ۱۰-۱۱ دور ۴) */
  sharePath?: string;
}) {
  const { toast } = useToast();
  const { Icon } = catalogIcon(brandIcon);
  void Icon; // آیکون فروشنده دیگر در هدر نیست (خواستهٔ ۲۸-۱۲) — brandIcon برای بک‌اند و ProfileHero می‌ماند
  const accent = brandColor || undefined; // CSS var --catalog-accent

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
      style={accent ? { borderColor: `${accent}55` } : undefined}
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
              <BookOpen size={11} style={accent ? { color: accent } : undefined} />
              کاتالوگ آنلاین
            </p>
          </div>
        </div>

        {/* اقدام‌ها — اشتراک‌گذاری */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={share}
            className="flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold text-white shadow-sm transition-[filter] hover:brightness-95"
            style={{ backgroundColor: accent ?? 'var(--primary)' }}
          >
            <Share2 size={15} />
            <span className="hidden sm:inline">اشتراک گذاری</span>
          </button>
        </div>
      </div>
    </header>
  );
}
