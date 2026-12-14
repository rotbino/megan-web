import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { ProductFilterClient } from './product-filter-client';
import { CatalogCardSkeleton } from './product-filter-parts';
import { parsePfUrl, pfFilters, pfFiltersKey, pfCanonicalUrl, PF_PER_PAGE, type PfSsr } from './pf-url';
import { serverPost } from '@/lib/api/client';
import { getProvincesSSR } from '@/lib/mock/api';
import { chainOf } from '@/lib/catalog-v2';
import type { CatalogV2List, CatalogV2Tree } from '@/lib/catalog-v2';

/**
 * صفحهٔ فیلتر پیشرفتهٔ عمده — /product-filter (بازطراحی ۲۸-۱۱ «تامینان»):
 * مغزِ جستجوی سایت؛ قرار است جای /product-list و زیرمجموعه‌هایش را بگیرد.
 *
 *  • دیتا: کاتالوگ عمومی v2 (catalog/v2) — آگهی‌های confirmed روی درخت
 *    عمیق جدید (تا خودِ کالا) با فیلتر استان/شهر/جستجو/ویژگی‌های تخصصی
 *    هر دسته (ارث‌بری سطح‌دار)/بازهٔ قیمت/بازهٔ حجم خرید/۵ سورت + شمارش
 *    زندهٔ گزینه‌ها (فاست) از سرور؛
 *  • (۱۵-۱۲ دور ۲ — سوییچ عمومی، خواستهٔ مالک) این صفحه حالا صفحهٔ رسمی
 *    و ایندکس‌پذیر بازار است: کل خانوادهٔ /product-list/* حذف و با ۳۰۸ به
 *    همین‌جا می‌آید (نگهبان src/app/product-list/[[...rest]])، محتوای
 *    تکراری دیگر وجود ندارد و کنونیکال هر URL خودش است (pfCanonicalUrl).
 *
 * (۱۵-۱۲ سرعت لود اولیه — خواستهٔ مالک: «لود اول به‌اندازهٔ کافی سریع
 *  نیست و بعضی وقتها اصلا لود نمی‌شود») ریشهٔ مشکل: کل دیتا بعد از
 * هیدریشن از مرورگر فچ می‌شد — کوئری سرد بک‌اند ۵ تا ۸ ثانیه بود و روی
 * شبکه‌های ناپایدار (موبایل) درخواست گاهی بی‌پایان آویزان می‌ماند و
 * صفحه روی اسکلتون می‌ماند. راه‌حل این نسخه:
 *   ۱) صفحهٔ ۱ لیست + درخت + استان‌ها سمت سرور (لوکال‌هاست بک‌اند، دور از
 *      شبکهٔ ناپایدار کاربر) فچ و داخل HTML seed می‌شوند → کارت‌ها راست در
 *      پاسخ اول می‌آیند؛ کلاینت با همان کلید query initialData می‌گیرد و
 *      درخواست تکراری نمی‌زند؛
 *   ۲) کش ماژول-سطح با TTL ۵ دقیقه و الگوی stale-while-revalidate: فقط
 *      «اولین» بازدیدکنندهٔ هر گره سرد را می‌پردازد؛ بعدی‌ها فوری‌اند و
 *      دادهٔ کهنه پشت‌صحنه تازه می‌شود (TTFB هرگز قربانی ری‌فچ نمی‌شود)؛
 *   ۳) فیلترهای seed باید دقیقاً هم‌کلیدِ فیلترهای کلاینت باشد (pf-url.ts
 *      منبع واحد) وگرنه initialData بی‌اثر می‌شود؛
 *   ۴) میان‌دست‌ها: سوئیچ دسته در سایدبار با هاور از پیش گرم می‌شود
 *      (کلاینت)؛ فچ‌های کاتالوگ سقف زمانی ۲۰-۲۵ ثانیه‌ای دارند که «آویزان
 *      شدن بی‌پایان» را به خطای قابل-تلاش‌دوباره تبدیل می‌کند.
 * درخت/استان‌ها از همان کش دادهٔ نکست (serverPost revalidate) استفاده
 * می‌کنند که root layout هم می‌گیرد → بیلد‌آپ اضافه‌ای به بک‌اند نیست.
 */

