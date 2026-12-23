import { revalidateHandler } from '@/lib/revalidate-handler';

/**
 * وبهوک ابطال کش — مسیر فعال پروداکشن /revalidate (۲۳-۱۲).
 *
 * (۲۳-۱۲) از /api/revalidate به این‌جا منتقل شد: انجین‌اکسِ پروداکشن
 * مسیر /api/* را مستقیم به بک‌اند NestJS پراکسی می‌کند و وبهوکِ قدیمی
 * هرگز به نکست نمی‌رسید (۴۰۴ بی‌صدا از خود بک‌اند؛ ابطالِ فوری آگهی/
 * سایت‌مپ فقط به TTL یک‌ساعتهٔ ISR تکیه می‌کرد). این مسیر بیرونِ /api
 * است و مستقیم به همین اپ می‌رسد. منطق مشترک در
 * src/lib/revalidate-handler.ts — مسیر قدیمی /api/revalidate هم
 * همان را اجرا می‌کند (بک‌اند fallback می‌زند).
 */
export const POST = revalidateHandler;
export const PUT = revalidateHandler;
