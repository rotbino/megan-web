import type { Metadata } from 'next';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { PartnersView } from '@/components/partners/partners-view';
import { getSalesPartnersSSR } from '@/lib/mock/api';

/**
 * همکاران فروش (۳۱-۱۲) — لیست عمومی نقش سوم آیمچ: صاحبان شبکهٔ خریداران.
 * جستجوی تک‌کادویی صنف/شهر/نام؛ فقط همکارانِ «درج‌شده» (شبکه ≥ ۱۰ عضو).
 * ایندکس آزاد — صفحهٔ عمومی و ارزش سئویی دارد (مسیر /partners).
 */
export const revalidate = 60;

export const metadata: Metadata = {
  title: 'همکاران فروش آیمچ — بازاریابان صاحب شبکهٔ خریداران',
  description:
    'دنبال فروش بیشتر هستید؟ همکاران فروش آیمچ شبکهٔ خریداران صنف شما را دارند؛ در لوازم آرایشی، مواد غذایی و هر صنف دیگر، همکار فروش شهر خود را پیدا کنید و با پیشنهاد پورسانت کالای خود را به شبکهٔ او برسانید.',
  alternates: { canonical: '/partners' },
  openGraph: {
    title: 'همکاران فروش آیمچ — بازاریابان صاحب شبکهٔ خریداران',
    description:
      'همکاران فروش، صاحبان شبکهٔ خریداران‌اند؛ آن‌ها را پیدا کنید، پیشنهاد همکاری بدهید و به مشتریان جدید برسید.',
    type: 'website',
    locale: 'fa_IR',
    siteName: 'آیمچ',
  },
};

export default async function PartnersPage() {
  // دیتای اولیهٔ صفحهٔ اول (بدون جستجو) از SSR — بقیهٔ حالت‌ها سمت کلاینت
  const initialData = await getSalesPartnersSSR('', 1);
  return (
    <>
      <Header />
      <main className="flex-1">
        <PartnersView initialData={initialData} />
      </main>
      <Footer />
    </>
  );
}
