import { bascolCookiesHandler } from '@/lib/bascol-cookies-handler';

/**
 * GET /importer-bascol-cookies — لیست کوکی‌های باسکول؛ مسیر فعال پروداکشن
 * (۲۹-۱۲ دور ۲).
 *
 * بیرونِ /api چون انجین‌اکسِ پروداکشن /api/* را مستقیم به بک‌اند NestJS
 * پراکسی می‌کرد و روت فرانت هرگز اجرا نمی‌شد — پنل آپدیت روی پروداکشن
 * لیست هارد-کد را نمی‌گرفت (الگوی همان مشکل /revalidate در ۲۳-۱۲). منطق
 * مشترک در src/lib/bascol-cookies-handler.ts — مسیر قدیمی
 * /api/importer/bascol-cookies هم همان را اجرا می‌کند (برای dev).
 */
export const dynamic = 'force-dynamic';
export const GET = bascolCookiesHandler;
