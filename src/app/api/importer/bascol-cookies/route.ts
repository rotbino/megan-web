import { bascolCookiesHandler } from '@/lib/bascol-cookies-handler';

/**
 * GET /api/importer/bascol-cookies — مسیر قدیمی لیست کوکی‌های باسکول (۱-۲).
 *
 * ⚠ در پروداکشن انجین‌اکس /api/* را مستقیم به بک‌اند NestJS پراکسی می‌کند و
 * این روت هرگز اجرا نمی‌شود — مسیر فعال پروداکشن /importer-bascol-cookies
 * است (بیرون /api؛ الگوی /revalidate در ۲۳-۱۲). این مسیر برای dev/سازگاری
 * می‌ماند. منطق مشترک: src/lib/bascol-cookies-handler.ts.
 */
export const dynamic = 'force-dynamic';
export const GET = bascolCookiesHandler;
