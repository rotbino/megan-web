import type { Metadata } from 'next';
import { Suspense } from 'react';
import { permanentRedirect } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { ProductFilterClient } from './product-filter-client';
import { CatalogCardSkeleton } from './product-filter-parts';
import { parsePfUrl, pfFilters, pfFiltersKey, pfCanonicalUrl, PF_PER_PAGE, type PfSsr } from './pf-url';
import { cachedList } from './pf-server-cache';
import { serverPost } from '@/lib/api/client';
import { getProvincesSSR } from '@/lib/mock/api';
import { canonicalNodeKey, chainOf } from '@/lib/catalog-v2';
import type { CatalogV2List, CatalogV2Tree } from '@/lib/catalog-v2';
import { NodeSeoLinks } from '@/components/seo/node-seo-links';

/**
 * صفحهٔ بازار عمده — /product-list (۲۳-۱۲ بازگشت معماری دو-صفحه‌ای،
 * خواستهٔ مالک: «کاربران فعال هنوز ویژگی‌های کالا را وارد نکرده‌اند؛
 * صفحهٔ سادهٔ سریعِ قبلی برگردد — فقط درخت دسته + استان/شهر + قیمت +
 * جستجو — و فیلترهای تخصصی به /product-filter برود با لینک "فیلتر
 * پیشرفته"؛ هر وقت فروشندگان ویژگی‌ها را پر کردند تجربهٔ کامل فعال
 * می‌شود»). این همان اسکلت سریع امروز (seed SSR + کش + اسکرول
 * بی‌نهایت) است که ProductFilterClient با simple={true} فقط
 * بخش‌های عمومی را نشان می‌دهد:
 *
 *  • سایدبار دسکتاپ/فرم موبایل: دسته‌بندی + استان/شهر + قیمت + سورت
 *    + کادر «فیلتر پیشرفته» (لینک به /product-filter با حمل فیلترهای
 *    فعلی) + دعوت فروشنده به تکمیل ویژگی‌ها؛
 *  • seed سرور عین قبل — صفحهٔ ۱ + درخت + استان‌ها داخل HTML؛
 *  • کنونیکال همان URL خودش با پایهٔ /product-list؛
 *  • روت‌های قدیمیِ مسیر-محور (category/*، search/*، /2) با ۳۰۸ به
 *    همین صفحه (نگهبان [...rest])؛ /product-filter صفحهٔ تخصصی است.
 *
 * تاریخ: صفحهٔ کامل از ۱۹-۱۲ تا ۲۳-۱۲ این‌جا زندگی می‌کرد؛ کد کامل
 * به /product-filter برگشت و این‌جا حالت ساده نشست.
 */

// ─── کش ماژول-سطح (per-process) — stale-while-revalidate ──────────────────

interface CacheEntry<T> {
  ts: number;
  data: T;
}

/** لیست به کش مشترک pf-server-cache.ts رفت — همان کش حالا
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
  // پل قدیمی F5 (?s=جستجو) — لینک‌های ?s= مستقیم به همین صفحه می‌آیند
  if (!sp.get('q')) {
    const s = sp.get('s');
    if (s) sp.set('q', s);
  }
  return sp;
}

/**
 * متادیتای لینک‌پذیر: عنوان/توضیح به دستهٔ فعال یا جستجو وصل می‌شود و
 * کنونیکال خودارجاع است — عین URL نمایشی کلاینت (pfCanonicalUrl با
 * پایهٔ /product-list؛ «page» عمقِ اسکرول در کنونیکال نمی‌آید).
 * (۲۳-۱۲) چون ویژگی‌های تخصصی به فیلتر پیشرفته رفت، وعدۀ «ویژگی‌های
 * تخصصی» از توضیح این صفحه حذف شد.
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
  const description = nodeName
    ? `آگهی‌های فروش عمده ${nodeName} با قیمت روز و فیلتر استان/شهر — ارتباط مستقیم با تولیدکننده و تامین‌کننده در آیمچ.`
    : `آگهی‌های خرید و فروش عمده با قیمت روز و فیلتر دسته، استان/شهر و بازهٔ قیمت — ارتباط مستقیم با تولیدکننده و تامین‌کننده در آیمچ.`;

  return {
    title,
    description,
    alternates: { canonical: pfCanonicalUrl(state, '/product-list') },
    openGraph: { title, description, type: 'website' },
    robots: { index: true, follow: true },
  };
}

export default async function ProductListPage({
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
    permanentRedirect(pfCanonicalUrl(state, '/product-list'));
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
          <ProductFilterClient ssr={ssr} simple />
        </Suspense>
        {/* (۲۵-۱۲ خواستهٔ مالک) جستجوهای تخصصی همین بازار — ترکیب کالا × رقم
            واقعی × شهر با «عمده»؛ سرور-رندر تا گوگل بدون JS شبکهٔ فاست‌ها را ببیند */}
        <NodeSeoLinks nodeKey={state.nodeKey} cityId={state.cityId} tree={tree} />
      </main>
      <Footer />
    </>
  );
}
