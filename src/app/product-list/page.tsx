import type { Metadata } from 'next';
import { Suspense } from 'react';
import { permanentRedirect } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { ProductFilterClient } from './product-filter-client';
import { CatalogCardSkeleton } from './product-filter-parts';
import { parsePfUrl, pfFilters, pfFiltersKey, pfCanonicalUrl, PF_PER_PAGE, PF_ATTR_FACETS, type PfSsr } from './pf-url';
import { cachedList } from './pf-server-cache';
import { serverPost } from '@/lib/api/client';
import { getProvincesSSR } from '@/lib/mock/api';
import { canonicalNodeKey, chainOf } from '@/lib/catalog-v2';
import type { CatalogV2List, CatalogV2Tree } from '@/lib/catalog-v2';

/**
 * صفحهٔ بازار عمده — /product-list (کد «تامینان» ۲۸-۱۱؛ ۱۹-۱۲ به
 * /product-list برگشت، خواستهٔ مالک): مغزِ جستجوی سایت.
 *
 *  • دیتا: کاتالوگ عمومی v2 (catalog/v2) — آگهی‌های confirmed روی درخت
 *    عمیق جدید (تا خودِ کالا) با فیلتر استان/شهر/جستجو/ویژگی‌های تخصصی
 *    هر دسته (ارث‌بری سطح‌دار)/بازهٔ قیمت/بازهٔ حجم خرید/۵ سورت + شمارش
 *    زندهٔ گزینه‌ها (فاست) از سرور؛
 *  • (۱۹-۱۲ — بازگشت به /product-list، خواستهٔ مالک: «فعلا لیست کافی
 *    است؛ فیلتر برای وقتی ویژگی‌ها پر شد») این کد حالا در /product-list
 *    زندگی می‌کند: روت‌های قدیمیِ مسیر-محور (category/*، search/*، /2)
 *    با ۳۰۸ به /product-list?qs می‌رسند (نگهبان [...rest]) و /product-filter
 *    هم با ۳۰۸ به همین‌جا می‌آید (نگهبان خودش). فاست‌های ویژگی موقتاً
 *    خاموش‌اند (PF_ATTR_FACETS) و کد فیلتر برای آینده حفظ شده. کنونیکال
 *    هر URL خودش است (pfCanonicalUrl).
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

/** لیست به کش مشترک pf-server-cache.ts رفت (۱۵-۱۲) — همان کش حالا
 *  /api/catalog/v2/getList (پراکسی کش‌شدهٔ درخواست‌های مرورگر) هم می‌خواند:
 *  سوئیچ دستهٔ سیب→گلابی در مرورگر با همان مدخل‌های گرمِ رندر صفحه جواب می‌گیرد
 *  و بک‌اند فقط یک‌بار در ۵ دقیقه برای هر فیلتر کوئری سنگین می‌پردازد. */

/** درخت — تک‌مدخل؛ TTL ۳۰ دقیقه (فقط با تغییر دسته‌ها عوض می‌شود) */
const TREE_TTL_MS = 30 * 60_000;
let treeEntry: CacheEntry<CatalogV2Tree> | undefined;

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
  // پل قدیمی F5 (?s=جستجو) — (۱۹-۱۲) /product-list دیگر از روت گارد
  // نمی‌گذرد؛ لینک‌های ?s= مستقیم به همین صفحه می‌آیند
  if (!sp.get('q')) {
    const s = sp.get('s');
    if (s) sp.set('q', s);
  }
  return sp;
}

/**
 * متادیتای لینک‌پذیر (۱۵-۱۲ دور ۲): عنوان/توضیح به دستهٔ فعال یا جستجو
 * وصل می‌شود و کنونیکال خودارجاع است — عین URL نمایشی کلاینت (pfCanonicalUrl
 * منبع واحد؛ «page» عمقِ اسکرول در کنونیکال نمی‌آید). robots: ایندکس باز
 * است — (۱۹-۱۲) بازار در /product-list است و /product-filter با ۳۰۸ به همین‌جا
 * می‌آید؛ محتوای تکراری وجود ندارد.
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
    ? `خرید و فروش عمده ${nodeName} | قیمت روز ${nodeName} از تولیدکننده`
    : state.q
      ? `جستجوی «${state.q}» در بازار عمده آیمچ`
      : 'خرید و فروش عمده | بازار B2B آیمچ';
  const facetsPhrase = PF_ATTR_FACETS ? 'ویژگی‌های تخصصی هر کالا، ' : '';
  const description = nodeName
    ? `آگهی‌های فروش عمده ${nodeName} با قیمت روز، ${facetsPhrase}فیلتر استان/شهر و شرایط معامله — ارتباط مستقیم با تولیدکننده و تامین‌کننده در آیمچ.`
    : `آگهی‌های خرید و فروش عمده با قیمت روز و فیلتر دسته، استان/شهر، بازهٔ قیمت و حجم خرید${PF_ATTR_FACETS ? ' و ویژگی‌های تخصصی هر کالا' : ''} — ارتباط مستقیم با تولیدکننده و تامین‌کننده در آیمچ.`;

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
  const rawSp = spFromRaw(await searchParams);
  const state = parsePfUrl(rawSp);

  // (۲۳-۱۲) کلید قدیمیِ جابه‌جاشده (موز/آناناس/انبه → «میوه‌های استوایی») —
  // ۳۰۸ دائمی به آدرس جدید؛ اعتبار سئوی URLهای ایندکس‌شده منتقل می‌شود
  const rawNode = rawSp.get('node');
  if (rawNode && canonicalNodeKey(rawNode) !== rawNode) {
    permanentRedirect(pfCanonicalUrl(state));
  }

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
