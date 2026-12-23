import { CatalogCardSkeleton } from '@/app/product-list/product-filter-parts';
import { Bone, HeaderSkeleton } from '@/components/shared/page-skeletons';

/**
 * لودینگ سگمنت /product-filter (۲۳-۱۲ — بازگشت فیلتر پیشرفته به این روت).
 * عین /product-list/loading.tsx: با این boundary ناوبری بلافاصله کامیت
 * می‌شود (آدرس همان لحظه عوض می‌شود و اسکلتون هم‌شکلِ صفحهٔ نهایی
 * می‌نشیند تا HTML استریم شود) — الگوی درخواستی مالک: «سریع برو به
 * صفحهٔ مقصد و انتظارِ رندر را همان‌جا با لودینگ نشان بده».
 */

export default function Loading() {
  return (
    <>
      <HeaderSkeleton />

      <main className="flex-1">
        <div className="mx-auto w-full max-w-[1240px] px-3 pt-2 sm:px-4 lg:px-5 lg:pt-3">
          {/* موبایل: نوار فیلدر/سورت */}
          <div className="flex items-center gap-2 py-3 lg:hidden">
            <Bone className="h-10 flex-1" />
            <Bone className="h-10 w-20" />
          </div>

          <div className="grid items-start gap-4 py-3 lg:grid-cols-[276px_minmax(0,1fr)] lg:py-4">
            {/* سایدبار دسکتاپ: جعبهٔ جستجوی دسته + درخت + فیلترها */}
            <aside className="hidden lg:block">
              <Bone className="h-11 w-full" />
              <div className="mt-3 space-y-2.5">
                {Array.from({ length: 10 }).map((_, i) => (
                  <Bone key={i} className={`h-5 ${i % 3 === 2 ? 'w-3/4' : 'w-full'}`} />
                ))}
              </div>
              <Bone className="mt-4 h-40 w-full" />
            </aside>

            {/* ستون نتایج: نوار شمارش/سورت + گرید کارت‌ها (همان شبکهٔ صفحه) */}
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 pb-3">
                <Bone className="h-3.5 w-28" />
                <Bone className="h-8 w-20" />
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
