import type { Metadata } from 'next';
import { Suspense } from 'react';
import { permanentRedirect } from 'next/navigation';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { ProductFilterClient } from '@/app/product-list/product-filter-client';
import { CatalogCardSkeleton } from '@/app/product-list/product-filter-parts';
import { parsePfUrl, pfFilters, pfFiltersKey, pfCanonicalUrl, PF_PER_PAGE, PF_ATTR_FACETS, PF_BASE, type PfSsr } from '@/app/product-list/pf-url';
import { cachedList } from '@/app/product-list/pf-server-cache';
import { serverPost } from '@/lib/api/client';
import { getProvincesSSR } from '@/lib/mock/api';
import { canonicalNodeKey, chainOf } from '@/lib/catalog-v2';
import type { CatalogV2List, CatalogV2Tree } from '@/lib/catalog-v2';
import { NodeSeoLinks } from '@/components/seo/node-seo-links';

/**
 * صفحهٔ «فیلتر پیشرفتهٔ» بازار عمده — /product-filter (۲۳-۱۲ بازگشت
 * معماری دو-صفحه‌ای، خواستهٔ مالک: «کاربران هنوز ویژگی‌های کالا را پر
 * نکرده‌اند؛ لیست ساده برگردد و فیلترهای تخصصی این‌جا بمانند تا داده
 * کامل شود»). این همان صفحهٔ کاملِ تخصصی است که از ۱۹-۱۲ تا ۲۳-۱۲ با
 * نام /product-list زندگی می‌کرد:
 *
 *  • سایدبار دسکتاپ + نوار/فرم موبایل: دسته‌بندی + استان/شهر + نوع
 *    فروشنده + شرایط پرداخت/تحویل + قیمت + حجم خرید + ویژگی‌های تخصصی
 *    هر دسته (اصلی‌ها باز؛ کم‌کاربردی‌ها زیر «فیلترهای بیشتر»)؛
 *  • seed سرور (SSR) — صفحهٔ ۱ + درخت + استان‌ها داخل HTML می‌آیند
 *    (کش stale-while-revalidate ۵ دقیقه‌ای pf-server-cache)؛
 *  • URL-لینک‌پذیر کامل (node/province/city/a=/pmin/…/sort/q/page)؛
 *    کنونیکال همان URL خودش با پایهٔ /product-filter (pfCanonicalUrl).
 *
 * /product-list حالا لیست سادهٔ سریع است (درخت + استان/شهر + قیمت +
 * جستجو) و در سایدبار/نوار/فرم خودش لینک «فیلتر پیشرفته» به همین
 * صفحه دارد (حالت فیلترها حمل می‌شود). روت نگهبان URLهای قدیمیِ
 * /product-filter/* (search/category/صفحه‌بندی) در
 * product-filter/[[...rest]]/page.tsx است.
 */

// ─── کش ماژول-سطح (per-process) — stale-while-revalidate ──────────────────

interface CacheEntry<T> {
  ts: number;
  data: T;
}

/** لیست به کش مشترک pf-server-cache.ts رفت — همان کش حالا
 *  /api/catalog/v2/getList (پراکسی کش‌شدهٔ درخواست‌های مرورگر) هم می‌خواند:
 *  سوئیچ دسته در مرورگر با همان مدخل‌های گرم رندر صفحه جواب می‌گیرد. */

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
  return sp;
}

/**
 * متادیتای لینک‌پذیر: عنوان/توضیح به دستهٔ فعال یا جستجو وصل می‌شود و
 * کنونیکال خودارجاع است — عین URL نمایشی کلاینت (pfCanonicalUrl با پایهٔ
 * /product-filter؛ «page» عمقِ اسکرول در کنونیکال نمی‌آید). ایندکس باز
 * است — صفحهٔ تخصصی/محتوایی است و با /product-list?… فقط در حالت
 * پیش‌فرض هم‌پوشان می‌شود (کنونیکال جدا هر کدام).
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
    ? `فیلتر پیشرفته: خرید و فروش عمده ${nodeName} | قیمت روز ${nodeName}`
    : state.q
      ? `جستجوی «${state.q}» در فیلتر پیشرفتهٔ بازار آیمچ`
      : 'فیلتر پیشرفته | خرید و فروش عمده با ویژگی‌های تخصصی';
  const facetsPhrase = PF_ATTR_FACETS ? 'ویژگی‌های تخصصی هر کالا، ' : '';
  const description = nodeName
    ? `آگهی‌های فروش عمده ${nodeName} با قیمت روز، ${facetsPhrase}فیلتر استان/شهر و شرایط معامله — ارتباط مستقیم با تولیدکننده و تامین‌کننده در آیمچ.`
    : `فیلتر پیشرفتهٔ خرید و فروش عمده با قیمت روز، ویژگی‌های تخصصی هر کالا، نوع فروشنده و شرایط پرداخت — ارتباط مستقیم با تولیدکننده و تامین‌کننده در آیمچ.`;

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
          • filterSearch — سرچ‌باکس هدر همین‌جا فیلتر می‌زند؛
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
        {/* (۲۵-۱۲ خواستهٔ مالک) جستجوهای تخصصی همین بازار — ترکیب کالا × رقم
            واقعی × شهر با «عمده»؛ سرور-رندر تا گوگل بدون JS شبکهٔ فاست‌ها را ببیند */}
        <NodeSeoLinks nodeKey={state.nodeKey} cityId={state.cityId} tree={tree} />
      </main>
      <Footer />
    </>
  );
}

// PF_BASE صرفاً برای تثبیت import این‌جا است؛ منبع واحد pf-url.ts
void PF_BASE;
