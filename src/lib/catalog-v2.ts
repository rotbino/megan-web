/**
 * کلاینت کاتالوگ عمومی v2 — صفحهٔ فیلتر پیشرفتهٔ آیمچ /product-filter.
 *
 * اندپوینت‌ها عمومی‌اند (بدون توکن): POST /catalog/v2/getTree و getList.
 * شمارهٔ تلفن فروشنده از سمت بک‌اند هرگز ارسال نمی‌شود؛ قیمت‌ها مثل
 * بقیهٔ سایت پشت ورود است (کارت «مشاهده قیمت»).
 *
 * (۲۸-۱۱ بازطراحی «تامینان») getList حالا همراهِ خودش می‌آورد:
 *  • facets — شمارش کنار هر گزینهٔ فیلتر (استان/شهر/اتریبیوت) + بازهٔ واقعی
 *    قیمت/حداقل‌سفارش گره؛
 *  • unit — واحد پرتکرار گره (برچسب فیلتر حجم خرید)؛
 *  • node — نام/مسیر گرهٔ انتخابی برای breadcrumb.
 */

import { apiFetch } from '@/lib/api/client';

// ─── تایپ‌ها — قرینهٔ AdsReportService بک‌اند (شکل عمومی) ───────────────────

export interface CatalogV2AttrOption {
  label: string;
  /** مترادف‌های نام — از (۲۹-۱۱) در پاسخ عمومی getTree حذف می‌شود (فقط
   *  سرور برای تطبیق نام آزاد لازم دارد)؛ برای سازگاری تایپ، اختیاری */
  match?: string[];
  /** گزینهٔ وابسته — فقط وقتی معتبر/مرئی است که ویژگیِ `key` یکی از `any`
   *  را داشته باشد؛ مثلاً «صدری (پاکستانی)» فقط وقتی کشور=پاکستان (خواستهٔ مالک
   *  ۲۸-۱۱ دور ۴ — فیلترهای مرتبط مثل کشور ← نوع/برند برنج) */
  when?: { key: string; any: string[] };
}

/** باند فیلتر ویژگی عددی (۲۱-۱۲) — از درخت فقط label می‌آید */
export interface CatalogV2AttrBand {
  label: string;
}

export interface CatalogV2Attr {
  key: string;
  label: string;
  hint?: string;
  /** (۲۱-۱۲) سرتیتر بخش در فرم/فیلتر — فرم دسته‌بندی‌شده و مرتب (خواستهٔ مالک) */
  group?: string;
  /** (۲۱-۱۲) select (پیش‌فرض) یا number — ورودی عددی با واحد جدا */
  type?: 'select' | 'number';
  /** (۲۱-۱۲) واحد اندازه‌گیری — جدا از مقدار ذخیره می‌شود */
  unit?: string;
  /** (۲۱-۱۲) باند‌های فیلتر ویژگی عددی */
  bands?: CatalogV2AttrBand[];
  /** (۲۱-۱۲) وابستگی سخت — تا انتخاب والد اصلاً دیده نمی‌شود (سر باغ/سلف) */
  strict?: boolean;
  /** (۲۹-۱۱) وابستگی سطح ویژگی — خودِ ویژگی فقط با انتخابِ ویژگیِ `key`
   *  از مقادیر `any` معنا دارد (وضعیت آبستنی فقط جنسیت=ماده؛ سایز باند فقط
   *  نوع=باند)؛ تا پیش از برقراری شرط نمایش داده نمی‌شود و انتخابش والد را
   *  خودکار می‌نشاند */
  when?: { key: string; any: string[] };
  /** (۲۳-۱۲ ساده‌سازی) فیلتر اصلی خریدار — این ویژگی در سایدبار/چیپ‌ها
   *  دیده می‌شود؛ بقیه زیر «فیلترهای بیشتر» جمع می‌شوند (خواستهٔ مالک:
   *  فیلترهای کاربردی گم نشوند) */
  filter?: boolean;
  options: CatalogV2AttrOption[];
}

