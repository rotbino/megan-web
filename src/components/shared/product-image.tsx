'use client';

import { useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { imgSrc } from '@/lib/image-host';

/**
 * تصویر محصول — next/image (الزام پروژه: بهینه‌سازی + lazy + preload هوشمند).
 * کارت‌ها تامبنیل ۴۰۰px را می‌کشند (سرعت)؛ صفحه جزئیات تصویر اصلی ۱۶۰۰px.
 *
 * بدون عکس (خواستهٔ مالک ۲۱-۱۲ — جایگزین policy تصویر پیش‌فرض ۲۰-۱۲):
 * «هیچ چیزی نشان نده؛ همان بک‌گراند کانتینر خودش به‌اندازه‌ای زیباست» —
 * نه placeholder، نه آیکون، نه alt زشت. والدِ همهٔ فراخوانی‌ها relative
 * با ابعاد ثابت است؛ لایهٔ خالی absolute inset-0 دقیقاً جای fill را می‌گیرد
 * و هیچ لرشی در چیدمان نمی‌اندازد.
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
  const hasThumb = !!(thumbs && thumbs.length > 0);
  const src = imgSrc((hasThumb ? thumbs[0] : null) ?? (photos && photos.length > 0 ? photos[0] : null));

  if (src && !failed) {
    return (
        <Image
            src={src}
            alt={alt}
            fill
            sizes={sizes}
            priority={priority}
            onError={() => setFailed(true)}
            // F5: تامبنیل ۴۰۰px از قبل با sharp بهینه شده و با Cache-Control:
            // immutable از CDN آروان سرو می‌شود — پاس مستقیم به‌جای hop بهینه‌ساز
            // (ـ300-500ms سرد به‌ازای هر تصویر) = LCP سریع‌تر در لیست‌ها.
            // (۲۹-۱۲) در مود local تامبنیل نسبی از خود اپ سرو می‌شود (ری‌رایت
            // /uploads) — همان پاس مستقیم درست است.
            unoptimized={hasThumb}
            className={cn('bg-muted object-cover', className)}
        />
    );
  }

  // بدون عکس (یا شکست لود) — فقط بک‌گراند سادهٔ کانتینر؛ هیچ تصویری نیست
  return <div aria-hidden className="absolute inset-0 bg-muted" />;
}
