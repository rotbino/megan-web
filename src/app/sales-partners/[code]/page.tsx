import type { Metadata } from 'next';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { PartnerPublicView } from '@/components/sales-partners/partner-public-profile';

/**
 * پروفایل عمومی همکار فروش (/sales-partners/[code]) — «کاتالوگ شخصی» همکار
 * (خواستهٔ مالک ۲۷-۱۲): هویت + آمار شبکه + سابقه/تخصص‌ها + CTA برای
 * فروشندگان (ارسال پیشنهاد همکاری / تماس / چت) + دکمهٔ ذخیره برای
 * خریداران (ذخیره = عضویت در شبکهٔ مشتریان همکار).
 */
export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  return {
    title: `پروفایل همکار فروش | آیمچ`,
    description:
      'پروفایل همکار فروش آیمچ — شبکه مشتریان، سابقه و تخصص‌ها؛ ارسال پیشنهاد همکاری برای فروشندگان. پورسانت با توافق مستقیم دو طرف.',
    robots: { index: true, follow: true },
  };
}

export default async function PartnerPublicPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <>
      <Header />
      <main className="flex-1">
        <PartnerPublicView code={code} />
      </main>
      <Footer />
    </>
  );
}