/** (۲۲-۱۲ خواستهٔ مالک) «معامله و تحویل» اول — نوع معامله انتخاب اول
 *  فرم/فیلتر است چون باهاش بخش‌های شرطی (سر باغ/سلف) باز می‌شود و
 *  پیش‌فرضش «بار آماده» است؛ درجهٔ کیفیت هم بالاتر از جزئیات میوه آمد.
 *  گروه‌های ناشناخته بعد از این‌ها به ترتیب ظهور می‌آیند */
export const ATTR_GROUP_ORDER = [
  'معامله و تحویل',
  'مشخصات کالا',
  'کیفیت و بسته‌بندی',
  'مشخصات میوه',
  'تولید و مبدأ',
  'خرید سر باغ',
  'پیش‌خرید (سلف)',
] as const;

export interface CatalogV2TreeNode {
  key: string;
  name: string;
  icon?: string;
  count: number;
  attrs?: CatalogV2Attr[];
  children?: CatalogV2TreeNode[];
}

export interface CatalogV2Tree {
  totalProducts: number;
  mapped: number;
  unmapped: number;
  roots: CatalogV2TreeNode[];
}

// ─── شرایط معاملهٔ عمده (۲۸-۱۱ دور ۵ — خواستهٔ مالک) ─────────────────────
//
// فیلترهای هم‌مقیاس خریدار عمده (عین پنل باسکول): نوع فروشنده، نحوهٔ پرداخت،
// سوییچ «فقط بارهای دارای گواهی/آنالیز» و سوییچ «ارسال بار به محل فروشنده».
// برچسب‌ها با بک‌اند (dto ads-report) هم‌زنجیره‌اند — بک مقادیر غیرمجاز را می‌اندازد.

/**
 * (۲۹-۱۱ بازخورد مالک) «شما کدام هستید؟» به شاخهٔ کالا گره خورد — گزینه‌های
 * بی‌معنای هر رشته دیگر دیده نمی‌شوند.
 *  • تولید اول (کشاورزی/دام) — تولیدکننده/واسطه/عمده‌فروش/واردکننده؛
 *    (۲۲-۱۲ خواستهٔ مالک) «نمایندگی فروش» از کشاورزی حذف شد — در میوه/باغ
 *    نمایندهٔ فروش معنا ندارد؛ ضمناً این برچسب در لیست مجاز فرانت/بک‌اند
 *    نبود و انتخابش هنگام ذخیره بی‌صدا دور انداخته می‌شد؛
 *  • کالای صنعتی (ماشین‌آلات، مصالح، فلز، شیمیایی، خودرو، پوشاک، خانه، ورزش…) —
 *    نمایندگی «فروش رسمی» معنا دارد؛
 *  • کالای پخش‌محور (مواد غذایی، نهاده، سلامت) — «نمایندگی پخش رسمی» هم می‌آید.
 */
