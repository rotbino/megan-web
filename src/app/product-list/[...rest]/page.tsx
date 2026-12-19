import { permanentRedirect } from 'next/navigation';
import { resolveCityByName } from '@/lib/city-resolver';
import { getCategoryTreeSSR, resolveSlugSSR } from '@/lib/mock/api';
import { findCategoryPath } from '@/lib/categories';

/**
 * نگهبان URLهای قدیمیِ مسیر-محور /product-list/* (پیش از ۱۵-۱۲) — (۱۹-۱۲:
 * بازار به /product-list برگشت؛ این نگهبان حالا الگوهای قدیمی را به فرم
 * استاندارد کنونی «/product-list?qs» می‌رساند تا هر URL ایندکس‌شده/بوکمارک
 * با ۳۰۸ دائمی و حفظ کامل فیلترها درست کار کند و اعتبار سئو هم حفظ شود:
 *
 *   /product-list/category/{slug}              → /product-list?node={کلید v2}
 *   /product-list/category/{slug}/3            → /product-list?node=…&page=3
 *   /product-list/search/{q}                   → /product-list?q={q}
 *   /product-list/search/{q}/page/2            → /product-list?q=…&page=2
 *   /product-list/search/{q}/{شهر}             → /product-list?q=…&city={id}&province={pid}
 *   /product-list/search/{q}/{شهر}/2           → … + &page=2
 *   /product-list/2                           → /product-list?page=2
 *
 * رزولوشن‌ها همان منابع زندهٔ قبلی‌اند: resolveSlugSSR (نام/اسلاگ قدیمیِ
 * باسکول → کلید v2)، درخت تاکسونومی v2 و resolveCityByName (نام شهر → id).
 * کوئری‌های قدیمی ?s= (پل F5) و province/city/page نیز حمل می‌شوند. شهر یا
 * دستهٔ ناشناخته ساکت حذف می‌شود (مقصد همچنان نتیجه‌دار است) — هیچ URL قدیمی
 * بدون استثنا ۴۰۴ نمی‌شود. خودِ /product-list (بدون سگمنت) را page.tsx
 * کنار همین فایل جواب می‌دهد؛ این نگهبانِ [...rest] فقط سگمنت‌دارها را می‌گیرد.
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
  // هر الگوی ناشناختهٔ دیگر → /product-list ساده (بدون فیلتر)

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
  permanentRedirect(qs ? `/product-list?${qs}` : '/product-list');
}
