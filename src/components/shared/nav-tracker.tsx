'use client';

/**
 * ردیاب ناوبری درون‌برنامه‌ای (۳۱-۱۲ خواستهٔ مالک — «دکمهٔ بازگشت باید عملِ
 * بک را انجام بدهد؛ از هر صفحه‌ای که کاربر به این صفحه آمده با زدنش به همان
 * صفحه برگرده») — در ریشهٔ layout می‌نشیند تا همهٔ صفحات را بپوشاند، از
 * جمله کاتالوگ /c/{id} که هدر آیمچ ندارد و ردیابی قبلی (درونِ Header) آن
 * را نمی‌دید — ریشهٔ باگِ «از کاتالوگ می‌روم جزئیات محصول، دکمهٔ بازگشت
 * به خانه می‌برد».
 *
 *  • ورود سخت (لینک بیرونی/گوگل/تایپ مستقیم؛ nav.type='navigate') →
 *    پرچم داخلی صفر — صفحهٔ مبدا بیرونی است؛ back مرورگر کاربر را از
 *    سایت می‌برد، پس دکمهٔ بازگشت به فالبکِ امن می‌رود.
 *  • هر ناوبری SPA (تغییر pathname داخل برنامه) → پرچم داخلی یک —
 *    صفحهٔ مبدا همین سایت است (کاتالوگ/لیست نتایج/…)؛ back واقعی همان
 *    صفحه را برمی‌گرداند و اسکرول/فیلترها هم زنده می‌مانند.
 *  • ری‌لود (F5) و back/forward پرچم را دست‌نخورده نگه می‌دارند —
 *    سشن ناوبری همان‌جا برقرار است.
 * مصرف‌کننده: useSmartBack (hooks/use-smart-back).
 */

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

const FLAG = 'imach:internalNav';

export function NavTracker() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    try {
      if (first.current) {
        first.current = false;
        const nav = performance.getEntriesByType('navigation')[0] as
          | PerformanceNavigationTiming
          | undefined;
        if (nav?.type === 'navigate') sessionStorage.setItem(FLAG, '0');
      } else {
        // ناوبری درون‌برنامه‌ای — صفحهٔ قبلی همین سایت است
        sessionStorage.setItem(FLAG, '1');
      }
    } catch {
      /* حالت خصوصی مرورگر — sessionStorage در دسترس نیست؛ فالبک امن فعال می‌ماند */
    }
  }, [pathname]);

  return null;
}
