import Link from 'next/link';
import { Compass, Home, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProductHeader } from '@/components/products/product-header';

/**
 * (۳۱-۱۲ خواستهٔ مالک) ۴۰۴ اختصاصی مسیر آگهی — «صفحهٔ جزئیات جز صفحات اصلی
 * نیست؛ فوتر آیمچ اصلا لازم ندارد». تا امروز notFound() آگهیِ حذف‌شده/نشانی
 * نادرست به not-found «ریشه» می‌افتاد که هدر و فوتر کامل آیمچ دارد؛ این
 * مرزِ اختصاصی همان زبان سندیِ صفحهٔ آگهی را می‌دهد: هدر بازگشت خود صفحه +
 * پیام کوتاه + دو دکمه — بدون هیچ چیز از اپِ اصلی.
 *
 * این مرز در هر دو حالت جایگزینِ ریشه می‌نشیند: notFound() خود صفحه (آگهی
 * حذف‌شده یا شناسهٔ نامعتبر) و fallback استریم‌شدهٔ permanentRedirect نشانی‌های
 * قدیمی گوگل (لینک‌های غیرکنونیکال پس از flush فقط از سمت کلاینت هدایت
 * می‌شوند و جایگزینِ ریشه در payload همین مرز است).
 */
export default function ProductNotFound() {
  return (
    <>
      <ProductHeader title="آگهی پیدا نشد" url="" />
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
        <span className="grid size-16 place-items-center rounded-md bg-primary/10 text-primary">
          <Compass size={30} />
        </span>
        <h1 className="text-2xl font-extrabold">این آگهی پیدا نشد!</h1>
        <p className="max-w-sm text-sm leading-6 text-muted-foreground">
          ممکن است آگهی حذف شده یا نشانی‌اش تغییر کرده باشد. از بازار عمده آیمچ
          ادامه دهید یا درخواست خرید ثبت کنید.
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button asChild className="rounded-md">
            <Link href="/product-list">
              <Store size={16} />
              بازار عمده
            </Link>
          </Button>
          <Button asChild variant="outline" className="rounded-md">
            <Link href="/">
              <Home size={16} />
              صفحه اصلی
            </Link>
          </Button>
        </div>
      </main>
    </>
  );
}
