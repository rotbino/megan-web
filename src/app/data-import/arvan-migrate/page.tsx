import type { Metadata } from 'next';
import { ArvanMigrateManager } from '@/components/data-import/arvan-migrate-manager';

/**
 * صفحهٔ «مهاجرت تصاویر آروان» — دیتا ایمپورت (۲۹-۱۲):
 * تبدیل WebP + انتقال به باکت imach آروان + بازنویسی نسبی DB — همه از پنل،
 * با تست چشمی آخرین آگهی و مهاجرت resumeپذیر. گارد نقش ارشد داخل DataImportShell.
 */
export const metadata: Metadata = {
  title: 'مهاجرت تصاویر آروان — دیتا ایمپورت آیمچ',
  robots: { index: false, follow: false, nocache: true },
};

export default function DataImportArvanMigratePage() {
  return <ArvanMigrateManager />;
}
