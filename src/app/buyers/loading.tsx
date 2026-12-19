import { BuyersSkeleton, HeaderSkeleton } from '@/components/shared/page-skeletons';

/**
 * (۱۵-۱۲ دور ۴ — ناوبری فوری) لودینگ سگمنت /buyers و /buyers/{pageno}.
 *
 * «خریداران عمده» جزو لینک‌های مستقیم هدر/صفحهٔ اول است؛ سگمنت دیتای اولیه
 * را سمت سرور (serverPost /buyers/directory با کش ۶۰ثانیه‌ای) می‌گیرد و
 * بدون boundary، کلیک از هر صفحه‌ای تا رسیدن پاسخ روی صفحهٔ مبدأ می‌ماند
 * — همان «حس گیر کردن» ۱-۲ ثانیه‌ای که دور ۳ برای /product-filter حل شد.
 * این فایل همان الگو را اینجا می‌آورد: URL بلافاصله عوض می‌شود و اسکلت
 * هم‌شکل صفحهٔ نهایی (سایدبار دسته‌ها + کارت جستجو + ردیف‌های خریدار)
 * تا رسیدن HTML استریمی جای آن می‌نشیند. سگمنت‌های [pageno] هم فرزندِ همین
 * سگمنت‌اند و همین boundary را به ارث می‌برند.
 */
export default function Loading() {
  return (
    <>
      <HeaderSkeleton />
      <main className="flex-1">
        <BuyersSkeleton />
      </main>
    </>
  );
}