export const SELLER_TYPE_BY_ROOT: Record<string, readonly string[]> = {
  agri: ['تولیدکننده', 'واسطه فروش', 'عمده‌فروش', 'واردکننده'],
  livestock: ['تولیدکننده', 'واسطه فروش', 'عمده‌فروش', 'واردکننده', 'نمایندگی غیررسمی'],
  food: ['تولیدکننده', 'واردکننده', 'صادرکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی پخش رسمی', 'نمایندگی فروش رسمی', 'نمایندگی غیررسمی'],
  inputs: ['تولیدکننده', 'واردکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی پخش رسمی', 'نمایندگی فروش رسمی', 'نمایندگی غیررسمی'],
  health: ['تولیدکننده', 'واردکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی پخش رسمی', 'نمایندگی فروش رسمی', 'نمایندگی غیررسمی'],
  machinery: ['تولیدکننده', 'واردکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی فروش رسمی', 'نمایندگی غیررسمی'],
  tools: ['تولیدکننده', 'واردکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی فروش رسمی', 'نمایندگی غیررسمی'],
  packaging: ['تولیدکننده', 'واردکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی غیررسمی'],
  construction: ['تولیدکننده', 'واردکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی فروش رسمی', 'نمایندگی غیررسمی'],
  metals: ['تولیدکننده', 'واردکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی فروش رسمی', 'نمایندگی غیررسمی'],
  chemicals: ['تولیدکننده', 'واردکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی فروش رسمی', 'نمایندگی غیررسمی'],
  automotive: ['تولیدکننده', 'واردکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی فروش رسمی', 'نمایندگی غیررسمی'],
  apparel: ['تولیدکننده', 'واردکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی غیررسمی'],
  home: ['تولیدکننده', 'واردکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی فروش رسمی', 'نمایندگی غیررسمی'],
  sports: ['تولیدکننده', 'واردکننده', 'عمده‌فروش', 'واسطه فروش', 'نمایندگی غیررسمی'],
};

/** کلید ریشهٔ درخت ('agri.fruit.apple' → 'agri') */
export function rootOf(nodeKey?: string | null): string | undefined {
  return nodeKey?.split('.')[0] || undefined;
}

/** (۲۳-۱۲) کلیدهای قدیمیِ جابه‌جاشده — موز/آناناس/انبه زیر «میوه‌های
 *  استوایی» رفتند؛ قرینهٔ LEGACY_V2_KEY_ALIASES بک‌اند. هر URL ایندکس‌شده
 *  یا بوکمارک قدیمی با ۳۰۸ دائمی به آدرس جدید می‌رسد تا اعتبار سئو منتقل شود */
export const LEGACY_NODE_KEYS: Readonly<Record<string, string>> = {
  'agri.fruit.banana': 'agri.fruit.tropical.banana',
  'agri.fruit.mango': 'agri.fruit.tropical.mango',
  'agri.fruit.pineapple': 'agri.fruit.tropical.pineapple',
};

/** کلید قدیمی → کلید فعلی (ناشناخته = خودش) */
export function canonicalNodeKey(key: string): string {
  return LEGACY_NODE_KEYS[key] ?? key;
}

/** گزینه‌های «شما کدام هستید؟» برای شاخهٔ فعال — بی‌شاخه = اجتماع کامل */
export function sellerTypeOptionsOf(nodeKey?: string | null): readonly string[] {
  const root = rootOf(nodeKey);
  return root ? (SELLER_TYPE_BY_ROOT[root] ?? SELLER_TYPE_ALL) : SELLER_TYPE_ALL;
}

/** اجتماع مقادیر مجاز — پارامتر st و بک‌اند همین‌ها را می‌پذیرد */
export const SELLER_TYPE_ALL = [
  'تولیدکننده',
  'واسطه فروش',
  'عمده‌فروش',
  'واردکننده',
  'صادرکننده',
  'نمایندگی پخش رسمی',
  'نمایندگی فروش رسمی',
  'نمایندگی غیررسمی',
] as const;

/** مقادیر قدیمی دیتابیس → برچسب جدید (ویرایش آگهی‌های قدیمی بی‌دردسر می‌ماند) */
export const SELLER_TYPE_ALIASES: Record<string, string> = {
  'کشاورز': 'تولیدکننده',
  'تولیدکننده (کارخانه)': 'تولیدکننده',
  'عمده‌فروش بازار': 'عمده‌فروش',
};

/** نرمال‌سازی مقدار ذخیره‌شده → برچسب فعلی (نامشخص = undefined) */
export function normalizeSellerType(v?: string | null): string | undefined {
  const s = SELLER_TYPE_ALIASES[v ?? ''] ?? v ?? '';
  return (SELLER_TYPE_ALL as readonly string[]).includes(s) ? s : undefined;
}

