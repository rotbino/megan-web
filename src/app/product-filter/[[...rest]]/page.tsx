import { permanentRedirect } from 'next/navigation';
import { resolveCityByName } from '@/lib/city-resolver';
import { getCategoryTreeSSR, resolveSlugSSR } from '@/lib/mock/api';
import { findCategoryPath } from '@/lib/categories';
import { canonicalNodeKey } from '@/lib/catalog-v2';

/**
 * نگهبان /product-filter → /product-list (۱۹-۱۲ — بازگشت بازار به
 * product-list، خواستهٔ مالک: «فعلا برای فیلتر زوده؛ لیست کافی است»).
 * این روت دیگر صفحهٔ رسمی بازار نیست؛ هر URL ایندکس‌شده/بوکمارک‌شدهٔ
 * دوران فیلتر (۱۵-۱۲ تا ۱۹-۱۲) با ۳۰۸ دائمی و حفظ کامل پارامترها به
 * همان حالت در /product-list می‌رسد و اعتبار سئو هم منتقل می‌شود:
 *
 *   /product-filter                  → /product-list
 *   /product-filter?node=food       → /product-list?node=food
 *   /product-filter?q=برنج&city=8    → /product-list?q=برنج&city=8
 *   /product-filter/search/{q}/{شهر} → /product-list?q=…&city&province
 *   /product-filter/category/{slug}  → /product-list?node={کلید v2}
 *   /product-filter/2                → /product-list?page=2
 *
 * پارامترهای قالب جدید (node/q/sort/a/pmin/…) همه حمل می‌شوند؛ پل قدیمی
 * ?s= هم به q ترجمه می‌شود. الگوی ناشناخته → /product-list ساده، نه 404.
 * کد کامل صفحهٔ فیلتر (فاست‌ها، شیت موبایل و…) در src/app/product-list/
 * حفظ شده و با PF_ATTR_FACETS (pf-url.ts) هر وقت دادهٔ فروشندگان کامل
 * شد دوباره روشن می‌شود.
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
  permanentRedirect(qs ? `/product-list?${qs}` : '/product-list');
}
