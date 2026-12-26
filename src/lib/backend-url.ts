/**
 * آدرس بک‌اند — یک منبع حقیقت برای همهٔ محیط‌ها (خواستهٔ مالک ۱۶-۱۱):
 * «فرانت روی ورسل (imach.ir) همیشه به بک‌اند ورسل وصل شود؛ روی لوکال‌هاست
 * پیش‌فرض بک‌اند لوکالِ در حال اجرای خودم باشد و بتوانم دستی عوضش کنم.»
 * ۱۸-۱۱: اکانت ورسل قبلی (پهنای باند رایگان تمام‌شده) تعطیل شد؛ بک ابری به
 * اکانت جدید منتقل شد → https://imach-back.vercel.app (جایگزین megan-back).
 *
 * ۰۸-۱۲: بک‌اند به سرور اختصاصی پارس‌پک منتقل شد → http://45.159.150.182
 * (همان بک‌اند NestJS + Atlas، فقط میزبان عوض شده است).
 *
 * قواعد (به‌ترتیب):
 *  ۱. استقرار ورسل (متغیر سیستمی VERCEL + NODE_ENV=production) → همیشه و
 *     بدون استثنا بک ابری https://imach-back.vercel.app — حتی اگر فایل .env
 *     چیز دیگری بگوید (فراز از .env کامیت‌شده هم مستقل می‌شود)؛
 *  ۲. لوکال → پیش‌فرض http://127.0.0.1:4000 (همان پورت `bun run start`)؛
 *  ۳. تغییر دستی لوکال: BACKEND_URL را در .env یا .env.local ست کنید
 *     (مثلاً BACKEND_URL=https://imach-back.vercel.app برای اتصال از لوکال
 *     به دیتای ابری) — فقط همان `next dev` را ری‌استارت کنید.
 *
 * کاربران این ماژول: next.config.ts (پروکسی /api + NEXT_PUBLIC_*)،
 * src/lib/api/client.ts (SSR) و src/lib/admin/api.ts (SSR پنل ادمین).
 */

/** بک‌اند پروداکشن (سرور اختصاصی پارس‌پک — از ۰۸-۱۲) — در ورسل همیشه همین.
 *  (۲۸-۱۲) https شد: POSTهای فرانت روی http زده می‌شدند → nginx ریدایرکت 301
 *  می‌داد و بدنهٔ POST در مسیر گم می‌شد → بک‌اند «Body cannot be empty»
 *  می‌گرفت و کاتالوگ‌ها ۵۰۰/۴۰۴ می‌شدند. با https مستقیم به nginx بدون
 *  ریدایرکت می‌رسیم. */
export const PRODUCTION_BACKEND_URL = 'https://imach.ir';

/** بک‌اند لوکال — پیش‌فرض محیط توسعهٔ خودتان */
export const LOCAL_BACKEND_URL = 'http://127.0.0.1:4000';

/** آیا همین حالا روی استقرار واقعی ورسل هستیم؟ (vercel dev شبیه‌سازی نمی‌شود) */
export function isVercelProduction(): boolean {
  return Boolean(process.env.VERCEL) && process.env.NODE_ENV === 'production';
}

/** آدرس بک‌اند فعال — بدون / انتهایی */
export function resolveBackendUrl(): string {
  const clean = (u: string) => u.replace(/\/+$/, '');
  if (isVercelProduction()) {
    // فرار اضطراری برای روز مبادا (مثلاً بک دوم): VERCEL_BACKEND_URL در
    // تنظیمات پروژهٔ ورسل — بدون آن همیشه بک اصلی
    return clean(process.env.VERCEL_BACKEND_URL ?? PRODUCTION_BACKEND_URL);
  }
  // در سرور خودتان (پروداکشن) و لوکال، از BACKEND_URL استفاده می‌شود؛
  // مقدار http://45.159.150.182 خطاست (ریدایرکتِ بدنه‌خوار) — هر بار
  // به https نرمال می‌شود تا حتی .env قدیمی هم امن باشد (۲۸-۱۲)
  const raw = process.env.BACKEND_URL ?? process.env.BACKEND_ORIGIN ?? LOCAL_BACKEND_URL;
  return clean(raw.startsWith('http://45.159.150.182') ? 'https://imach.ir' : raw);
}