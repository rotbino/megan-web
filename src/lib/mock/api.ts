/**
 * لایه API آیمچ — اتصال واقعی به بک‌اند مگان (NestJS :4000/api/v1).
 *
 * همه توابع خروجی هم‌شکل ماک قبلی دارند تا هوک‌ها و کامپوننت‌ها دست‌نخورده
 * بمانند. ماک آگهی/کاربر/درخواست/کیف پول حذف شده است — تنها ثابت‌های UI
 * (برچسب‌ها، پکیج‌ها، شماره کارت) از data.ts می‌آیند.
 */

import { apiFetch, serverPost, setTokens, clearTokens, getTokens, ApiError, uploadImage as clientUploadImage, uploadChatFile as clientUploadChatFile, uploadSupportFile as clientUploadSupportFile } from '@/lib/api/client';
import type { BuyRequest, Category, City, CityMarketQuery, PackageType, Product, ProductQuery, Province, SessionUser, UserTask } from '@/lib/types';

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageCount: number;
}

// ─── شکل پاسخ خام بک‌اند ───────────────────────────────────────────────────

/** (۲۶-۱۱) گره درخت تاکسونومی v2 — خروجی عمومی /catalog/v2/getTree؛
 *  منبع جدید درخت دسته‌های نمای سایت (دستهٔ اختصاصی آیمچ) — فارسی‌های
 *  باسکول برای ایمپورت/تطابق پشت صحنه می‌مانند */
interface RawTaxonomyNode {
  key: string;
  name: string;
  icon?: string;
  /** مثال «نوع کالا» — فقط برگ‌ها (۲۷-۱۱)؛ میراث example پاسکال + مثال‌های B2B */
  example?: string;
  /** (۱۴-۱۲) واحد فروش غالب گره — فرم ثبت/ویرایش آگهی نشانش می‌دهد */
  unit?: string;
  count: number;
  children?: RawTaxonomyNode[];
}

/** پاسخ کامل getTree — شمارندها فقط اطلاعاتی‌اند */
interface CatalogV2TreeShape {
  totalProducts: number;
  mapped: number;
  unmapped: number;
  roots: RawTaxonomyNode[];
}

/** هش عددی پایدار از کلید v2 — فقط کلید React/انتخاب ریشه مگامنو؛ هرگز
 *  به بک‌اند فرستاده نمی‌شود (فرانت کلید key می‌فرستد، نه این id) */
function taxonomyId(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return Math.abs(h) || 1;
}

/** گره v2 → Category — slug = کلید v2 (نقطه‌گذر ASCII)؛ لینک‌های دسته و
 *  پارامتر categorySlug سایت همه روی همین کلید می‌رویند (بک‌اند خودش ترجمه می‌کند) */
const toCategoryV2 = (c: RawTaxonomyNode): Category => ({
  id: taxonomyId(c.key),
  categoryName: c.name,
  slug: c.key,
  key: c.key,
  count: c.count,
  icon: c.icon,
  example: c.example,
  /** (۱۴-۱۲) واحد غالب گره از بک‌اند — اگر بک‌اند (هنوز) واحد نداده،
   *  undefined می‌گذاریم نه '' تا ?? fallback مصرف‌کننده‌ها («کیلوگرم»)
   *  واقعاً کار کند — '' هم falsy-خالی است و ?? آن را نمی‌گیرد */
  unit: c.unit || undefined,
  min: 0,
  parentId: null,
  score: c.count,
  children: (c.children ?? []).map(toCategoryV2),
});

/** ProductDto بک‌اند — camelCase منطبق تایپ فرانت با دو استثنا */
interface RawProduct {
  id: number;
  productName: string;
  slug: string;
  description: string;
  stock: number;
  minSalePrice: number;
  minSaleAmount: number;
  unit: string;
  categoryId: number;
  categoryName: string;
  subCategoryId: number;
  subCategoryName: string;
  /** (۲۶-۱۱) دستهٔ عمومی آیمچ — تاکسونومی v2 */
  v2Key?: string | null;
  v2Path?: string[];
  v2LeafName?: string | null;
  provinceId: number;
  provinceName: string;
  cityId: number;
  cityName: string;
  myuserId: string;
  seller: {
    id: string;
    userName: string;
    firstName: string;
    lastName: string;
    activePakageType: number;
    isVerified: boolean;
    /** تصویر پروفایل فروشنده — خواستهٔ مالک ۱۴-۱۱ (product-view) */
    avatarUrl?: string | null;
  };
  isLadder: boolean;
  isElevated: boolean;
  hasVideo: boolean;
  isOld: boolean;
  viewCount: number;
  /** اعتبار قیمت + مهر تغییر + پرچم انقضا (۷-۱۱ دور هفدهم) */
  priceValidityDays?: number;
  priceUpdatedAt?: string;
  priceExpired?: boolean;
  /** (۱۹-۱۱) عدم نمایش موقت به دست مالک — تب «عدم نمایش» پنل */
  ownerPaused?: boolean;
  createdAt: string;
  updatedAt: string;
  photos: string[];
  photoThumbs?: string[];
  status?: string;
  features?: Array<{ key: string; value: string }>;
  rejectionReasons?: string[];
  /** (۲۸-۱۱ دور ۵) شرایط معاملهٔ عمده — پیش‌پر کردن فرم ویرایش */
  sellerType?: string | null;
  paymentTypes?: string[];
  hasAnalysis?: boolean;
  shipping?: boolean;
  /** (۲۹-۱۱) هزینهٔ ارسال با چه کسی است؟ — فقط با shipping */
  shippingPayer?: 'خریدار' | 'فروشنده' | null;
  /** (دور ۷) فروش حق‌العمل‌کاری — محصولات کشاورزی */
  commissionSale?: boolean;
  /** (۳۰-۱۲ سلام‌تامین) اقتصاد واحد مصرف‌کننده */
  consumerUnitAmount?: number | null;
  consumerUnit?: string | null;
  consumerPrice?: number | null;
  tieredDiscounts?: Array<{ min: number; percent: number }> | null;
  profitPercent?: number | null;
}

const toProduct = (p: RawProduct): Product => {
  const { status, ...rest } = p;
  return {
    ...rest,
    minSalePrice: p.minSalePrice ?? null,
    photoThumbs: p.photoThumbs ?? p.photos,
    seller: {
      ...p.seller,
      activePakageType: (p.seller.activePakageType ?? 0) as PackageType,
    },
    // اندپوینت‌های عمومی فقط آگهی confirmed برمی‌گردانند و status را
    // نمی‌فرستند — پیش‌فرض confirmed تا تب‌های «محصولات من» درست فیلتر شوند
    status: (status ?? 'confirmed') as Product['status'],
  };
};


// ─── جستجو و پیشنهادها ────────────────────────────────────────────────────

export async function searchSuggestions(typedText: string): Promise<string[]> {
  try {
    return await apiFetch<string[]>('/products/searchSuggestions', { typedText }, { auth: false });
  } catch {
    return []; // جستجوی زنده هرگز نباید UX را بشکند
  }
}

// ─── محصولات ───────────────────────────────────────────────────────────────

export async function getProducts(query: ProductQuery = {}): Promise<Paged<Product>> {
  const raw = await apiFetch<{ items: RawProduct[]; total: number; page: number; pageCount: number }>(
    '/products/getProductList',
    {
      categorySlug: query.categorySlug,
      s: query.s,
      provinceId: query.provinceId,
      cityId: query.cityId,
      sort: query.sort,
      page: query.page,
      pageSize: query.pageSize,
      // زمینهٔ تطابق «مطابق نیاز من» (خواستهٔ مالک ۱۱-۱۱)
      ...(query.sort === 'match'
        ? {
            matchType: query.matchType,
            matchAmount: query.matchAmount,
            matchUnit: query.matchUnit,
            nearProvinceId: query.nearProvinceId,
            nearCityId: query.nearCityId,
          }
        : {}),
    },
    { auth: false },
  );
  return { ...raw, items: raw.items.map(toProduct) };
}

export async function getProduct(id: number): Promise<Product | null> {
  try {
    const raw = await apiFetch<RawProduct>('/products/getProductById', { id }, { auth: false });
    return toProduct(raw);
  } catch {
    return null; // 404 → صفحه not-found فرانت
  }
}

/** محصولات مشابه — فقط هم‌زیردسته (خواستهٔ مالک ۲۷-۱۲: آگهی سیب فقط سیب —
 *  گسترش هم‌دستهٔ پدر که آگهی‌های بی‌ربط می‌آورد از بک‌اند حذف شد؛
 *  categoryId هنوز فرست می‌شود ولی بک آن را نادیده می‌گیرد — سازگاری موقت).
 *  سورت طبیعی: نردبان ← ویژه ← تازه‌ترین؛ صفحه‌بندی. خطا قورت داده نمی‌شود
 *  تا کوئری بی‌نهایت بتواند retry کند و دکمهٔ «نمایش بیشتر» بعد از خطای
 *  شبکه دوباره قابل کلیک باشد. */
export async function getRelatedProducts(
  product: Pick<Product, 'id' | 'subCategoryId' | 'categoryId'>,
  page = 1,
  pageSize = 20,
): Promise<Paged<Product>> {
  const raw = await apiFetch<{
    items: RawProduct[];
    total: number;
    page: number;
    pageCount: number;
  }>(
    '/products/getRelatedProducts',
    {
      subCategoryId: product.subCategoryId,
      excludeId: product.id,
      categoryId: product.categoryId,
      page,
      pageSize,
    },
    { auth: false },
  );
  return { ...raw, items: raw.items.map(toProduct) };
}

/** محصولات مشابه — دیتای اولیهٔ SSR صفحهٔ آگهی (خواستهٔ مالک ۱۶-۱۱):
 *  صفحهٔ ۱ داخل HTML اولیه می‌نشیند تا هم کاربر فوری ببیند هم گوگل‌بات
 *  بدون اجرای JS کارت‌ها و لینک‌ها را ببیند؛ revalidate هم‌گام خود صفحه (۶۰s). */
export async function getRelatedProductsSSR(
  product: Pick<Product, 'id' | 'subCategoryId' | 'categoryId'>,
  page = 1,
  pageSize = 20,
  revalidate = 60,
): Promise<Paged<Product> | null> {
  try {
    const raw = await serverPost<{
      items: RawProduct[];
      total: number;
      page: number;
      pageCount: number;
    }>(
      '/products/getRelatedProducts',
      {
        subCategoryId: product.subCategoryId,
        excludeId: product.id,
        categoryId: product.categoryId,
        page,
        pageSize,
      },
      revalidate,
    );
    return { ...raw, items: raw.items.map(toProduct) };
  } catch {
    return null; // بک‌اند خاموش/خطا → کامپوننت کلاینت خودش می‌گیرد
  }
}

/** (۲۸-۱۲) آیتم «لاغر» برای initialData مشابه‌ها در HTML اولیه — هدف صفحهٔ
 *  جزئیات: کارت فقط عکس اول (thumb ۴۰۰px) + productName/قیمت/موجودی/شهر/
 *  فروشنده و URL می‌خواند (productViewUrl: id/slug/v2Path/v2LeafName/دسته‌ها)؛
 *  description و بقیهٔ عکس‌های هر آیتم حذف می‌شوند (~۵۰۰بایت/آیتم، ۲۰ آیتم ≈
 *  ۱۰KB در هر صفحهٔ جزئیات). عکس اول می‌ماند تا کارت SSR پُر رندر شود (سئو
 *  تصویری + تجربهٔ اول). دادهٔ ناقص مشکلی ندارد: فetchهای بعدی کلاینت کامل‌اند. */
export function slimRelatedForSeed(p: Product): Product {
  return {
    ...p,
    description: '',
    photos: p.photos.slice(0, 1),
    photoThumbs: (p.photoThumbs ?? p.photos).slice(0, 1),
    features: [],
  } as Product;
}

/** آگهی‌های دیگر همان فروشنده — ریل افقی صفحهٔ محصول */
export async function getSellerProducts(
  userName: string,
  excludeId?: number,
  limit = 12,
): Promise<Product[]> {
  try {
    const raw = await apiFetch<{ items: RawProduct[]; total: number }>(
      '/products/getSellerProducts',
      { userName, excludeId, limit },
      { auth: false },
    );
    return (raw.items ?? []).map(toProduct);
  } catch {
    return [];
  }
}

// ─── دسته‌بندی‌ها و مکان‌ها ────────────────────────────────────────────────

export async function getCategoryTree(): Promise<Category[]> {
  // (۲۶-۱۱) درخت دسته‌های عمومی سایت = تاکسونومی v2 آیمچ — بک‌اند مسیر
  // عمومی /catalog/v2/getTree را می‌دهد (شمار آگهی هر گره؛ بدون احراز هویت)
  const raw = await apiFetch<CatalogV2TreeShape>('/catalog/v2/getTree', {}, { auth: false });
  return raw.roots.map(toCategoryV2);
}

// ─── فید «فروشندگان» خریدار (خواستهٔ مالک ۱۸-۱۱) ────────────────────────────

/** کوئری فید — سورت پیش‌فرض تطابق؛ دسته فقط داخل مجموعهٔ درخواست‌های خود کاربر */
export interface SellersFeedQuery {
  sort?: 'match' | 'related' | 'newest';
  categorySlug?: string;
  provinceId?: number;
  cityId?: number;
  s?: string;
  page?: number;
  pageSize?: number;
}

/** پاسخ فید — عین Paged<Product> + پرچم وجود درخواست + چیپ‌های دسته */
export interface SellersFeedResult extends Paged<Product> {
  /** false = کاربر هنوز درخواست خریدی ثبت نکرده؛ فرانت پیام ثبت درخواست نشان می‌دهد */
  hasRequests: boolean;
  /** دسته‌های برگِ نیازهای کاربر (یا ردپای فعالیت در فالبک) — چیپ فیلتر */
  categories: { slug: string; name: string }[];
}

/** فید شخصی‌شدهٔ فروشندگان — ورود لازم؛ خطای 401 بی‌صدا null برمی‌گرداند
 *  تا صفحهٔ مهمان پیام ورود را نشان دهد */
export async function getSellersFeed(query: SellersFeedQuery = {}): Promise<SellersFeedResult | null> {
  try {
    const raw = await apiFetch<
      { items: RawProduct[]; total: number; page: number; pageCount: number; hasRequests: boolean; categories: { slug: string; name: string }[] }
    >(
      '/products/getSellersFeed',
      {
        sort: query.sort,
        categorySlug: query.categorySlug,
        provinceId: query.provinceId,
        cityId: query.cityId,
        s: query.s,
        page: query.page,
        pageSize: query.pageSize,
      },
      { auth: true },
    );
    return { ...raw, items: raw.items.map(toProduct) };
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e; // خطای شبکه/سرور → کوئری retry کند
  }
}

// ─── SSR/ISR — فقط برای Server Components صفحات عمومی (F2) ──────────────────
// کش دادهٔ نکست با revalidate؛ در خطا null برمی‌گردند تا صفحه با کلاینت‌رندر ادامه دهد.

export async function getProductsSSR(
  query: ProductQuery = {},
  revalidate = 60,
): Promise<Paged<Product> | null> {
  try {
    const raw = await serverPost<
      { items: RawProduct[]; total: number; page: number; pageCount: number }
    >(
      '/products/getProductList',
      {
        categorySlug: query.categorySlug,
        s: query.s,
        provinceId: query.provinceId,
        cityId: query.cityId,
        sort: query.sort,
        page: query.page,
        pageSize: query.pageSize,
      },
      revalidate,
    );
    return { ...raw, items: raw.items.map(toProduct) };
  } catch {
    return null; // بک‌اند خاموش/خطا → صفحه با رندر کلاینت ادامه می‌دهد
  }
}

// ─── بازار عمدهٔ شهری — سرویس جداگانه (خواستهٔ مالک ۹-۱۱) ────────────────────
// چندشهری: شهر خودِ صفحه (ثابت) + شهرهای تیک‌خوردهٔ همان استان. اندپوینت
// مستقل /cityMarket/getProducts است تا سرویس عمومی getProductList ساده و
// سریع بماند؛ جستجوی چندشهری هم با عضویت Set سمت بک‌اند عین تک‌شهری است.

/** لیست چندشهری بازار شهری — کلاینت (تیک شهر، صفحه‌بندی، مرتب‌سازی) */
export async function getCityMarketProducts(query: CityMarketQuery): Promise<Paged<Product>> {
  const raw = await apiFetch<{ items: RawProduct[]; total: number; page: number; pageCount: number }>(
    '/cityMarket/getProducts',
    {
      cityIds: query.cityIds,
      categorySlug: query.categorySlug,
      s: query.s,
      sort: query.sort,
      page: query.page,
      pageSize: query.pageSize,
    },
    { auth: false },
  );
  return { ...raw, items: raw.items.map(toProduct) };
}

