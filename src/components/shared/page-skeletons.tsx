/**
 * اسکلت صفحات لیست — «لودینگ داخل صفحه» به‌جای انجماد روی کلیک (خواستهٔ مالک ۱۷-۱۱):
 * ناوبری با Next/App Router وقتی loading.tsx نداره، منتظر رندر کامل سمت سرور
 * می‌مونه و کاربر حس گیر کردن دارد؛ این اسکلت با ابعاد و چیدمانِ همان صفحهٔ
 * واقعی (سایدبار ۲۶۰px + گرید ۳/۴ ستونه + کارت افقی موبایل) جای خالی را
 * از همان لحظهٔ کلیک پر می‌کند — حس lazy-loading.
 */

/** یک بلوک خاکستری تپنده (دور ۴: export شد — loading.tsx سگمنت‌ها هم می‌گیرند) */
export function Bone({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-md bg-muted ${className}`} aria-hidden />;
}

/** اسکلت کارت محصول — دسکتاپ: عکس ۴:۳ + متن‌ها؛ موبایل: کارت افقی */
function CardSkeleton() {
  return (
    <div className="overflow-hidden rounded-md border bg-card">
      <div className="flex flex-1 md:block">
        <Bone className="h-28 w-28 shrink-0 md:aspect-[4/3] md:h-auto md:w-full" />
        <div className="flex min-w-0 flex-1 flex-col gap-2 p-3 md:p-3.5">
          <Bone className="h-4 w-4/5" />
          <Bone className="h-3 w-2/5" />
          <div className="flex flex-col gap-1">
            <Bone className="h-3 w-3/5" />
            <Bone className="h-3 w-2/5" />
          </div>
          <Bone className="mt-auto h-8 w-full" />
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-border/70 px-3 py-2 md:hidden">
        <Bone className="h-3 w-16" />
        <Bone className="h-3 w-12" />
      </div>
    </div>
  );
}

/** اسکلت کامل صفحهٔ لیست محصولات — /product-list و تمام زیرمسیرهایش */
export function ProductListSkeleton({ cards = 12 }: { cards?: number }) {
  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-4 lg:grid-cols-[260px_1fr] lg:px-6 lg:py-6">
      {/* سایدبار فیلترها — فقط دسکتاپ */}
      <aside className="hidden self-start rounded-md border bg-card lg:block" aria-hidden>
        <div className="space-y-3 border-b p-4">
          <Bone className="h-4 w-24" />
          <Bone className="h-8 w-full" />
        </div>
        <div className="space-y-3 p-4">
          <Bone className="h-4 w-20" />
          <Bone className="h-3.5 w-full" />
          <Bone className="h-3.5 w-4/5" />
          <Bone className="h-3.5 w-3/5" />
        </div>
        <div className="space-y-3 p-4">
          <Bone className="h-4 w-16" />
          <Bone className="h-3.5 w-full" />
          <Bone className="h-3.5 w-2/3" />
        </div>
      </aside>

      {/* نوار مرتب‌سازی + گرید کارت‌ها */}
      <div className="min-w-0">
        <div className="mb-4 flex items-center justify-between rounded-md border bg-card px-4 py-2.5">
          <Bone className="h-4 w-40" />
          <div className="hidden items-center gap-2 md:flex">
            <Bone className="h-7 w-20" />
            <Bone className="h-7 w-20" />
          </div>
        </div>
        {/* موبایل: کارت افقی تک‌ستونه؛ دسکتاپ: ۳/۴ ستونه — عین گرید واقعی */}
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
          {Array.from({ length: cards }, (_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * اسکلت «فقط ستون لیست» — صفحهٔ دسته (خواستهٔ مالک ۱۷-۱۱): هدر/فوتر و
 * سایدبار فیلترها از layout می‌آیند و در ناوبری بین دسته‌ها سر جایشان
 * می‌مانند؛ این اسکلت داخل ستون لیستِ layout دسته می‌نشیند (والدش خودش
 * space-y-4 دارد) و جای نوارها + گرید را همان لحظهٔ کلیک پر می‌کند.
 */
export function ListingColumnSkeleton({ cards = 12 }: { cards?: number }) {
  return (
    <>
      {/* نوار فیلتر و مرتب‌سازی — موبایل */}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto border-b border-border/70 px-4 pb-2.5 lg:hidden" aria-hidden>
        <Bone className="h-8.5 w-20 shrink-0" />
        <Bone className="h-8.5 w-24 shrink-0" />
        <Bone className="h-8.5 w-16 shrink-0" />
      </div>

      {/* نوار بالا — دسکتاپ: چیپ‌ها + مرتب‌سازی */}
      <div className="hidden flex-wrap items-center justify-between gap-3 rounded-md border bg-card p-3 lg:flex" aria-hidden>
        <Bone className="h-4.5 w-44" />
        <div className="flex items-center gap-2">
          <Bone className="h-7 w-20" />
          <Bone className="h-7 w-20" />
        </div>
      </div>

      {/* گرید کارت‌ها — موبایل تک‌ستونه، دسکتاپ ۳/۴ ستونه */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
        {Array.from({ length: cards }, (_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </>
  );
}

/** اسکلت صفحهٔ جزئیات آگهی — گالری + ستون اطلاعات */
export function ProductViewSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-4 lg:px-6 lg:py-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
        <div className="space-y-3">
          <Bone className="aspect-[4/3] w-full" />
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Bone key={i} className="aspect-square w-full" />
            ))}
          </div>
        </div>
        <div className="space-y-4 rounded-md border bg-card p-4">
          <Bone className="h-6 w-4/5" />
          <Bone className="h-4 w-2/5" />
          <div className="space-y-2.5">
            <Bone className="h-3.5 w-full" />
            <Bone className="h-3.5 w-full" />
            <Bone className="h-3.5 w-3/5" />
          </div>
          <Bone className="h-11 w-full" />
          <Bone className="h-11 w-full" />
        </div>
      </div>
    </div>
  );
}

// ─── اسکلت‌های سکشن‌های پایین صفحهٔ آگهی (استریم/لیزی‌لود ۱۸-۱۱) ───────────────
// صفحهٔ جزئیات کالا فقط با «مشخصات کالا + فروشنده» بالا می‌آید؛ این اسکلت‌ها
// جای سکشن‌های زیر صفحه را پر می‌کنند تا دیتای استریمی/لیزی برسد (خواستهٔ
// مالک ۱۸-۱۱: کاربر تأخیر را متوجه نشود، سئو با استریم SSR حفظ می‌شود).

/** اسکلت ریل افقی «محصولات دیگر فروشنده» — هم پیش‌نمایش LazyOnView،
 *  هم حالت لودینگ خود ریل؛ کارت‌های تخت هم‌شکل کارت واقعی */
export function RailSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <section className="mx-auto max-w-7xl px-4 lg:px-6" aria-busy="true" aria-hidden>
      <Bone className="mb-4 h-6 w-52" />
      <div className="flex gap-2.5 overflow-hidden">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="flex w-56 shrink-0 flex-col md:w-60 [&>div]:flex-1">
            <CardSkeleton />
          </div>
        ))}
      </div>
    </section>
  );
}

/** اسکلت بخش «نظرات کاربران» — دو کارت نظر هم‌شکل نظرات واقعی */
export function ReviewsSkeleton({ cards = 2 }: { cards?: number }) {
  return (
    <section className="mx-auto max-w-7xl px-4 lg:px-6" aria-busy="true" aria-hidden>
      <div className="mb-4 flex items-center justify-between gap-2">
        <Bone className="h-6 w-64" />
        <Bone className="h-4 w-24" />
      </div>
      <div className="grid gap-2.5 lg:grid-cols-2">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="rounded-md border bg-card p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Bone className="size-9 shrink-0 rounded-full" />
                <div className="space-y-1.5">
                  <Bone className="h-3.5 w-24" />
                  <Bone className="h-2.5 w-16" />
                </div>
              </div>
              <Bone className="h-4 w-20" />
            </div>
            <Bone className="mt-3 h-3 w-full" />
            <Bone className="mt-1.5 h-3 w-3/5" />
          </div>
        ))}
      </div>
    </section>
  );
}

/** اسکلت گرید «محصولات مشابه» — ۸ کارت در گرید ۳/۴ ستونه */
export function SimilarSkeleton({ cards = 8 }: { cards?: number }) {
  return (
    <section className="mx-auto max-w-7xl px-4 lg:px-6" aria-busy="true" aria-hidden>
      <Bone className="mb-4 h-6 w-40" />
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
        {Array.from({ length: cards }, (_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </section>
  );
}

/** اسکلت «جستجوهای مرتبط» — جعبهٔ چیپ‌های متن‌ی */
export function RelatedLinksSkeleton() {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-8 lg:px-6" aria-busy="true" aria-hidden>
      <div className="rounded-lg border bg-card p-4 lg:p-5">
        <Bone className="h-5 w-56" />
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
          {['w-32', 'w-44', 'w-28', 'w-40', 'w-36', 'w-48', 'w-24', 'w-40'].map((w, i) => (
            <Bone key={i} className={`h-3.5 ${w}`} />
          ))}
        </div>
        <Bone className="mt-5 h-4 w-52" />
      </div>
    </section>
  );
}

/** اسکلت لیست درخواست‌های خرید — کارت‌های ردیفی */
export function BuyRequestsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-4 lg:px-6 lg:py-6">
      <div className="mb-4 flex items-center justify-between">
        <Bone className="h-7 w-56" />
        <Bone className="h-8 w-32" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="rounded-md border bg-card p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 space-y-2.5">
                <Bone className="h-4.5 w-2/5" />
                <Bone className="h-3.5 w-3/5" />
                <div className="flex gap-2">
                  <Bone className="h-6 w-16" />
                  <Bone className="h-6 w-20" />
                </div>
              </div>
              <Bone className="h-9 w-24" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── ناوبری فوری ۱۵-۱۲ دور ۴ — بقیهٔ روت‌های داینامیکِ لینک‌شده از صفحهٔ اول ──
// دور ۳ loading.tsx را به /product-filter برد و «حس گیر کردن» آن مسیر را
// گرفت؛ اما صفحهٔ اول به روت‌های داینامیک دیگری هم لینک می‌دهد که هنوز
// boundary نداشتند (باکس «بازار عمده شهرها» → /city و /city/{slug}،
// «خریداران» → /buyers، فوتر → /searches). این اسکلت‌ها همان الگو را به
// همهٔ آن‌ها می‌آورند تا روی هیچ کلیکِ صفحهٔ اول انتظارِ رندر روی مبدأ
// نماند.

/** اسکلت هدر چسبان — هم‌قد و هم‌چیدمان نوار واقعی (لوگو + جستجو + آیکون‌ها) */
export function HeaderSkeleton() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card">
      <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-3 px-3 sm:px-4 lg:h-16 lg:px-5">
        <Bone className="h-8 w-28" />
        <Bone className="hidden h-10 flex-1 sm:block" />
        <div className="flex items-center gap-2">
          <Bone className="h-8 w-16" />
          <Bone className="h-8 w-16" />
        </div>
      </div>
    </header>
  );
}

/** اسکلت «خریداران عمده» — /buyers و /buyers/{pageno}:
 *  سایدبار دسته‌ها (دسکتاپ) + کارت جستجو/فیلتر + ردیف‌های کارت خریدار */
export function BuyersSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-4 lg:grid-cols-[260px_1fr] lg:px-6 lg:py-6">
      {/* سایدبار دسته‌بندی‌ها — فقط دسکتاپ */}
      <aside className="hidden self-start lg:block" aria-hidden>
        <div className="rounded-md border bg-card p-4">
          <Bone className="h-4 w-24" />
          <Bone className="mt-3 h-8 w-full" />
          <div className="mt-4 space-y-2.5">
            {Array.from({ length: 10 }, (_, i) => (
              <Bone key={i} className={`h-3.5 ${i % 3 === 2 ? 'w-4/5' : 'w-full'}`} />
            ))}
          </div>
        </div>
      </aside>

      <div className="min-w-0 space-y-4">
        {/* کارت جستجو + فیلترهای دوره/استان/شهر */}
        <div className="rounded-md border bg-card p-3 sm:p-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <Bone className="h-10 flex-1" />
            <Bone className="h-10 w-32" />
          </div>
          <div className="mt-2.5 hidden flex-wrap gap-2 lg:flex">
            <Bone className="h-9 w-[150px]" />
            <Bone className="h-9 w-[130px]" />
            <Bone className="h-9 w-[130px]" />
          </div>
        </div>

        {/* ردیف‌های خریدار — عین BookEntryCard: آواتار + نام + جملهٔ نیاز + دکمه */}
        <ul className="space-y-3">
          {Array.from({ length: rows }, (_, i) => (
            <li key={i} className="rounded-md border bg-card p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Bone className="size-10 rounded-full" />
                      <Bone className="h-4 w-28" />
                    </div>
                    <Bone className="h-5 w-14 rounded-full" />
                  </div>
                  <Bone className="mt-3 h-3.5 w-11/12" />
                  <div className="mt-1.5 flex gap-4">
                    <Bone className="h-3 w-20" />
                    <Bone className="h-3 w-24" />
                  </div>
                </div>
                <Bone className="h-9 w-28" />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** اسکلت دایرکتوری «همه شهرها» — /city: عنوان + کارت استان‌ها با چیپ‌های شهر */
export function CityDirectorySkeleton({ provinces = 6 }: { provinces?: number }) {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-4 lg:px-6 lg:pt-6">
      <Bone className="h-7 w-64 lg:h-8 lg:w-72" />
      <Bone className="mt-2 h-3.5 w-full max-w-3xl" />

      <div className="mt-5 space-y-3 pb-4">
        {Array.from({ length: provinces }, (_, p) => (
          <section key={p} className="rounded-lg border border-border/70 bg-card p-4 shadow-sm lg:p-5" aria-hidden>
            <Bone className="h-4.5 w-32" />
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
              {Array.from({ length: 8 + ((p * 5) % 9) }, (_, c) => (
                <Bone key={c} className={`h-5 ${['w-12', 'w-16', 'w-14', 'w-20', 'w-10', 'w-24'][c % 6]}`} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** اسکلت «بازار عمده شهر» — /city/{slug} و همهٔ زیرمسیرهایش (صفحه‌بندی/دسته):
 *  باکس قهرمان شهر + لیست عین صفحهٔ فیلتر + باکس لینک‌های سئو. این boundary
 *  سگمنت‌های عمیق‌تر ([pageno] و category/[categorySlug]) را هم می‌پوشاند
 *  چون فرزندان همین سگمنت‌اند. */
export function CityMarketSkeleton() {
  return (
    <>
      {/* باکس قهرمان: آیکون + عنوان/توضیح + چیپ شمارش آگهی */}
      <div className="mx-auto max-w-7xl px-4 pt-4 lg:px-6 lg:pt-6">
        <div className="rounded-lg border border-border/70 bg-card p-4 shadow-sm lg:p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
            <div className="flex items-center gap-3 lg:gap-3.5">
              <Bone className="size-10 rounded-lg lg:size-11" />
              <div>
                <Bone className="h-6 w-44 lg:w-52" />
                <Bone className="mt-2 h-3 w-64 lg:w-80" />
              </div>
            </div>
            <Bone className="h-7 w-24 rounded-full" />
          </div>
        </div>
      </div>

      {/* لیست — چیدمان عین صفحهٔ فیلتر: سایدبار ۲۶۰px + گرید کارت‌ها */}
      <ProductListSkeleton />

      {/* باکس لینک‌های سئو: بازار شهرهای دیگر */}
      <div className="mx-auto max-w-7xl px-4 pb-8 pt-6 lg:px-6">
        <div className="rounded-lg border bg-card p-4 lg:p-5" aria-hidden>
          <Bone className="h-4.5 w-44" />
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
            {Array.from({ length: 12 }, (_, i) => (
              <Bone key={i} className={`h-3.5 ${['w-24', 'w-28', 'w-32', 'w-20'][i % 4]}`} />
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

/** اسکلت «جستجوهای کاربران» — /searches: عنوان + نوار فیلتر + گرید عبارت‌ها + صفحه‌بندی */
export function SearchesSkeleton({ rows = 18 }: { rows?: number }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 lg:px-6 lg:py-8">
      <Bone className="h-7 w-56 lg:h-8 lg:w-72" />

      {/* نوار فیلتر — چهار فیلد + دکمهٔ اعمال */}
      <div className="mt-5 flex flex-wrap items-end gap-2 rounded-lg border bg-card p-3 sm:gap-3" aria-hidden>
        <Bone className="h-9 w-36" />
        <Bone className="h-9 w-28" />
        <Bone className="h-9 w-24" />
        <Bone className="h-9 w-52" />
        <Bone className="h-9 w-24" />
      </div>

      {/* گرید عبارت‌ها — دو/سه ستونه عین لیست واقعی */}
      <div className="mt-5">
        <div className="mb-2.5 flex items-center gap-2">
          <Bone className="h-5 w-28" />
          <Bone className="h-3.5 w-14" />
        </div>
        <ul className="grid grid-cols-1 gap-x-4 rounded-lg border bg-card p-2 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: rows }, (_, i) => (
            <li key={i} className="flex items-center justify-between gap-2.5 px-2.5 py-1.5">
              <Bone className={`h-4 ${i % 4 === 3 ? 'w-24' : 'w-40'}`} />
              <Bone className="h-3 w-10" />
            </li>
          ))}
        </ul>

        {/* صفحه‌بندی */}
        <div className="mt-4 flex items-center justify-center gap-1.5">
          <Bone className="h-8 w-16" />
          {Array.from({ length: 4 }, (_, i) => (
            <Bone key={i} className="h-8 min-w-8" />
          ))}
          <Bone className="h-8 w-14" />
        </div>
      </div>
    </div>
  );
}
