import { HeaderSkeleton, SearchesSkeleton } from '@/components/shared/page-skeletons';

/**
 * (۱۵-۱۲ دور ۴ — ناوبری فوری) لودینگ سگمنت /searches — «جستجوهای کاربران».
 *
 * لینک فوتر صفحهٔ اول؛ این سگمنت کاملاً سمت سرور می‌سازد (خواندن لاگ
 * جستجو + گوگل و ساخت جهان عبارت‌ها) و بازدید سرد بدون boundary روی
 * صفحهٔ مبدأ منتظر می‌ماند. با این اسکلت (عنوان + نوار فیلتر + گرید
 * عبارت‌ها + صفحه‌بندی) کلیک فوری به مقصد می‌رود و انتظار همان‌جا با
 * لودینگ نشان داده می‌شود — هم‌الگوی /product-filter از دور ۳.
 */
export default function Loading() {
  return (
    <>
      <HeaderSkeleton />
      <main className="flex-1">
        <SearchesSkeleton />
      </main>
    </>
  );
}
