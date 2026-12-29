'use client';

import { useEffect } from 'react';

/**
 * (۳۰-۱۲ خواستهٔ مالک) حذف اسپلش شروع سایت پس از هیدریشن React.
 *
 * اسپلش (لوگوی کامل آیمچ + نوار بارگذاری) در root layout به‌صورت SSR
 * رندر می‌شود و روی محتوای استریم‌شده sits می‌کند تا «صفحهٔ سفیدِ»
 * آهسته‌بالا‌آمدن جای خود را به لوگوی کامل بدهد. بعد از اولین mount کامل
 * (هیدریشن انجام شد یعنی اپ آماده تعامل است) اسپلش با display:none
 * ناپدید می‌شود (گرهٔ DOM می‌ماند تا مغایرت هیدریشن پیش نیاید). تایمر
 * پشتیبان داخل layout اگر هیدریشن به هر دلیل نشد (خطای JS)، اسپلش را
 * به‌هرحال مخفی می‌کند تا محتوای SSR زیرش هرگز گروگان نماند.
 */
export function BootSplashHider() {
  useEffect(() => {
    const el = document.getElementById('imach-boot');
    if (!el) return;
    // display:none و نه remove() — گره درخت React دست‌نخورده می‌ماند تا
    // هیچ مغایرت هیدریشن/reconcile‌ای پیش نیاید؛ اسپلش فقط ناپدید می‌شود
    el.style.display = 'none';
    el.setAttribute('aria-hidden', 'true');
  }, []);
  return null;
}
