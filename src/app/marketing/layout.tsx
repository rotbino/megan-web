import type { Metadata } from 'next';
import { MarketingShell } from '@/components/marketing/shell';

/**
 * بخش «پنل بازاریابی» — پنل تیم فعال‌سازی کاربران ایمپورت‌شدهٔ باسکول (۳۰-۱۱).
 * جدا از «دیتا ایمپورت» (ابزارهای فنی) و پنل ادمین عمومی؛ کارشناسان فروش با
 * حساب خودشان (role=SUPPORTER) وارد می‌شوند و مدیر ارشد دید کل دارد.
 * noindex مثل بقیهٔ پنل‌های داخلی.
 */
export const metadata: Metadata = {
  title: 'پنل بازاریابی — ایمچ',
  robots: { index: false, follow: false, nocache: true },
};

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return <MarketingShell>{children}</MarketingShell>;
}