/** دیتای اولیهٔ SSR بازار شهری — فقط کوئری پیش‌فرض (شهر خود صفحه، related، صفحه ۱) */
export async function getCityMarketProductsSSR(
  query: CityMarketQuery,
  revalidate = 60,
): Promise<Paged<Product> | null> {
  try {
    const raw = await serverPost<
      { items: RawProduct[]; total: number; page: number; pageCount: number }
    >(
      '/cityMarket/getProducts',
      {
        cityIds: query.cityIds,
        categorySlug: query.categorySlug,
        s: query.s,
        sort: query.sort,
        page: query.page,
        pageSize: query.pageSize,
      },
      revalidate,
    );
    return { ...raw, items: raw.items.map(toProduct) };
  } catch {
    return null; // بک‌اند خاموش/خطا → صفحه با رندر کلاینت ادامه می‌دهد
  }
}

export async function getBuyRequestsSSR(
  opts: { s?: string; provinceId?: number; page?: number; perPage?: number } = {},
  revalidate = 60,
): Promise<Paged<BuyRequest> | null> {
  try {
    const raw = await serverPost<
      { items: RawBuyRequest[]; total: number; page: number; pageCount: number }
    >(
      '/buy-requests/getBuyRequestList',
      { s: opts.s, provinceId: opts.provinceId, page: opts.page, perPage: opts.perPage },
      revalidate,
    );
    return { ...raw, items: raw.items.map(toBuyRequest) };
  } catch {
    return null;
  }
}

/** درخت دسته‌ها سمت سرور — برای نام دسته و مسیر BreadcrumbList
 *  (۲۶-۱۱): تاکسونومی v2 آیمچ از همان اندپوینت عمومی */
export async function getCategoryTreeSSR(revalidate = 600): Promise<Category[] | null> {
  try {
    const raw = await serverPost<CatalogV2TreeShape>('/catalog/v2/getTree', {}, revalidate);
    return raw.roots.map(toCategoryV2);
  } catch {
    return null;
  }
}

/** (۲۸-۱۲) درخت «لاغر» برای seed عمومی (root layout) — کل درخت ۷۲۸ نود
 *  ~۱۶۷KB بود و در هر HTML تکرار می‌شد؛ این نسخه فقط فیلدهایی را نگه
 *  می‌دارد که UI عمومی (مگامنو/کارت دسته‌ها/انتخاب دسته) می‌خواند:
 *  id/categoryName/slug/count/icon/unit/children.
 *  key==slug و example/score/parentId/min حذف می‌شوند (کلاینت عمومی
 *  همیشه `key ?? slug` می‌خواند؛ پنل‌ها useCategoryTree بدون initialData
 *  کار می‌کنند و queryFn خودشان فیلدها را کامل می‌گیرند). */
export function slimCategoryTreeForSeed(nodes: Category[]): Category[] {
  return nodes.map((n) => ({
    id: n.id,
    categoryName: n.categoryName,
    slug: n.slug,
    count: n.count,
    icon: n.icon,
    unit: n.unit,
    // (۳۰-۱۲ باگ‌فیکس خواستهٔ مالک) example برنگشت — پلیس‌هولدر «نوع کالا»
    // فرم ثبت آگهی/درخواست از همین فیلد می‌آید و با حذفش از seed، مثال
    // همیشه روی «اکبری» می‌ماند و با انتخاب دسته (مثلا سیب ← «قرمز»)
    // عوض نمی‌شد. رشتهٔ کوتاه است و بار شبکه‌ای قابل‌چشم‌پوشی.
    example: n.example,
    children: n.children ? slimCategoryTreeForSeed(n.children) : [],
  }));
}

/** (۲۶-۱۱) slug/نام باسکول کهنه → کلید v2 — برای ریدایرکت دائمی URLهای
 *  ایندکس‌شدهٔ قدیمی به دستهٔ جدید آیمچ؛ null = دستهٔ ناشناخته (404) */
export async function resolveSlugSSR(slug: string): Promise<string | null> {
  try {
    const raw = await serverPost<{ key: string | null; path: string[] }>(
      '/catalog/v2/resolveSlug',
      { slug },
      3600,
    );
    return raw.key ?? null;
  } catch {
    return null;
  }
}

/** استان‌ها سمت سرور — داده پایه؛ در root layout به کلاینت seed می‌شود */
export async function getProvincesSSR(revalidate = 3600): Promise<Province[] | null> {
  try {
    const raw = await serverPost<Array<{ id: number; province_name: string }>>(
      '/locations/getAllProvinces',
      {},
      revalidate,
    );
    return raw.map((p) => ({ id: p.id, name: p.province_name }));
  } catch {
    return null;
  }
}

export async function getProvinces(): Promise<Province[]> {
  const raw = await apiFetch<Array<{ id: number; province_name: string }>>(
    '/locations/getAllProvinces',
    {},
    { auth: false },
  );
  return raw.map((p) => ({ id: p.id, name: p.province_name }));
}

export async function getCities(provinceId: number): Promise<City[]> {
  const raw = await apiFetch<Array<{ id: number; province_id: number; city_name: string }>>(
    '/locations/getCitiesByProvince',
    { province_id: provinceId },
    { auth: false },
  );
  return raw.map((c) => ({ id: c.id, name: c.city_name, provinceId: c.province_id }));
}

/**
 * همهٔ شهرهای ایران با استانشان — یک فراخوانی، یک‌بار در نشست (staleTime ∞).
 * (۰۲-۰۱ خواستهٔ مالک) جستجوی شهر در ثبت‌نام باید یک‌کادره باشد: کاربر نام شهر
 * را تایپ می‌کند، لیست هم‌نام‌ها فوری می‌آید و استان خودکار انتخاب می‌شود.
 * endpoint بدون province_id کل لیست را می‌دهد (الگوی city-resolver سمت سرور).
 */
export async function getAllCities(): Promise<City[]> {
  const raw = await apiFetch<Array<{ id: number; province_id: number | null; city_name: string }>>(
    '/locations/getCitiesByProvince',
    {},
    { auth: false },
  );
  return raw
    .filter((c) => c && c.id && c.province_id != null)
    .map((c) => ({ id: c.id, name: c.city_name, provinceId: c.province_id! }));
}

// ─── درخواست‌های خرید (B7 — واقعی) ─────────────────────────────────────────

/** RawBuyRequest بک‌اند — هم‌شکل تایپ فرانت با استثنای myuserId (رشته ObjectId) */
interface RawBuyRequest {
  id: number;
  name: string | null;
  categoryId: number;
  subcategoryName: string;
  /** (۲۶-۱۱) دستهٔ عمومی آیمچ — تاکسونومی v2 */
  v2Key?: string | null;
  v2Path?: string[];
  requirementAmount: number;
  unit: string;
  myuserId: string;
  /** نام‌کاربری عمومی خریدار — چت مستقیم از کارت (خواسته مالک ۷-۱۱) */
  userName?: string | null;
  firstName: string;
  lastName: string;
  city: string;
  /** مکان خام (خواستهٔ مالک ۷-۱۱) — ورودی فرمول تطابق فرانت */
  provinceId?: number | null;
  cityId?: number | null;
  province?: string | null;
  isVerified: boolean;
  createdAt: string;
}

const toBuyRequest = (r: RawBuyRequest): BuyRequest => ({
  id: r.id,
  name: r.name,
  categoryId: r.categoryId,
  subcategoryName: r.subcategoryName,
  v2Key: r.v2Key ?? null,
  v2Path: r.v2Path ?? [],
  requirementAmount: r.requirementAmount,
  unit: r.unit,
  myuserId: r.myuserId,
  userName: r.userName ?? null,
  firstName: r.firstName,
  lastName: r.lastName,
  city: r.city,
  provinceId: r.provinceId ?? null,
  cityId: r.cityId ?? null,
  province: r.province ?? null,
  isVerified: r.isVerified,
  createdAt: r.createdAt,
});

export async function getBuyRequests(
  opts: { s?: string; categoryId?: number; v2Key?: string; provinceId?: number; page?: number; perPage?: number } = {},
): Promise<Paged<BuyRequest>> {
  const raw = await apiFetch<{ items: RawBuyRequest[]; total: number; page: number; pageCount: number }>(
    '/buy-requests/getBuyRequestList',
    {
      s: opts.s,
      categoryId: opts.categoryId,
      v2Key: opts.v2Key,
      provinceId: opts.provinceId,
      page: opts.page,
      perPage: opts.perPage,
    },
    { auth: false },
  );
  return { ...raw, items: raw.items.map(toBuyRequest) };
}

/** جدیدترین درخواست‌ها — سکشن صفحه اول (۴ تایی عین پاسکال) */
export async function getLatestBuyRequests(): Promise<BuyRequest[]> {
  const raw = await apiFetch<RawBuyRequest[]>('/buy-requests/getLatestBuyRequests', {}, { auth: false });
  return raw.map(toBuyRequest);
}

/** شماره تماس خریدار — نیازمند ورود (مدل Lead-gen پاسکال) */
export async function getBuyRequestContact(id: number): Promise<{
  phone: string;
  firstName: string;
  lastName: string;
  isVerified: boolean;
  isSelf: boolean;
}> {
  return apiFetch(`/buy-requests/getBuyRequestContact`, { id });
}

// ─── فروشنده‌ها ────────────────────────────────────────────────────────────

export async function getSeller(userName: string) {
  const raw = await apiFetch<{
    user: {
      id: string;
      userName: string;
      firstName: string;
      lastName: string;
      sex: string | null;
      activePakageType: number;
      isVerified: boolean;
      businessDesc: string | null;
      avatarUrl: string | null;
      createdAt: string;
      online: boolean;
      lastSeenAt: string | null;
      provinceName: string | null;
      cityName: string | null;
      reviewSummary: { avg: number; count: number };
      responseRate: number | null;
      productCount: number;
      totalStock: number;
      // فیلدهای کسب‌وکار — عین کاتالوگ (embedded myuser_profiles)؛ برای
      // غنی‌سازی دفتر خرید وقتی buyerBook/getPublic گالری/مجوز ندارد
      address?: string | null;
      isCompany?: boolean;
      companyName?: string | null;
      businessCategory?: string | null;
      gallery?: Array<{ url: string; thumbUrl: string }> | null;
      certificates?: Array<{ url: string; thumbUrl: string }> | null;
    };
    products: RawProduct[];
  }>('/products/getSeller', { userName }, { auth: false });

  return {
    user: {
      ...raw.user,
      daysInImach: Math.max(
        1,
        Math.round((Date.now() - new Date(raw.user.createdAt || Date.now()).getTime()) / 86_400_000),
      ),
    },
    products: raw.products.map(toProduct),
  };
}

// ─── فرم‌ها ────────────────────────────────────────────────────────────────

export async function submitBuyRequest(input: {
  /** (۲۶-۱۱) کلید v2 تاکسونومی آیمچ — سرور دستهٔ باسکول نماینده را می‌نشاند */
  v2Key?: string;
  subCategoryId?: number;
  productType?: string;
  amount: number;
}): Promise<{ ok: true; id: number }> {
  await apiFetch('/buy-requests/createBuyRequest', {
    ...(input.v2Key ? { v2Key: input.v2Key } : { subCategoryId: input.subCategoryId }),
    name: input.productType || undefined,
    requirementAmount: input.amount,
  });
  return { ok: true, id: 0 };
}

/** ارسال کد OTP واقعی — خطا با پیام فارسی بک‌اند؛ devCode فقط در محیط توسعه برمی‌گردد
 *  (فعلاً بدون پنل پیامک — ساختار برای آینده نگه داشته شده) */
export async function requestOtp(phone: string): Promise<{ ok: true; devCode?: string }> {
  const data = await apiFetch<{ devCode?: string }>('/auth/sendOtp', { phone }, { auth: false, retryOn401: false });
  return { ok: true, devCode: data.devCode };
}

/** شکل user پاسخ getProfile — مبنای کاربر نشست و پروفایل پنل */
interface RawProfileUser {
  id: string;
  phone: string;
  user_name: string | null;
  first_name: string;
  last_name: string;
  sex: string | null;
  role: string;
  has_password: boolean;
  /// رمز موقتِ سیستمِ دعوت — فقط تا وقتی موقت است؛ null = رمز حقیقی/بی‌رمز
  temp_password?: string | null;
  is_verified: boolean;
  is_buyer: boolean;
  is_seller: boolean;
  wallet_balance: number;
  avatar_url: string | null;
  business_desc: string | null;
  province_id: number | null;
  city_id: number | null;
  province: string | null;
  city: string | null;
  product_count: number;
  created_at: string;
  updated_at: string;
}

/** تایید کد + ورود — توکن‌ها را ذخیره و کاربر نشست را برمی‌گرداند
 *  (ساختار برای پنل پیامک آینده — فعلاً فرانت از loginWithSession استفاده می‌کند) */
export async function verifyOtp(input: {
  phone: string;
  code: string;
}): Promise<{ ok: boolean; isNewUser?: boolean; user?: SessionUser }> {
  const data = await apiFetch<{
    isNewUser: boolean;
    accessToken: string;
    refreshToken: string;
  }>('/auth/verifyOtp', input, { auth: false, retryOn401: false });

  setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });

  // کاربر نشست — از پروفایل واقعی؛ اگر موقتاً نرسید، حداقلِ قابل‌نمایش
  let user: SessionUser = {
    phone: input.phone,
    userName: '',
    firstName: '',
    lastName: '',
    avatarUrl: null,
    role: 'buyer',
    hasPassword: false,
  };
  try {
    const profile = await apiFetch<{ user: RawProfileUser }>('/users/getProfile', {});
    user = mapSessionUser(profile.user);
  } catch {
    /* پروفایل اختیاری است — ورود موفق بوده */
  }

  return { ok: true, isNewUser: data.isNewUser, user };
}

/**
 * ورود روش سشن — فقط با شماره موبایل (بدون پیامک، تا آمدن پنل پیامک).
 * • کاربر بدون رمز → مستقیم وارد می‌شود (مثل دفعه اول).
 * • کاربر رمزدار → بک‌اند PASSWORD_REQUIRED می‌دهد؛ requiresPassword=true
 *   برمی‌گردد تا UI فیلد رمز را نشان دهد.
 * کاربر جدید → isNewUser برای هدایت به /register?step=info.
 */
/** خواندن کد معرف از کوکی imach_ref (لینک دعوت ?ref=…) — ۹۰ روزه */
function readReferralCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(/(?:^|;\s*)imach_ref=(\d{3,8})(?:;|$)/);
  return m?.[1] ?? null;
}

export async function loginWithSession(input: {
  phone: string;
  password?: string;
}): Promise<{
  ok: boolean;
  requiresPassword?: boolean;
  isNewUser?: boolean;
  user?: SessionUser;
}> {
  let data: { isNewUser: boolean; hasPassword: boolean; accessToken: string; refreshToken: string };
  try {
    // کد معرف از لینک دعوت (کوکی imach_ref) — هنگام ثبت‌نام خودکار یا ورود
    // کاربر موجود، زیرمجموعهٔ صاحب کد (کارشناس فروش) ثبت و موبایلش تایید می‌شود
    const refCode = readReferralCookie();
    data = await apiFetch(
      '/auth/login',
      refCode ? { ...input, refCode } : input,
      { auth: false, retryOn401: false },
    );
  } catch (err) {
    if (err instanceof ApiError && err.code === 'PASSWORD_REQUIRED') {
      return { ok: false, requiresPassword: true };
    }
    throw err;
  }

  setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });

  // کاربر نشست — از پروفایل واقعی؛ اگر موقتاً نرسید، حداقلِ قابل‌نمایش
  let user: SessionUser = {
    phone: input.phone,
    userName: '',
    firstName: '',
    lastName: '',
    avatarUrl: null,
    role: 'buyer',
    hasPassword: data.hasPassword,
  };
  try {
    const profile = await apiFetch<{ user: RawProfileUser }>('/users/getProfile', {});
    user = mapSessionUser(profile.user);
  } catch {
    /* پروفایل اختیاری است — ورود موفق بوده */
  }

  return { ok: true, isNewUser: data.isNewUser, user };
}

/** ورود مستقیم با توکنِ لینک دعوت کارشناس فروش (خواستهٔ مالک ۱-۲ نهایی):
 *  فروشنده فقط روی لینک کلیک می‌کند؛ توکن پشت صحنه معتبر می‌شود (POST
 *  /auth/inviteLogin)، نشست صادر و همین‌جا ذخیره می‌شود و فرانت او را
 *  مستقیم به فهرست محصولات خودش می‌فرستد — بدون شماره و بدون رمز.
 *  بی‌رمز باشد بک‌اند رمز موقت ۴ رقمی سیستم برایش می‌سازد که نوار قرمز
 *  پنل به خودش نشان می‌دهد؛ اجباری برای تغییرش وجود ندارد. */
