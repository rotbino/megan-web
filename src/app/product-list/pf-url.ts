/**
 * پارس/ساخت فیلترهای /product-list — منبع واحد بین سرور (page.tsx برای
 * prefetch اولیه) و کلاینت (ProductFilterClient). «هم‌شکل‌بودن» کلید فیلترها
 * سمت سرور و کلاینت شرط سازگاری initialData است؛ این ماژول خالص است
 * (بدون 'use client'/'use server') تا هر دو طرف آن را ایمپورت کنند.
 *
 * (۱۵-۱۲ سرعت لود اولیه — خواستهٔ مالک): تا پیش از این همهٔ دیتا بعد از
 * لود JS از مرورگر فچ می‌شد (اسکلتون ۳ تا ۸ ثانیه، و روی شبکهٔ ناپایدار
 * گاهی بی‌پایان). حالا صفحه async است و صفحهٔ ۱ + درخت + استان‌ها را سمت
 * سرور می‌گیرد و همان کلیدها را به کلاینت seed می‌کند → کارت‌ها در خودِ
 * HTML می‌آیند.
 *
 * (۱۵-۱۲ دور ۲ — خواستهٔ مالک: «سورت همیشه آخرین آیتم باشد مثل دیوار»):
 * سورت پیش‌فرض از «مرتبط‌ترین» به «جدیدترین» تغییر کرد؛ «مرتبط‌ترین» همچنان
 * به‌عنوان یک گزینهٔ انتخابی در سورت هست و «همیشه جدیدترین» فقط حالت
 * بدون انتخابِ کاربر است. sort در URL فقط وقتی نوشته می‌شود که با پیش‌فرض
 * فرق داشته باشد (pfCanonicalUrl).
 */

import type { CatalogV2List, CatalogV2Sort, CatalogV2Tree } from '@/lib/catalog-v2';
import { canonicalNodeKey } from '@/lib/catalog-v2';
import type { Province } from '@/lib/types';

/** در هر صفحهٔ فهرست چند آگهی — عین PER_PAGE قبلی (این‌جا تعریف می‌شود تا
 *  سرور هم بدون ایمپورت از فایل client به آن دسترسی داشته باشد) */
export const PF_PER_PAGE = 24;

/** (۱۹-۱۲ خاموش شد؛ ۲۱-۱۲ روشن شد) فاست‌های ویژگی برگشتند: بازطراحی
 *  تخصصی اتریبیوت‌ها شروع شد (سیب کامل — بعد گلابی، به، … تک‌تک با تأیید
 *  مالک)؛ حالا که بخش‌های واقعی بازار برای هر کالا تعریف می‌شود، این
 *  فیلترها همان «تجربهٔ تخصصی» هستند که خریدار باید ببیند. دسته‌های
 *  بدون اتریبیوت چیزی اضافه نمی‌بینند. */
export const PF_ATTR_FACETS = true;

/** وضعیت کامل فیلترها که از URL خوانده می‌شود (عین FilterState + q + page) */
export interface PfUrlState {
  nodeKey: string;
  provinceId?: number;
  cityId?: number;
  attrs: Record<string, string[]>;
  priceMin?: number;
  priceMax?: number;
  moqMin?: number;
  moqMax?: number;
  /** (۳۰-۱۲ سلام‌تامین) حاشیه سود خریدار — کف درصد */
  profitMin?: number;
  sellerTypes: string[];
  chequeOnly: boolean;
  commissionOnly: boolean;
  analysisOnly: boolean;
  shippingOnly: boolean;
  shippingPayer?: 'خریدار' | 'فروشنده';
  sort: CatalogV2Sort;
  /** عبارت جستجوی هدر */
  q: string;
  /** ورود عمیق ?page=N (اسکرول بی‌نهایت تا صفحهٔ N بی‌صدا لود می‌شود) —
   *  در فراخوانی pfFilters اختیاری است (صفحه جزو فیلترها نیست) */
  page?: number;
}