/** (دور ۷ — بازخورد مالک ۲۸-۱۱) پرداخت = سوییچ «پرداخت چکی» — نه سه گزینه.
 *  پیش‌فرض هر آگهی نقد است مگر فروشنده چک سررسید را فعال کرده باشد؛ پس
 *  فیلتر فقط «چک‌پذیرها» را می‌گیرد و نقدِ پیش‌فرض نیازی به فیلتر ندارد. */
export const CHEQUE_LABEL = 'چک سررسید';

/** (۲۹-۱۱ بازخورد مالک) پرداخت‌کنندهٔ هزینهٔ ارسال — رادیوی زیر «ارسال بار به محل فروشنده» */
export type ShippingPayer = 'خریدار' | 'فروشنده';

export interface CatalogV2Row {
  id: number;
  product_name: string;
  /** (۲۱-۱۲) slug دیتابیس برای URL کنونیکال /product-view/{عنوان}/{گروه}/{نوع}/{id} */
  slug?: string | null;
  v2_path: string[];
  v2_key: string;
  province_name: string;
  city_name: string;
  seller: {
    user_name: string;
    full_name: string;
    is_verified: boolean;
  };
  stock: number;
  min_sale_amount: number;
  min_sale_price: number;
  unit: string;
  is_ladder: boolean;
  /** (۳۰-۱۲ خواستهٔ مالک) بج «فروشنده ویژه» روی کارت بازار — denorm بستهٔ فعال */
  is_elevated?: boolean;
  view_count: number;
  photo: string | null;
  updated_at: string;
  resolved_attrs?: Record<string, string>;
  /** (دور ۵/۷) شرایط معامله — بج کارت */
  seller_type?: string | null;
  payment_types?: string[];
  has_analysis?: boolean;
  shipping?: boolean;
  /** (۲۹-۱۱) هزینهٔ ارسال با چه کسی است؟ — بج کارت */
  shipping_payer?: 'خریدار' | 'فروشنده' | null;
  /** (دور ۷) فروش حق‌العمل‌کاری — محصولات کشاورزی */
  commission_sale?: boolean;
  /** (دور ۷) ویژگی‌های آزادِ واقعیِ آگهی (مثل «تعداد در بسته»ی باسکولی) — برچسب→مقدار */
  extra_attrs?: Record<string, string>;
  /** (۳۰-۱۲ سلام‌تامین) اقتصاد واحد مصرف‌کننده — null = اعلام‌نشده */
  consumer_unit_amount?: number | null;
  consumer_unit?: string | null;
  consumer_price?: number | null;
  /** پله‌های تخفیف خرید — [{min, percent}] */
  tiered_discounts?: Array<{ min: number; percent: number }> | null;
  /** حاشیه سود خریدار (٪) — denorm بک‌اند */
  profit_percent?: number | null;
}

/** related = مرتبط‌ترین (پیش‌فرض): امتیاز تطابق سمت سرور — آگهی‌های شهر/استان
 *  کاربر واردشده جلوتر + کامل بودن ویژگی‌ها + تازگی؛ خودِ امتیاز هرگز به
 *  کاربر نمایش داده نمی‌شود (خواستهٔ مالک ۲۸-۱۱ دور ۳). */
export type CatalogV2Sort =
  | 'related'
  | 'newest'
  | 'price-asc'
  | 'price-desc'
  | 'moq-asc'
  | 'stock-desc'
  /** (۳۰-۱۲ سلام‌تامین) بیشترین حاشیه سود خریدار */
  | 'profit-desc';

