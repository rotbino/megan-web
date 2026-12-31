'use client';

/**
 * بازگشت هوشمند (۳۱-۱۲ خواستهٔ مالک) — «در یک جمله: عمل بک را انجام بده»:
 * اگر صفحهٔ قبلی داخل همین سایت بوده (پرچمِ NavTracker، ناوبری SPA)،
 * router.back() واقعی می‌زند و کاربر دقیقاً به همان صفحه‌ای برمی‌گردد که
 * از آن آمده — کاتالوگ، لیست نتایج جستجو، پروفایل… — با همان اسکرول و
 * فیلترها. ورود مستقیم/بیرونی (گوگل، تلگرام، لینک اشتراکی) → فالبک امن.
 */

import { useRouter } from 'next/navigation';

const FLAG = 'imach:internalNav';

export function useSmartBack(fallback: string) {
  const router = useRouter();
  return () => {
    if (typeof window === 'undefined') {
      router.push(fallback);
      return;
    }
    let internal = false;
    try {
      internal = sessionStorage.getItem(FLAG) === '1';
    } catch {
      /* حالت خصوصی — به‌عنوان ورود بیرونی رفتار می‌کنیم */
    }
    if (internal && window.history.length > 1) router.back();
    else router.push(fallback);
  };
}
