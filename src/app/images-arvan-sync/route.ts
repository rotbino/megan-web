import { imagesArvanSyncHandler } from '@/lib/images-arvan-sync-handler';

/**
 * POST /images-arvan-sync — همگام‌سازی پس‌زمینهٔ آپلودهای تازه به باکت imach
 * آروان (۲۹-۱۲ — خواستهٔ مالک: «آپلود در پشت صحنه به آروان هم برود»).
 *
 * مسیر فعال پروداکشن — بیرونِ /api چون انجین‌اکسِ پروداکشن /api/* را مستقیم
 * به بک‌اند NestJS پراکسی می‌کرد و روت فرانت هرگز اجرا نمی‌شد (الگوی همان
 * مشکل /revalidate در ۲۳-۱۲). منطق مشترک در src/lib/images-arvan-sync-handler.ts
 * — مسیر قدیمی /api/images-arvan-sync هم همان را اجرا می‌کند.
 */
export const dynamic = 'force-dynamic';
export const POST = imagesArvanSyncHandler;
