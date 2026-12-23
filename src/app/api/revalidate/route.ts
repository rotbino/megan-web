import { revalidateHandler } from '@/lib/revalidate-handler';

/**
 * مسیر قدیمی وبهوک ابطال کش — /api/revalidate (۲۲-۱۲).
 * (۲۳-۱۲) در پروداکشن انجین‌اکس /api/* را مستقیم به بک‌اند NestJS
 * می‌دهد و این مسیر هرگز صدا نمی‌خورد؛ نسخهٔ فعال کنارِ همین است:
 * /revalidate (بیرون از /api). این فایل برای سازگاری دولپ/لوکال‌های
 * قدیمی ماند و همان منطق مشترک را اجرا می‌کند.
 */
export const POST = revalidateHandler;