export async function inviteTokenLogin(token: string): Promise<{ ok: boolean; user?: SessionUser }> {
  const data = await apiFetch<{
    hasPassword: boolean;
    tempPassword?: string | null;
    accessToken: string;
    refreshToken: string;
  }>('/auth/inviteLogin', { token }, { auth: false, retryOn401: false });
  setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });

  // کاربر نشست — از پروفایل واقعی؛ اگر موقتاً نرسید، حداقلِ قابل‌نمایش
  let user: SessionUser = {
    phone: '',
    userName: '',
    firstName: '',
    lastName: '',
    avatarUrl: null,
    role: 'seller',
    hasPassword: data.hasPassword,
    tempPassword: data.tempPassword ?? null,
  };
  try {
    const profile = await apiFetch<{ user: RawProfileUser }>('/users/getProfile', {});
    user = mapSessionUser(profile.user);
  } catch {
    /* پروفایل اختیاری است — ورود موفق بوده */
  }

  return { ok: true, user };
}

/** تعیین رمز پنل — از مودال رمز پنل؛ تغییرهای بعدی currentPassword می‌خواهد.
 *  newPhone (خواسته مالک ۱-۱۱): شماره موبایل ویرایش‌شده در همان مودال —
 *  فقط وقتی فرستاده می‌شود که تغییر کرده باشد. بک‌اند:
 *  شمارهٔ رمزدار → خطای PHONE_HAS_PASSWORD؛ شمارهٔ بی‌رمز → جذب حساب.
 *  خواستهٔ مالک ۱-۱۲ عصر — «فقط رمزش را تعیین کند و وارد بمانَد و تمام»:
 *  بک‌اند نشست‌های دیگر را باطل و جفت توکن تازه برمی‌گرداند؛ همین‌جا
 *  توکن‌ها عوض می‌شوند و کاربر بی‌خروج در همان صفحه می‌ماند. */
export async function setPasswordRemote(input: {
  password: string;
  currentPassword?: string;
  newPhone?: string;
}): Promise<{ phone: string }> {
  const data = await apiFetch<{
    hasPassword: boolean;
    phone: string;
    accessToken: string;
    refreshToken: string;
  }>('/auth/setPassword', input, { auth: true });
  setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
  return { phone: data.phone };
}

/** نگاشت user بک‌اند → کاربر نشست فرانت */
export function mapSessionUser(u: RawProfileUser): SessionUser {
  return {
    phone: u.phone,
    userName: u.user_name ?? '',
    firstName: u.first_name ?? '',
    lastName: u.last_name ?? '',
    avatarUrl: u.avatar_url ?? null,
    // پیش‌فرض فروشنده (خواسته مالک) — فقط وقتی خودش خریدار را انتخاب کرده باشد
    // (is_buyer=true و is_seller=false) پنل خریدار باز می‌شود؛ انتخاب در بک‌اند ماندگار است.
    role: u.is_buyer && !u.is_seller ? 'buyer' : 'seller',
    hasPassword: Boolean(u.has_password),
    tempPassword: u.temp_password ?? null,
  };
}

/** کاربر نشست از پروفایل واقعی — null یعنی لاگین نیست؛ خطای شبکه reject می‌شود */
export async function fetchAuthUser(): Promise<SessionUser | null> {
  if (!getTokens()?.accessToken) return null;
  try {
    const profile = await apiFetch<{ user: RawProfileUser }>('/users/getProfile', {});
    return mapSessionUser(profile.user);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return null;
    throw err;
  }
}

/** تغییر نقش فعال (فروشنده/خریدار) — ماندگار روی is_seller/is_buyer بک‌اند */
export async function updateUserRoleRemote(role: 'seller' | 'buyer'): Promise<void> {
  await apiFetch('/users/updateProfile', {
    is_seller: role === 'seller',
    is_buyer: role === 'buyer',
  });
}

/** خروج — ابطال رفرش‌توکن + پاک‌سازی نشست */
export async function logoutRemote(): Promise<void> {
  const tokens = getTokens();
  if (tokens?.refreshToken) {
    try {
      await apiFetch('/auth/logout', { refreshToken: tokens.refreshToken }, { auth: true, retryOn401: false });
    } catch {
      /* خروج با توکن نامعتبر هم موفق است */
    }
  }
  clearTokens();
}

// ─── پنل فروشنده ──────────────────────────────────────────────────────────

import { PRODUCT_CAPACITY } from './data';
import { deleteImage, uploadImageWithProgress } from '@/lib/api/client';
import type {
  FollowFolder,
  FollowFolderKind,
  FollowItem,
  FollowPriority,
  FollowStatus,
  FollowTargetType,
  PanelProfile,
  ProductStatus,
  SuggestedBuyer,
} from '@/lib/types';

/** پروفایل پنل — واقعی از بک‌اند */
export async function getPanelProfile(): Promise<PanelProfile> {
  const raw = await apiFetch<{
    user: RawProfileUser;
    profile: Record<string, unknown>;
    gallery?: Array<{ id: string; url: string; thumbUrl: string }>;
    certificates?: Array<{ id: string; url: string; thumbUrl: string }>;
  }>('/users/getProfile', {});
  const p = raw.profile as Partial<PanelProfile['profile']>;

  return {
    gallery: raw.gallery ?? [],
    certificates: raw.certificates ?? [],
    profile: {
      description: (p.description as string) ?? raw.user.business_desc ?? null,
      activityDomain: (p.activityDomain as string) ?? null,
      humanResourceCount: (p.humanResourceCount as number) ?? null,
      profilePhoto: raw.user.avatar_url ?? (p.profilePhoto as string) ?? null,
      address: (p.address as string) ?? null,
      isCompany: (p.isCompany as boolean) ?? false,
      companyName: (p.companyName as string) ?? '',
      companyRegisterNumber: (p.companyRegisterNumber as string) ?? '',
      // صنف کسب‌وکار (خواسته مالک ۳-۱۱) — embedded در profile کاربر
      businessCategory: (p.businessCategory as string) ?? '',
      confirmed: raw.user.is_verified,
    },
    userInfo: {
      id: raw.user.id,
      userName: raw.user.user_name ?? '',
      firstName: raw.user.first_name,
      lastName: raw.user.last_name,
      sex: raw.user.sex,
      province: raw.user.province ?? '',
      city: raw.user.city ?? '',
      provinceId: raw.user.province_id ?? null,
      cityId: raw.user.city_id ?? null,
      avatarUrl: raw.user.avatar_url ?? null,
      phone: raw.user.phone,
      isVerified: raw.user.is_verified,
      isBuyer: raw.user.is_buyer,
      isSeller: raw.user.is_seller,
      walletBalance: raw.user.wallet_balance,
      productCount: raw.user.product_count,
      createdAt: (raw.user.created_at ?? '').slice(0, 10),
      // امکان تماس (خواسته مالک ۴-۱۱) — اسناد قدیمی بدون فیلد = روشن
      allowCalls: (raw.user as { allow_calls?: boolean }).allow_calls !== false,
      // «عدم نمایش محصولات» (خواستهٔ مالک ۱-۱۲) — اسناد قدیمی بدون فیلد = نمایش
      productsHidden: (raw.user as { products_hidden?: boolean }).products_hidden === true,
    },
  };
}

