import type { Metadata } from 'next';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { SellersFeed } from '@/components/sellers/sellers-feed';

/**
 * صفحهٔ «فروشندگان» خریدار (خواستهٔ مالک ۱۸-۱۱) — فید شخصی‌شدهٔ آگهی‌های
 * فروش بر اساس درخواست‌های خرید دوره‌ای و فوری کاربر؛ دادهٔ شخصی است →
 * ایندکس موتور جستجو ممنوع (عین صفحات پنل).
 *
 * (بازخورد مالک ۱۸-۱۱ دور ۲): هدر/فوتر سایت مثل بقیهٔ صفحات عمومی
 * (الگوی /services) — قبلاً صفحهٔ /sellers بدون هدر بود.
 */
export const revalidate = 60; // (۲۸-۱۲) رنگ برند از ادمین — صفحهٔ ایستا هر ۶۰ث خودتازه شود تا رنگ جدید در همهٔ صفحات بنشیند

export const metadata: Metadata = {
  title: 'فروشندگان مطابق درخواست‌های خرید شما | آیمچ',
  description:
    'تامین‌کنندگان و آگهی‌های فروش عمده مطابق با درخواست‌های خرید دوره‌ای و فوری شما — با تطابق حجم خرید، نزدیکی و تازگی.',
  robots: { index: false, follow: false },
};

export default function SellersPage() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <SellersFeed />
      </main>
      <Footer />
    </>
  );
}
