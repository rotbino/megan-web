/**
 * رزولور شهر سمت سرور — نام شهر → id پاسکال + استان (برای صفحات فرود شهری).
 *
 * خواستهٔ مالک ۱-۱۱ (دور جدید): «تک تک شهرها با تک تک دسته ها» — هر عبارتِ
 * شهری سئو (خرید عمده برنج در تهران) به صفحهٔ فرود اختصاصی
 * /product-list/search/{کالا}/{شهر} می‌رود که نتایجش واقعاً با city_id همان
 * شهر فیلتر شده است. این ماژول نام شهرِ مسیر را به id تبدیل می‌کند.
 *
 * داده: POST /locations/getCitiesByProvince بدون province_id = همهٔ شهرها
 * (کش ۱۰ دقیقه‌ای بک‌اند + کش دادهٔ نکست ۱ ساعته). کل لیست یک‌بار در هر
 * پروسه memo می‌شود؛ جستجو روی Map با کلید نرمال‌شده (بدون فاصله/نیم‌فاصله،
 * ی→ی عربی و…) تا «بندرعباس» با «بندر عباس» یکی باشد.
 */

import { serverPost } from './api/client';

export interface ResolvedCity {
  /** id عددی پاسکال — همان چیزی که getProductList می‌فهمد */
  id: number;
  /** نام رسمی شهر از دیتابیس (برای h1/عنوان) */
  name: string;
  /** id استانِ شهر — برای seed اولیهٔ فیلتر آبشاری سمت کلاینت */
  provinceId: number;
}

interface RawCity {
  id: number;
  province_id: number | null;
  city_name: string;
}

/** کلید یکتای مقایسه — فقط حروف فارسی نرمال‌شده، بدون هیچ فاصله‌ای */
function cityKey(name: string): string {
  return name
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/\u200c/g, '')
    .replace(/\s+/g, '')
    .trim();
}

/** همهٔ شهرها — کش دادهٔ نکست (۱ ساعت) + memo پروسه */
let allCitiesCache: RawCity[] | null = null;

async function getAllCities(): Promise<RawCity[]> {
  if (allCitiesCache) return allCitiesCache;
  try {
    const raw = await serverPost<RawCity[]>('/locations/getCitiesByProvince', {}, 3600);
    allCitiesCache = Array.isArray(raw) ? raw.filter((c) => c && c.id && c.city_name) : [];
  } catch {
    allCitiesCache = []; // بک‌اند در دسترس نیست → 404 آرام
  }
  return allCitiesCache;
}

/** رزولور memo-شده — کلید → شهر */
let cityIndex: Map<string, ResolvedCity> | null = null;

/** یافتن شهر با نام — نرمال‌سازی مقایسه (بندرعباس = بندر عباس) */
export async function resolveCityByName(name: string): Promise<ResolvedCity | null> {
  const key = cityKey(name);
  if (!key) return null;
  if (!cityIndex) {
    const list = await getAllCities();
    cityIndex = new Map();
    for (const c of list) {
      if (c.province_id == null) continue;
      const k = cityKey(c.city_name);
      // اولین تقدم را نگه می‌داریم (شهرهای هم‌نام در استان‌های مختلف — نادر)
      if (k && !cityIndex.has(k)) {
        cityIndex.set(k, { id: c.id, name: c.city_name, provinceId: c.province_id });
      }
    }
  }
  return cityIndex.get(key) ?? null;
}

/**
 * همهٔ شهرهای یک استان — از همان لیست memo-شدهٔ پروسه (بدون فراخوانی اضافه).
 * برای «شهرهای استان» بازار شهری (تیک‌های چندشهری — خواستهٔ مالک ۹-۱۱):
 * سایدبار دسکتاپ و بات‌شیت موبایل هر دو از همین دیتا تغذیه می‌شوند.
 */
export async function listCitiesOfProvince(provinceId: number): Promise<ResolvedCity[]> {
  const list = await getAllCities();
  return list
    .filter((c) => c.province_id === provinceId)
    .map((c) => ({ id: c.id, name: c.city_name, provinceId: c.province_id! }));
}

/** ایندکس id → شهر — معکوس resolveCityByName، همان کش پروسه‌ای */
let cityById: Map<number, ResolvedCity> | null = null;

/**
 * یافتن شهر با id — بخش سئوی صفحات بازار (۲۵-۱۲) فیلتر شهرِ فعال صفحه را
 * به نام تبدیل می‌کند تا ترکیب‌های «فروش عمده برنج هاشمی در همدان» ساخته
 * شوند؛ همان لیست memo-شده، بدون فراخوانی اضافه.
 */
export async function resolveCityById(id: number): Promise<ResolvedCity | null> {
  if (!cityById) {
    const list = await getAllCities();
    cityById = new Map();
    for (const c of list) {
      if (c.province_id == null || cityById.has(c.id)) continue;
      cityById.set(c.id, { id: c.id, name: c.city_name, provinceId: c.province_id });
    }
  }
  return cityById.get(id) ?? null;
}
