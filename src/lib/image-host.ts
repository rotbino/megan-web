/**
 * ── سوییچر منبع تصاویر — آروان (arvan) | سرور لوکال (local) ───────────────────
 * (۲۹-۱۲ — خواستهٔ مالک: «تصاویر از آروان بیان یا از خود سرور، بصورت سوییچر»)
 *
 * (۳۰-۱۲ — مالک: «انتقال تصاویر به آروان کامل شد؛ متغیر را روی آروان بگذار»)
 * پیش‌فرض از این پس «arvan» است — باکت آین‌همهٔ کامل دیسک پارس‌پک است و
 * هدفِ کاهش بار سرور هم فقط با سرو از آروان برآورده می‌شود. برگشتِ موقت
 * به پارس‌پک = .env فرانت: IMAGE_SOURCE=local + ری‌استارت (فایل‌های پارس‌پک
 * سرِ جایشان ماندند؛ هرگز پاک نشدند).
 *
 * قرارداد URL (بعد از مهاجرت): DB مسیرهای «نسبی» مثل /uploads/products/1/abc.webp
 * ذخیره می‌کند؛ این‌جا در لحظهٔ رندر به مقصدِ فعال تبدیل می‌شود:
 *  • arvan → https://imach.s3.ir-central1.arvanstorage.ir/uploads/… (تخلیهٔ
 *    ترافیک از سرور یک‌هسته‌ای؛ فایل‌ها immutable کش می‌شوند)
 *  • local → همان /uploads/… (مروگر از خود دامنه/لوکال می‌گیرد؛ روی سرور nginx،
 *    در dev ری‌رایت next.config → بک‌اند)
 * URLهای «مطلق» (ردیف‌های مهاجرت‌نشده یا CDNهای بیرونی) دست‌نخورده می‌گذرند —
 * پس سوییچ هیچ‌وقت چیزی را نمی‌شکند.
 *
 * سوییچ: IMAGE_SOURCE=arvan|local در .env فرانت + ری‌استارت (بدون rebuild)؛
 * مقدار برای سمت کلاینت با یک اسکریپت کوچک در app/layout تزریق می‌شود
 * (window.__IMACH_IMAGE_SOURCE__) تا HTML سرور و کلاینت هم‌ارزش بمانند.
 */

export type ImageSourceMode = 'arvan' | 'local';

/** آدرس عمومی باکت imach — کلیدهای امضای S3 هیچ‌وقت به این فایل نمی‌آیند */
export const ARVAN_PUBLIC_BASE = (
  process.env.ARVAN_PUBLIC_BASE || 'https://imach.s3.ir-central1.arvanstorage.ir'
).replace(/\/+$/, '');

/**
 * مود فعال — سمت سرور/env: پیش‌فرض «arvan» (۳۰-۱۲، پس از «انتقال کامل»)؛
 * فقط مقدار صریح «local» برمی‌گرداند به پارس‌پک. یک تابع جدا تا کدهای
 * سمت سرور (هندلر همگام‌سازی آروان و…) همان پیش‌فرض را ببینند و
 * نمایش و همگام‌سازی هرگز از هم جدا نشوند.
 */
export function serverImageSourceMode(): ImageSourceMode {
  return process.env.IMAGE_SOURCE === 'local' ? 'local' : 'arvan';
}

/** مود فعال — کلاینت از مقدار تزریق‌شدهٔ layout، سرور از env */
export function imageSourceMode(): ImageSourceMode {
  if (typeof window !== 'undefined') {
    const v = (window as unknown as { __IMACH_IMAGE_SOURCE__?: string }).__IMACH_IMAGE_SOURCE__;
    if (v === 'arvan' || v === 'local') return v;
  }
  return serverImageSourceMode();
}

