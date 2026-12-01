/**
 * لیست کوکی‌های باسکول — هارد-کد در فایل JSON کنار همین ماژول (خواستهٔ مالک ۱-۱۲ شب).
 *
 * • (۱-۲) این ماژول فقط در روتِ سروری src/app/api/importer/bascol-cookies/route.ts
 *   استفاده می‌شود — مقدار کوکی‌ها هرگز وارد باندل/چانک‌های مرورگر نمی‌شود؛
 *   صفحهٔ آپدیت آن را با همان روتِ محافظت‌شده (نشست مدیر ارشد) می‌گیرد.
 * • هر کوکی روزی ۳۰ شماره می‌دهد؛ گرفتن گروهی به‌ترتیبِ همین لیست مصرف‌شان می‌کند
 *   و قبل از کوکی بعدی IP باید عوض شده باشد (مودال تعویض IP خودش باز می‌شود).
 * • کوکی جدید/جایگزین: فایل bascol-cookies.json را ویرایش کنید — در dev سرور
 *   خودکار و فوری اعمال می‌شود؛ در بیلد production نیاز به rebuild دارد.
 * • هر سبک کپی پذیرفته می‌شود (با/بدون «Cookie:»، خط‌به‌خط، فاصله‌های اضافه) —
 *   همین‌جا نرمال می‌شود؛ تکراری‌ها با هویت user_phone رد می‌شوند.
 */
import raw from './bascol-cookies.json';

const file = raw as { _comment?: string; cookies?: unknown };

/** نرمال‌سازی یک کوکی — بدون پیشوند «Cookie:»، بدون خط تازه، فاصله‌های تکراری یکی */
function normalizeCookie(c: string): string {
  return c
    .replace(/^\s*cookie\s*:\s*/i, '')
    .replace(/\r?\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** هویت کوکی برای ردِ تکراری‌ها — جفتِ یادآور user_phone */
function cookieIdentityOf(c: string): string {
  return c.match(/user_phone=([^;\s]+)/i)?.[1] ?? c;
}

/** لیست کوکی‌های باسکول — فقط‌خواندنی از فایل؛ خالی یعنی گرفتن موبایل کار نمی‌کند */
export const BASCOL_COOKIES: string[] = Array.isArray(file.cookies)
  ? (file.cookies as unknown[])
      .filter((c): c is string => typeof c === 'string')
      .map(normalizeCookie)
      .filter(Boolean)
      .filter((c, i, arr) => arr.findIndex((x) => cookieIdentityOf(x) === cookieIdentityOf(c)) === i)
  : [];