/** ذخیره «ویرایش پروفایل» — واقعی؛ فیلدهای پایه (نام/مکان/نقش/آواتار) + کسب‌وکار */
export async function updatePanelProfile(
  input: Partial<PanelProfile['profile']> & {
    first_name?: string;
    last_name?: string;
    province_id?: number | null;
    city_id?: number | null;
    /** نقش فعال — روی is_seller/is_buyer بک‌اند ماندگار می‌شود */
    role?: 'seller' | 'buyer';
    avatar_url?: string;
    /** امکان تماس (خواسته مالک ۴-۱۱) — خاموش = فقط چت */
    allow_calls?: boolean;
    /** «عدم نمایش محصولات» (خواستهٔ مالک ۱-۱۲) — روشن = محصولات از جستجو/دسته کنارند */
    products_hidden?: boolean;
  },
): Promise<{ ok: true }> {
  const body: Record<string, unknown> = {};
  if (input.first_name !== undefined) body.first_name = input.first_name;
  if (input.last_name !== undefined) body.last_name = input.last_name;
  if (input.province_id !== undefined) body.province_id = input.province_id;
  if (input.city_id !== undefined) body.city_id = input.city_id;
  if (input.role !== undefined) {
    body.is_seller = input.role === 'seller';
    body.is_buyer = input.role === 'buyer';
  }
  if (input.avatar_url !== undefined) body.avatar_url = input.avatar_url;
  if (input.allow_calls !== undefined) body.allow_calls = input.allow_calls;
  if (input.products_hidden !== undefined) body.products_hidden = input.products_hidden;
  if (input.description !== undefined) body.business_desc = input.description;
  await apiFetch('/users/updateProfile', {
    ...body,
    profile: {
      ...(input.activityDomain !== undefined ? { activityDomain: input.activityDomain } : {}),
      ...(input.humanResourceCount !== undefined ? { humanResourceCount: input.humanResourceCount } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      ...(input.isCompany !== undefined ? { isCompany: input.isCompany } : {}),
      ...(input.companyName !== undefined ? { companyName: input.companyName } : {}),
      ...(input.companyRegisterNumber !== undefined ? { companyRegisterNumber: input.companyRegisterNumber } : {}),
      ...(input.businessCategory !== undefined ? { businessCategory: input.businessCategory } : {}),
    },
  });
  return { ok: true };
}

/** آگهی‌های «محصولات من» — واقعی */
export async function getMyProducts(): Promise<{
  items: Product[];
  counts: Record<ProductStatus, number>;
  capacity: number;
}> {
  const raw = await apiFetch<{
    items: RawProduct[];
    counts: Record<string, number>;
    capacity: number;
  }>('/products/getMyProducts', {});
  const counts: Record<ProductStatus, number> = {
    confirmed: raw.counts.confirmed ?? 0,
    pending: raw.counts.pending ?? 0,
    rejected: raw.counts.rejected ?? 0,
    deleted: raw.counts.deleted ?? 0,
  };
  return { items: raw.items.map(toProduct), counts, capacity: raw.capacity ?? PRODUCT_CAPACITY };
}

/**
 * پیشرفت ثبت/ویرایش آگهی — برای نوار پیشرفت واقعی روی دکمهٔ ثبت
 * (گزارش مالک ۲۷-۱۲: «چند بار باید دکمهٔ ثبت را بزنی تا ثبت شود» — ریشه‌اش
 * بی‌صداییِ ده‌ها ثانیه‌ای آپلود بود؛ حالا کاربر هر لحظه می‌بیند چه می‌گذرد).
 */
export interface ProductSubmitProgress {
  /** create = ساخت/به‌روزرسانی رکورد (نامعین)؛ upload = عکس‌ها؛ cleanup = حذف عکس‌های قدیمی */
  phase: 'create' | 'upload' | 'cleanup';
  /** ۰..۱۰۰ — null = نامعین (پاسخ سرور را انتظار می‌کشیم) */
  percent: number | null;
  /** عکس‌هایی که آپلودشان تمام شده */
  done: number;
  total: number;
}

/**
 * آپلود موازی عکس‌های آگهی — قبلاً پشت‌سرهم بود و روی شبکهٔ موبایل بی‌صدا
 * ده‌ها ثانیه طول می‌کشید. حالا: موازی (۴ برابر سریع‌تر) + درصد واقعی وزن‌دار
 * به بایت. ناموفق‌ها به‌ترتیب ورودی برمی‌گردند تا فرم هشدار + «تلاش دوباره» بدهد.
 */
async function uploadGalleryPhotos(
  modelId: number | string,
  files: File[],
  onProgress?: (p: ProductSubmitProgress) => void,
): Promise<File[]> {
  const total = files.length;
  if (total === 0) return [];
  const loaded: number[] = new Array(total).fill(0);
  const finished: boolean[] = new Array(total).fill(false);
  const totalBytes = files.reduce((s, f) => s + (f.size || 1), 0) || 1;

  const emit = () => {
    const done = finished.filter(Boolean).length;
    const sumBytes = loaded.reduce((s, l) => s + l, 0);
    onProgress?.({
      phase: 'upload',
      // تا رسیدن پاسخ همه، حداکثر ۹۹ — ۱۰۰ فقط وقتی واقعاً تمام شد (دروغ نگو)
      percent: done === total ? 100 : Math.min(99, (sumBytes / totalBytes) * 100),
      done,
      total,
    });
  };

  const results = await Promise.all(
    files.map((file, i) =>
      uploadImageWithProgress(
        file,
        { model: 'Product', modelId, key: 'gallery', replace: false },
        {
          onUploadProgress: ({ loadedBytes }) => {
            loaded[i] = Math.min(file.size, loadedBytes);
            emit();
          },
        },
      )
        .then(() => {
          finished[i] = true;
          loaded[i] = file.size;
          emit();
          return null;
        })
        .catch(() => {
          finished[i] = true;
          loaded[i] = file.size;
          emit();
          return file;
        }),
    ),
  );
  return results.filter((r): r is File => r !== null);
}

/**
 * ثبت محصول جدید از ویزارد — واقعی:
 * ۱) createProduct → id عددی؛ ۲) آپلود هر عکس به گالری همان آگهی
 * (دکترین فایل: آپلود فقط بعد از وجود مدل — عین imach-back)
 *
 * آپلود عکس‌ها دیگر بی‌صدا گم نمی‌شوند — فایل‌های ناموفق برمی‌گردند تا
 * ویزارد به کاربر هشدار دهد و دکمه «تلاش دوباره» بدهد (خواسته مالک:
 * «تصویر در هیچ قسمتی ذخیره نمی‌شود» ریشه همین بی‌صدایی بود).
 */
export async function submitProduct(input: {
  productName: string;
  /** (۲۶-۱۱) کلید v2 تاکسونومی آیمچ — سرور دستهٔ باسکول نماینده را می‌نشاند */
  v2Key?: string;
  subCategoryId?: number;
  provinceId: number;
  cityId: number;
  stock: number;
  minSaleAmount: number;
  minSalePrice: number;
  description: string;
  features: { key: string; value: string }[];
  /** (۲۸-۱۱ دور ۵) شرایط معاملهٔ عمده — فیلتر پیشرفته همین‌ها را فیلتر می‌کند */
  sellerType?: string;
  paymentTypes?: string[];
  hasAnalysis?: boolean;
  shipping?: boolean;
  /** (۲۹-۱۱) هزینهٔ ارسال با چه کسی است؟ — فقط با shipping */
  shippingPayer?: 'خریدار' | 'فروشنده';
  /** (دور ۷) فروش حق‌العمل‌کاری — محصولات کشاورزی */
  commissionSale?: boolean;
  /** (۳۰-۱۲ سلام‌تامین) اقتصاد واحد مصرف‌کننده — همه اختیاری */
  consumerUnitAmount?: number;
  consumerUnit?: string;
  consumerPrice?: number;
  tieredDiscounts?: Array<{ min: number; percent: number }>;
  photos?: File[];
  /** پیشرفت برای نوار فرم — فاز create/upload + درصد واقعی آپلود */
  onProgress?: (p: ProductSubmitProgress) => void;
}): Promise<{ ok: true; id: number; status: 'pending'; failedPhotos: File[] }> {
  const files = (input.photos ?? []).slice(0, 4);
  input.onProgress?.({ phase: 'create', percent: null, done: 0, total: files.length });
  // سقف انتظار: فچِ معلق روی شبکهٔ لرزان دیگر بی‌پایان نمی‌ماند و «چند بار
  // زدن دکمه» لازم نیست — خطای واضح می‌آید و دکمه برمی‌گردد
  const created = await apiFetch<{ id: number; status: string }>('/products/createProduct', {
    productName: input.productName,
    ...(input.v2Key ? { v2Key: input.v2Key } : { subCategoryId: input.subCategoryId }),
    provinceId: input.provinceId,
    cityId: input.cityId,
    stock: input.stock,
    minSaleAmount: input.minSaleAmount,
    minSalePrice: input.minSalePrice,
    description: input.description,
    features: input.features,
    // (دور ۵) شرایط معامله — خالی = نامشخص
    ...(input.sellerType ? { sellerType: input.sellerType } : {}),
    ...(input.paymentTypes?.length ? { paymentTypes: input.paymentTypes } : {}),
    ...(input.hasAnalysis != null ? { hasAnalysis: input.hasAnalysis } : {}),
    ...(input.shipping != null ? { shipping: input.shipping } : {}),
    ...(input.shipping && input.shippingPayer ? { shippingPayer: input.shippingPayer } : {}),
    ...(input.commissionSale != null ? { commissionSale: input.commissionSale } : {}),
    // (۳۰-۱۲ سلام‌تامین) اقتصاد واحد مصرف‌کننده — فقط مقدار‌دار فرستاده می‌شود
    ...(input.consumerUnitAmount != null && input.consumerUnitAmount > 0
      ? { consumerUnitAmount: input.consumerUnitAmount }
      : {}),
    ...(input.consumerUnit?.trim() ? { consumerUnit: input.consumerUnit.trim() } : {}),
    ...(input.consumerPrice != null && input.consumerPrice > 0
      ? { consumerPrice: input.consumerPrice }
      : {}),
    ...(input.tieredDiscounts?.length ? { tieredDiscounts: input.tieredDiscounts } : {}),
  }, { timeoutMs: 45_000 });

  // آپلود موازی عکس‌ها به گالری همین آگهی — ناموفق‌ها برای «تلاش دوباره» برمی‌گردند
  const failedPhotos = await uploadGalleryPhotos(created.id, files, input.onProgress);

  return { ok: true, id: created.id, status: 'pending', failedPhotos };
}

/**
 * تلاش دوباره آپلود عکس‌های ناموفقِ ثبت/ویرایش — به گالری همان آگهی.
 * خروجی: فایل‌هایی که باز هم ناموفق ماندند (اگر خالی بود همه رفتند).
 */
export async function retryProductPhotos(
  productId: number,
  files: File[],
  onProgress?: (p: ProductSubmitProgress) => void,
): Promise<{ failed: File[] }> {
  return { failed: await uploadGalleryPhotos(productId, files.slice(0, 4), onProgress) };
}

/** حذف نرم آگهی — واقعی */
export async function deleteMyProduct(id: number): Promise<{ ok: true }> {
  await apiFetch('/products/deleteMyProduct', { id });
  return { ok: true };
}

/** (۱۹-۱۱) «عدم نمایش» موقت آگهی خودم — visible=false از نما/جستجوی عمومی
 *  کنار می‌رود (تب «عدم نمایش» پنل)؛ visible=true دوباره نمایش */
export async function setMyProductVisibility(id: number, visible: boolean): Promise<{ id: number; ownerPaused: boolean }> {
  const r = await apiFetch<{ id: number; ownerPaused: boolean }>('/products/setMyProductVisibility', { id, visible });
  return r;
}

/** جزئیات کامل آگهی خودم برای پیش‌پر کردن فرم ویرایش — واقعی */
export async function getMyProductDetail(id: number): Promise<{
  product: Product;
  photoFiles: { id: string; url: string; thumbUrl: string }[];
}> {
  const raw = await apiFetch<RawProduct & { photoFiles: { id: string; url: string; thumbUrl: string }[] }>(
    '/products/getMyProductDetail',
    { id },
  );
  const { photoFiles, ...rest } = raw;
  return { product: toProduct(rest), photoFiles };
}

/**
 * ویرایش آگهی خودم — واقعی:
 * ۱) updateMyProduct (دوباره «در انتظار تایید» مثل پاسکال)؛
 * ۲) عکس‌های جدید آپلود می‌شوند؛ ۳) عکس‌های حذف‌شده پاک می‌شوند.
 * ناموفق‌های آپلود برمی‌گردند (نه بی‌صدایی) تا فرم هشدار/تلاش-دوباره بدهد.
 */
export async function updateMyProduct(input: {
  id: number;
  productName: string;
  /** (۲۶-۱۱) کلید v2 آیمچ — سرور دستهٔ باسکول نماینده را می‌نشاند */
  v2Key?: string;
  subCategoryId?: number;
  provinceId: number;
  cityId: number;
  stock: number;
  minSaleAmount: number;
  minSalePrice: number;
  description: string;
  features: { key: string; value: string }[];
  /** (۲۸-۱۱ دور ۵) شرایط معاملهٔ عمده */
  sellerType?: string;
  paymentTypes?: string[];
  hasAnalysis?: boolean;
  shipping?: boolean;
  /** (۲۹-۱۱) هزینهٔ ارسال با چه کسی است؟ — فقط با shipping */
  shippingPayer?: 'خریدار' | 'فروشنده';
  /** (دور ۷) فروش حق‌العمل‌کاری — محصولات کشاورزی */
  commissionSale?: boolean;
  /** (۳۰-۱۲ سلام‌تامین) اقتصاد واحد مصرف‌کننده — فرم کل مقادیر را می‌فرستد
   *  (خالی = پاک‌شدن اعلام قبلی؛ مثل بقیهٔ فیلدهای فرم ویرایش) */
  consumerUnitAmount?: number;
  consumerUnit?: string;
  consumerPrice?: number;
  tieredDiscounts?: Array<{ min: number; percent: number }>;
  /** اعتبار قیمت به روز (۷-۱۱ دور هفدهم) — پیش‌فرض ۳ روز */
  priceValidityDays?: number;
  newPhotos?: File[];
  removedPhotoIds?: string[];
  /** پیشرفت برای نوار فرم — فاز create/cleanup/upload + درصد واقعی آپلود */
  onProgress?: (p: ProductSubmitProgress) => void;
}): Promise<{ ok: true; id: number; status: ProductStatus; failedPhotos: File[] }> {
  const newFiles = (input.newPhotos ?? []).slice(0, 4);
  input.onProgress?.({ phase: 'create', percent: null, done: 0, total: newFiles.length });
  const updated = await apiFetch<{ id: number; status: string }>('/products/updateMyProduct', {
    id: input.id,
    productName: input.productName,
    ...(input.v2Key ? { v2Key: input.v2Key } : { subCategoryId: input.subCategoryId }),
    provinceId: input.provinceId,
    cityId: input.cityId,
    stock: input.stock,
    minSaleAmount: input.minSaleAmount,
    minSalePrice: input.minSalePrice,
    description: input.description,
    features: input.features,
    // (دور ۵) شرایط معامله — فرم کل مقادیر فعلی را می‌فرستد (خالی = پاک شدن)
    ...(input.sellerType ? { sellerType: input.sellerType } : {}),
    ...(input.paymentTypes?.length ? { paymentTypes: input.paymentTypes } : {}),
    ...(input.hasAnalysis != null ? { hasAnalysis: input.hasAnalysis } : {}),
    ...(input.shipping != null ? { shipping: input.shipping } : {}),
    ...(input.shipping && input.shippingPayer ? { shippingPayer: input.shippingPayer } : {}),
    ...(input.commissionSale != null ? { commissionSale: input.commissionSale } : {}),
    // (۳۰-۱۲ سلام‌تامین) اقتصاد واحد مصرف‌کننده — مقدار واقعی فرستاده می‌شود
    // (خالی/۰ = پاک‌شدن اعلام قبلی) تا پاک‌کردن قیمت مصرف‌کننده هم ممکن باشد
    consumerUnitAmount: input.consumerUnitAmount && input.consumerUnitAmount > 0 ? input.consumerUnitAmount : undefined,
    consumerUnit: input.consumerUnit?.trim() || undefined,
    consumerPrice: input.consumerPrice && input.consumerPrice > 0 ? input.consumerPrice : undefined,
    tieredDiscounts: input.tieredDiscounts?.length ? input.tieredDiscounts : undefined,
    priceValidityDays: input.priceValidityDays,
  }, { timeoutMs: 45_000 });

  // عکس‌های حذف‌شده — بهترین‌حال؛ خطا جریان ویرایش را نمی‌شکند
  if ((input.removedPhotoIds ?? []).length > 0) {
    input.onProgress?.({ phase: 'cleanup', percent: null, done: 0, total: newFiles.length });
    for (const fileId of input.removedPhotoIds ?? []) {
      try {
        await deleteImage(fileId);
      } catch {
        /* ردیف DB منبع حقیقت است — عروسک دوره‌ای ادمین جمع می‌کند */
      }
    }
  }

  // عکس‌های جدید — موازی + درصد واقعی؛ ناموفق‌ها برمی‌گردند
  const failedPhotos = await uploadGalleryPhotos(input.id, newFiles, input.onProgress);

  return { ok: true, id: updated.id, status: (updated.status as ProductStatus) ?? 'pending', failedPhotos };
}

/** تغییر گروهی قیمت/موجودی/حداقل سفارش (خواسته مالک ۴-۱۱) — بدون تایید مجدد؛
 *  اعتبار قیمت هم اختیاری هر ردیف (۷-۱۱ دور هفدهم: «اگر در ویرایش کالا وارد
 *  نکرده بود از همین‌جا بگیرد» — فقط ردیف‌های تغییر یافته اعتبار می‌گیرند) */
export async function bulkUpdatePrices(
  items: { id: number; minSalePrice: number; stock: number; minSaleAmount: number; priceValidityDays?: number }[],
): Promise<{ updated: number; total: number }> {
  return apiFetch<{ updated: number; total: number }>('/products/bulkUpdatePrices', { items });
}

/** آپدیت سریع قیمت از کارت آگهی (۷-۱۱ دور هفدهم) — مدال کوچک قیمت + اعتبار؛
 *  مهر قیمت تازه می‌شود و بج «قیمت منقضی شده» فوراً برداشته می‌شود */
export async function updateMyPrice(input: {
  id: number;
  minSalePrice: number;
  priceValidityDays?: number;
}): Promise<{ id: number; minSalePrice: number; priceValidityDays: number; priceExpired: boolean }> {
  return apiFetch('/products/updateMyPrice', input);
}

/** نردبان (۲۸-۱۲) — دو مسیر:
 *  • useFreeQuota=true → مصرف سهمیهٔ نردبان رایگانِ بستهٔ اشتراک (۱ ماه، بدون کسر)
 *  • پیش‌فرض → خرید ۱ تا ۴ ماه با کسر واقعی از کیف پول (خواسته مالک ۳۱-۱۰) */
export async function ladderProduct(input: {
  productId: number;
  months?: number;
  useFreeQuota?: boolean;
}): Promise<{
  productId: number;
  productName: string;
  months: number;
  expiresAt: string;
  balance: number;
  /** true = سهمیهٔ رایگان بسته مصرف شد */
  free?: boolean;
  quotaLeft?: number;
}> {
  return apiFetch('/wallet/ladderProduct', {
    productId: input.productId,
    months: input.months ?? 1,
    ...(input.useFreeQuota ? { useFreeQuota: true } : {}),
  });
}

// ─── پیگیری‌ها — CRM کوچک آیمچ (خواسته مالک ۶-۱۱) ───────────────────────────
// فروشنده درخواست‌های خرید و خریدار آگهی‌های فروش را در «پرونده»های نام‌دار
// ذخیره می‌کند؛ هر مورد وضعیت قیف تماس + یادداشت‌های زمان‌دار دارد.
// جریان ذخیره دومرحله‌ای: ۱) انتخاب/ساخت پرونده ۲) وضعیت + یادداشت اختیاری.

/** پرونده‌های من با تعداد و خلاصه قیف وضعیت‌ها — kind اختیاری: فقط همان
 *  نوع سرنخ (خرید/فروش — مستقل‌سازی دور ۲۸؛ غیب = همه) */
export async function getFollowFolders(kind?: FollowFolderKind): Promise<FollowFolder[]> {
  return apiFetch<FollowFolder[]>('/follow/getFolders', kind ? { kind } : {});
}

export async function createFollowFolder(name: string, kind?: FollowFolderKind): Promise<FollowFolder> {
  return apiFetch<FollowFolder>('/follow/createFolder', kind ? { name, kind } : { name });
}

export async function renameFollowFolder(folderId: string, name: string): Promise<void> {
  await apiFetch('/follow/renameFolder', { folderId, name });
}

/** حذف پرونده — موارد و یادداشت‌های داخلش هم حذف می‌شوند */
export async function deleteFollowFolder(folderId: string): Promise<void> {
  await apiFetch('/follow/deleteFolder', { folderId });
}

/** موارد یک پرونده — با snapshot درخواست خرید/آگیی فروش */
export async function getFollowFolderItems(folderId: string): Promise<FollowItem[] | null> {
  try {
    return await apiFetch<FollowItem[] | null>('/follow/getFolderItems', { folderId });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}

/** همهٔ موارد پیگیری از همهٔ پرونده‌ها — تک‌صفحهٔ CRM
 *  (جستجو و فیلتر پرونده/وضعیت/شهر سمت فرانت روی همین لیست).
 *  targetType اختیاری: فقط همان نوع سرنخ (دور ۲۸؛ غیب = همه) */
export async function getAllFollowItems(targetType?: FollowTargetType): Promise<FollowItem[]> {
  return apiFetch<FollowItem[]>('/follow/getAllItems', targetType ? { targetType } : {});
}

/** ذخیره/به‌روزرسانی (گام ۲ جریان ذخیره) — اگر از قبل ذخیره باشد،
 *  به پروندهٔ انتخابی منتقل و وضعیتش به‌روز می‌شود؛ یادداشت فقط با متن جدید اضافه می‌شود.
 *  اولویت و «پیگیری بعدی N روز دیگر» هم همین‌جا ثبت می‌شوند (خواسته مالک ۷-۱۱) */
export async function upsertFollow(input: {
  folderId: string;
  targetType: FollowTargetType;
  targetId: number;
  status?: FollowStatus;
  priority?: FollowPriority;
  /** 0 = بدون یادآور؛ نام.send نشدن = بی‌تغییر */
  nextFollowDays?: number;
  note?: string;
}): Promise<FollowItem> {
  return apiFetch<FollowItem>('/follow/upsertItem', input);
}

/** وضعیت دکمهٔ ذخیره روی کارت‌ها — آیا این هدف در پیگیری من است؟ */
export async function isFollowing(
  targetType: FollowTargetType,
  targetId: number,
): Promise<{ following: boolean; item: FollowItem | null }> {
  return apiFetch<{ following: boolean; item: FollowItem | null }>('/follow/isFollowing', {
    targetType,
    targetId,
  });
}

/** نقشهٔ همهٔ موارد ذخیره‌شدهٔ یک نوع — یک درخواست مشترک برای همهٔ دکمه‌های
 *  ذخیرهٔ یک صفحه (به‌جای N درخواست isFollowing به‌ازای هر کارت) */
export async function getFollowingMap(targetType: FollowTargetType): Promise<Record<number, FollowItem>> {
  const items = await apiFetch<FollowItem[]>('/follow/getFollowingMap', { targetType });
  const map: Record<number, FollowItem> = {};
  for (const it of items) map[it.targetId] = it;
  return map;
}

export async function setFollowStatus(itemId: string, status: FollowStatus): Promise<void> {
  await apiFetch('/follow/setItemStatus', { itemId, status });
}

/** تغییر اولویت — «تغییر اولویت» زیر سه‌نقطه و در مودال (خواسته مالک ۷-۱۱) */
export async function setFollowPriority(itemId: string, priority: FollowPriority): Promise<void> {
  await apiFetch('/follow/setItemPriority', { itemId, priority });
}

/** یادآور «پیگیری بعدی N روز دیگر» — days=0 حذف یادآور */
export async function setNextFollowDays(itemId: string, days: number): Promise<void> {
  await apiFetch('/follow/setNextFollow', { itemId, days });
}

/** انتقال به پرونده دیگر — وضعیت و یادداشت‌ها حفظ می‌شوند */
export async function moveFollowItem(itemId: string, folderId: string): Promise<void> {
  await apiFetch('/follow/moveItem', { itemId, folderId });
}

export async function addFollowNote(itemId: string, text: string): Promise<void> {
  await apiFetch('/follow/addItemNote', { itemId, text });
}

export async function removeFollowItem(itemId: string): Promise<void> {
  await apiFetch('/follow/removeItem', { itemId });
}

/** خریداران پیشنهادی — تطبیق درخواست‌ها با آگهی‌های من (B7 — واقعی) */
export async function getSuggestedBuyers(): Promise<SuggestedBuyer[]> {
  const raw = await apiFetch<
    Array<{
      buyRequest: RawBuyRequest;
      matchScore: number;
      tier: SuggestedBuyer['tier'];
      relatedProduct: string;
    }>
  >('/buy-requests/getSuggestedBuyers', {});
  return raw.map((s) => ({ ...s, buyRequest: toBuyRequest(s.buyRequest) }));
}


// ─── چت و پیام‌ها (B8 — واقعی) ─────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  threadId: string;
  senderId: string;
  text: string;
  readAt: string | null;
  createdAt: string;
  /** نوع پیام — پیوست فایل (خواسته مالک ۷-۱۱) */
  kind: 'text' | 'image' | 'video' | 'file';
  file: { url: string; key: string; name: string; size: number; mime: string } | null;
  /** مهر ویرایش — null یعنی دست‌نخورده */
  editedAt: string | null;
}

export interface ChatThreadInfo {
  id: string;
  /** آگهی زمینه — null یعنی گفتگوی مستقیم از پروفایل فروشنده */
  productId: number | null;
  /** نام آگهی زمینه — null برای گفتگوی مستقیم */
  productName: string | null;
  myId: string;
  myRole: 'buyer' | 'seller';
  counterpart: { id: string; firstName: string; lastName: string; userName: string; avatarUrl?: string | null };
  lastMessage: { text: string; at: string; senderId: string } | null;
  unreadCount: number;
  updatedAt: string;
}

/** شروع/یافتن مکالمه — روی آگهی (productId) یا مستقیم با فروشنده (userName) */
export async function startChatThread(target: { productId?: number; userName?: string }): Promise<ChatThreadInfo> {
  return apiFetch<ChatThreadInfo>('/chat/startThread', target);
}

/** اندازه صفحه در پیجینگ پیام‌ها */
export const CHAT_PAGE_SIZE = 20;

/** فایل آپلودشده در جریان ارسال — خروجی uploadChatFile */
export interface ChatFileMeta {
  url: string;
  key: string;
  name: string;
  size: number;
  mime: string;
  kind: 'image' | 'video' | 'file';
}

/** ارسال پیام — متن، یا فایل + کپشن دلخواه؛ بک‌اند push لحظه‌ای WS هم می‌فرستد */
export async function sendChatMessage(
  threadId: string,
  text: string,
  file?: ChatFileMeta | null,
): Promise<ChatMessage> {
  return apiFetch<ChatMessage>('/chat/sendMessage', {
    threadId,
    text,
    ...(file
      ? {
          kind: file.kind,
          fileUrl: file.url,
          fileKey: file.key,
          fileName: file.name,
          fileSize: file.size,
          fileMime: file.mime,
        }
      : {}),
  });
}

/**
 * پیام‌های مکالمه — واکشی ≠ خواندن (خواسته مالک ۸-۱۱): این فراخوانی
 * پیام‌ها را خوانده‌شده علامت نمی‌زند؛ بج خوانده‌نشده تا نمایش واقعی چت
 * (markChatThreadRead صریح از کلاینت) باقی می‌ماند. پیام‌های خوانده‌نشدهٔ
 * طرف مقابل با readAt=null برمی‌گردند تا اسکرول روی اولینِ آن‌ها بایستد.
 * پیجینگ (خواسته مالک ۷-۱۱): بدون before آخرین پیام‌ها (جدیدترین صفحه)؛
 * با before = createdAt قدیمی‌ترین پیامِ لودشده، صفحه‌های قدیمی‌تر.
 * آرایه صعودی (قدیمی → جدید) برمی‌گردد.
 */
export async function getChatThreadMessages(
  threadId: string,
  opts: { before?: string; take?: number } = {},
): Promise<ChatMessage[]> {
  return apiFetch<ChatMessage[]>('/chat/getThreadMessages', {
    threadId,
    ...(opts.before ? { before: opts.before } : {}),
    ...(opts.take ? { take: opts.take } : {}),
  });
}

/**
 * آپلود پیوست چت — تصویر/ویدئو/سند تا ۵MB.
 * لیست سفید و بایت‌های جادویی سمت سرور چک می‌شوند؛ این‌جا هم پیش‌فیلتر می‌کنیم.
 */
export async function uploadChatFile(file: File): Promise<ChatFileMeta> {
  return clientUploadChatFile(file);
}

/** ویرایش متن/کپشن پیام خودی — فقط تا قبل از مشاهده طرف مقابل */
export async function editChatMessage(messageId: string, text: string): Promise<ChatMessage> {
  return apiFetch<ChatMessage>('/chat/editMessage', { messageId, text });
}

/** حذف پیام خودی دیده‌نشده — فایل پیوست هم در سرور پاک می‌شود */
export async function deleteChatMessage(messageId: string): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>('/chat/deleteMessage', { messageId });
}