/** شمارش زندهٔ گزینه‌ها — «چند آگهی با این گزینه می‌ماند» */
export interface CatalogV2Facets {
  provinces: { id: number; name: string; count: number }[];
  cities: { id: number; name: string; count: number }[];
  /** attrKey → برچسب گزینه → شمار آگهی */
  attrs: Record<string, Record<string, number>>;
  price: { min: number | null; max: number | null };
  moq: { min: number | null; max: number | null };
  /** (۲۸-۱۱ دور ۵) شرایط معامله — شمارش زندهٔ نوع فروشنده/پرداخت/گواهی/باربری */
  trade: CatalogV2TradeFacets;
  /** (۳۰-۱۲ سلام‌تامین) شمار آگهی‌های با حاشیه سود اعلام‌شده — بقیهٔ فیلترها جز خودِ سود */
  profit: number;
}

/** (۲۸-۱۱ دور ۵) فاست شرایط معامله — قرینهٔ PublicCatalogTradeFacets بک */
export interface CatalogV2TradeFacets {
  /** نوع فروشنده → شمار آگهی (بقیهٔ فیلترها به‌جز خودش) */
  sellerTypes: Record<string, number>;
  /** (دور ۷) شمار آگهی‌های چک‌پذیر — سوییچ «پرداخت چکی» */
  cheque: number;
  /** (دور ۷) شمار فروش‌های حق‌العمل‌کاری — سوییچ کشاورزی */
  commission: number;
  /** شمار آگهی‌های دارای گواهی/آنالیز کیفیت */
  analysis: number;
  /** شمار آگهی‌های ارسال‌دار — «ارسال بار به محل فروشنده» */
  shipping: number;
  /** (۲۹-۱۱) شمار آگهی‌های «هزینه ارسال با خریدار» */
  shippingBuyer: number;
  /** (۲۹-۱۱) شمار آگهی‌های «هزینه ارسال با فروشنده» */
  shippingSeller: number;
}

export interface CatalogV2Filters {
  nodeKey?: string;
  provinceId?: number;
  cityId?: number;
  search?: string;
  attrs?: Record<string, string[]>;
  priceMin?: number;
  priceMax?: number;
  moqMin?: number;
  moqMax?: number;
  /** (۲۸-۱۱ دور ۵/۷) شرایط معامله — چندانتخابی؛ آگهی باید یکی از مقادیر را داشته باشد */
  sellerTypes?: string[];
  /** (دور ۷) فقط آگهی‌های چک‌پذیر — سوییچ «پرداخت چکی» */
  chequeOnly?: boolean;
  /** (دور ۷) فقط فروش‌های حق‌العمل‌کاری — سوییچ محصولات کشاورزی */
  commissionOnly?: boolean;
  /** فقط بارهای دارای گواهی/آنالیز کیفیت */
  analysisOnly?: boolean;
  /** فقط آگهی‌های ارسال‌دار — «ارسال بار به محل فروشنده» */
  shippingOnly?: boolean;
  /** (۲۹-۱۱) هزینه ارسال با چه کسی است؟ — فقط با shippingOnly */
  shippingPayer?: ShippingPayer;
  /** (۳۰-۱۲ سلام‌تامین) حاشیه سود خریدار — کف درصد (۲ = از ۲٪ به بالا) */
  profitMin?: number;
  sort?: CatalogV2Sort;
  page?: number;
  perPage?: number;
}

export interface CatalogV2List {
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  node: { key: string; name: string; path: string[] } | null;
  attrs: CatalogV2Attr[];
  unit: { top: string; list: { unit: string; count: number }[] } | null;
  facets: CatalogV2Facets;
  items: CatalogV2Row[];
}

// ─── فراخوانی‌ها ────────────────────────────────────────────────────────────

/** درخت عمیق v2 + شمار آگهی confirmed هر گره (کش مشترک React Query).
 *  (۱۵-۱۲) سقف ۲۵ ثانیه — پاسخ ۴۱۴KB روی موبایل کند است اما بی‌پایان آویزان
 *  نمی‌ماند؛ خطا به retry کوئری می‌رسد و در نهایت «تلاش دوباره» صادقانه */
