import { imagesMigrateHandler } from '@/lib/images-migrate-handler';

/**
 * POST /images-migrate — ارکستراتور «مهاجرت تصاویر آروان» (۲۹-۱۲).
 *
 * مسیر فعال پروداکشن — بیرونِ /api چون انجین‌اکسِ پروداکشن /api/* را مستقیم
 * به بک‌اند NestJS پراکسی می‌کرد و روت فرانت هرگز اجرا نمی‌شد (۴۰۴ از خود
 * بک‌اند؛ الگوی همان مشکل /revalidate در ۲۳-۱۲). پنل دیتا ایمپورت
 * (arvan-migrate-manager) همین مسیر را صدا می‌زند. منطق مشترک در
 * src/lib/images-migrate-handler.ts — مسیر قدیمی /api/admin/images-migrate
 * هم همان را اجرا می‌کند (برای dev/سازگاری).
 */
export const dynamic = 'force-dynamic';
export const POST = imagesMigrateHandler;