/** لیست مکالمات من + خوانده‌نشده — هر مخاطب فقط یک‌بار (تضمین سمت کلاینت) */
export async function getConversations(): Promise<ChatThreadInfo[]> {
  const threads = await apiFetch<ChatThreadInfo[]>('/chat/getConversations', {});
  // بک‌اند جفت‌های تکراری را همان‌جا ادغام می‌کند؛ این تضمین اضافی است
  // برای بک‌اند کهنه: هر مخاطب یک ردیف — فعال‌ترین مکالمه + مجموع بج
  const byCounterpart = new Map<string, ChatThreadInfo>();
  for (const t of threads) {
    const cur = byCounterpart.get(t.counterpart.id);
    if (!cur) {
      byCounterpart.set(t.counterpart.id, t);
      continue;
    }
    const at = (x: ChatThreadInfo) => new Date(x.lastMessage?.at ?? x.updatedAt).getTime() || 0;
    const [keep, drop] = at(t) >= at(cur) ? [t, cur] : [cur, t];
    keep.unreadCount += drop.unreadCount;
    byCounterpart.set(t.counterpart.id, keep);
  }
  return [...byCounterpart.values()];
}

/** علامت خوانده‌شدن بدون واکشی */
export async function markChatThreadRead(threadId: string): Promise<{ read: number }> {
  return apiFetch<{ read: number }>('/chat/markThreadRead', { threadId });
}

// ─── پیام‌های پشتیبانی (ادمین → کاربر) ─────────────────────────────────────

/** شمار خوانده‌نشده — بج آیکون پیام هدر/فوتر موبایل (چت + پشتیبانی)
 *  ticket (خواستهٔ مالک ۸-۱۱): پاسخ‌های خوانده‌نشدهٔ گفتگوی پشتیبانی — بج قرمز
 *  منوی «پشتیبانی» و پیام لینک‌دار در چت. */
export interface UnreadCounts {
  count: number;
  chat: number;
  support: number;
  ticket: number;
}

/** POST /chat/unreadCount — ریز؛ بج همه صفحات هر ۳۰s و با هر push WS تازه می‌شود */
export async function getUnreadMessagesCount(): Promise<UnreadCounts> {
  return apiFetch<UnreadCounts>('/chat/unreadCount', {});
}

// ─── تسک‌های کاربر — «کارهای مهم من» (خواستهٔ مالک ۱۱-۱۱ دور ۴) ───────────

/** POST /tasks/getMyTasks — کارهای مهم مانده: سرنخ‌های سررسیده، احراز هویت،
 *  تکمیل پروفایل، اولین آگهی/درخواست. stateless — تا کار انجام نشود در
 *  پاسخ می‌ماند و بج زنگوله (TasksBell) نمی‌پرد. */
export async function getMyTasks(): Promise<UserTask[]> {
  return apiFetch<UserTask[]>('/tasks/getMyTasks', {});
}

export interface AdminInboxMessage {
  id: string;
  text: string;
  adminUsername: string;
  readAt: string | null;
  createdAt: string;
}

export interface AdminInbox {
  /** صعودی — قدیمی → جدید (۵۰ پیام آخر) */
  items: AdminInboxMessage[];
  total: number;
  unread: number;
}

/** پیام‌های «پشتیبانی آیمچ» من — ارسال مستقیم ادمین (یک‌طرفه) */
export async function getMyAdminMessages(): Promise<AdminInbox> {
  return apiFetch<AdminInbox>('/chat/getMyAdminMessages', {});
}

/** باز کردن مکالمه پشتیبانی = خواندن همه پیام‌های خوانده‌نشده */
export async function markAdminMessagesRead(): Promise<{ read: number }> {
  return apiFetch<{ read: number }>('/chat/markMyAdminMessagesRead', {});
}

// ─── گفتگوی پشتیبانی (دوطرفهٔ کاربر ↔ پشتیبان) ─────────────────────────────

/** پیام گفتگوی پشتیبانی — قرارداد سمت کاربر (خواسته مالک ۸-۱۱: پیوست + ریل‌تایم) */
export interface SupportChatMessage {
  id: string;
  /** user | admin — فرستنده */
  senderRole: 'user' | 'admin';
  /** نام کاربری ادمین پاسخ‌دهنده — فقط پیام‌های ادمین */
  adminUsername: string | null;
  /** متن یا کپشن — با پیوست می‌تواند خالی باشد */
  text: string;
  /** نوع پیام — متن | تصویر | ویدئو | فایل */
  kind: 'text' | 'image' | 'video' | 'file';
  /** فایل پیوست — null برای پیام متنی */
  file: { url: string; key: string; name: string; size: number; mime: string } | null;
  /** null = گیرنده هنوز نخوانده */
  readAt: string | null;
  createdAt: string;
}

/** گفتگوی پشتیبانی من — fetch خالص (بدون عوارض جانبی). خواندن پاسخ‌های
 *  پشتیبان فقط با فراخوانی صریح markSupportConversationRead انجام می‌شود
 *  (رفع باگ ۸-۱۱ دور ۲۴: قبلاً هر fetch — polling پس‌زمینه/تب مخفی — بج
 *  پشتیبانی را بی‌آنکه کاربر ببیند صفر می‌کرد و حلقهٔ اعلان می‌شکست) */
export async function getSupportConversation(): Promise<{
  messages: SupportChatMessage[];
  unreadFromAdmin: number;
}> {
  return apiFetch('/support/getConversation', {});
}

/** خواندن پاسخ‌های پشتیبان — فقط وقتی صفحهٔ پشتیبانی واقعاً مرئی است؛
 *  بج‌ها (ticket) صفر می‌شوند */
export async function markSupportConversationRead(): Promise<{ read: number }> {
  return apiFetch('/support/markRead', {});
}

/** آپلود پیوست گفتگوی پشتیبانی — تصویر/ویدئو/سند تا ۵MB */
export async function uploadSupportAttachment(file: File): Promise<ChatFileMeta> {
  return clientUploadSupportFile(file);
}

/** ارسال پیام به پشتیبان — متن، یا فایل + کپشن دلخواه */
export async function sendSupportMessage(
  text: string,
  file?: ChatFileMeta | null,
): Promise<SupportChatMessage> {
  return apiFetch<SupportChatMessage>('/support/sendMessage', {
    text,
    ...(file
      ? {
          kind: file.kind,
          fileUrl: file.url,
          fileKey: file.key,
          fileName: file.name,
          fileSize: file.size,
          fileMime: file.mime,
        }
      : {}),
  });
}

// ─── مخاطبین گوشی («ارسال به مخاطبین» — خواسته مالک ۴-۱۱) ───────────────────

/** یک مخاطب گوشی — عضویت لحظه‌ای در آیمچ محاسبهٔ سرور است */
export interface PhoneContact {
  id: string;
  name: string | null;
  phone: string;
  /** عضو آیمچ است؟ — نمایش متمایز + بدون دکمهٔ دعوت */
  isMember: boolean;
  memberUserName: string | null;
  memberAvatarUrl: string | null;
}

export interface MyPhoneContacts {
  items: PhoneContact[];
  total: number;
}

/** لود یک‌بارهٔ مخاطبین گوشی (Contact Picker مرورگر) در آیمچ — idempotent */
export async function importPhoneContacts(
  items: { name?: string; phone: string }[],
): Promise<{ imported: number }> {
  return apiFetch<{ imported: number }>('/contacts/import', { items });
}

/** لیست مخاطبین من + عضویت در آیمچ */
export async function getMyPhoneContacts(): Promise<MyPhoneContacts> {
  return apiFetch<MyPhoneContacts>('/contacts/getMyContacts', {});
}

/** حذف یک مخاطب از لیست من */
export async function deletePhoneContact(id: string): Promise<{ deleted: true }> {
  return apiFetch<{ deleted: true }>('/contacts/delete', { id });
}

// ─── احراز هویت اسناد (B6 — واقعی) ────────────────────────────────────────

/** نوع حساب احراز: حقیقی | دارای مدرک کسب‌وکار — بک‌اند از وجود جواز کسب/آگهی ثبت استخراج می‌کند */
export type VerificationAccountType = 'personal' | 'legal';

/** اسلات‌های مدارک — عین پاسکال: روی کارت + پشت کارت + سلفی با گواهی (+ آگهی ثبت) */
export type VerificationDocKey =
  | 'nationalCardFront'
  | 'nationalCardBack'
  | 'selfieWithCard'
  | 'registrationNotice';

export interface VerificationDoc {
  id: string;
  fieldKey: string;
  url: string;
  thumbUrl: string | null;
  createdAt: string;
}

export interface MyVerification {
  /** none | pending | approved | rejected */
  status: 'none' | 'pending' | 'approved' | 'rejected';
  /** personal | legal */
  accountType?: VerificationAccountType;
  submittedAt?: string;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  docs: Partial<Record<VerificationDocKey, VerificationDoc | null>>;
}

/** وضعیت احراز هویت کاربر جاری + مدارک ارسالی */
export async function getMyVerification(): Promise<MyVerification> {
  return apiFetch<MyVerification>('/verification/getMyVerification', {});
}

/**
 * ارسال مدارک — یک درخواست multipart، دو مرحله (عین پاسکال):
 * روی کارت + پشت کارت + سلفی همراه با کارت و گواهی دست‌نوشته؛
 * + جواز کسب یا آگهی ثبت شرکت (اختیاری — اعتبار بیشتر برای کسب‌وکارها).
 * بک‌اند سفارش را اتمیک می‌سازد؛ در خطا هیچ فایلی جامانده نمی‌ماند.
 */
export async function submitVerification(input: {
  nationalCardFront: File;
  nationalCardBack: File;
  selfieWithCard: File;
  registrationNotice?: File | null;
}): Promise<MyVerification> {
  const tokens = getTokens();
  if (!tokens?.accessToken) {
    throw new ApiError('برای ارسال مدارک ابتدا وارد حساب خود شوید.', 401, 'AUTH_REQUIRED');
  }

  const form = new FormData();
  form.append('nationalCardFront', input.nationalCardFront);
  form.append('nationalCardBack', input.nationalCardBack);
  form.append('selfieWithCard', input.selfieWithCard);
  if (input.registrationNotice) {
    form.append('registrationNotice', input.registrationNotice);
  }

  const res = await fetch('/api/verification/submitVerification', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokens.accessToken}` },
    body: form,
  });
  const json = (await res.json().catch(() => null)) as
    | { status: true; data: MyVerification; message?: string }
    | { status: false; message: string; code?: string }
    | null;
  if (!json) throw new ApiError('ارسال مدارک ناموفق بود.', res.status, 'NETWORK');
  if (json.status === false) throw new ApiError(json.message, res.status, json.code);
  return json.data;
}

// ─── پنل خریدار ────────────────────────────────────────────────────────────

import type { BuyRequestStatus, MyBuyRequest } from '@/lib/types';

export async function getMyBuyRequests(): Promise<{
  items: MyBuyRequest[];
  counts: Record<BuyRequestStatus, number>;
}> {
  const raw = await apiFetch<{
    items: MyBuyRequest[];
    counts: Record<string, number>;
  }>('/buy-requests/getMyBuyRequests', {});
  const counts: Record<BuyRequestStatus, number> = {
    confirmed: raw.counts.confirmed ?? 0,
    pending: raw.counts.pending ?? 0,
    rejected: raw.counts.rejected ?? 0,
  };
  return { items: raw.items, counts };
}

export async function submitPanelBuyRequest(input: {
  /** (۲۶-۱۱) کلید v2 تاکسونومی آیمچ — سرور دستهٔ باسکول نماینده را می‌نشاند */
  v2Key?: string;
  subCategoryId?: number;
  productType: string;
  requirementAmount: number;
  goal: 'price_and_buy' | 'price_only';
  hasHistory: boolean;
}): Promise<{ ok: true; id: number; status: 'pending' }> {
  const data = await apiFetch<{ id: number; status: string }>('/buy-requests/createBuyRequest', {
    ...(input.v2Key ? { v2Key: input.v2Key } : { subCategoryId: input.subCategoryId }),
    name: input.productType || undefined,
    requirementAmount: input.requirementAmount,
    goal: input.goal,
    hasHistory: input.hasHistory,
  });
  return { ok: true, id: data.id, status: 'pending' };
}

export async function deleteMyBuyRequest(id: number): Promise<{ ok: true }> {
  await apiFetch('/buy-requests/deleteMyBuyRequest', { id });
  return { ok: true };
}

/** ویرایش درخواست «در انتظار تایید» خودم — نوع/میزان/هدف */
export async function updateMyBuyRequest(input: {
  id: number;
  productType: string;
  requirementAmount: number;
  goal: 'price_and_buy' | 'price_only';
}): Promise<{ ok: true }> {
  await apiFetch('/buy-requests/updateMyBuyRequest', {
    id: input.id,
    name: input.productType || undefined,
    requirementAmount: input.requirementAmount,
    goal: input.goal,
  });
  return { ok: true };
}

// «فروشندگان پیشنهادی» به‌صورت صفحهٔ جدا حذف شد (خواستهٔ مالک ۱۱-۱۱) —
// دکمهٔ هر ردیف «درخواست‌های خرید من» مستقیم به لیست محصولات همان دسته با
// سورت تطابق نیاز می‌رود (getProducts با sort='match').

// ─── کیف پول (B9 — واقعی) ──────────────────────────────────────────────────

import {
  AIMCH_CARD_NUMBER,
  AIMCH_CARD_OWNER,
  CHARGE_PACKAGES,
} from './data';
import type { ChargePackage, MyChargeOrder, WalletTransaction } from '@/lib/types';

/** ارسال فیش شارژ کارت‌به‌کارت — واقعی: multipart (packageKey [+ amount] + receipt).
 *  packageKey='custom' + amount = شارژ دلخواه (دکمه «سایر»). */
export async function submitChargeRequest(input: {
  packageKey: ChargePackage['key'];
  receiptDataUrl: string;
  /** فقط برای «سایر» — مبلغ دلخواه (تومان) */
  amount?: number;
}): Promise<{ ok: true; transactionId: string }> {
  const tokens = getTokens();
  if (!tokens?.accessToken) {
    throw new ApiError('برای شارژ کیف پول ابتدا وارد حساب خود شوید.', 401, 'AUTH_REQUIRED');
  }

  // dataURL → Blob (فرم صفحه همان dataURL را می‌دهد)
  const form = new FormData();
  form.append('packageKey', input.packageKey);
  if (input.packageKey === 'custom') {
    form.append('amount', String(Math.round(input.amount ?? 0)));
  }
  form.append('receipt', dataUrlToBlob(input.receiptDataUrl));

  const res = await fetch('/api/wallet/createChargeOrder', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokens.accessToken}` },
    body: form,
  });
  const json = (await res.json().catch(() => null)) as
    | { status: true; data?: { id?: number }; message?: string }
    | { status: false; message: string; code?: string }
    | null;
  if (!json) throw new ApiError('ارسال فیش ناموفق بود.', res.status, 'NETWORK');
  if (json.status === false) throw new ApiError(json.message, res.status, json.code);
  return { ok: true, transactionId: String(json.data?.id ?? '') };
}

