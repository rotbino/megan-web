'use client';

import { useEffect } from 'react';
import { arvanToLocalFallback } from '@/lib/image-host';

/**
 * فالبک سراسری تصاویر آروان→ایمچ (۳۱-۱۲) — خواستهٔ مالک:
 * «اگر روی آروان بود به آروان و اگر نبود از ایمچ بخونه.»
 *
 * چرا سراسری: imgSrc همهٔ تصاویر آپلودی را در مود arvan به باکت آروان
 * می‌برد — درست مثل بقیهٔ آگهی‌ها. اما بایتِ ردیف‌های مهاجرت‌نشده (ایمپورت
 * ۲۶–۲۸-۱۲) هنوز روی باکت نیست؛ این شنوندهٔ capture روی document همهٔ
 * <img>های بدون-onError را می‌پوشاند (گالری/کارت‌ها هوشمند خودشان هستند).
 *
 * ترتیب کار: تعویض در «میکروتسک» انجام می‌شود تا هندلرهای onError خودِ
 * کامپوننت‌ها (همزمانیِ همان رویداد) اول کار خودشان را بکنند — اینجا فقط
 * برای تگ‌های سادهٔ <img> که کسی پاسخشان را نمی‌دهد. یک‌بار به‌ازای هر
 * تصویر (data-fb) — بدون حلقه. srcset هم پاک می‌شود چون مرورگر در حضورش
 * به src نگاه نمی‌کند (درس آزمون مرورگر ۳۱-۱۲).
 */
export function ImageFallbackTracker() {
  useEffect(() => {
    const onError = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLImageElement) || el.dataset.fb === '1') return;
      const local = arvanToLocalFallback(el.src || el.currentSrc || '');
      if (!local) return;
      queueMicrotask(() => {
        if (el.dataset.fb === '1') return; // کامپوننت خودش زد (یا قبلاً رد شده)
        el.dataset.fb = '1';
        el.removeAttribute('srcset');
        el.removeAttribute('sizes');
        el.src = local;
      });
    };
    // error روی <img> بابل نمی‌کند → capture در سطح document
    document.addEventListener('error', onError, true);
    return () => document.removeEventListener('error', onError, true);
  }, []);
  return null;
}