/** ورودی pfFilters/pfFiltersKey — state بدون page هم قابل قبول است */
export type PfFiltersSource = PfUrlState;

/** دادهٔ seed شده از سمت سرور — کلاینت با چک «هم‌کلیدی» آن را initialData می‌کند */
export interface PfSsr {
  /** JSON.stringify همان آبجکت فیلتری که کلاینت می‌سازد — اگر فرق کند initialData بی‌اثر می‌شود */
  filtersKey: string;
  list?: CatalogV2List;
  tree?: CatalogV2Tree;
  provinces?: Province[];
  /** زمان کش سرور (ms epoch) — به initialDataUpdatedAt می‌رسد تا ری‌فچ پشت‌صحنه درست زمان‌بندی شود */
  ts: number;
}

/** a=ctype:برچسب|برچسب,form:برچسب → { ctype: [..], form: [..] } */
function parseAttrsParam(raw: string | null): Record<string, string[]> {
  if (!raw) return {};
  const out: Record<string, string[]> = {};
  for (const part of raw.split(',')) {
    const [key, vals] = part.split(':');
    if (!key || !vals) continue;
    const list = vals.split('|').filter(Boolean);
    if (list.length) out[key] = list;
  }
  return out;
}

/** st=برچسب|برچسب → [برچسب, برچسب] */
function parseListParam(raw: string | null): string[] {
  return raw ? raw.split('|').filter(Boolean) : [];
}

/** عدد پارامتر — همان رفتار قبلی کلاینت ('0' → 0؛ نبود → undefined) */
function numParam(raw: string | null): number | undefined {
  return raw ? Number(raw) : undefined;
}

/** سورت پیش‌فرض — «مرتبط‌ترین» = فرمول تطابق سرور؛ نردبان همیشه اول،
 *  بعد ویژه‌ها (۲۱-۱۲ خواستهٔ مالک — قبلاً «جدیدترین» دیوار-گونه بود) */
export const PF_DEFAULT_SORT: CatalogV2Sort = 'related';

/** پارس کامل وضعیت از URL — رفتار عین نسخهٔ قبلی داخل کلاینت
 *  (۲۳-۱۲) کلید قدیمیِ جابه‌جاشده به کلید فعلی ترجمه می‌شود؛ سرور صفحه
 *  اگر خودِ پارامتر قدیمی بود ۳۰۸ دائمی می‌زند تا اعتبار سئو منتقل شود */
export function parsePfUrl(sp: URLSearchParams): PfUrlState {
  return {
    nodeKey: canonicalNodeKey(sp.get('node') ?? 'all'),
    provinceId: numParam(sp.get('province')),
    cityId: numParam(sp.get('city')),
    attrs: parseAttrsParam(sp.get('a')),
    priceMin: numParam(sp.get('pmin')),
    priceMax: numParam(sp.get('pmax')),
    moqMin: numParam(sp.get('mmin')),
    moqMax: numParam(sp.get('mmax')),
    profitMin: numParam(sp.get('profit')),
    sellerTypes: parseListParam(sp.get('st')),
    chequeOnly: sp.get('cheque') === '1',
    commissionOnly: sp.get('comm') === '1',
    analysisOnly: sp.get('cert') === '1',
    shippingOnly: sp.get('ship') === '1',
    shippingPayer:
      sp.get('spay') === 'buyer' ? 'خریدار' : sp.get('spay') === 'seller' ? 'فروشنده' : undefined,
    sort: (sp.get('sort') as CatalogV2Sort) || PF_DEFAULT_SORT,
    q: sp.get('q') ?? '',
    page: Math.max(1, Number(sp.get('page')) || 1),
  };
}

/**
 * آبجکت فیلتری که به getList می‌رود — همان شکلی که useMemo کلاینت می‌سازد؛
 * تغییرش = تغییر queryKey = بی‌اثر شدن seed سرور.
 */
