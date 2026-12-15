import { CityMarketSkeleton, HeaderSkeleton } from '@/components/shared/page-skeletons';

/**
 * (۱۵-۱۲ دور ۴ — ناوبری فوری) لودینگ سگمنت بازار عمدهٔ شهر — /city/{slug}.
 *
 * ۵۰ چیپِ «بازار عمده شهرها» در صفحهٔ اول همه به این خانواده لینک
 * می‌شوند؛ سگمنت شهر را سمت سرور resolve می‌کند (resolveMarketCity) و با
 * revalidate=300 روی کش سرد، رندر اول می‌تواند ۱-۲ ثانیه طول بکشد — بدون
 * boundary این انتظار روی صفحهٔ مبدأ می‌ماند. این فایل همان الگوی دور ۳
 * (/product-filter) را اینجا می‌آورد: ناوبری فوری + اسکلت هم‌شکل صفحهٔ
 * نهایی (هدر + باکس قهرمان شهر + لیست با سایدبار و گرید کارت‌ها + باکس
 * لینک‌های سئو).
 *
 * این boundary سگمنت‌های عمیق‌تر را هم می‌پوشاند چون فرزندان همین
 * سگمنت‌اند و loading خودشان ندارند:
 *  • /city/{slug}/{pageno} — صفحات ۲ به بعد
 *  • /city/{slug}/category/{categorySlug} (و صفحه‌بندی‌اش) — دسته‌های درون شهر
 */
export default function Loading() {
  return (
    <>
      <HeaderSkeleton />
      <main className="flex-1">
        <CityMarketSkeleton />
      </main>
    </>
  );
}