export async function fetchCatalogV2Tree(): Promise<CatalogV2Tree> {
  return apiFetch<CatalogV2Tree>('/catalog/v2/getTree', {}, { auth: false, timeoutMs: 25_000 });
}

/** آگهی‌های confirmed روی دستهٔ جدید — گره/شهر/جستجو/اتریبیوت/بازه‌ها/سورت + فاست‌ها
 *  auth=optional: اگر کاربر وارد شده باشد توکن می‌چسبد تا سورت «مرتبط‌ترین» بتواند
 *  شهر خودِ کاربر را در امتیاز بیاورد؛ مهمان هم همین‌طور جواب می‌گیرد. */
export async function fetchCatalogV2List(filters: CatalogV2Filters = {}): Promise<CatalogV2List> {
  return apiFetch<CatalogV2List>(
    '/catalog/v2/getList',
    {
      ...filters,
      attrs: filters.attrs && Object.keys(filters.attrs).length ? filters.attrs : undefined,
      sellerTypes: filters.sellerTypes?.length ? filters.sellerTypes : undefined,
      chequeOnly: filters.chequeOnly || undefined,
      commissionOnly: filters.commissionOnly || undefined,
      analysisOnly: filters.analysisOnly || undefined,
      shippingOnly: filters.shippingOnly || undefined,
      // (۲۹-۱۱) رادیوی «هزینه ارسال با خریدار/فروشنده» — فقط با ارسال‌دار
      shippingPayer: filters.shippingPayer || undefined,
    },
    // (۱۵-۱۲) سقف ۲۰ ثانیه — کوئری سرد بک‌اند ~۵-۸ث است؛ ۲۰ث حاشیهٔ کافی است
    // و فچِ معلقِ بی‌پایان (عامل اصلی «اصلا لود نمی‌شود») را به retry می‌سپارد
    { auth: 'optional', timeoutMs: 20_000 },
  );
}

/** برچسب مسیر گره از روی درخت — مثل «کشاورزی و باغبانی ‹ حبوبات ‹ نخود» */
export function catalogNodePathLabel(tree: CatalogV2TreeNode[] | undefined, key: string): string {
  if (key === 'all') return 'همهٔ دسته‌ها';
  const walk = (nodes: CatalogV2TreeNode[], acc: string[]): string[] | null => {
    for (const n of nodes) {
      const path = [...acc, n.name];
      if (n.key === key) return path;
      if (key.startsWith(`${n.key}.`) && n.children) {
        const deep = walk(n.children, path);
        if (deep) return deep;
      }
    }
    return null;
  };
  return walk(tree ?? [], [])?.join(' ‹ ') ?? key;
}

/** گرهٔ درخت با کلید v2 — برای مشتق‌کردن بخش‌های سطح‌دار فیلتر */
export function catalogFindNode(
  tree: CatalogV2TreeNode[] | undefined,
  key: string,
): CatalogV2TreeNode | null {
  if (!tree || key === 'all') return null;
  const walk = (nodes: CatalogV2TreeNode[]): CatalogV2TreeNode | null => {
    for (const n of nodes) {
      if (n.key === key) return n;
      if (key.startsWith(`${n.key}.`) && n.children) {
        const deep = walk(n.children);
        if (deep) return deep;
      }
    }
    return null;
  };
  return walk(tree);
}

/** (دور ۷) اتریبیوت‌های مؤثرِ یک زنجیره — بی‌تکرار: تعریفِ برگ بر خانواده
 *  مقدم است (مثل pack میوه‌ای که pack یونیورسال را می‌پوشاند).
 *  (۲۲-۱۲) مرتب‌شده بر «بخش» (group) — «معامله و تحویل» اول (نوع معامله
 *  انتخاب آغازگر است)؛ گروه‌های ناشناخته بعد از این‌ها به ترتیب ظهور */