// ─── کش ماژول-سطح (per-process) — stale-while-revalidate ──────────────────

interface CacheEntry<T> {
  ts: number;
  data: T;
}

/** لیست — کلید = JSON فیلترها؛ TTL ۵ دقیقه؛ سقف ۴۰ گره (LRU ساده: قدیمی‌ترین حذف) */
const LIST_TTL_MS = 5 * 60_000;
const LIST_MAX_ENTRIES = 40;
const listCache = new Map<string, CacheEntry<CatalogV2List>>();

/** درخت — تک‌مدخل؛ TTL ۳۰ دقیقه (فقط با تغییر دسته‌ها عوض می‌شود) */
const TREE_TTL_MS = 30 * 60_000;
let treeEntry: CacheEntry<CatalogV2Tree> | undefined;

/**
 * لیست صفحهٔ ۱ برای فیلترهای داده‌شده — SWR: اگر مدخل (هرچند کهنه) هست،
 * همان لحظه برگردانده می‌شود و در صورت انقضا پشت‌صحنه تازه می‌شود؛ فقط
 * نبودِ مدخل یعنی انتظار برای فچ سرد (یک بار در عمر کش).
 */
async function cachedList(filtersKey: string, body: Record<string, unknown>): Promise<CatalogV2List | undefined> {
  const hit = listCache.get(filtersKey);
  if (hit) {
    if (Date.now() - hit.ts > LIST_TTL_MS) {
      // کهنه — همین قدیمی را فوراً بده، تازه‌اش پشت‌صحنه بیاید
      void serverPost<CatalogV2List>('/catalog/v2/getList', body, LIST_TTL_MS / 1000)
        .then((d) => listCache.set(filtersKey, { ts: Date.now(), data: d }))
        .catch(() => {});
    }
    return hit.data;
  }
  try {
    const data = await serverPost<CatalogV2List>('/catalog/v2/getList', body, LIST_TTL_MS / 1000);
    if (listCache.size >= LIST_MAX_ENTRIES) {
      const oldest = listCache.keys().next().value;
      if (oldest !== undefined) listCache.delete(oldest);
    }
    listCache.set(filtersKey, { ts: Date.now(), data });
    return data;
  } catch {
    return undefined; // بک‌اند خواب/خطا → صفحه بدون seed رندر می‌شود، کلاینت خودش فچ می‌کند
  }
}

/** درخت v2 — همان GET/POST عمومی که root layout هم می‌خواند (کش دادهٔ نکست مشترک) */
async function cachedTree(): Promise<CatalogV2Tree | undefined> {
  if (treeEntry) {
    if (Date.now() - treeEntry.ts > TREE_TTL_MS) {
      void serverPost<CatalogV2Tree>('/catalog/v2/getTree', {}, 3600)
        .then((d) => {
          treeEntry = { ts: Date.now(), data: d };
        })
        .catch(() => {});
    }
    return treeEntry.data;
  }
  try {
    const data = await serverPost<CatalogV2Tree>('/catalog/v2/getTree', {}, 3600);
    treeEntry = { ts: Date.now(), data };
    return data;
  } catch {
    return undefined;
  }
}

// ─── صفحه ───────────────────────────────────────────────────────────────────

/** پارامترهای URL → searchParams استاندارد (تک‌مقداری) */
function spFromRaw(raw: Record<string, string | string[] | undefined>): URLSearchParams {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) {
    const val = Array.isArray(v) ? v[0] : v;
    if (typeof val === 'string') sp.set(k, val);
  }
  return sp;
}