/**
 * رزولوشن URL تصویر برای رندر — همهٔ <img>/<Image>ها از این تابع رد می‌شوند.
 * (۳۱-۱۲ — باگ «تصویر در جزئیات آگهی لود نمی‌شود»):
 * تشخیص بر اساس «مسیر» است نه مبدأ — هر URLای که مسیرش با /uploads/ شروع
 * شود فایلِ خودِ ماست (نسبی، مطلقِ imach.ir از دوران ایمپورت، یا مطلقِ باکت
 * آروان) و مثل بقیهٔ آگهی‌ها از مود فعال سرو می‌شود:
 *  • arvan → https://imach.s3.ir-central1.arvanstorage.ir/uploads/…
 *  • local → همان /uploads/… (nginx / ری‌رایت)
 * URLهای بیرونی واقعی (CDNهای دیگر) دست‌نخورده می‌گذرند. اگر بایتِ فایلِ
 * قدیمی هنوز روی آروان ننشسته باشد، فالبک سراسری (use-image-fallback)
 * همان لحظه از ایمچ می‌خواند — تصویر هرگز خالی نمی‌ماند.
 */
export function imgSrc(url?: string | null): string {
  if (!url) return '';
  if (/^data:|^blob:/i.test(url)) return url;
  const p = uploadsPathOf(url) ?? (/^\/?uploads\//i.test(url) ? (url.startsWith('/') ? url : `/${url}`) : null);
  if (p) {
    return imageSourceMode() === 'arvan' ? `${ARVAN_PUBLIC_BASE}${p}` : p;
  }
  return url; // URL مطلق بیرونی یا مسیر استاتیک فرانت — همان‌طور
}

/** فالبک لوکال برای یک src رزولو‌شده — فقط وقتی از باکت آروان می‌آید.
 * مصرف‌کنندگان در onError یک‌بار از ایمچ می‌خوانند (خواستهٔ مالک ۳۱-۱۲:
 * «اگر روی آروان بود به آروان و اگر نبود از ایمچ بخونه»). */
export function arvanToLocalFallback(src: string): string | null {
  if (typeof src !== 'string' || !src.startsWith(`${ARVAN_PUBLIC_BASE}/uploads/`)) return null;
  return src.slice(ARVAN_PUBLIC_BASE.length);
}

/**
 * هندلر مشترک onError برای همهٔ <img>های آپلودی (کارت‌ها، گالری، پنل‌ها):
 *  ۱) src از باکت آروان است و فالبک نزده شده → همان‌جا از ایمچ بخوان
 *     (srcset/sizes پاک می‌شوند — مرورگر در حضور srcset به src نگاه نمی‌کند؛
 *     درس آزمون مرورگر ۳۱-۱۲). فالبک سراسری (ImageFallbackTracker) بعداً
 *     با پرچم fb رد می‌شود — دوگانه‌نویسی ممکن نیست.
 *  ۲) فالبک در جریان است (fb=1 — چه از این هندلر چه از فالبک سراسری؛ ترتیب
 *     رسیدن این هندلر و میکروتسکِ سراسری تضمین‌نشده است) → هیچ کاری نکن؛
 *     عکسِ دارای فالبک هرگز مخفی نمی‌شود.
 *  ۳) فالبکی نیست (مود local یا منبع بیرونی یا فایل غایب از هر دو) →
 *     پنهان‌سازی تمیز (قاب خالی — خواستهٔ مالک ۲۱-۱۲).
 */
export function applyImgFallback(el: HTMLImageElement): void {
  const local = arvanToLocalFallback(el.src);
  if (local) {
    if (el.dataset.fb !== '1') {
      el.dataset.fb = '1';
      el.removeAttribute('srcset');
      el.removeAttribute('sizes');
      el.src = local;
    }
    return;
  }
  if (el.dataset.fb === '1') return; // فالبک در جریان — ارورِ همان بار اول
  el.style.visibility = 'hidden';
}

/** مطلق‌سازی برای og:image / JSON-LD / schema — نسبی‌ها به دامنهٔ سایت وصل می‌شوند */
export function imgSrcAbsolute(url?: string | null): string {
  const u = imgSrc(url);
  if (/^https?:\/\//i.test(u)) return u;
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://imach.ir').replace(/\/+$/, '');
  return `${base}${u}`;
}

/** مسیر نسبیِ پس از /uploads از یک URL آپلودی بک‌اند — برای sync پس‌زمینهٔ آروان */
export function uploadsPathOf(url?: string | null): string | null {
  if (!url) return null;
  const m = String(url).match(/^(?:https?:\/\/[^/]+)?(\/uploads\/[^\s?#]+)$/i);
  return m ? m[1] : null;
}
