import { permanentRedirect } from 'next/navigation';
import { resolveCityByName } from '@/lib/city-resolver';
import { getCategoryTreeSSR, resolveSlugSSR } from '@/lib/mock/api';
import { findCategoryPath } from '@/lib/categories';
import { canonicalNodeKey } from '@/lib/catalog-v2';

/**
 * نگهبان URLهای قدیمیِ مسیر-محور /product-filter/* (از دوران فیلتر
 * ۱۵-۱۲ تا ۱۹-۱۲؛ ۲۳-۱۲ فیلتر پیشرفته دوباره روت اصلی این مسیر شد) —
 * الگوهای قدیمی سئو را با ۳۰۸ دائمی و حفظ کامل پارامترها به فرم
 * استاندارد کنونی «/product-filter?qs» می‌رساند:
 *
 *   /product-filter/search/{q}                   → /product-filter?q={q}
 *   /product-filter/search/{q}/{شهر}             → /product-filter?q=…&city&province
 *   /product-filter/category/{slug}              → /product-filter?node={کلید v2}
 *   /product-filter/2                            → /product-filter?page=2
 *
 * پارامترهای قالب جدید (node/q/sort/a/pmin/…) عین خودشان حمل می‌شوند؛
 * پل قدیمی ?s= هم به q ترجمه می‌شود. الگوی ناشناخته → /product-filter
 * ساده، نه 404. خودِ /product-filter (بدون سگمنت) را page.tsx کنار همین
 * فایل جواب می‌دهد؛ این نگهبان فقط سگمنت‌دارها را می‌گیرد.
 */

interface Props {
  params: Promise<{ rest?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** دکود امن سگمنت — %های خراب نتوانند استثنا پرت کنند */
function safeDecode(seg: string): string {
  try {
    return decodeURIComponent(seg);
  } catch {
    return seg;
  }
}

const NUM = /^\d+$/;

/** کلید v2 از slug قدیمی — اول خودِ درخت، بعد resolveSlug بک‌اند (باسکول) */
async function resolveNodeKey(slug: string): Promise<string> {
  const tree = await getCategoryTreeSSR(3600).catch(() => null);
  if (tree && findCategoryPath(tree, slug)) return slug;
  const key = await resolveSlugSSR(slug).catch(() => null);
  return key ?? slug;
}

/** پارامترهای قالب جدید که بی‌رزولوشن جابه‌جا می‌شوند */
const PASS = [
  'node', 'q', 'sort', 'a', 'pmin', 'pmax', 'mmin', 'mmax',
  'st', 'cheque', 'comm', 'cert', 'ship', 'spay',
] as const;

export default async function ProductFilterLegacyRedirect({ params, searchParams }: Props) {
  const { rest = [] } = await params;
  const raw = await searchParams;

  const qp = new URLSearchParams();
  const segs = rest.map(safeDecode);
  const [a, b, c, d] = segs;

  if (a === 'search' && b) {
    // جستجوی سئو — عبارت هسته‌ای از URL خودش پاک‌سازی‌شده است
    qp.set('q', b);
    if (c === 'page' && d && NUM.test(d)) {
      qp.set('page', d);
    } else if (c) {
      // صفحهٔ فرود شهری — نام شهر → id + استان
      const city = await resolveCityByName(c).catch(() => null);
      if (city) {
        qp.set('province', String(city.provinceId));
        qp.set('city', String(city.id));
      }
      if (d && NUM.test(d)) qp.set('page', d);
    }
  } else if (a === 'category' && b) {
    // دستهٔ سئو — اسلاگ/نام قدیمی → کلید v2
    qp.set('node', await resolveNodeKey(b));
    if (c && NUM.test(c)) qp.set('page', c);
  } else if (a && NUM.test(a)) {
    // صفحهٔ ۲ به بعد — عمق اسکرول بی‌نهایت
    qp.set('page', a);
  }

  // پل قدیمی s= → q
  if (!qp.get('q')) {
    const s = one(raw.s);
    if (s) qp.set('q', s);
  }
  // پارامترهای قالب جدید — عینِ خودشان
  for (const k of PASS) {
    if (!qp.get(k)) {
      const v = one(raw[k]);
      if (v) qp.set(k, v);
    }
  }
  for (const k of ['province', 'city'] as const) {
    if (!qp.get(k)) {
      const v = one(raw[k]);
      if (v) qp.set(k, v);
    }
  }
  if (!qp.get('page')) {
    const p = one(raw.page);
    if (p && NUM.test(p)) qp.set('page', p);
  }

  // (۲۳-۱۲) کلید قدیمیِ جابه‌جاشده → مستقیم به آدرس جدید (بدون ۳۰۸ تودرتو)
  const legacyNode = qp.get('node');
  if (legacyNode) qp.set('node', canonicalNodeKey(legacyNode));

  const qs = qp.toString();
  permanentRedirect(qs ? `/product-filter?${qs}` : '/product-filter');
}
