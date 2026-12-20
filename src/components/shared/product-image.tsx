'use client';

import { useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

/**
 * تصویر محصول — next/image (الزام پروژه: بهینه‌سازی + lazy + preload هوشمند).
 * کارت‌ها تامبنیل ۴۰۰px را می‌کشند (سرعت)؛ صفحه جزئیات تصویر اصلی ۱۶۰۰px.
 * جایگزین پیش‌فرض (خواستهٔ مالک ۲۰-۱۲): وقتی عکس نیست یا لود نشد، به‌جای
 * آیکون/alt زشت، یک تصویر پیش‌فرض ساده و تمیز (/images/product-placeholder)
 * می‌نشیند — alt خالی می‌ماند تا تولتیپ متن روی تصویر نیاید.
 */
const PLACEHOLDER = '/images/product-placeholder.png';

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
  const src = (hasThumb ? thumbs[0] : null) ?? (photos && photos.length > 0 ? photos[0] : null);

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
            unoptimized={hasThumb}
            className={cn('bg-muted object-cover', className)}
        />
    );
  }

  // بدون عکس (یا شکست لود) — تصویر پیش‌فرض تمیز؛ alt خالی = بدون تولتیپ
  return (
      <Image
          src={PLACEHOLDER}
          alt=""
          fill
          sizes={sizes}
          priority={priority}
          aria-hidden
          className={cn('bg-muted object-contain', className)}
      />
  );
}