import { ProductViewSkeleton, HeaderSkeleton } from '@/components/shared/page-skeletons';

/**
 * (۲۸-۱۲ — ناوبری فوری، خواستهٔ مالک) لودینگ سگمنت /product-view/[...parts].
 *
 * مشکل گزارش‌شده: «کلیک روی دکمهٔ کاتالوگ/آگهی → دو ثانیه مکث روی صفحهٔ مبدا
 * و بعد رفتن». علتش App Router است: ناوبری تا رسیدن پاسخ RSC کامیت
 * نمی‌شود؛ سگمنت loading.tsx نداشت → مرورگر هیچ بازخوردی نداشت تا رندرِ
 * سمتِ سرور تمام شود. با این boundary URL همان لحظه عوض می‌شود، کاربر
 * «می‌رود» به مقصد و اسکلتون هم‌شکلِ صفحهٔ نهایی (هدر + گالری + کارت
 * مشخصات) تا استریم HTML می‌نشیند — الگوی همان کاری که دور ۳/۴ برای
 * /product-filter و /buyers انجام شد.
 */

export default function Loading() {
  return (
    <>
      <HeaderSkeleton />
      <main className="flex-1">
        <ProductViewSkeleton />
      </main>
    </>
  );
}
