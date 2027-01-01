import { permanentRedirect } from 'next/navigation';

/**
 * مسیر قدیمی /partners (نسخهٔ ۳۱-۱۲ صبح) — با بازطراحی سادهٔ مالک (عصر ۳۱-۱۲)
 * همه‌چیز به /sales-partners رفت: لیست عمومی + پروفایل با «کد» عمومی.
 * ریدایرکت دائم برای لینک‌های اشتراک‌گذاری‌شده و ایندکس گوگل.
 */
export default function LegacyPartnersRedirect() {
  permanentRedirect('/sales-partners');
}