/** dataURL → Blob برای فرم multipart */
function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body] = dataUrl.split(',');
  const mime = /data:(.*?)(;|$)/.exec(head)?.[1] || 'image/jpeg';
  const bin = atob(body);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

/** تراکنش‌های قطعی‌شده — فقط شارژ کارت‌به‌کارت «تأییدشده» + نردبان + اصلاح ادمین */
export async function getWalletTransactions(): Promise<WalletTransaction[]> {
  const raw = await apiFetch<{ items: Array<Omit<WalletTransaction, 'at'> & { at: string }> }>(
    '/wallet/getWalletTransactions',
    {},
  );
  return raw.items.map((t) => ({
    ...t,
    at: t.at,
  }));
}

/** فیش‌های کارت‌به‌کارت خودم — در انتظار/تأیید/رد + دلیل رد (تب «کارت به کارت») */
export async function getMyChargeOrders(): Promise<MyChargeOrder[]> {
  const raw = await apiFetch<{ items: MyChargeOrder[] }>('/wallet/getMyChargeOrders', {});
  return raw.items;
}

export { AIMCH_CARD_NUMBER, AIMCH_CARD_OWNER, CHARGE_PACKAGES };

// ─── پرداخت آنلاین زیبال (درگاه اصلی سایت — ۱۷-۱۲) ──────────────────────────

import type { ZibalPaymentResult } from '@/lib/types';

/** درخواست پرداخت آنلاین — purpose=wallet (packageKey [+amount]) یا
 *  purpose=package (planKey). خروجی paymentUrl: مرورگر باید به آن ریدایرکت
 *  شود (window.location.href) تا به درگاه زیبال برود؛ پس از پرداخت به
 *  /payment/result بازمی‌گردد. */
export async function createZibalPayment(input: {
  purpose: 'wallet' | 'package';
  packageKey?: string;
  /** فقط wallet + packageKey=custom: مبلغ دلخواه (تومان) */
  amount?: number;
  planKey?: string;
}): Promise<{ trackId: string; paymentUrl: string; amount: number; credit: number }> {
  return apiFetch('/payment/createZibalPayment', {
    purpose: input.purpose,
    ...(input.packageKey ? { packageKey: input.packageKey } : {}),
    ...(input.amount != null ? { amount: Math.round(input.amount) } : {}),
    ...(input.planKey ? { planKey: input.planKey } : {}),
  });
}

/** استعلام نتیجهٔ پرداخت آنلاین — صفحهٔ نتیجهٔ /payment/result؛ اگر سند
 *  هنوز pending باشد سرور وریفای/اعمال را دوباره تلاش می‌کند (خودترمیم). */
export async function getZibalPayment(trackId: string): Promise<ZibalPaymentResult> {
  return apiFetch('/payment/getZibalPayment', { trackId });
}

// ─── بسته‌های اشتراک (عضویت ویژه — کارت به کارت + تأیید ادمین) ─────────────

import { MEMBERSHIP_PLANS } from './data';
import type { MembershipPlan, MyPackage, MyPackageOrder, SalesCampaignInfo } from '@/lib/types';

/** پلن‌های اشتراک + کمپین جاری + کارت واریز — عمومی (لاگین لازم نیست).
 *  منبع حقیقت: جدول Plan بک‌اند — ادمین قیمت/ویژگی‌ها را تعیین می‌کند. */
export async function getMembershipPlans(): Promise<{
  plans: MembershipPlan[];
  campaign: SalesCampaignInfo | null;
  cardNumber: string;
  cardOwner: string;
  free: {
    productCapacity: number;
    canSeeBuyers: boolean;
    unlimitedBuyRequests: boolean;
    dailyCallLimit: number;
  };
}> {
  const raw = await apiFetch<{
    plans: MembershipPlan[];
    campaign: SalesCampaignInfo | null;
    cardNumber: string;
    cardOwner: string;
    free: {
      productCapacity: number;
      canSeeBuyers: boolean;
      unlimitedBuyRequests: boolean;
      dailyCallLimit: number;
    };
  }>('/packages/getPlans', {});
  // fallback — سرور خام بود؛ منبع UI محلی (بدون کمپین)
  return {
    ...raw,
    plans: raw.plans?.length
      ? raw.plans.map((p) => ({
          ...p,
          discountPercent: p.discountPercent ?? 0,
          finalAmount: p.finalAmount ?? p.amount,
        }))
      : MEMBERSHIP_PLANS,
    campaign: raw.campaign ?? null,
  };
}

/** بسته فعال من + امکانات مؤثر (ظرفیت محصول، دسترسی خریداران) */
export async function getMyPackage(): Promise<MyPackage> {
  return apiFetch<MyPackage>('/packages/getMyPackage', {});
}

