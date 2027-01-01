import type { Metadata } from 'next';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { PartnersList } from '@/components/sales-partners/partners-list';
import { SITE_URL } from '@/lib/site';

/**
 * لیست عمومی همکاران فروش (/sales-partners) — خواستهٔ مالک ۲۷-۱۲.
 * بالای لیست، متن معرفی «همکار فروش آیمچ چیست؟» می‌نشیند (متن مالک) تا
 * فروشندگان و همکاران جدید مدل کار را بفهمند. صفحهٔ عمومی و ایندکس‌پذیر.
 */
export const metadata: Metadata = {
  title: 'همکاران فروش آیمچ | شبکه مشتریان در خدمت فروشندگان',
  description:
    'همکاران فروش آیمچ، ویزیتورهای آنلاین بازار هستند؛ با شبکه مشتریان در شهرها و صنف‌های مختلف به شما کمک می‌کنند فروش خود را چند برابر کنید. پورسانت با توافق مستقیم شما و همکار.',
  alternates: { canonical: `${SITE_URL}/sales-partners` },
};

export default function SalesPartnersPage() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <PartnersList />
      </main>
      <Footer />
    </>
  );
}
