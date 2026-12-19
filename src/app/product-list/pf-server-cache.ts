import type { CatalogV2List } from '@/lib/catalog-v2';
import { serverPost } from '@/lib/api/client';

/**
 * کش ماژول-سطح لیست کاتالوگ (per-process) — SWR؛ مشترک بین:
 *  • /product-filter/page.tsx (seed سمت سرور صفحات)
 *  • /api/catalog/v2/getList (پراکسی کش‌شدهٔ درخواست‌های مرورگر — ۱۵-۱۲)
 *
 * خواستهٔ مالک ۱۵-۱۲: «اولین انتخاب هر دسته ۲-۳ ثانیه طول می‌کشد و سایت حس
 * گیرکردن دارد.» ریشهٔ کندی کوئری سردِ بک‌اند (۵-۸ث) است و کشِ در-حافظهٔ بک‌اند
 * با هر نوشتن روی آگهی‌ها می‌ریزد. این کش لایهٔ دوم است: کلید = فیلترها،
 * TTL ۵ دقیقه، الگوی stale-while-revalidate (پاسخ کهنه فوراً، تازه پشت‌صحنه)
 * و زیرش همان کش دادهٔ نکست (serverPost revalidate) که بین همهٔ درخواست‌ها
 * مشترک است — فقط «اولین» بازدیدکنندهٔ هر گره سرد را می‌پردازد.
 */

interface CacheEntry<T> {
  ts: number;
  data: T;
}

/** لیست — کلید = JSON فیلترها (+صفحه در فراخواننده)؛ TTL ۵ دقیقه؛ سقف ۴۰ گره (LRU ساده: قدیمی‌ترین حذف) */
export const LIST_TTL_MS = 5 * 60_000;
const LIST_MAX_ENTRIES = 40;
const listCache = new Map<string, CacheEntry<CatalogV2List>>();

/**
 * لیست برای فیلترهای داده‌شده — SWR: اگر مدخل (هرچند کهنه) هست، همان لحظه
 * برگردانده می‌شود و در صورت انقضا پشت‌صحنه تازه می‌شود؛ فقط نبودِ مدخل
 * یعنی انتظار برای فچ سرد (یک بار در عمر کش). خطا → undefined (فراخواننده
 * مسیر فچ خودش را دارد).
 */
export async function cachedList(
  filtersKey: string,
  body: Record<string, unknown>,
): Promise<CatalogV2List | undefined> {
  const hit = listCache.get(filtersKey);
  if (hit) {
    if (Date.now() - hit.ts > LIST_TTL_MS) {
      // کهنه — همین قدیمی را فوراً بده، تازه‌اش پشت‌صحنه بیاید
      void serverPost<CatalogV2List>('/catalog/v2/getList', body, LIST_TTL_MS / 1000)
        .then((d) => listCache.set(filtersKey, { ts: Date.now(), data: d }))
        .catch(() => {});
    }
    return hit.data;
  }
  try {
    const data = await serverPost<CatalogV2List>('/catalog/v2/getList', body, LIST_TTL_MS / 1000);
    if (listCache.size >= LIST_MAX_ENTRIES) {
      const oldest = listCache.keys().next().value;
      if (oldest !== undefined) listCache.delete(oldest);
    }
    listCache.set(filtersKey, { ts: Date.now(), data });
    return data;
  } catch {
    return undefined; // بک‌اند خواب/خطا → صفحه بدون seed رندر می‌شود، کلاینت خودش فچ می‌کند
  }
}