/**
 * متادیتای لینک‌پذیر (۱۵-۱۲ دور ۲): عنوان/توضیح به دستهٔ فعال یا جستجو
 * وصل می‌شود و کنونیکال خودارجاع است — عین URL نمایشی کلاینت (pfCanonicalUrl
 * منبع واحد؛ «page» عمقِ اسکرول در کنونیکال نمی‌آید). robots: ایندکس باز
 * شد — چون محتوای تکراری با /product-list با ۳۰۸ یک‌طرفه حذف شد.
 */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const state = parsePfUrl(spFromRaw(await searchParams));

  // نام دستهٔ فعال از درخت (کش ۳۰دقیقه‌ای همین پروسه — بدون فچ اضافه)
  let nodeName: string | undefined;
  if (state.nodeKey !== 'all') {
    const tree = await cachedTree();
    const chain = chainOf(tree?.roots, state.nodeKey);
    nodeName = chain.at(-1)?.name;
  }

  const title = nodeName
    ? `خرید و فروش عمده ${nodeName} | قیمت روز ${nodeName} از تولیدکننده — ایمچ`
    : state.q
      ? `جستجوی «${state.q}» در بازار عمده ایمچ`
      : 'خرید و فروش عمده | بازار B2B ایمچ';
  const description = nodeName
    ? `آگهی‌های فروش عمده ${nodeName} با قیمت روز، ویژگی‌های تخصصی هر کالا، فیلتر استان/شهر و شرایط معامله — ارتباط مستقیم با تولیدکننده و تامین‌کننده در ایمچ.`
    : 'آگهی‌های فروش عمده با فیلتر پیشرفته — ویژگی‌های تخصصی هر کالا (نوع، درجه، عمل‌آوری، بسته‌بندی…)، بازهٔ قیمت و حجم خرید، شمارش زندهٔ هر گزینه و فیلتر استان/شهر.';

  return {
    title,
    description,
    alternates: { canonical: pfCanonicalUrl(state) },
    openGraph: { title, description, type: 'website' },
    robots: { index: true, follow: true },
  };
}

export default async function ProductFilterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // URL → فیلترها — همان پارسی که کلاینت انجام می‌دهد (منبع واحد pf-url)
  const state = parsePfUrl(spFromRaw(await searchParams));

  // پیش‌واکش موازی — هیچ‌کدام دیگری را بلاک نمی‌کند و خطای هرکدام «بدون seed» یعنی افتاد to کلاینت
  const filters = pfFilters(state, PF_PER_PAGE);
  const filtersKey = pfFiltersKey(state, PF_PER_PAGE);
  const [tree, provinces, list] = await Promise.all([
    cachedTree(),
    getProvincesSSR(3600).catch(() => undefined),
    cachedList(filtersKey, { ...filters, page: 1, perPage: PF_PER_PAGE }),
  ]);

  const ssr: PfSsr = {
    filtersKey,
    list,
    tree,
    provinces: provinces ?? undefined,
    ts: Date.now(),
  };

  return (
    <>
      {/* هدر مخصوص صفحهٔ فیلتر (خواستهٔ مالک ۲۸-۱۱ دور ۴):
          • filterSearch — سرچ‌باکس هدر همین‌جا فیلتر می‌زند (نه /product-list/search)؛
          • hideNavRow — نوار «دسته بندی | فروشنده شوید» حذف؛ جای «فروشنده شوید»
            را CTA فشردهٔ بالای سایدبار دسکتاپ می‌گیرد (خواستهٔ مالک ۱۵-۱۲). */}
      <Header filterSearch hideNavRow />
      <main className="flex-1">
        {/* useSearchParams زیر Suspense — رندر سرور پایدار می‌ماند */}
        <Suspense
          fallback={
            <div className="mx-auto w-full max-w-[1240px] px-3 py-8 sm:px-4 lg:px-5">
              <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <CatalogCardSkeleton key={i} />
                ))}
              </div>
            </div>
          }
        >
          <ProductFilterClient ssr={ssr} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
