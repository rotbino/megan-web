import { imagesArvanSyncHandler } from '@/lib/images-arvan-sync-handler';

/**
 * POST /api/images-arvan-sync — مسیر قدیمی همگام‌سازی پس‌زمینهٔ آپلودهای
 * تازه به آروان (۲۹-۱۲).
 *
 * ⚠ در پروداکشن انجین‌اکس /api/* را مستقیم به بک‌اند NestJS پراکسی می‌کند و
 * این روت هرگز اجرا نمی‌شود — مسیر فعال پروداکشن /images-arvan-sync است
 * (بیرون /api؛ الگوی /revalidate در ۲۳-۱۲). این مسیر برای dev/سازگاری
 * می‌ماند. منطق مشترک: src/lib/images-arvan-sync-handler.ts.
 */
export const dynamic = 'force-dynamic';
export const POST = imagesArvanSyncHandler;
