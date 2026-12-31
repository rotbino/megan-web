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
 * <img>های صفحه را می‌پوشاند (تگ‌های سادهٔ <img> که onError اختصاصی
 * ندارند — گالری/کارت‌ها خودشان هوشمندتر برخورد می‌کنند).
 * یک‌بار به‌ازای هر تصویر (data-fb) — بدون حلقه.
 */
export function ImageFallbackTracker() {
  useEffect(() => {
    const onError = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLImageElement) || el.dataset.fb === '1') return;
      const local = arvanToLocalFallback(el.src || el.currentSrc || '');
      if (local) {
        el.dataset.fb = '1';
        el.src = local;
      }
    };
    // error روی <img> بابل نمی‌کند → capture در سطح document
    document.addEventListener('error', onError, true);
    return () => document.removeEventListener('error', onError, true);
  }, []);
  return null;
}
