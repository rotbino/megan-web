import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Hero } from '@/components/home/hero';
import { CityBar } from '@/components/home/city-bar';
import { CategoryCards } from '@/components/home/category-cards';
import { LatestProducts } from '@/components/home/latest-products';
import { LatestBuyRequests, LatestPeriodicBuyRequests } from '@/components/home/latest-buy-requests';
import { RfqForm } from '@/components/home/rfq-form';
import { RegisterBanner } from '@/components/home/register-banner';
import { SeoCards } from '@/components/home/seo-cards';
import { JsonLd } from '@/components/shared/json-ld';
import { SITE_URL } from '@/lib/site';

/**
 * صفحه اصلی — ساختار عین صفحه اول پاسکال:
 * هیرو → دسته‌بندی‌های اصلی → جدیدترین محصولات → جدیدترین درخواست‌های خرید →
 * فرم درخواست خرید → بنر ثبت فروشگاه → کارت‌های سئو → فوتر
 */
export default function HomePage() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <Hero />

        <CategoryCards />
        <LatestProducts />
        <LatestBuyRequests />
        <LatestPeriodicBuyRequests />
        <div id="rfq" className="scroll-mt-20 mt-6">
          <RfqForm />
        </div>
        <CityBar />
        <RegisterBanner />
        <SeoCards />
      </main>
      <Footer />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'ایمچ',
          alternateName: ['آیمچ', 'ایمچ', 'imach', 'imach.ir'],
          description: 'بازار خرید و فروش عمده محصولات بدون واسطه',
          potentialAction: {
            '@type': 'SearchAction',
            // (۱۹-۱۲) بازار در /product-list است — هدف مطلق طبق قرارداد گوگل
            target: `${SITE_URL}/product-list?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        }}
      />
      {/* (۱۵-۱۲) نهاد برند — برای رتبه‌گیری جستجوی برند («آیمچ»/«ایمچ»): گوگل با
          alternateName هردو املای رایج فارسی و لاتین را به یک نهاد وصل می‌کند؛
          sameAs بعداً با لینک شبکه‌های اجتماعی واقعی تکمیل می‌شود */}
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'ایمچ',
          alternateName: ['آیمچ', 'ایمچ', 'imach', 'iMach', 'imach.ir'],
          url: SITE_URL,
          logo: `${SITE_URL}/logo2.svg`,
          description:
            'ایمچ (آیمچ) — بازار آنلاین خرید و فروش عمده کالا در ایران؛ ارتباط مستقیم خریداران و فروشندگان عمده بدون واسطه.',
          contactPoint: {
            '@type': 'ContactPoint',
            contactType: 'customer support',
            email: 'support@imach.ir',
            availableLanguage: ['fa'],
          },
        }}
      />
    </>
  );
}
