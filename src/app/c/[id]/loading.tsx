import { Bone } from '@/components/shared/page-skeletons';

/**
 * (۲۸-۱۲ — ناوبری فوری، خواستهٔ مالک) لودینگ سگمنت /c/[id] (کاتالوگ).
 *
 * بدون این فایل، کلیک «کاتالوگ محصولات» از جزئیات آگهی تا کامل‌شدن رندرِ
 * سروری روی صفحهٔ مبدا می‌ماند (حسِ گیر کردن ۲ ثانیه‌ای). با boundary
 * ناوبری بلافاصله کامیت می‌شود و این اسکلتون هم‌شکل صفحهٔ نهایی — هدرِ
 * چسبانِ کاتالوگ + بنرِ هیروی فروشنده + سه جعبهٔ آمار + گرید کارت‌ها —
 * تا استریم HTML جای آن را می‌گیرد.
 */

export default function Loading() {
  return (
    <>
      {/* هدر کاتالوگ — چسبان، هم‌ارتفاع h-14 همان CatalogHeader */}
      <header className="sticky top-0 z-40 border-b bg-card/95">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Bone className="size-9 rounded-lg" />
            <div className="space-y-1.5">
              <Bone className="h-3.5 w-32" />
              <Bone className="h-2.5 w-20" />
            </div>
          </div>
          {/* دو دکمهٔ هدر — ذخیره + اشتراک‌گذاری (هم‌شکل CatalogHeader جدید) */}
          <div className="flex items-center gap-1.5">
            <Bone className="h-9 w-16 rounded-lg sm:w-[112px]" />
            <Bone className="h-9 w-16 rounded-lg sm:w-[104px]" />
          </div>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 pt-4 lg:px-6 lg:pt-6">
          {/* هیروی فروشنده — بنر + هویت */}
          <div className="overflow-hidden rounded-lg bg-card shadow-[0_1px_8px_rgba(0,0,0,0.1)]">
            <Bone className="h-36 w-full rounded-none" />
            <div className="-mt-10 flex items-end gap-4 px-4 pb-4">
              <Bone className="size-20 rounded-xl border-4 border-card" />
              <div className="space-y-2">
                <Bone className="h-5 w-44" />
                <Bone className="h-3 w-28" />
              </div>
            </div>
          </div>

          {/* نوار بخش‌ها */}
          <div className="mt-4 flex items-center gap-3 border-b pb-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Bone key={i} className={`h-8 ${i === 0 ? 'w-24' : 'w-16'}`} />
            ))}
          </div>

          {/* آمار + گرید کارت‌ها */}
          <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-md border bg-card p-4 text-center">
                <Bone className="mx-auto size-5 rounded-full" />
                <Bone className="mx-auto mt-2 h-4 w-16" />
                <Bone className="mx-auto mt-1.5 h-2.5 w-12" />
              </div>
            ))}
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-xl border bg-card">
                <Bone className="aspect-[4/3] w-full rounded-none" />
                <div className="space-y-2 p-3">
                  <Bone className="h-4 w-4/5" />
                  <Bone className="h-3 w-2/5" />
                  <Bone className="h-8 w-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}
