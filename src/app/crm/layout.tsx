import type { Metadata } from 'next';
import { CrmShell } from '@/components/crm/shell';

/**
 * بخش «سی‌آرام دعوت» — پنل تیم فعال‌سازی کاربران ایمپورت‌شدهٔ باسکول (۳۰-۱۱).
 * جدا از «دیتا ایمپورت» (ابزارهای فنی) و پنل ادمین عمومی؛ پشتیبان‌ها با
 * حساب خودشان (role=SUPPORTER) وارد می‌شوند و مدیر ارشد دید کل دارد.
 * noindex مثل بقیهٔ پنل‌های داخلی.
 */
export const metadata: Metadata = {
  title: 'سی‌آرام دعوت — ایمچ',
  robots: { index: false, follow: false, nocache: true },
};

export default function CrmLayout({ children }: { children: React.ReactNode }) {
  return <CrmShell>{children}</CrmShell>;
}
