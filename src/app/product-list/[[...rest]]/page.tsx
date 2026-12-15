import { permanentRedirect } from 'next/navigation';
import { resolveCityByName } from '@/lib/city-resolver';
import { getCategoryTreeSSR, resolveSlugSSR } from '@/lib/mock/api';
import { findCategoryPath } from '@/lib/categories';

/**
 * نگهبان مهاجرت /product-list → /product-filter (خواستهٔ مالک ۱۵-۱۲ دور ۲:
 * «لینک‌هایی از هر جا که به product-list می‌رن الان همه باید برن به
 * product-filter») — کل خانوادهٔ روت‌های قدیمی لیست، دسته، جستجو و صفحهٔ فرود
 * شهری با «یک» روتِ نگهبان جایگزین شد تا هر URL قدیمی (ایندکس گوگل، بوکمارک،
 * لینک‌های تلگرام/واقع‌ها) با ۳۰۸ دائمی و حفظ کامل فیلترها به همان شکلِ
 * صفحهٔ فیلتر پیشرفته برسد و اعتبار سئو هم منتقل شود:
 *
 *   /product-list                              → /product-filter
 *   /product-list/2                           → /product-filter?page=2
 *   /product-list/category/{slug}              → /product-filter?node={کلید v2}
 *   /product-list/category/{slug}/3            → /product-filter?node=…&page=3
 *   /product-list/search/{q}                   → /product-filter?q={q}
 *   /product-list/search/{q}/page/2            → /product-filter?q=…&page=2
 *   /product-list/search/{q}/{شهر}             → /product-filter?q=…&city={id}&province={pid}
 *   /product-list/search/{q}/{شهر}/2           → … + &page=2
 *
 * رزولوشن‌ها همان منابع زندهٔ قبلی‌اند: resolveSlugSSR (نام/اسلاگ قدیمیِ
 * باسکول → کلید v2)، درخت تاکسونومی v2 و resolveCityByName (نام شهر → id).
 * کوئری‌های قدیمی ?s= (پل F5) و province/city/page نیز حمل می‌شوند. شهر یا
 * دستهٔ ناشناخته ساکت حذف می‌شود (مقصد همچنان نتیجه‌دار است) — هر URL قدیمی
 * بدون استثنا به product-filter می‌رسد، نه 404.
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

export default async function ProductListLegacyRedirect({ params, searchParams }: Props) {
  const { rest = [] } = await params;
  const raw = await searchParams;

  const qp = new URLSearchParams();
  const segs = rest.map(safeDecode);
  const [a, b, c, d] = segs;

  if (a === 'search' && b) {
    // جستجوی سئو — عبارت هسته‌ای از URL خودش پاک‌سازی‌شده است؛ همان می‌آید
    qp.set('q', b);
    if (c === 'page' && d && NUM.test(d)) {
      qp.set('page', d);
    } else if (c) {
      // صفحهٔ فرود شهری — نام شهر → id + استان (نتایج واقعاً فیلترشده)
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
    // صفحهٔ ۲ به بعد لیست اصلی — عمق اسکرول بی‌نهایت
    qp.set('page', a);
  }
  // هر الگوی ناشناختهٔ دیگر → /product-filter ساده (بدون فیلتر)

  // کوئری‌های قدیمی صفحهٔ لیست — پل F5 (s=جستجو) + فیلتر استان/شهر + عمق
  if (!qp.get('q')) {
    const s = one(raw.s);
    if (s) qp.set('q', s);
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

  const qs = qp.toString();
  permanentRedirect(qs ? `/product-filter?${qs}` : '/product-filter');
}
