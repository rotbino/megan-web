import { imagesMigrateHandler } from '@/lib/images-migrate-handler';

/**
 * POST /api/admin/images-migrate — مسیر قدیمی ارکستراتور «مهاجرت تصاویر
 * آروان» (۲۹-۱۲).
 *
 * ⚠ در پروداکشن انجین‌اکس /api/* را مستقیم به بک‌اند NestJS پراکسی می‌کند و
 * این روت هرگز اجرا نمی‌شود — مسیر فعال پروداکشن /images-migrate است (بیرون
 * /api؛ الگوی /revalidate در ۲۳-۱۲). این مسیر برای dev/سازگاری می‌ماند.
 * منطق مشترک: src/lib/images-migrate-handler.ts.
 */
export const dynamic = 'force-dynamic';
export const POST = imagesMigrateHandler;
