'use client';

import { useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { imgSrc, arvanToLocalFallback } from '@/lib/image-host';

/**
 * تصویر محصول — next/image (الزام پروژه: بهینه‌سازی + lazy + preload هوشمند).
 * کارت‌ها تامبنیل ۴۰۰px را می‌کشند (سرعت)؛ صفحه جزئیات تصویر اصلی ۱۶۰۰px.
 *
 * بدون عکس (خواستهٔ مالک ۲۱-۱۲ — جایگزین policy تصویر پیش‌فرض ۲۰-۱۲):
 * «هیچ چیزی نشان نده؛ همان بک‌گراند کانتینر خودش به‌اندازه‌ای زیباست» —
 * نه placeholder، نه آیکون، نه alt زشت. والدِ همهٔ فراخوانی‌ها relative
 * با ابعاد ثابت است؛ لایهٔ خالی absolute inset-0 دقیقاً جای fill را می‌گیرد
 * و هیچ لرشی در چیدمان نمی‌اندازد.
 *
 * (۳۱-۱۲) فالبک آروان→ایمچ: اگر بایت فایل هنوز روی باکت آروان ننشسته باشد
 * (ردیف‌های مهاجرت‌نشده)، همان لحظه یک‌بار از خود ایمچ خوانده می‌شود —
 * «اگر روی آروان بود به آروان و اگر نبود از ایمچ». عکسِ دارای فالبک هرگز
 * مخفی نمی‌شود؛ فقط عکس‌های بدون‌فالبک قاب خالی تمیز می‌گیرند.
 */
export function ProductImage({
                               photos,
                               thumbs,
                               alt,
                               className,
                               priority = false,
                               sizes = '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 260px',
                             }: {
  photos?: string[];
  /** تامبنیل‌های ۴۰۰px هم‌ترتیب با photos — اولویت دارد (کارت‌ها) */
  thumbs?: string[];
  alt: string;
  className?: string;
  /** فقط برای تصویر LCP اول صفحه */
  priority?: boolean;
  sizes?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [overrideSrc, setOverrideSrc] = useState<string | null>(null);
  const hasThumb = !!(thumbs && thumbs.length > 0);
  const rawSrc = (hasThumb ? thumbs[0] : null) ?? (photos && photos.length > 0 ? photos[0] : null);
  const resolved = imgSrc(rawSrc);
  /** فالبکِ ممکن — فقط در مود arvan برای srcهای باکت (قبل از هر خطا ثابت است) */
  const fallbackLocal = arvanToLocalFallback(resolved);
  const src = overrideSrc ?? resolved;

  if (src && !failed) {
    return (
        <Image
            src={src}
            alt={alt}
            fill
            sizes={sizes}
            priority={priority}
            onError={() => {
              // (۳۱-۱۲) فالبک آروان→ایمچ: «اگر روی آروان نبود از ایمچ بخونه».
              // عکسِ دارای فالبک هرگز مخفی نمی‌شود — فالبک (این‌جا یا سراسری)
              // عهده‌دار است؛ فقط عکس‌های بدون‌فالبک (مود local/منبع بیرونی)
              // قاب خالی تمیز می‌گیرند (خواستهٔ ۲۱-۱۲).
              if (fallbackLocal != null) {
                if (overrideSrc === null) setOverrideSrc(fallbackLocal);
                return;
              }
              setFailed(true);
            }}
            className={cn('bg-muted object-cover', className)}
        />
    );
  }

  // بدون عکس (یا شکست لود) — فقط بک‌گراند سادهٔ کانتینر؛ هیچ تصویری نیست
  return <div aria-hidden className="absolute inset-0 bg-muted" />;
}
