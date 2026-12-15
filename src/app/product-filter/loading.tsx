import { CatalogCardSkeleton } from './product-filter-parts';

/**
 * (۱۵-۱۲ دور ۳ — ناوبری فوری، خواستهٔ مالک) لودینگ سگمنت /product-filter.
 *
 * تا قبل از این فایل، کلیکِ لینک دسته از صفحهٔ اول (یا هر صفحهٔ دیگری)
 * تا تکمیلِ رندرِ سمتِ سرورِ همین روتِ داینامیک روی «صفحهٔ مبدا» می‌ماند —
 * App Router ناوبری را تا رسیدن پاسخ RSC کامیت نمی‌کند و چون این سگمنت
 * loading.tsx نداشت، مرورگر چیزی برای نمایش فوری نداشت → ۱-۲ ثانیه
 * هیچ بازخوردی روی صفحهٔ مبدا و بعد یک‌باره عوض شدن صفحه («حس گیر
 * کردن»؛ روت قدیمی /product-list این فایل را داشت و سگمنت جدید نداشت).
 *
 * با این boundary ناوبری بلافاصله کامیت می‌شود: آدرس/URL همان لحظه
 * عوض می‌شود، کاربر «می‌رود» به صفحهٔ مقصد و همین اسکلتون هم‌شکلِ
 * صفحهٔ نهایی (هدر + سایدبار + نوار شمارش + گرید کارت‌ها) آن‌جا می‌نشیند
 * تا HTML استریم شود — دقیقاً الگوی درخواستی مالک: «سریع برو به صفحهٔ
 * مقصد و انتظارِ رندر را همان‌جا با لودینگ نشان بده».
 *
 * اسکلتون‌ها فقط div با animate-pulse هستند؛ این فایل سروری است و هیچ
 * hook/مرورگری ندارد و searchParams هم نمی‌خواهد (سرعت خود boundary).
 */

const pulse = 'animate-pulse rounded bg-muted';

export default function Loading() {
  return (
    <>
      {/* اسکلت هدر — هم‌قد نوار واقعی: لوگو + جعبهٔ جستجو + آیکون‌ها */}
      <header className="sticky top-0 z-50 border-b border-border bg-card">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-3 px-3 sm:px-4 lg:h-16 lg:px-5">
          <div className={`h-8 w-28 ${pulse}`} />
          <div className={`hidden h-10 flex-1 sm:block ${pulse}`} />
          <div className="flex items-center gap-2">
            <div className={`h-8 w-16 ${pulse}`} />
            <div className={`h-8 w-16 ${pulse}`} />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto w-full max-w-[1240px] px-3 pt-2 sm:px-4 lg:px-5 lg:pt-3">
          {/* موبایل: نوار فیلدر/سورت */}
          <div className="flex items-center gap-2 py-3 lg:hidden">
            <div className={`h-10 flex-1 ${pulse}`} />
            <div className={`h-10 w-20 ${pulse}`} />
          </div>

          <div className="grid items-start gap-4 py-3 lg:grid-cols-[276px_minmax(0,1fr)] lg:py-4">
            {/* سایدبار دسکتاپ: جعبهٔ جستجوی دسته + درخت + فیلترها */}
            <aside className="hidden lg:block">
              <div className={`h-11 w-full ${pulse}`} />
              <div className="mt-3 space-y-2.5">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className={`h-5 ${i % 3 === 2 ? 'w-3/4' : 'w-full'} ${pulse}`} />
                ))}
              </div>
              <div className={`mt-4 h-40 w-full ${pulse}`} />
            </aside>

            {/* ستون نتایج: نوار شمارش/سورت + گرید کارت‌ها (همان شبکهٔ صفحه) */}
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 pb-3">
                <div className={`h-3.5 w-28 ${pulse}`} />
                <div className={`h-8 w-20 ${pulse}`} />
              </div>
              <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 12 }).map((_, i) => (
                  <CatalogCardSkeleton key={i} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