export function chainAttrs(
  nodes: CatalogV2TreeNode[],
): CatalogV2Attr[] {
  // (۲۲-۱۲) هم‌زنجیرهٔ بک‌اند (effectiveAttrs): کلید تکراری = تعریفِ عمیق‌تر
  // (برگ) بر خانواده مقدم، ولی جای کلید = اولین ظهور در سطح عمومی‌تر —
  // ترتیب از عمومی به تخصصی و درون هر سطح همان ترتیبِ تعریف (deal اول)
  const defOf = new Map<string, CatalogV2Attr>();
  for (const n of [...nodes].reverse()) {
    for (const a of n.attrs ?? []) {
      if (!defOf.has(a.key)) defOf.set(a.key, a);
    }
  }
  const out: CatalogV2Attr[] = [];
  const seen = new Set<string>();
  for (const n of nodes) {
    for (const a of n.attrs ?? []) {
      if (seen.has(a.key)) continue;
      seen.add(a.key);
      out.push(defOf.get(a.key)!);
    }
  }
  const groupIdx = new Map<string, number>();
  let nextUnknown = (ATTR_GROUP_ORDER as readonly string[]).length;
  const idxOf = (g?: string) => {
    if (!g) return nextUnknown + 100; // بدون گروه — آخر
    const known = (ATTR_GROUP_ORDER as readonly string[]).indexOf(g);
    if (known >= 0) return known;
    if (!groupIdx.has(g)) groupIdx.set(g, nextUnknown++);
    return groupIdx.get(g)!;
  };
  return out
    .map((a, i) => ({ a, i, g: idxOf(a.group) }))
    .sort((x, y) => x.g - y.g || x.i - y.i)
    .map((x) => x.a);
}

/** زنجیرهٔ گره از ریشه تا کلید — [] برای «همه» (به‌ارث‌بری اتریبیوت‌ها از خانواده) */
export function chainOf(
  roots: CatalogV2TreeNode[] | undefined,
  key: string,
): CatalogV2TreeNode[] {
  if (!roots || key === 'all') return [];
  const walk = (nodes: CatalogV2TreeNode[], acc: CatalogV2TreeNode[]): CatalogV2TreeNode[] | null => {
    for (const n of nodes) {
      const na = [...acc, n];
      if (n.key === key) return na;
      if (key.startsWith(`${n.key}.`) && n.children) {
        const deep = walk(n.children, na);
        if (deep) return deep;
      }
    }
    return null;
  };
  return walk(roots, []) ?? [];
}

// ─── وابستگی گزینه‌ها (خواستهٔ مالک ۲۸-۱۱ دور ۴) ─────────────────────────────
//
// «اگر کشور=پاکستان شد، نوع/برند ایرانی نیاید» — گزینه‌ها با `when` به والدشان
// گره خورده‌اند. قاعدهٔ ساده و یکسان برای فیلتر عمومی و فرم فروشنده:
//  • والد انتخاب نشده → همهٔ گزینه‌ها (معمول و وابسته) می‌آیند؛
//  • والد انتخاب شده → فقط گزینه‌های هم‌خانواده + بدون قید (مثل «بدون برند»)؛
//  • انتخاب یک گزینهٔ وابسته → والدش هم خودکار انتخاب می‌شود (بدون اصطکاک).

/** گزینهٔ وابسته با انتخاب فعلی والد مرئی است؟ */
function optionVisible(
  opt: CatalogV2AttrOption,
  selection: Record<string, string[]>,
): boolean {
  if (!opt.when) return true;
  const parent = selection[opt.when.key] ?? [];
  if (parent.length === 0) return true; // والد باز → همه
  return opt.when.any.some((v) => parent.includes(v));
}

/** (۲۹-۱۱) ویژگی فعال است؟ — وابستگی سطح ویژگی: والد باز = فعال (همه می‌آیند)؛
 *  والد انتخاب‌شدهٔ ناهمخانواده = غیرفعال (نه نمایش، نه فیلتر) */
