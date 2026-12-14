/**
 * پارس/ساخت فیلترهای /product-filter — منبع واحد بین سرور (page.tsx برای
 * prefetch اولیه) و کلاینت (ProductFilterClient). «هم‌شکل‌بودن» کلید فیلترها
 * سمت سرور و کلاینت شرط سازگاری initialData است؛ این ماژول خالص است
 * (بدون 'use client'/'use server') تا هر دو طرف آن را ایمپورت کنند.
 *
 * (۱۵-۱۲ سرعت لود اولیه — خواستهٔ مالک): تا پیش از این همهٔ دیتا بعد از
 * لود JS از مرورگر فچ می‌شد (اسکلتون ۳ تا ۸ ثانیه، و روی شبکهٔ ناپایدار
 * گاهی بی‌پایان). حالا صفحه async است و صفحهٔ ۱ + درخت + استان‌ها را سمت
 * سرور می‌گیرد و همان کلیدها را به کلاینت seed می‌کند → کارت‌ها در خودِ
 * HTML می‌آیند.
 */

import type { CatalogV2List, CatalogV2Sort, CatalogV2Tree } from '@/lib/catalog-v2';
import type { Province } from '@/lib/types';

/** در هر صفحهٔ فهرست چند آگهی — عین PER_PAGE قبلی (این‌جا تعریف می‌شود تا
 *  سرور هم بدون ایمپورت از فایل client به آن دسترسی داشته باشد) */
export const PF_PER_PAGE = 24;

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

/** پارس کامل وضعیت از URL — رفتار عین نسخهٔ قبلی داخل کلاینت */
export function parsePfUrl(sp: URLSearchParams): PfUrlState {
  return {
    nodeKey: sp.get('node') ?? 'all',
    provinceId: numParam(sp.get('province')),
    cityId: numParam(sp.get('city')),
    attrs: parseAttrsParam(sp.get('a')),
    priceMin: numParam(sp.get('pmin')),
    priceMax: numParam(sp.get('pmax')),
    moqMin: numParam(sp.get('mmin')),
    moqMax: numParam(sp.get('mmax')),
    sellerTypes: parseListParam(sp.get('st')),
    chequeOnly: sp.get('cheque') === '1',
    commissionOnly: sp.get('comm') === '1',
    analysisOnly: sp.get('cert') === '1',
    shippingOnly: sp.get('ship') === '1',
    shippingPayer:
      sp.get('spay') === 'buyer' ? 'خریدار' : sp.get('spay') === 'seller' ? 'فروشنده' : undefined,
    sort: (sp.get('sort') as CatalogV2Sort) || 'related',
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
