import { CityDirectorySkeleton, HeaderSkeleton } from '@/components/shared/page-skeletons';

/**
 * (۱۵-۱۲ دور ۴ — ناوبری فوری) لودینگ سگمنت /city — دایرکتوری «همه شهرها».
 *
 * مقصد دکمهٔ رنگی «همه شهرها» در باکس شهرهای صفحهٔ اول؛ این سگمنت لیست
 * کامل استان/شهرها را با revalidate=3600 سمت سرور می‌گیرد. کش گرم که باشد
 * ناوبری فوری است، اما بازدید اول/سرد بدون boundary صفحهٔ مبدأ را قفل
 * می‌کند. با این اسکلت (عنوان + کارت‌های استان با چیپ‌های شهر) کلیک
 * همان لحظه به صفحهٔ مقصد می‌رود و انتظار همان‌جا نمایش داده می‌شود —
 * هم‌الگوی /product-filter از دور ۳.
 */
export default function Loading() {
  return (
    <>
      <HeaderSkeleton />
      <main className="flex-1">
        <CityDirectorySkeleton />
      </main>
    </>
  );
}