/** ارسال فیش خرید بسته — multipart (planKey + receipt)؛ عین شارژ کیف پول */
export async function createPackageOrder(input: {
  planKey: MembershipPlan['key'];
  receiptDataUrl: string;
}): Promise<{ ok: true; orderId: string }> {
  const tokens = getTokens();
  if (!tokens?.accessToken) {
    throw new ApiError('برای خرید بسته ابتدا وارد حساب خود شوید.', 401, 'AUTH_REQUIRED');
  }

  const form = new FormData();
  form.append('planKey', input.planKey);
  form.append('receipt', dataUrlToBlob(input.receiptDataUrl));

  const res = await fetch('/api/packages/createPackageOrder', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokens.accessToken}` },
    body: form,
  });
  const json = (await res.json().catch(() => null)) as
    | { status: true; data?: { orderId?: string }; message?: string }
    | { status: false; message: string; code?: string }
    | null;
  if (!json) throw new ApiError('ارسال فیش ناموفق بود.', res.status, 'NETWORK');
  if (json.status === false) throw new ApiError(json.message, res.status, json.code);
  return { ok: true, orderId: String(json.data?.orderId ?? '') };
}

/** سفارش‌های بسته خودم — در انتظار/تایید/رد + دلیل رد + فیش */
export async function getMyPackageOrders(): Promise<MyPackageOrder[]> {
  const raw = await apiFetch<{ items: MyPackageOrder[] }>('/packages/getMyPackageOrders', {});
  return raw.items;
}

// ─── نظرات فروشنده (عین «نظرات کاربران» پاسکال) ────────────────────────────

export interface SellerReviewRow {
  id: string;
  rating: number;
  text: string;
  /** قانون انتشار (مالک ۲-۱۱): pending = در انتظار تأیید ادمین (فقط نویسنده می‌بیند) */
  status: 'pending' | 'approved' | 'rejected';
  /** نویسنده — userName فقط برای کاربران واقعی؛ نویسندهٔ کامنت پاسکالی
   *  (جدول user_for_b_comment — خاستهٔ مالک ۱۳-۱۱) کاربر آیمچ نیست و
   *  به‌جای شناسه، شهرش زیر کامنت نمایش داده می‌شود. */
  author: {
    userName?: string | null;
    firstName: string;
    lastName: string;
    avatarUrl?: string | null;
    city?: string | null;
  };
  createdAt: string;
  updatedAt: string;
}

export interface SellerReviewsPage {
  summary: {
    avg: number;
    count: number;
    distribution: Array<{ rating: number; count: number }>;
  };
  items: SellerReviewRow[];
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  myReview: SellerReviewRow | null;
}

/** نظرات فروشنده + خلاصه امتیاز — عمومی (مهمان هم)
 *  توکن «اختیاری» پیوست می‌شود: بک‌اند OptionalJwtAuthGuard دارد و توکن خراب
 *  را مثل مهمان ادامه می‌دهد. با توکن، نظر خودِ کاربر (pending/rejected —
 *  قانون انتشار مالک ۲-۱۱) هم برمی‌گردد تا کارت سنجاق‌شده را ببیند.
 *  subject (خواستهٔ مالک ۱۱-۱۱): 'seller' = نظر درباره کاربر به‌عنوان فروشنده
 *  (در کاتالوگ)؛ 'buyer' = نظر درباره او به‌عنوان خریدار (در دفتر خرید) —
 *  امتیاز دو نقش جدا می‌ماند؛ ممکن است خریدار خوبی باشد ولی فروشنده خوبی نه. */
export async function getSellerReviews(
  userName: string,
  page = 1,
  perPage = 10,
  subject: 'seller' | 'buyer' = 'seller',
): Promise<SellerReviewsPage> {
  return apiFetch<SellerReviewsPage>('/reviews/getSellerReviews', { userName, page, perPage, subject });
}

/** ثبت/ویرایش نظر من (upsert) — subject همان بُعد نقش هدف است ('seller'|'buyer') */
export async function addSellerReview(input: {
  userName: string;
  rating: number;
  text: string;
  subject?: 'seller' | 'buyer';
}): Promise<SellerReviewRow> {
  return apiFetch<SellerReviewRow>('/reviews/addSellerReview', input);
}

/** شماره تماس فروشنده — با آگهی (id) یا پروفایل (userName) */
export async function getSellerPhone(target: { id?: number; userName?: string }): Promise<{
  sellerId: string;
  phone: string;
  firstName: string;
  lastName: string;
  userName: string;
  callLogged: boolean;
}> {
  return apiFetch('/products/getSellerPhone', target);
}

// ─── آمار آگهی (خواسته مالک ۳۰-۱۰) ──────────────────────────────────────────

/** ثبت بازدید واقعی مرورگر — ping سبک از صفحه آگهی (شمارنده دقیق).
 *  توکن اگر باشد ضمیمه می‌شود (بیننده واردشده شناسایی شود)؛ نبودش مهمان است. */
export function reportProductView(productId: number, sessionId: string): Promise<{ counted: boolean }> {
  return apiFetch<{ counted: boolean }>('/products/reportView', { id: productId, sessionId });
}

/** هویت بیننده/تماس‌گیرنده/ذخیره‌کننده/چت‌کننده — فقط با اشتراک ویژه مالک.
 *  id (ObjectId) + آواتار برای دکمه‌های نشان‌کردن/چت (۲-۱۱ دور ۱۸) */
export interface StatsIdentity {
  id: string;
  firstName: string;
  lastName: string;
  userName: string;
  phone: string;
  avatarUrl: string | null;
  isVerified: boolean;
}

export interface ProductStatsViewersRow {
  isGuest: boolean;
  views: number;
  firstAt: string;
  lastAt: string;
  user: StatsIdentity | null;
}

export interface ProductStatsCallersRow {
  at: string;
  user: StatsIdentity | null;
}

export interface ProductStatsSaversRow {
  at: string;
  user: StatsIdentity | null;
}

/** چت‌کننده (۲-۱۱ دور ۱۸) — خریداری که درباره همین آگهی پیام داده */
export interface ProductStatsChattersRow {
  threadId: string;
  messages: number;
  lastAt: string;
  user: StatsIdentity | null;
}

export interface MyProductStats {
  product: {
    id: number;
    productName: string;
    status: string;
    viewCount: number;
    createdAt: string;
    /** آخرین به‌روزرسانی (قیمت) — ردیف «روش‌های افزایش بازدید» (خواسته مالک ۳-۱۱) */
    updatedAt: string;
    /** (۲۷-۱۲) مهر تغییر قیمت + پنجرهٔ اعتبار — تیک «قیمت به‌روز است» همان قاعدهٔ بج عمومی */
    priceUpdatedAt: string;
    priceValidityDays: number;
    /** نردبان فعال — ردیف «روش‌های افزایش بازدید» */
    isLadder: boolean;
  };
  /** مالک بستهٔ فعال دارد؟ — فقط ردیف «ارتقا عضویت» (هویت‌ها رایگان‌اند — خواستهٔ مالک ۱۱-۱۱) */
  canSeeIdentity: boolean;
  /** مالک احراز هویت شده؟ — ردیف «روش‌های افزایش بازدید» */
  ownerIsVerified: boolean;
  /** مجموع‌های کل (از ثبت آگهی) — «بازدید کل» */
  totals: {
    views: number;
    uniqueViewers: number;
    contactClicks: number;
    saves: number;
    chats: number;
  };
  /** بازهٔ فعال بعد از برش به عمر آگهی — برچسب‌های نمودار از این ساخته می‌شود */
  range: { days: number; from: string; to: string };
  /** مجموع‌های همین بازه — نشانگر تب‌ها و سربرگ نمودار (خواسته مالک ۳-۱۱) */
  rangeTotals: {
    views: number;
    uniqueViewers: number;
    contactClicks: number;
    saves: number;
    chats: number;
  };
  daily: Array<{ date: string; count: number }>;
  viewers: ProductStatsViewersRow[];
  callers: ProductStatsCallersRow[];
  savers: ProductStatsSaversRow[];
  chatters: ProductStatsChattersRow[];
}

/**
 * آمار کامل آگهی من — چه کسانی دیدند/تماس زدند/ذخیره کردند.
 * days: بازهٔ آمار به روز (پیش‌فرض ۱۴)؛ ۰ = کل دورهٔ زندگی آگهی از ثبت —
 * بازه‌های بلندتر از عمر آگهی به تاریخ ثبت بریده می‌شوند (خواسته مالک ۳-۱۱).
 */
export async function getMyProductStats(productId: number, days = 14): Promise<MyProductStats> {
  return apiFetch<MyProductStats>('/products/getMyProductStats', { id: productId, days });
}

// ─── تنظیمات پویای صورتحساب + خریداران (۳۱-۱۰) ────────────────────────────

import type {
  BillingConfig,
  BuyerBookItem,
  BuyerDirectoryPage,
  BuyerDirectoryQuery,
  GroupSendResult,
  MyBuyerBook,
  OfferQuota,
  ReceivedOffersPage,
  ReceivedOffersQuery,
  SendOfferResult,
  SentOffersPage,
  SentOffersQuery,
  SupplyOfferTerms,
  UrgentChatsPage,
} from '@/lib/types';

/** پیکربندی صورتحساب — عمومی؛ پکیج شارژ/شارژ دلخواه/نردبان/قیمت پیشنهاد تامین */
export async function getBillingConfig(): Promise<BillingConfig> {
  return apiFetch<BillingConfig>('/site-settings/getBillingConfig', {}, { auth: false });
}

/** (۲۴-۱۲) آمار عمومی صفحهٔ اول — خریداران (کل کاربران) / فروشندگان (با آگهی) /
 *  محصولات (تعداد آگهی) — واقعی و از دیتابیس؛ کش سرور ۱۵ دقیقه. */
export interface PublicStats {
  buyers: number;
  sellers: number;
  products: number;
}
export async function getPublicStats(): Promise<PublicStats> {
  return apiFetch<PublicStats>('/site-settings/getPublicStats', {}, { auth: false });
}

/* (۲۸-۱۲ برندبوک v8) رنگ برند سایت ثابت «قرمز دیواری» در کد است
 * (src/lib/theme.ts) — دیگر از سرور (SiteSetting.brandTheme) نمی‌آید؛
 * getBrandTheme/getBrandHexSSR حذف شدند. */

/** دفتر خرید من — دسته‌های برگ + حداقل سفارش + دوره */
export async function getMyBuyerBook(): Promise<MyBuyerBook> {
  return apiFetch<MyBuyerBook>('/buyers/getMyBook', {});
}

/** ذخیره دفتر خرید من — جایگزینی کامل (تیک برگ‌ها + حداقل + دوره + نوع اختیاری).
 *  سمت سررور ستون حجم «volumeMin» است؛ نگاشت نام اینجا انجام می‌شود. */
export async function saveMyBuyerBook(
  items: Array<{
    /** (۲۶-۱۱) کلید v2 آیمچ — سرور دستهٔ باسکول نماینده را می‌نشاند */
    v2Key?: string | null;
    categoryId?: number;
    minAmount: number;
    period: BuyerBookItem['period'];
    productType?: string;
  }>,
): Promise<{ saved: number }> {
  // (۲۶-۱۱): انتخاب‌گر فرانت درخت v2 را نشان می‌دهد — v2Key می‌فرستد و سرور
  // دستهٔ باسکول نماینده را می‌نشاند؛ categoryId مستقیم هم معتبر می‌ماند
  return apiFetch<{ saved: number }>('/buyers/saveMyBook', {
    items: items.map((i) => ({
      ...(i.v2Key ? { v2Key: i.v2Key } : { categoryId: i.categoryId }),
      volumeMin: i.minAmount,
      period: i.period,
      // نوع کالا اختیاری — خالی ارسال نمی‌شود (null بماند)
      ...(i.productType?.trim() ? { productType: i.productType.trim() } : {}),
    })),
  });
}

/** دایرکتوری خریداران — آیتم‌های دفاتر خرید؛ فیلتر دسته/جستجو/دوره/مکان + صفحه‌بندی */
export async function getBuyerDirectory(q: BuyerDirectoryQuery): Promise<BuyerDirectoryPage> {
  return apiFetch<BuyerDirectoryPage>('/buyers/directory', {
    categoryId: q.categoryId,
    v2Key: q.v2Key,
    s: q.s,
    period: q.period,
    provinceId: q.provinceId,
    cityId: q.cityId,
    page: q.page ?? 1,
    perPage: q.perPage ?? 12,
  });
}

/** وضعیت گیت پیشنهاد تامین — بستهٔ فعال + موجودی کیف پول (خواسته مالک
 *  ۶-۱۱: سهمیه/سقف روزانه حذف شد؛ نمایش مبلغ هم حذف شد — هزینه لحظهٔ ارسال
 *  از کیف پول کسر و در پاسخ همین اندپوینت‌های ارسال اعلام می‌شود) */
export async function getMyOfferQuota(): Promise<OfferQuota> {
  return apiFetch<OfferQuota>('/buyers/getMyOfferQuota', {});
}

/** ارسال پیشنهاد تامین تکی — بدون سهمیه (خواسته مالک ۶-۱۱)؛ terms = شرایط
 *  ساختاریافته (دستهٔ آخر/نوع کالا/چک/ارسال/حداقل سفارش) برای فیلتر خریدار */
export async function sendSupplyOffer(input: {
  buyerId: string;
  message: string;
  terms?: SupplyOfferTerms;
}): Promise<SendOfferResult> {
  const { terms, ...rest } = input;
  return apiFetch<SendOfferResult>('/buyers/sendSupplyOffer', { ...rest, ...terms });
}

/** ارسال گروهی پیشنهاد تامین — پولی از کیف پول؛ مبلغ و کسر آن لحظهٔ ارسال
 *  در بک‌اند اتمیک حساب می‌شود (خواسته مالک ۶-۱۱) */
export async function groupSendSupplyOffer(input: {
  buyerIds: string[];
  message: string;
  terms?: SupplyOfferTerms;
}): Promise<GroupSendResult> {
  const { terms, ...rest } = input;
  return apiFetch<GroupSendResult>('/buyers/groupSendSupplyOffer', { ...rest, ...terms });
}

/** پیشنهادهای تامین دریافتی من — پنل خریدار؛ فیلتر دسته/نوع کالا/چک/ارسال */
export async function getMyReceivedOffers(q: ReceivedOffersQuery): Promise<ReceivedOffersPage> {
  return apiFetch<ReceivedOffersPage>('/buyers/getMyReceivedOffers', {
    categoryId: q.categoryId,
    productType: q.productType,
    hasCheck: q.hasCheck,
    hasDelivery: q.hasDelivery,
    page: q.page ?? 1,
    perPage: q.perPage ?? 10,
  });
}

/** پیشنهادهای تامین ارسالی من (خواسته مالک ۴-۱۱) — پنل فروشنده؛
 *  فیلتر دسته برای صفحهٔ «خریداران این کالا» + آخرین پیام گفتگو */
export async function getMySentOffers(q: SentOffersQuery = {}): Promise<SentOffersPage> {
  return apiFetch<SentOffersPage>('/buyers/getMySentOffers', {
    categoryId: q.categoryId,
    page: q.page ?? 1,
    perPage: q.perPage ?? 20,
  });
}

/** گفتگوهای من با خریداران فوری (خواسته مالک ۷-۱۱ و ۸-۱۱) — تب «پیشنهادهای
 *  من»: با categoryId فقط همان دسته؛ بدون آن همهٔ دسته‌ها (پنل خریداران) */
export async function getMyUrgentChats(q: { categoryId?: number }): Promise<UrgentChatsPage> {
  return apiFetch<UrgentChatsPage>('/buyers/getMyUrgentChats', {
    ...(q.categoryId != null ? { categoryId: q.categoryId } : {}),
  });
}

/* ─── کاتالوگ کاربر (خواسته مالک ۱۰-۱۱ + بازنگری) ────────────────────────────
 * کاتالوگ فروشنده همان صفحهٔ عمومی اوست (/c/{catalogId}) —
 * صفحهٔ مستقل جداگانه‌ای ساخته نمی‌شود و «ساختن/ویرایش/آیدی پیج» ندارد؛
 * با ثبت اولین محصول، کاتالوگ خودبه‌خود هست. آنچه از بک‌اند می‌ماند فقط
 * ذخیره/ذخیره‌کنندگان است و کلید همه‌جا userName فروشنده است.
 * قرارداد REST همان بقیه: POST JSON به /catalog/*؛ پاسخ { status, data }.
 * تا وقتی بک‌اند مگان اندپوینت‌ها را نساخته، فرانت بی‌صدا تحمل می‌کند
 * (false/[] برمی‌گرداند) تا هیچ صفحه‌ای نشکند؛ فقط toggle پیام روشن می‌دهد. */

import type { CatalogSaverRow, SavedCatalogRow } from '@/lib/types';

/** آیا من این کاتالوگ (پروفایل فروشنده) را ذخیره کرده‌ام؟ — مهمان/false در خطا */
export async function isCatalogSaved(userName: string): Promise<boolean> {
  try {
    const d = await apiFetch<{ saved: boolean }>('/catalog/isSaved', { userName });
    return typeof d?.saved === 'boolean' ? d.saved : false;
  } catch {
    return false;
  }
}

/** ذخیره/حذف ذخیرهٔ کاتالوگ (toggle) — جواب: وضعیت تازه. بک‌اندِ بدون
 *  اندپوینت ۴۰۴ِ JSON بدون status می‌دهد که data را undefined می‌کند؛
 *  نباید به موفقیت کاذب یا خطای مبهم شبکه ختم شود (درس گزارش مالک ۱۰-۱۱) */
export async function toggleCatalogSave(userName: string): Promise<boolean> {
  const d = await apiFetch<{ saved: boolean }>('/catalog/toggleSave', { userName });
  if (!d || typeof d.saved !== 'boolean') {
    throw new ApiError(
      'ذخیرهٔ کاتالوگ روی بک‌اند متصل فعال نیست؛ اندپوینت‌های catalog/* (با کلید userName) را به بک‌اند اضافه کنید.',
      404,
      'CATALOG_UNSUPPORTED',
    );
  }
  return d.saved;
}

/** کاتالوگ‌های ذخیره‌شدهٔ من — دفترچهٔ تلفن پنل خریدار */
export async function getMySavedCatalogs(): Promise<SavedCatalogRow[]> {
  try {
    const d = await apiFetch<{ items: SavedCatalogRow[] } | SavedCatalogRow[]>('/catalog/getMySaved', {});
    return Array.isArray(d) ? d : (d?.items ?? []);
  } catch {
    return [];
  }
}

/** ذخیره‌کنندگان یک کاتالوگ (پروفایل فروشنده) — لیست برای همه؛
 *  تماس/چت فقط صاحب کاتالوگ (سمت فرانت) */
export async function getCatalogSavers(
  userName: string,
): Promise<{ count: number; items: CatalogSaverRow[] }> {
  try {
    const d = await apiFetch<{ count: number; items: CatalogSaverRow[] }>(
      '/catalog/getSavers',
      { userName },
      { auth: false },
    );
    return d && Array.isArray(d.items) ? d : { count: 0, items: [] };
  } catch {
    return { count: 0, items: [] };
  }
}

/* ─── شخصی‌سازی کاتالوگ (خواستهٔ مالک ۱۰-۱۱ دور ۳) — آیدی لینک، نام برند،
 * رنگ و آیکون. قرارداد همان بقیه: POST JSON به /catalog/*. خطای ۴۰۰/۴۰۹
 * (ولیدیشن/تکراری‌بودن آیدی) با پیام بک‌اند به کاربر نشان داده می‌شود. ─── */

import type { CatalogPublicResolve, CatalogSettings } from '@/lib/types';

/** تنظیمات کاتالوگ خودم (پنل → مودال تنظیمات) — خطا = null (پیش‌فرض‌ها) */
export async function getMyCatalogSettings(): Promise<CatalogSettings | null> {
  try {
    const d = await apiFetch<{ settings: CatalogSettings }>('/catalog/getMySettings', {});
    return d?.settings ?? null;
  } catch {
    return null;
  }
}

/** ذخیرهٔ تنظیمات کاتالوگ — فقط فیلدهای ارسالی عوض می‌شوند.
 *  خطای ولیدیشن/تکراری‌بودن آیدی را با پیام بک‌اند برمی‌گرداند؛
 *  ۴۰۴ِ بک‌اندِ بدون اندپوینت را به پیام روشن فارسی ترجمه می‌کند
 *  (گزارش مالک ۱۰-۱۱ دور ۴: قبلاً «Cannot POST /api/v1/…» خام می‌آمد). */
export async function updateMyCatalogSettings(
  patch: Partial<Pick<CatalogSettings, 'catalogId' | 'brandName' | 'brandIcon' | 'brandLogo' | 'allowCalls'>>,
): Promise<CatalogSettings> {
  let d: { settings: CatalogSettings } | null;
  try {
    d = await apiFetch<{ settings: CatalogSettings }>('/catalog/updateSettings', patch);
  } catch (e) {
    if (
      e instanceof ApiError &&
      (e.status === 404 || e.code === 'NOT_FOUND' || /^Cannot\s+(POST|GET)/i.test(e.message))
    ) {
      throw new ApiError(
        'بک‌اند متصل هنوز اندپوینت تنظیمات کاتالوگ (catalog/updateSettings) را ندارد؛ پس از افزودن اندپوینت‌های catalog/* به بک‌اند مگان، ذخیرهٔ شخصی‌سازی فعال می‌شود.',
        404,
        'CATALOG_UNSUPPORTED',
      );
    }
    throw e; // ولیدیشن/تکراری‌بودن آیدی — پیام خود بک‌اند
  }
  if (!d?.settings) {
    throw new ApiError('ذخیرهٔ تنظیمات کاتالوگ ممکن نشد؛ دوباره تلاش کنید.', 0, 'CATALOG_SETTINGS_FAIL');
  }
  return d.settings;
}

/** رزولو آیدی عمومی کاتالوگ — صفحهٔ /c/{id}؛ id می‌تواند آیدی
 *  سفارشی یا userName فروشنده باشد. نبود = null (صفحه ۴۰۴ می‌دهد). */
export async function resolveCatalogPublicId(id: string): Promise<CatalogPublicResolve | null> {
  try {
    const d = await apiFetch<CatalogPublicResolve | null>('/catalog/resolvePublicId', { id }, { auth: false });
    return d && d.userName && d.settings ? d : null;
  } catch {
    return null;
  }
}

/* ─── دفتر خرید عمومی (خواستهٔ مالک ۱۰-۱۱ دور ۵) — قرینهٔ کاتالوگ برای
 *  خریداران: صفحهٔ /b/{bookId} با رنگ/لوگوی دلخواه، ذخیره توسط فروشنده ─── */

import type {
  BuyerBookPublicData,
  BuyerBookPublicResolve,
  BuyerBookSettings,
  SavedBuyerBookRow,
} from '@/lib/types';

/** رزولو آیدی عمومی دفتر خرید — SSR پوستهٔ برند /b/{id}؛ نبود = null (۴۰۴) */
export async function resolveBuyerBookPublicId(id: string): Promise<BuyerBookPublicResolve | null> {
  try {
    const d = await apiFetch<BuyerBookPublicResolve | null>('/buyerBook/resolvePublicId', { id }, { auth: false });
    return d && d.userName && d.settings ? d : null;
  } catch {
    return null;
  }
}

/** دیتای کامل دفتر عمومی — با توکن (گیت: مالک یا دارندهٔ بستهٔ فعال).
 *  خطای NEED_PACKAGE = نمایش قفل و دعوت به خرید بسته. */
export async function getBuyerBookPublic(id: string): Promise<BuyerBookPublicData | null> {
  return apiFetch<BuyerBookPublicData | null>('/buyerBook/getPublic', { id });
}

/** تنظیمات دفتر خرید خودم (پنل خریدار → مودال تنظیمات) — خطا = null */
export async function getMyBuyerBookSettings(): Promise<BuyerBookSettings | null> {
  try {
    const d = await apiFetch<{ settings: BuyerBookSettings }>('/buyerBook/getMySettings', {});
    return d?.settings ?? null;
  } catch {
    return null;
  }
}

/** ذخیرهٔ تنظیمات دفتر — فقط فیلدهای ارسالی عوض می‌شوند؛ خطای
 *  ولیدیشن/تکراری‌بودن آیدی با پیام بک‌اند برمی‌گردد. متن‌های دفتر
 *  (عنوان بنر/سمت/شرایط تامین) هم همین‌جا ذخیره می‌شوند (مالک ۱۱-۱۱). */
export async function updateMyBuyerBookSettings(
  patch: Partial<
    Pick<BuyerBookSettings, 'bookId' | 'logo' | 'bannerTitle' | 'managerTitle' | 'supplyTerms' | 'allowCalls'>
  >,
): Promise<BuyerBookSettings> {
  let d: { settings: BuyerBookSettings } | null;
  try {
    d = await apiFetch<{ settings: BuyerBookSettings }>('/buyerBook/updateSettings', patch);
  } catch (e) {
    if (
      e instanceof ApiError &&
      (e.status === 404 || e.code === 'NOT_FOUND' || /^Cannot\s+(POST|GET)/i.test(e.message))
    ) {
      throw new ApiError(
        'بک‌اند متصل هنوز اندپوینت تنظیمات دفتر خرید (buyerBook/updateSettings) را ندارد؛ پس از افزودن اندپوینت‌های buyerBook/* به بک‌اند مگان، ذخیره فعال می‌شود.',
        404,
        'BUYERBOOK_UNSUPPORTED',
      );
    }
    throw e; // ولیدیشن/تکراری‌بودن آیدی — پیام خود بک‌اند
  }
  if (!d?.settings) {
    throw new ApiError('ذخیرهٔ تنظیمات دفتر خرید ممکن نشد؛ دوباره تلاش کنید.', 0, 'BUYERBOOK_SETTINGS_FAIL');
  }
  return d.settings;
}

/** آیا من این دفتر خرید را ذخیره کرده‌ام؟ — فقط کاربر واردشده */
export async function isBuyerBookSaved(buyerUserName: string): Promise<boolean> {
  try {
    const d = await apiFetch<{ saved: boolean }>('/buyerBook/isSaved', { userName: buyerUserName });
    return typeof d?.saved === 'boolean' ? d.saved : false;
  } catch {
    return false;
  }
}

/** ذخیره/حذف ذخیرهٔ دفتر خرید (toggle) — جواب: وضعیت تازه */
export async function toggleBuyerBookSave(buyerUserName: string): Promise<boolean> {
  const d = await apiFetch<{ saved: boolean }>('/buyerBook/toggleSave', { userName: buyerUserName });
  if (!d || typeof d.saved !== 'boolean') {
    throw new ApiError(
      'ذخیرهٔ دفتر خرید روی بک‌اند متصل فعال نیست؛ اندپوینت‌های buyerBook/* را به بک‌اند اضافه کنید.',
      404,
      'BUYERBOOK_UNSUPPORTED',
    );
  }
  return d.saved;
}

/** دفاتر خرید ذخیره‌شدهٔ من — پنل فروشنده، تب «دفاتر ذخیره شده» */
export async function getMySavedBuyerBooks(): Promise<SavedBuyerBookRow[]> {
  try {
    const d = await apiFetch<{ items: SavedBuyerBookRow[] } | SavedBuyerBookRow[]>('/buyerBook/getMySaved', {});
    return Array.isArray(d) ? d : (d?.items ?? []);
  } catch {
    return [];
  }
}

// ─── ایمپورت از وب (۱۸-۱۱) ─────────────────────────────────────────────────

// ─── چت عمومی سایت (۲۴-۱۲) — ویجت شناور + کنسول اپراتور ────────────────────

/** پیام چت عمومی — شکل واحد ویجت/کنسول */
export interface SiteChatMessage {
  id: string;
  from: 'me' | 'support';
  name?: string | null;
  text: string;
  at: string;
}

/** وضعیت چت عمومی — ادمین خاموشش کرده باشد ویجت مخفی می‌شود */
export async function getSiteChatStatus(): Promise<{ enabled: boolean }> {
  return apiFetch<{ enabled: boolean }>('/site-chat/status', {}, { auth: false });
}

/** گفتگوی من (کاربر واردشده) — markRead فقط وقتی پنل واقعاً مرئی است */
export async function getMySiteChat(markRead = false): Promise<{ messages: SiteChatMessage[]; unread: number }> {
  return apiFetch<{ messages: SiteChatMessage[]; unread: number }>('/site-chat/myConversation', { markRead });
}

/** ارسال پیام از ویجت (کاربر واردشده) */
export async function sendSiteChat(text: string): Promise<SiteChatMessage> {
  return apiFetch<SiteChatMessage>('/site-chat/send', { text });
}

/** مهمان: شروع گفتگو با شماره + نام + پیام اول (بدون ثبت‌نام) */
export async function startGuestSiteChat(input: {
  phone: string;
  name?: string;
  text: string;
}): Promise<{ userId: string; message: SiteChatMessage }> {
  return apiFetch<{ userId: string; message: SiteChatMessage }>('/site-chat/guestStart', input, { auth: false });
}

// ─── کنسول اپراتور (/site-chat) ─────────────────────────────────────────────

export interface SiteChatThread {
  userId: string;
  phone: string;
  name: string;
  lastText: string;
  lastAt: string;
  lastFrom: 'user' | 'admin';
  unread: number;
}

export async function getOperatorThreads(): Promise<SiteChatThread[]> {
  return apiFetch<SiteChatThread[]>('/site-chat/operator/threads', {});
}

export async function getOperatorMessages(userId: string): Promise<SiteChatMessage[]> {
  return apiFetch<SiteChatMessage[]>('/site-chat/operator/messages', { userId });
}

export async function operatorReply(userId: string, text: string): Promise<SiteChatMessage> {
  return apiFetch<SiteChatMessage>('/site-chat/operator/reply', { userId, text });
}

/** بج اپراتور — شمار گفتگوهای منتظر پاسخ */
export async function getOperatorBadge(): Promise<{ awaiting: number }> {
  return apiFetch<{ awaiting: number }>('/site-chat/operator/badge', {});
}

/** نقش چت من — آیا اپراتورم؟ (بج/لینک کنسول در ویجت چت) */
export async function getMyChatRole(): Promise<{ isOperator: boolean }> {
  return apiFetch<{ isOperator: boolean }>('/site-chat/myRole', {});
}

// ─── استعلام/پیش‌فاکتور کاتالوگ (۲۸-۱۲ «کاتالوگ حرفه‌ای») ──────────────────

/** قلم استعلام — کالای کاتالوگ + مقدار درخواستی */
export interface InquiryItem {
  productId: number | null;
  productName: string;
  unit: string;
  quantity: number;
}

/** قلم پیش‌فاکتور — فروشنده مقدار/قیمت را نسبت به استعلام تنظیم می‌کند */
export interface ProformaItem {
  productName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface Proforma {
  items: ProformaItem[];
  shippingCost: number;
  validDays: number;
  paymentTerms: string | null;
  note: string | null;
  status: 'sent' | 'accepted' | 'edit_requested';
  editNote: string | null;
  number: number;
  quotedAt: string | null;
  acceptedAt: string | null;
  itemsTotal: number;
  total: number;
}

export type InquiryStatus = 'new' | 'quoted' | 'accepted' | 'cancelled';

export interface CatalogInquiry {
  id: string;
  status: InquiryStatus;
  note: string | null;
  threadId: string | null;
  createdAt: string;
  updatedAt: string;
  seller: { id: string; userName: string; firstName: string; lastName: string; avatarUrl: string | null };
  buyer: { id: string; userName: string; firstName: string; lastName: string; avatarUrl: string | null };
  items: InquiryItem[];
  proforma: Proforma | null;
}

/** ثبت استعلام از صفحهٔ عمومی کاتالوگ — سبد چندکالایی + یادداشت */
export async function createCatalogInquiry(
  sellerUserName: string,
  items: { productId: number; quantity: number }[],
  note?: string,
): Promise<CatalogInquiry> {
  return apiFetch<CatalogInquiry>('/inquiries/create', { sellerUserName, items, note });
}

/** استعلام‌های دریافتی من (فروشنده) + شمار جدید */
export async function getSellerInquiries(): Promise<{ items: CatalogInquiry[]; total: number; newCount: number }> {
  return apiFetch<{ items: CatalogInquiry[]; total: number; newCount: number }>('/inquiries/getForSeller', {});
}

/** استعلام‌های ارسالی من (خریدار) */
export async function getBuyerInquiries(): Promise<{ items: CatalogInquiry[]; total: number }> {
  return apiFetch<{ items: CatalogInquiry[]; total: number }>('/inquiries/getForBuyer', {});
}

/** صدور/بازصدور پیش‌فاکتور (فروشنده) */
export async function quoteProforma(input: {
  inquiryId: string;
  items: { productName: string; unit: string; quantity: number; unitPrice: number }[];
  shippingCost?: number;
  validDays?: number;
  paymentTerms?: string;
  note?: string;
}): Promise<CatalogInquiry> {
  return apiFetch<CatalogInquiry>('/inquiries/quote', input);
}

/** تأیید پیش‌فاکتور (خریدار) */
export async function acceptProforma(inquiryId: string): Promise<CatalogInquiry> {
  return apiFetch<CatalogInquiry>('/inquiries/accept', { inquiryId });
}

/** درخواست اصلاح پیش‌فاکتور (خریدار) */
export async function requestProformaEdit(inquiryId: string, note: string): Promise<CatalogInquiry> {
  return apiFetch<CatalogInquiry>('/inquiries/requestEdit', { inquiryId, note });
}

/** لغو استعلام (خریدار) */
export async function cancelInquiry(inquiryId: string): Promise<CatalogInquiry> {
  return apiFetch<CatalogInquiry>('/inquiries/cancel', { inquiryId });
}

/** بستن استعلام (فروشنده) */
export async function declineInquiry(inquiryId: string): Promise<CatalogInquiry> {
  return apiFetch<CatalogInquiry>('/inquiries/decline', { inquiryId });
}

// ─── آمار کاتالوگ من (۲۸-۱۲) ──────────────────────────────────────────────

export interface CatalogStats {
  views: {
    total30: number;
    unique30: number;
    daily: { day: string; count: number }[];
  };
  savers: number;
  inquiries: { total: number; newCount: number };
  topProducts: { productId: number; productName: string; slug: string | null; views: number }[];
  productCount: number;
}

/** بازدید/ذخیره/استعلام/پربازدیدهای کاتالوگ — پنل «کاتالوگ من»؛ برای همه */
export async function getMyCatalogStats(): Promise<CatalogStats> {
  return apiFetch<CatalogStats>('/catalog/getMyStats', {});
}

// ─── فاعلان گزارش کاتالوگ (۳۰-۱۲ خواستهٔ مالک) ──────────────────────────────

// (۳۰-۱۲) report-actors از همین ماژول تایپ را می‌خواند — صادرات مجدد
export type { CatalogSaverRow };

/** یک بازدید — کاربر واردشده یا مهمان */
export interface CatalogViewerRow {
  /** مهمان = true و user=null — فرانت «مهمان» نشان می‌دهد */
  guest: boolean;
  user: {
    id: string;
    userName: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    cityName: string | null;
  } | null;
  /** تاریخ/ساعت بازدید — قالب «YYYY-MM-DD HH:MM:SS» سرور */
  at: string;
}

/** خروجی getMyReportActors — فاعلان پشت شمارنده‌های گزارش کاتالوگ */
export interface CatalogReportActors {
  /** true = بستهٔ فعال ندارد — فرانت آپ‌سل «کاربران ویژه» نشان می‌دهد */
  locked: boolean;
  viewers: CatalogViewerRow[];
  savers: CatalogSaverRow[];
}

/** فاعلان گزارش کاتالوگ من — بازدیدکنندگان (با نام/مهمان + تاریخ) و
 *  ذخیره‌کنندگان؛ سمت بک‌اند فقط برای دارندگان بستهٔ فعال باز است */
export async function getMyCatalogActors(): Promise<CatalogReportActors> {
  return apiFetch<CatalogReportActors>('/catalog/getMyReportActors', {});
}

// ─── دفتر مشتریان (۲۸-۱۲) ─────────────────────────────────────────────────

/** ردیف دفتر مشتریان — مخاطب نشان‌شده + سوابق استعلام */
export interface CatalogCustomer {
  id: string;
  name: string | null;
  phone: string;
  note: string | null;
  isMember: boolean;
  memberUserName: string | null;
  memberFirstName: string | null;
  memberLastName: string | null;
  memberAvatarUrl: string | null;
  inquiriesCount: number;
  lastInquiryAt: string | null;
}

/** دفتر مشتریان من + سوابق تعامل هر مشتری */
export async function listMyCustomers(): Promise<{ items: CatalogCustomer[]; total: number }> {
  return apiFetch<{ items: CatalogCustomer[]; total: number }>('/contacts/listCustomers', {});
}

/** افزودن مشتری دستی — نام + شماره + یادداشت (upsert) */
export async function addMyCustomer(input: {
  name?: string;
  phone: string;
  note?: string;
}): Promise<CatalogCustomer> {
  return apiFetch<CatalogCustomer>('/contacts/addCustomer', input);
}

/** افزودن مشتری از مخاطبین گزینش‌شدهٔ گوشی (Contact Picker) */
export async function importMyCustomers(
  items: { name?: string; phone: string }[],
): Promise<{ imported: number }> {
  return apiFetch<{ imported: number }>('/contacts/importCustomers', { items });
}

/** ویرایش نام/یادداشت مشتری */
export async function updateMyCustomer(input: {
  id: string;
  name?: string;
  note?: string;
}): Promise<CatalogCustomer> {
  return apiFetch<CatalogCustomer>('/contacts/updateCustomer', input);
}

/** برداشتن نشان مشتری (مخاطب حذف نمی‌شود) */
export async function unsetMyCustomer(id: string): Promise<{ isCustomer: boolean }> {
  return apiFetch<{ isCustomer: boolean }>('/contacts/setCustomerFlag', { id, isCustomer: false });
}

/* ─── همکار فروش (۳۱-۱۲) — نقش سوم آیمچ: صاحب شبکهٔ خریداران ────────────────
 * قرارداد REST همان بقیه: POST JSON به /sales-partners/*؛ پاسخ { status, data }.
 * عمومی: getList (لیست درج‌شده‌ها با جستجوی صنف/شهر/نام در همان کادر) و
 * getProfile (شبکه و اعضا — بدون اطلاعات تماس). پنل: وضعیت من، ثبت/ویرایش،
 * پیشنهادهای همکاری (ارسال/پاسخ). مهمان و بکِ بدون ماژول بی‌صدا تحمل
 * می‌شوند (خالی/null) تا هیچ صفحه‌ای نشکند — الگوی catalog. */

import type {
  MySalesPartnerProfile,
  PartnerProposalsBundle,
  SalesPartnerListResult,
  SalesPartnerProfile,
} from '@/lib/types';

/** لیست همکاران فروش درج‌شده — جستجوی تک‌کادویی صنف/شهر/نام؛ خطا = خالی */
export async function getSalesPartners(q: string, page = 1): Promise<SalesPartnerListResult> {
  try {
    const d = await apiFetch<SalesPartnerListResult>(
      '/sales-partners/getList',
      { q, page },
      { auth: false },
    );
    return d && Array.isArray(d.items) ? d : { items: [], total: 0, page: 1, perPage: 16 };
  } catch {
    return { items: [], total: 0, page: 1, perPage: 16 };
  }
}

/** همان لیست برای SSR صفحهٔ /partners — خطا = null (صفحه با حالت خالی بالا می‌آید) */
export async function getSalesPartnersSSR(
  q: string,
  page = 1,
  revalidate = 60,
): Promise<SalesPartnerListResult | null> {
  try {
    return await serverPost<SalesPartnerListResult>('/sales-partners/getList', { q, page }, revalidate);
  } catch {
    return null;
  }
}

/** پروفایل عمومی همکار فروش — null = ثبت‌نام‌نشده (۴۰۴ فرانت) */
export async function getSalesPartnerProfile(userName: string): Promise<SalesPartnerProfile | null> {
  try {
    const d = await apiFetch<SalesPartnerProfile | null>(
      '/sales-partners/getProfile',
      { userName },
      { auth: false },
    );
    return d ?? null;
  } catch {
    return null;
  }
}

/** همان پروفایل برای SSR صفحهٔ /partners/{userName} */
export async function getSalesPartnerProfileSSR(
  userName: string,
  revalidate = 60,
): Promise<SalesPartnerProfile | null> {
  try {
    return await serverPost<SalesPartnerProfile | null>('/sales-partners/getProfile', { userName }, revalidate);
  } catch {
    return null;
  }
}

/** وضعیت من (پنل) — خطا = null؛ مهمان هم null (صفحه ورود می‌خواهد) */
export async function getMySalesPartnerProfile(): Promise<MySalesPartnerProfile | null> {
  try {
    return await apiFetch<MySalesPartnerProfile>('/sales-partners/getMyProfile', {});
  } catch {
    return null;
  }
}

/** ثبت/ویرایش پروفایل همکار فروش — هر کاربری (خریدار یا فروشنده) */
export async function saveMySalesPartnerProfile(input: {
  specialties: string[];
  cities?: string[];
  description?: string | null;
}): Promise<MySalesPartnerProfile> {
  return apiFetch<MySalesPartnerProfile>('/sales-partners/saveMyProfile', input);
}

/** ارسال پیشنهاد همکاری (فروشنده → همکار) — ۴۰۹ تکراری با پیام بک‌اند */
export async function sendSalesPartnerProposal(input: {
  partnerUserName: string;
  message: string;
  subject?: string | null;
  commission?: number | null;
}): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>('/sales-partners/sendProposal', input);
}

/** پیشنهادهای من — دریافت‌شده‌ها (به‌عنوان همکار) و ارسال‌شده‌ها (فروشنده) */
export async function getMyPartnerProposals(): Promise<PartnerProposalsBundle> {
  try {
    const d = await apiFetch<PartnerProposalsBundle>('/sales-partners/getMyProposals', {});
    return d && Array.isArray(d.received) && Array.isArray(d.sent)
      ? d
      : { received: [], sent: [] };
  } catch {
    return { received: [], sent: [] };
  }
}

/** پاسخ به پیشنهاد همکاری — قبول/رد توسط خودِ همکار */
export async function respondSalesPartnerProposal(
  id: string,
  action: 'accept' | 'reject',
): Promise<{ status: string }> {
  return apiFetch<{ status: string }>('/sales-partners/respondProposal', { id, action });
}
