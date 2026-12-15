import { NextResponse } from 'next/server';
import { pfFilters, pfFiltersKey, PF_PER_PAGE, type PfUrlState } from '@/app/product-filter/pf-url';
import { cachedList } from '@/app/product-filter/pf-server-cache';
import { joinUrl, apiBase } from '@/lib/api/client';
import type { CatalogV2List, CatalogV2Sort } from '@/lib/catalog-v2';

/**
 * پراکسی کش‌شدهٔ /catalog/v2/getList (خواستهٔ مالک ۱۵-۱۲: «اولین انتخاب هر
 * دسته ۲-۳ ثانیه طول می‌کشد و سایت حس گیرکردن دارد»).
 *
 * علت کندی (اندازه‌گیری‌شده): کوئری سردِ بک‌اند ۵-۸ ثانیه است و کشِ در-حافظهٔ
 * آن با هر نوشتن روی آگهی‌ها (ایمپورت/ویرایش) می‌ریزد. این مسیر همان کش
 * ماژول-سطح SWR (TTL ۵ دقیقه) + کش دادهٔ نکست را که رندرِ سرورِ خودِ صفحه
 * استفاده می‌کند، در اختیار درخواست‌های مرورگر هم می‌گذارد — نتیجه: هر
 * فیلتر/دسته فقط یک‌بار در ۵ دقیقه در «کل سایت» پول کوئری سنگین را می‌دهد؛
 * سوئیچ سیب→گلابی که قبلاً ۲-۳ ثانیه سیب نشان می‌داد، حالا فوری (کش گرم) یا
 * با اسکلتون (کش سرد) جواب می‌گیرد.
 *
 * نکتهٔ شخصی‌سازی: سورت «مرتبط‌ترین» برای کاربرِ واردشده شهرِ خودش را در
 * امتیاز می‌آورد — چنین درخواست‌های توکن‌دار عمداً از کش رد می‌شوند و با
 * همان توکن مستقیم به بک‌اند می‌روند؛ بقیهٔ سورت‌ها بین مهمان/واردشده
 * بایت‌به‌بایت یکی‌اند، پس اشتراک‌گذاری امن است. ورودی/خروجی عین قرارداد
 * بک‌اند ({status:true,data}) است و چون مسیر واقعی از ری‌رایت /api/* جلو
 * می‌افتد، apiFetch بدون هیچ تغییری اینجا می‌رسد.
 */
export const dynamic = 'force-dynamic';

// ─── بدنهٔ خام → وضعیت PfUrlState (همان منبع واحد pf-url) ───────────────────

const num = (v: unknown): number | undefined => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
const bool = (v: unknown): boolean => v === true || v === 1;
const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 50) : [];
const attrsOf = (v: unknown): Record<string, string[]> => {
  const out: Record<string, string[]> = {};
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    for (const [k, vals] of Object.entries(v as Record<string, unknown>).slice(0, 60)) {
      const list = strList(vals);
      if (list.length && k.length < 100) out[k] = list;
    }
  }
  return out;
};
const SORT_KEYS = ['related', 'newest', 'price-asc', 'price-desc', 'moq-asc'] as const;
const sortOf = (v: unknown): CatalogV2Sort => {
  const s = typeof v === 'string' ? v : '';
  return (SORT_KEYS as readonly string[]).includes(s) ? (s as CatalogV2Sort) : 'newest';
};

const badRequest = () =>
  NextResponse.json({ status: false, message: 'درخواست نامعتبر است.' }, { status: 400 });
const upstreamError = () =>
  NextResponse.json({ status: false, message: 'ارتباط با سرور برقرار نشد.' }, { status: 502 });

export async function POST(req: Request) {
  const raw = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return badRequest();

  const search = typeof raw.search === 'string' ? raw.search.slice(0, 200) : '';
  const shippingOnly = bool(raw.shippingOnly);
  const state: PfUrlState = {
    nodeKey: typeof raw.nodeKey === 'string' && raw.nodeKey && raw.nodeKey.length < 200 ? raw.nodeKey : 'all',
    provinceId: num(raw.provinceId),
    cityId: num(raw.cityId),
    attrs: attrsOf(raw.attrs),
    priceMin: num(raw.priceMin),
    priceMax: num(raw.priceMax),
    moqMin: num(raw.moqMin),
    moqMax: num(raw.moqMax),
    sellerTypes: strList(raw.sellerTypes),
    chequeOnly: bool(raw.chequeOnly),
    commissionOnly: bool(raw.commissionOnly),
    analysisOnly: bool(raw.analysisOnly),
    shippingOnly,
    shippingPayer: shippingOnly && raw.shippingPayer === 'خریدار' ? 'خریدار'
      : shippingOnly && raw.shippingPayer === 'فروشنده' ? 'فروشنده'
      : undefined,
    sort: sortOf(raw.sort),
    q: search,
  };
  const page = Math.min(50, Math.max(1, Number(raw.page) || 1));
  // perPage فقط مقادیر معقول؛ صفحهٔ ۱ با perPage=PF_PER_PAGE دقیقاً همان
  // کلیدی را می‌سازد که رندر سرور صفحه می‌سازد → ورود با صفحه، سوییچ را گرم می‌کند
  const perPage = num(raw.perPage) ?? PF_PER_PAGE;
  const usePerPage = Math.min(48, Math.max(1, perPage));

  const auth = req.headers.get('authorization');
  const filters = pfFilters(state, usePerPage);

  // شخصی‌سازی: «مرتبط‌ترین» + توکن → مستقیم و بدون کش (پاسخ شهرِ کاربر است)
  if (auth && state.sort === 'related') {
    try {
      const res = await fetch(joinUrl(apiBase(), '/catalog/v2/getList'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: auth },
        body: JSON.stringify({ ...filters, page }),
        cache: 'no-store',
      });
      const json = (await res.json().catch(() => null)) as object | null;
      if (!json) return upstreamError();
      return NextResponse.json(json, {
        status: res.ok ? 200 : 502,
        headers: { 'Cache-Control': 'no-store' },
      });
    } catch {
      return upstreamError();
    }
  }

  // مسیر عمومی/کش‌شونده — کلید = pfFiltersKey (هم‌کلید رندر سرور) + صفحه
  const key = page === 1 && usePerPage === PF_PER_PAGE
    ? pfFiltersKey(state, usePerPage)
    : `${pfFiltersKey(state, usePerPage)}|p${page}|pp${usePerPage}`;
  const data = await cachedList(key, { ...filters, page, perPage: usePerPage });
  if (!data) return upstreamError();
  return NextResponse.json(
    { status: true, data } satisfies { status: true; data: CatalogV2List },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

/** GET عین بک‌اند پاسخ نمی‌دهد؛ پاسخ POST مرورگر/CDN هم کش نمی‌شود (کش سرور است) */
export function GET() {
  return NextResponse.json({ status: false, message: 'روش پشتیبانی نمی‌شود.' }, { status: 405 });
}