export function attrActive(
  attr: CatalogV2Attr,
  selection: Record<string, string[]>,
): boolean {
  if (!attr.when) return true;
  const parent = selection[attr.when.key] ?? [];
  // (۲۱-۱۲) strict — تا انتخاب والد، این ویژگی اصلاً دیده نمی‌شود
  // (بخش‌های «خرید سر باغ» و «پیش‌خرید (سلف)» — خواستهٔ مالک)
  if (parent.length === 0) return !attr.strict;
  return attr.when.any.some((v) => parent.includes(v));
}

/** (۲۹-۱۱) والدِ لازمِ ویژگیِ وابسته — انتخاب گزینه‌ای از ویژگیِ وابسته،
 *  والدش را خودکار می‌نشاند (آبستن → جنسیت=ماده) */
export function attrImpliedParent(
  attr: CatalogV2Attr,
  selection: Record<string, string[]>,
): { key: string; value: string } | undefined {
  if (!attr.when) return undefined;
  const parent = selection[attr.when.key] ?? [];
  if (attr.when.any.some((v) => parent.includes(v))) return undefined;
  const value = attr.when.any.find((v) => !parent.includes(v));
  return value ? { key: attr.when.key, value } : undefined;
}

/** گزینه‌های مرئیِ یک ویژگی با توجه به انتخاب فعلی بقیهٔ ویژگی‌ها */
export function visibleAttrOptions(
  attr: CatalogV2Attr,
  selection: Record<string, string[]>,
): CatalogV2AttrOption[] {
  // (۲۱-۱۲) ویژگی عددی — باند‌های فیلتر جای گزینه‌ها
  if (attr.type === 'number') {
    return (attr.bands ?? []).map((b) => ({ label: b.label }));
  }
  return attr.options.filter((o) => optionVisible(o, selection));
}

/** اگر گزینهٔ وابسته انتخاب شود، والدش (اگر خالی/ناهمخانواده) خودکار پر می‌شود —
 *  مقدار برگشتی = انتخاب والدِ تازه‌لازم (undefined = تغییری لازم نیست) */
export function impliedParent(
  opt: CatalogV2AttrOption,
  selection: Record<string, string[]>,
): { key: string; value: string } | undefined {
  if (!opt.when) return undefined;
  const parent = selection[opt.when.key] ?? [];
  if (opt.when.any.some((v) => parent.includes(v))) return undefined; // هم‌خانواده است
  const value = opt.when.any.find((v) => !parent.includes(v));
  return value ? { key: opt.when.key, value } : undefined;
}

/** ناسازگاری را پاک می‌کند: گزینه‌ای که با انتخاب فعلی والدش دیگر مرئی نیست
 *  از انتخاب حذف می‌شود (والد عوض شد، فرزند کهن باید برود)؛ (۲۹-۱۱) ویژگیِ
 *  وابسته‌ای که والدش ناهمخانواده شد هم کلش می‌رود */
export function pruneAttrSelection(
  attrs: CatalogV2Attr[],
  selection: Record<string, string[]>,
): Record<string, string[]> {
  const next: Record<string, string[]> = {};
  for (const [key, labels] of Object.entries(selection)) {
    const attr = attrs.find((a) => a.key === key);
    if (!attr) {
      if (labels.length) next[key] = labels;
      continue;
    }
    if (!attrActive(attr, selection)) continue; // ویژگی وابستهٔ یتیم‌شده
    // (۲۱-۱۲) عددی — انتخاب = باند؛ گزینه‌ای برای تطبیق ندارد
    if (attr.type === 'number') {
      if (labels.length) next[key] = labels;
      continue;
    }
    const kept = labels.filter((l) => {
      const opt = attr.options.find((o) => o.label === l);
      return opt ? optionVisible(opt, selection) : false;
    });
    if (kept.length) next[key] = kept;
  }
  return next;
}