export function pfFilters(state: PfFiltersSource, perPage = PF_PER_PAGE) {
  return {
    nodeKey: state.nodeKey,
    provinceId: state.provinceId,
    cityId: state.cityId,
    search: state.q || undefined,
    attrs: state.attrs,
    priceMin: state.priceMin,
    priceMax: state.priceMax,
    moqMin: state.moqMin,
    moqMax: state.moqMax,
    profitMin: state.profitMin,
    sellerTypes: state.sellerTypes,
    chequeOnly: state.chequeOnly,
    commissionOnly: state.commissionOnly,
    analysisOnly: state.analysisOnly,
    shippingOnly: state.shippingOnly,
    shippingPayer: state.shippingOnly ? state.shippingPayer : undefined,
    sort: state.sort,
    perPage,
  };
}

/** کلید مقایسهٔ seed سرور با فیلترهای فعلی کلاینت */
export function pfFiltersKey(state: PfFiltersSource, perPage = PF_PER_PAGE): string {
  return JSON.stringify(pfFilters(state, perPage));
}

/** (۲۳-۱۲ بازگشت معماری دو-صفحه‌ای — خواستهٔ مالک) ریشهٔ صفحه‌ای که فیلترها
 *  رویش ساخته می‌شود: '/product-filter' (فیلتر پیشرفتهٔ کامل با ویژگی‌های
 *  کالا) یا '/product-list' (لیست سادهٔ سریع: درخت + استان/شهر + جستجو).
 *  پیش‌فرض '/product-filter' نگه داشته شد تا کنونیکال‌های ؟a= قدیمیِ
 *  ایندکس‌شده به فیلتر پیشرفته برسند (آگهی‌های با اتریبیوت همان‌جا معنی
 *  دارند). */
export const PF_BASE = '/product-filter';

/**
 * URL تمیز و لینک‌پذیر از وضعیت فیلترها — منبع واحد کنونیکال/نمایش
 * (۱۵-۱۲ دور ۲): سرور برای canonical metadata و کلاینت برای replaceState
 * از همین می‌سازند تا URL نوار آدرس همیشه عین کنونیکال باشد؛ «page»
 * (عمق اسکرول بی‌نهایت) و «sort=پیش‌فرض» در آن نوشته نمی‌شوند.
 * (۲۳-۱۲) پایه با PF_BASE پارامتری می‌شود (ببین بالا).
 */
export function pfCanonicalUrl(state: PfFiltersSource, base = PF_BASE): string {
  const qp = new URLSearchParams();
  if (state.nodeKey !== 'all') qp.set('node', state.nodeKey);
  if (state.provinceId) qp.set('province', String(state.provinceId));
  if (state.cityId) qp.set('city', String(state.cityId));
  if (state.priceMin) qp.set('pmin', String(state.priceMin));
  if (state.priceMax) qp.set('pmax', String(state.priceMax));
  if (state.moqMin) qp.set('mmin', String(state.moqMin));
  if (state.moqMax) qp.set('mmax', String(state.moqMax));
  if (state.profitMin) qp.set('profit', String(state.profitMin));
  if (state.sellerTypes.length) qp.set('st', state.sellerTypes.join('|'));
  if (state.chequeOnly) qp.set('cheque', '1');
  if (state.commissionOnly) qp.set('comm', '1');
  if (state.analysisOnly) qp.set('cert', '1');
  if (state.shippingOnly) qp.set('ship', '1');
  if (state.shippingOnly && state.shippingPayer) qp.set('spay', state.shippingPayer === 'خریدار' ? 'buyer' : 'seller');
  if (state.sort && state.sort !== PF_DEFAULT_SORT) qp.set('sort', state.sort);
  if (state.q) qp.set('q', state.q);
  const attrEntries = Object.entries(state.attrs).filter(([, v]) => v.length > 0);
  if (attrEntries.length) qp.set('a', attrEntries.map(([k, v]) => `${k}:${v.join('|')}`).join(','));
  const qs = qp.toString();
  return qs ? `${base}?${qs}` : base;
}
