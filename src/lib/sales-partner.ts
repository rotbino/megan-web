/**
 * ماژول همکار فروش (همکاری در فروش) — v1
 * ─────────────────────────────────────────
 * همکار فروش کسی است که خودش کالا ندارد؛ با شبکهٔ مشتریان خود (ویزیتور
 * سنتی، دلال، ادمین کانال/گروه، ...) برای کالای فروشندگان آیمچ خریدار
 * پیدا می‌کند و پورسانتش را «مستقیماً با فروشنده» توافق می‌کند — آیمچ در
 * میزان پورسانت دخالتی ندارد و جریان پولِ معامله از آیمچ عبور نمی‌کند.
 * آیمچ سه چیز به همکار می‌دهد: پروفایل عمومی (کاتالوگ شخصی همکار)،
 * ابزار ساخت شبکه (لینک دعوت + ذخیره پروفایل) و اتصال به فروشندگان.
 *
 * شبکهٔ مشتریان = «مشتریان»؛ تعریف ساده: هر کاربری که پروفایل همکار را
 * ذخیره کند مشتری اوست. ثبت‌نام با لینک دعوت (?ref=کد) = ذخیرهٔ خودکار.
 * هر دو طرف می‌توانند رابطه را قطع کنند (خریدار: حذف ذخیره؛ همکار: حذف
 * از لیست مشتریان).
 *
 * قاعدهٔ شروع متمرکز: ابتدا فقط «یک شهر + یک صنف». با موفقیت، ادمین
 * شهرها و اصناف بیشتری اعطا می‌کند (فیلدهای extra*). با رسیدن شبکه به
 * PARTNER_ACTIVATION_THRESHOLD (۱۰) مشتری، پروفایل به‌طور خودکار «فعال»
 * می‌شود و در لیست عمومی می‌آید.
 *
 * فاز فعلی (ماک): همهٔ وضعیت‌ها در localStorage نگه داشته می‌شوند و
 * «همکار جاری» = کاربر لاگین‌شدهٔ همین مرورگر است. فاز اتصال: همین
 * توابع به اندپوینت‌های REST بک‌اند تغییر می‌کنند (قرارداد پایین) و این
 * فایل تنها نقطهٔ تعویض است — دقیقاً الگوی lib/affiliate.ts.
 *
 * قرارداد REST آینده (بک‌اند megan-back — POST JSON، پاسخ {status,data}):
 *   /partner/getMine          → { profile: PartnerProfile | null }
 *   /partner/create           { provinceId, cityId, categoryId, businessName, about, experienceYears, capabilities[] }
 *   /partner/update           { about?, experienceYears?, capabilities[], businessName? }
 *   /partner/setStatus        { status: 'paused' | 'active' }
 *   /partner/getMyCustomers   → { items: PartnerCustomer[] }
 *   /partner/removeCustomer   { customerId }
 *   /partner/getMyOffers      → { items: PartnerOffer[] }
 *   /partner/respondOffer     { offerId, accept: boolean }
 *   /partner/sendOffer        { partnerCode, categoryName, message, commissionNote? }   ← فروشنده
 *   /partner/save             { code }      ← ذخیرهٔ پروفایل (عضویت در شبکه) — toggle
 *   /partner/isSaved          { code }
 *   /partner/list             { q?, provinceId?, categoryId?, sort? } → { items: PartnerPublicCard[] }
 *   /partner/getPublic        { code }      → PartnerPublicProfile
 *   /partner/admin/list       → { items: AdminPartnerRow[] }
 *   /partner/admin/setStatus  { code, status }
 *   /partner/admin/grant      { code, extraCityIds[], extraCategoryIds[] }
 *   /partner/admin/customers  { code } → { items: PartnerCustomer[] }
 * مدل‌های Prisma متناظر: SalesPartner, PartnerCustomer, PartnerOffer (پایان همین فایل مستند شد؛
 * اسکیمای بک‌اند در repos/megan-back/prisma/schema.prisma اضافه می‌شود).
 */

import type { Category } from '@/lib/types';

// ─── تایپ‌ها ─────────────────────────────────────────────────────────────

/** وضعیت همکار — building: در حال ساخت شبکه (زیر آستانه)؛ active: در لیست
 *  عمومی؛ paused: خودِ همکار موقتاً برگه را خموش کرده؛ suspended: تعلیق ادمین */
export type PartnerStatus = 'building' | 'active' | 'paused' | 'suspended';

/** آستانهٔ فعال‌سازی خودکار پروفایل — خواستهٔ مالک: ۱۰ مشتری */
export const PARTNER_ACTIVATION_THRESHOLD = 10;

/** منبع عضویت مشتری در شبکه */
export type CustomerSource = 'referral' | 'save' | 'demo';

/** پروفایل همکار فروش — «کاتالوگ شخصی» او */
export interface PartnerProfile {
  code: string; // کد عددی عمومی — انتهای لینک دعوت و آدرس پروفایل
  userName: string; // userName واقعی حساب آیمچ (کلید اتصال)
  name: string;
  avatarUrl: string | null;
  phone: string;
  provinceId: number;
  provinceName: string;
  cityId: number;
  cityName: string;
  categoryId: number;
  categoryName: string;
  categoryKey: string; // key تاکسونومی v2 — لینک به بازار همان صنف
  categoryIcon?: string;
  businessName: string; // «نام کسب‌وکار» — برند شخصی همکار
  about: string; // دربارهٔ من و شبکه‌ام
  experienceYears: number;
  capabilities: string[]; // تخصص‌ها/روش‌های فروش
  status: PartnerStatus;
  createdAt: string; // شروع همکاری
  activatedAt: string | null;
  extraCityIds: number[]; // شهرهای اضافهٔ اعطاشده از ادمین
  extraCategoryIds: number[]; // اصناف اضافهٔ اعطاشده از ادمین
  isCurrentUser?: boolean;
}

/** مشتریِ شبکهٔ همکار — کاربری که پروفایل همکار را ذخیره کرده */
export interface PartnerCustomer {
  id: number;
  name: string;
  businessName: string | null; // «اگر کسب‌وکار دارید نامش را وارد کنید»
  phone: string | null;
  cityName: string | null;
  joinedAt: string;
  source: CustomerSource;
  active: boolean; // فعال در ۳۰ روز اخیر
}

/** پیشنهاد همکاری — فروشنده ← همکار (ساختاریافته؛ پاسخ و ادامه با چت/تماس) */
export interface PartnerOffer {
  id: number;
  sellerUserName: string;
  sellerName: string;
  sellerAvatarUrl: string | null;
  sellerCityName: string | null;
  categoryName: string; // زمینهٔ پیشنهاد
  message: string;
  commissionNote: string | null; // توضیح آزاد پورسانت پیشنهادی — توافق نهایی بیرون از آیمچ
  status: 'new' | 'accepted' | 'declined';
  createdAt: string;
}

/** کارت همکار در لیست عمومی */
export interface PartnerPublicCard {
  code: string;
  name: string;
  avatarUrl: string | null;
  provinceName: string;
  cityName: string;
  categoryName: string;
  businessName: string;
  networkCount: number;
  activeMembers: number; // فعال در ۳۰ روز
  successCount: number; // همکاری‌های موفق
  ratingAvg: number | null;
  ratingCount: number;
  experienceYears: number;
  isVerifiedIdentity: boolean;
  isCurrentUser?: boolean;
}

/** پروفایل عمومی کامل + تفکیک شبکه برای صفحهٔ /sales-partners/[code] */
export interface PartnerPublicProfile extends PartnerPublicCard {
  userName?: string; // اگر همکار یک کاربر واقعی این مرورگر است (تماس/چت فعال)
  categoryKey: string;
  categoryIcon?: string; // نام آیکون lucide ریشهٔ تاکسونومی v2
  about: string;
  capabilities: string[];
  createdAt: string;
  status: PartnerStatus;
  /** تفکیک شبکه بر اساس نوع کسب‌وکار مشتریان */
  networkBreakdown: { label: string; count: number }[];
}

/** ردیف ادمین — مدیریت همکاران */
export interface AdminPartnerRow extends PartnerPublicCard {
  phone: string;
  status: PartnerStatus;
  extraCityIds: number[];
  extraCategoryIds: number[];
  customers: PartnerCustomer[];
}

// ─── ثابت‌ها و ابزار ─────────────────────────────────────────────────────

const nowFa = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

const LATENCY = 260;
const delay = <T,>(value: T, ms = LATENCY): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

/** پیشوند کد همکار جاری — با هر ثبت‌نام همکاری یک کد یکتا ساخته می‌شود */
function newPartnerCode(): string {
  return String(70001 + Math.floor(Math.random() * 29998));
}

export const PARTNER_CAPABILITY_PRESETS = [
  'ویزیت حضوری',
  'فروش تلفنی',
  'شبکه تلگرام / واتساپ',
  'ارسال کاتالوگ',
  'پیگیری سفارش',
  'حضور در نمایشگاه',
  'ارسال به شهرهای اطراف',
] as const;

export const PARTNER_SOURCES_FA: Record<CustomerSource, string> = {
  referral: 'لینک دعوت',
  save: 'ذخیرهٔ پروفایل',
  demo: 'نمونه (دمو)',
};

export const PARTNER_STATUS_FA: Record<PartnerStatus, string> = {
  building: 'در حال ساخت شبکه',
  active: 'فعال',
  paused: 'موقتاً غیرفعال',
  suspended: 'معلق (ادمین)',
};

// ─── دیتای نمونه (فاز ماک) ───────────────────────────────────────────────

/** همکاران نمونهٔ لیست عمومی — الهام از مرجع مالک؛ آمار واقع‌نما */
const DEMO_PARTNERS: PartnerPublicProfile[] = [
  {
    code: '40215',
    name: 'مریم احمدی',
    avatarUrl: null,
    provinceName: 'همدان',
    cityName: 'همدان',
    categoryName: 'سلامت، زیبایی و پزشکی',
    categoryKey: 'health',
    categoryIcon: 'heart-pulse',
    businessName: 'شبکهٔ فروش آرایشی مریم',
    networkCount: 300,
    activeMembers: 248,
    successCount: 27,
    ratingAvg: 4.8,
    ratingCount: 19,
    experienceYears: 3,
    isVerifiedIdentity: true,
    about:
      'سه سال است در همدان و شهرهای اطراف، شبکه‌ای از فروشگاه‌های لوازم آرایشی و سوپرمارکت‌های محصولات بهداشتی دارم. هفته‌ای دو روز ویزیت حضوری دارم و کاتالوگ جدیدترین محصولات را برای مشتریان می‌فرستم.',
    capabilities: ['ویزیت حضوری', 'شبکه تلگرام / واتساپ', 'ارسال کاتالوگ', 'ارسال به شهرهای اطراف'],
    createdAt: '2026-09-12 10:20',
    status: 'active',
    networkBreakdown: [
      { label: 'فروشگاه لوازم آرایشی', count: 168 },
      { label: 'سوپرمارکت و هایپر', count: 74 },
      { label: 'فروشگاه ملایر و بروجن', count: 40 },
      { label: 'خریدار عمده', count: 18 },
    ],
  },
  {
    code: '40322',
    name: 'رضا محمدی',
    avatarUrl: null,
    provinceName: 'تهران',
    cityName: 'تهران',
    categoryName: 'مواد غذایی و آشامیدنی',
    categoryKey: 'food',
    categoryIcon: 'utensils',
    businessName: 'پخش ریاضی تهران',
    networkCount: 520,
    activeMembers: 410,
    successCount: 42,
    ratingAvg: 4.7,
    ratingCount: 31,
    experienceYears: 6,
    isVerifiedIdentity: true,
    about:
      'شش سال سابقهٔ پخش مواد غذایی در تهران و کرج؛ با ون پخش و انبار شخصی. شبکه‌ام شامل سوپرمارکت‌ها، قنادی‌ها و رستوران‌هاست. برای توزیع‌کنندگان جدید، آزمایش اولیهٔ بازار در محدودهٔ مشخص را هم انجام می‌دهم.',
    capabilities: ['ویزیت حضوری', 'فروش تلفنی', 'پیگیری سفارش', 'ارسال به شهرهای اطراف'],
    createdAt: '2026-08-30 16:05',
    status: 'active',
    networkBreakdown: [
      { label: 'سوپرمارکت و هایپر', count: 301 },
      { label: 'قنادی و کافه', count: 94 },
      { label: 'رستوران و تالار', count: 82 },
      { label: 'خریدار عمده', count: 43 },
    ],
  },
  {
    code: '40418',
    name: 'سارا کریمی',
    avatarUrl: null,
    provinceName: 'همدان',
    cityName: 'ملایر',
    categoryName: 'مواد غذایی و آشامیدنی',
    categoryKey: 'food',
    categoryIcon: 'utensils',
    businessName: 'شبکهٔ فروش نوشیدنی سارا',
    networkCount: 180,
    activeMembers: 135,
    successCount: 14,
    ratingAvg: 4.6,
    ratingCount: 11,
    experienceYears: 2,
    isVerifiedIdentity: false,
    about:
      'در ملایر و نهاوند شبکه‌ای از خواربارفروشی‌ها و فروشگاه‌های مواد غذایی دارم؛ تخصصم معرفی برندهای جدید نوشیدنی و چیدمان قفسه است.',
    capabilities: ['ویزیت حضوری', 'ارسال کاتالوگ', 'شبکه تلگرام / واتساپ'],
    createdAt: '2026-10-02 11:48',
    status: 'active',
    networkBreakdown: [
      { label: 'خواربار و سوپرمارکت', count: 121 },
      { label: 'فروشگاه تنقلات', count: 38 },
      { label: 'خریدار عمده', count: 21 },
    ],
  },
  {
    code: '40511',
    name: 'حسن کریمی',
    avatarUrl: null,
    provinceName: 'اصفهان',
    cityName: 'اصفهان',
    categoryName: 'ابزار، تأسیسات و قطعات فنی',
    categoryKey: 'tools',
    categoryIcon: 'wrench',
    businessName: 'ابزار کار حسن',
    networkCount: 240,
    activeMembers: 190,
    successCount: 19,
    ratingAvg: 4.7,
    ratingCount: 15,
    experienceYears: 4,
    isVerifiedIdentity: true,
    about:
      'چهار سال است با تعمیرگاه‌ها و فروشگاه‌های ابزار صنعتی اصفهان کار می‌کنم؛ ابزار دقیق و یراق‌آلات صنعتی. سفارش‌های عمده را خودم تحویل و پیگیری می‌کنم.',
    capabilities: ['ویزیت حضوری', 'فروش تلفنی', 'پیگیری سفارش', 'حضور در نمایشگاه'],
    createdAt: '2026-09-25 09:30',
    status: 'active',
    networkBreakdown: [
      { label: 'تعمیرگاه و فنی', count: 132 },
      { label: 'فروشگاه ابزار', count: 71 },
      { label: 'کارگاه تولیدی', count: 37 },
    ],
  },
  {
    code: '40633',
    name: 'زهرا موسوی',
    avatarUrl: null,
    provinceName: 'خراسان رضوی',
    cityName: 'مشهد',
    categoryName: 'پوشاک، منسوجات و چرم',
    categoryKey: 'apparel',
    categoryIcon: 'shirt',
    businessName: 'پوشاک بانو مشهد',
    networkCount: 310,
    activeMembers: 250,
    successCount: 23,
    ratingAvg: 4.9,
    ratingCount: 18,
    experienceYears: 5,
    isVerifiedIdentity: true,
    about:
      'شبکه‌ای از بوتیک‌ها و فروشگاه‌های پوشاک زنانه در مشهد و طرح‌های جدید را هفتگی معرفی می‌کنم. تجربهٔ فروش آنلاین در شبکه‌های اجتماعی را هم دارم.',
    capabilities: ['شبکه تلگرام / واتساپ', 'ویزیت حضوری', 'ارسال کاتالوگ'],
    createdAt: '2026-09-05 14:12',
    status: 'active',
    networkBreakdown: [
      { label: 'بوتیک پوشاک', count: 174 },
      { label: 'فروشگاه زنانه', count: 91 },
      { label: 'خریدار عمده', count: 45 },
    ],
  },
  {
    code: '40720',
    name: 'مهدی احمدی',
    avatarUrl: null,
    provinceName: 'فارس',
    cityName: 'شیراز',
    categoryName: 'خانه، مبلمان و لوازم برقی',
    categoryKey: 'home',
    categoryIcon: 'sofa',
    businessName: 'توزیع خانگی شیراز',
    networkCount: 150,
    activeMembers: 120,
    successCount: 11,
    ratingAvg: 4.5,
    ratingCount: 9,
    experienceYears: 2,
    isVerifiedIdentity: false,
    about:
      'با فروشگاه‌های لوازم خانگی و پخش لوازم آشپزخانه در شیراز در ارتباطم؛ برای برندهای نوظهور فضای چیدمان و معرفی در ویترین هم هماهنگ می‌کنم.',
    capabilities: ['ویزیت حضوری', 'پیگیری سفارش', 'ارسال کاتالوگ'],
    createdAt: '2026-10-18 18:40',
    status: 'active',
    networkBreakdown: [
      { label: 'فروشگاه لوازم خانگی', count: 97 },
      { label: 'پخش لوازم آشپزخانه', count: 53 },
    ],
  },
];

/** مشتریان نمونهٔ دموی همکار جاری — با دکمهٔ «افزودن مشتریان نمونه» به
 *  شبکهٔ همکار اضافه می‌شوند تا مالک سناریوی فعال‌سازی را ببیند */
const DEMO_CUSTOMERS: Omit<PartnerCustomer, 'id'>[] = [
  { name: 'رضا محمدی', businessName: 'سوپرمارکت رضایی', phone: '09121112233', cityName: 'همدان', joinedAt: '2026-11-01 10:24', source: 'referral', active: true },
  { name: 'علی رضایی', businessName: 'خواربار دیجی علی', phone: '09197778899', cityName: 'همدان', joinedAt: '2026-10-28 08:33', source: 'referral', active: true },
  { name: 'فاطمه کریمی', businessName: 'فروشگاه بهداشتی فاطمه', phone: '09353334455', cityName: 'ملایر', joinedAt: '2026-11-05 21:10', source: 'save', active: true },
  { name: 'مریم حسینی', businessName: null, phone: '09395556677', cityName: 'همدان', joinedAt: '2026-11-10 14:52', source: 'referral', active: false },
  { name: 'حسین یوسفی', businessName: 'پخشیار یوسفی', phone: '09174445566', cityName: 'نهاوند', joinedAt: '2026-11-12 19:05', source: 'save', active: true },
  { name: 'نرگس عباسی', businessName: 'بوتیک بانو', phone: '09122223344', cityName: 'همدان', joinedAt: '2026-11-14 12:20', source: 'referral', active: true },
  { name: 'سمیرا ادیبی', businessName: 'فروشگاه ادیبی', phone: '09388889900', cityName: 'کبودرآهنگ', joinedAt: '2026-11-16 09:15', source: 'save', active: true },
  { name: 'تیمور رستمی', businessName: 'هایپر رستمی', phone: '09145556677', cityName: 'همدان', joinedAt: '2026-11-18 20:02', source: 'referral', active: true },
  { name: 'لیلا شریفی', businessName: null, phone: '09324445566', cityName: 'ملایر', joinedAt: '2026-11-20 18:26', source: 'save', active: true },
  { name: 'کامران نجفی', businessName: 'مغازهٔ نجفی', phone: '09180001122', cityName: 'تویسرکان', joinedAt: '2026-11-22 10:44', source: 'referral', active: true },
];

/** پیشنهادهای همکاری نمونه — صندوق ورودی همکار جاری پس از فعال‌سازی */
const DEMO_OFFERS: Omit<PartnerOffer, 'id'>[] = [
  {
    sellerUserName: 'pars_cosmetics',
    sellerName: 'پارس آرایشی',
    sellerAvatarUrl: null,
    sellerCityName: 'تهران',
    categoryName: 'سلامت، زیبایی و پزشکی',
    message:
      'سلام. تولیدکنندهٔ ماسک و سرم صورت هستیم و دنبال همکار فروش در همدان هستیم. اگر مایل باشید نمونه‌ها را می‌فرستیم تا برای شبکهٔ معرفی کنید.',
    commissionNote: 'پورسانت پیشنهادی: ۲۰٪ از هر فاکتور — نهایی با توافق',
    status: 'new',
    createdAt: '2026-11-24 11:20',
  },
  {
    sellerUserName: 'tamin_ara',
    sellerName: 'تامین آرا',
    sellerAvatarUrl: null,
    sellerCityName: 'تهران',
    categoryName: 'سلامت، زیبایی و پزشکی',
    message:
      'سلام، وقت بخیر. پخش شوینده و محصولات بهداشتی انجام می‌دهیم و به همکار فروش در منطقهٔ شما نیاز داریم. لیست قیمت را در کاتالوگمان ببینید.',
    commissionNote: null,
    status: 'new',
    createdAt: '2026-11-27 16:48',
  },
];

// ─── حالت محلی (فاز ماک) ────────────────────────────────────────────────
// کلیدها به شمارهٔ موبایل کاربر لاگین‌شده suffix می‌شوند تا دادهٔ چند کاربر
// روی یک مرورگر قاطی نشود (مثل الگوی imach:session-user).

const KEY_PROFILE = 'imach:sp-profile';
const KEY_CUSTOMERS = 'imach:sp-customers';
const KEY_OFFERS = 'imach:sp-offers';
const KEY_SAVED = 'imach:sp-saved'; // پروفایل‌هایی که «من» ذخیره کرده‌ام (سمت خریدار)
const KEY_ADMIN = 'imach:sp-admin'; // override های ادمین روی همکاران نمونه

function phoneKey(phone: string | undefined | null): string {
  return phone ? `:${phone}` : '';
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* حافظه پر است — فقط در state */
  }
}

interface AdminOverrides {
  status?: Record<string, PartnerStatus>;
  grants?: Record<string, { extraCityIds: number[]; extraCategoryIds: number[] }>;
}

function readAdmin(): AdminOverrides {
  return readJson<AdminOverrides>(KEY_ADMIN, {});
}

/** همهٔ پروفایل‌های همکاری ذخیره‌شده روی این مرورگر (کلید + پروفایل) —
 *  برای یافتن همکار بر اساس «کد» (رفرال/پیشنهاد) مستقل از اینکه کی لاگین است */
function scanStoredProfiles(): { key: string; profile: PartnerProfile }[] {
  if (typeof window === 'undefined') return [];
  const out: { key: string; profile: PartnerProfile }[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(KEY_PROFILE)) continue;
      const p = readJson<PartnerProfile | null>(k, null);
      if (p) out.push({ key: k, profile: p });
    }
  } catch {
    /* حافظه در دسترس نیست */
  }
  return out;
}

/** یافتن پروفایل همکاری بر اساس کد عمومی */
function findProfileByCode(code: string): { key: string; profile: PartnerProfile } | null {
  return scanStoredProfiles().find((x) => x.profile.code === code) ?? null;
}

// ─── API سمت همکار (پنل همکاری) ─────────────────────────────────────────

/** پروفایل همکاریِ کاربر جاری — null = هنوز ثبت‌نام نکرده (آنبوردینگ) */
export async function getMyPartnerProfile(phone?: string): Promise<PartnerProfile | null> {
  return delay(readJson<PartnerProfile | null>(KEY_PROFILE + phoneKey(phone), null));
}

/** ثبت‌نام همکاری — یک شهر + یک صنف (قاعدهٔ شروع متمرکز) */
export async function createPartnerProfile(
  input: {
    user: { userName: string; name: string; avatarUrl: string | null; phone: string };
    provinceId: number;
    provinceName: string;
    cityId: number;
    cityName: string;
    category: Pick<Category, 'id' | 'categoryName' | 'key' | 'icon'>;
    businessName: string;
    about: string;
    experienceYears: number;
    capabilities: string[];
  },
  phone?: string,
): Promise<PartnerProfile> {
  const profile: PartnerProfile = {
    code: newPartnerCode(),
    userName: input.user.userName,
    name: input.user.name,
    avatarUrl: input.user.avatarUrl,
    phone: input.user.phone,
    provinceId: input.provinceId,
    provinceName: input.provinceName,
    cityId: input.cityId,
    cityName: input.cityName,
    categoryId: input.category.id,
    categoryName: input.category.categoryName,
    categoryKey: input.category.key ?? '',
    categoryIcon: input.category.icon,
    businessName: input.businessName.trim(),
    about: input.about.trim(),
    experienceYears: input.experienceYears,
    capabilities: input.capabilities,
    status: 'building',
    createdAt: nowFa(),
    activatedAt: null,
    extraCityIds: [],
    extraCategoryIds: [],
    isCurrentUser: true,
  };
  writeJson(KEY_PROFILE + phoneKey(phone), profile);
  return delay(profile, 500);
}

/** ویرایش بخش‌های آزاد پروفایل (شهر/صنف با ادمین) */
export async function updateMyPartnerProfile(
  patch: Pick<PartnerProfile, 'about' | 'experienceYears' | 'capabilities' | 'businessName'>,
  phone?: string,
): Promise<PartnerProfile> {
  const p = readJson<PartnerProfile | null>(KEY_PROFILE + phoneKey(phone), null);
  if (!p) throw new Error('پروفایل همکاری یافت نشد.');
  const next: PartnerProfile = { ...p, ...patch };
  writeJson(KEY_PROFILE + phoneKey(phone), next);
  return delay(next, 420);
}

/** توقف/ادامهٔ موقت نمایش در لیست — خودِ همکار */
export async function setMyPartnerStatus(
  status: 'active' | 'paused',
  phone?: string,
): Promise<PartnerProfile> {
  const p = readJson<PartnerProfile | null>(KEY_PROFILE + phoneKey(phone), null);
  if (!p) throw new Error('پروفایل همکاری یافت نشد.');
  const next: PartnerProfile = { ...p, status };
  writeJson(KEY_PROFILE + phoneKey(phone), next);
  return delay(next, 300);
}

/** مشتریانِ من — شبکهٔ مشتریان */
export async function getMyPartnerCustomers(phone?: string): Promise<PartnerCustomer[]> {
  const items = readJson<PartnerCustomer[]>(KEY_CUSTOMERS + phoneKey(phone), []);
  return delay(items, 280);
}

/** حذف مشتری از شبکه — یا توسط خودِ مشتری (حذف ذخیره) یا توسط همکار */
export async function removeMyPartnerCustomer(customerId: number, phone?: string): Promise<PartnerCustomer[]> {
  const items = readJson<PartnerCustomer[]>(KEY_CUSTOMERS + phoneKey(phone), []).filter(
    (c) => c.id !== customerId,
  );
  writeJson(KEY_CUSTOMERS + phoneKey(phone), items);
  await syncMyActivation(phone);
  return delay(items, 300);
}

/** افزودن مشتری نمونه (دمو) — برای پیش‌نمایش مالک؛ مشتریان صریحاً
 *  «نمونه (دمو)» برچسب می‌خورند */
export async function seedDemoCustomers(phone?: string): Promise<PartnerCustomer[]> {
  const items = readJson<PartnerCustomer[]>(KEY_CUSTOMERS + phoneKey(phone), []);
  const seeded = DEMO_CUSTOMERS.filter(
    (c) => !items.some((x) => x.phone === c.phone),
  ).map((c, i) => ({ ...c, id: 9000 + i, source: 'demo' as CustomerSource }));
  const next = [...items, ...seeded];
  writeJson(KEY_CUSTOMERS + phoneKey(phone), next);
  await syncMyActivation(phone);
  return delay(next, 420);
}

/** پاک‌سازی همهٔ مشتریان نمونه */
export async function clearDemoCustomers(phone?: string): Promise<PartnerCustomer[]> {
  const items = readJson<PartnerCustomer[]>(KEY_CUSTOMERS + phoneKey(phone), []).filter(
    (c) => c.source !== 'demo',
  );
  writeJson(KEY_CUSTOMERS + phoneKey(phone), items);
  await syncMyActivation(phone);
  return delay(items, 320);
}

/** عضو جدید در شبکه — ثبت‌نام با لینک دعوت (خودکار) یا ذخیرهٔ پروفایل */
async function addCustomer(
  input: Omit<PartnerCustomer, 'id' | 'joinedAt' | 'active'>,
  phone?: string,
): Promise<void> {
  const items = readJson<PartnerCustomer[]>(KEY_CUSTOMERS + phoneKey(phone), []);
  if (input.phone && items.some((c) => c.phone === input.phone)) return;
  items.unshift({
    ...input,
    id: Date.now(),
    joinedAt: nowFa(),
    active: true,
  });
  writeJson(KEY_CUSTOMERS + phoneKey(phone), items);
  await syncMyActivation(phone);
}

/** ثبت مشتری پس از ثبت‌نام با لینک دعوت (?ref=کد) — از فرم ثبت‌نام صدا
 *  زده می‌شود؛ صاحب کد (همکار) با اسکن کلیدهای همین مرورگر پیدا می‌شود.
 *  در فاز اتصال این کار بک‌اند است (referredById → ذخیرهٔ خودکار). */
export async function recordReferralCustomer(
  refCode: string,
  newUser: { name: string; phone: string; cityName?: string | null },
): Promise<void> {
  const found = findProfileByCode(refCode);
  if (!found) return;
  const customersKey = KEY_CUSTOMERS + found.key.slice(KEY_PROFILE.length);
  const items = readJson<PartnerCustomer[]>(customersKey, []);
  if (items.some((c) => c.phone === newUser.phone)) return;
  items.unshift({
    id: Date.now(),
    name: newUser.name,
    businessName: null,
    phone: newUser.phone,
    cityName: newUser.cityName ?? null,
    joinedAt: nowFa(),
    source: 'referral',
    active: true,
  });
  writeJson(customersKey, items);
  // فعال‌سازی خودکار صاحب کد
  const count = items.length;
  const p = found.profile;
  if (p.status === 'building' && count >= PARTNER_ACTIVATION_THRESHOLD) {
    writeJson(found.key, { ...p, status: 'active', activatedAt: nowFa() });
  }
}

/** فعال‌سازی خودکار با رسیدن به آستانه — قلب سناریوی مالک:
 *  «وقتی تعداد شبکه خریدارانش به ۱۰ نفر رسید پروفایلش فعال می‌شود» */
async function syncMyActivation(phone?: string): Promise<void> {
  const p = readJson<PartnerProfile | null>(KEY_PROFILE + phoneKey(phone), null);
  if (!p) return;
  const count = readJson<PartnerCustomer[]>(KEY_CUSTOMERS + phoneKey(phone), []).length;
  if (p.status === 'building' && count >= PARTNER_ACTIVATION_THRESHOLD) {
    writeJson(KEY_PROFILE + phoneKey(phone), { ...p, status: 'active', activatedAt: nowFa() });
  } else if (p.status === 'active' && count < PARTNER_ACTIVATION_THRESHOLD) {
    // شبکه زیر آستانه رفت → برگرد به «در حال ساخت» (مثل حذف مشتری)
    writeJson(KEY_PROFILE + phoneKey(phone), { ...p, status: 'building', activatedAt: null });
  }
}

/** پیشنهادهای همکاری من — صندوق ورودی فروشنده‌ها؛ در فاز ماک، با اولین
 *  خواندن پس از فعال‌سازی، دو پیشنهاد نمونه بذر می‌شود تا جعبه خالی نباشد */
export async function getMyPartnerOffers(phone?: string): Promise<PartnerOffer[]> {
  const p = readJson<PartnerProfile | null>(KEY_PROFILE + phoneKey(phone), null);
  if (p && p.status !== 'building') await ensureDemoOffersSeeded(phone);
  return delay(readJson<PartnerOffer[]>(KEY_OFFERS + phoneKey(phone), []), 280);
}

/** پاسخ به پیشنهاد — پذیرش/رد؛ ادامهٔ گفتگو با چت/تماس */
export async function respondMyPartnerOffer(
  offerId: number,
  accept: boolean,
  phone?: string,
): Promise<PartnerOffer[]> {
  const items = readJson<PartnerOffer[]>(KEY_OFFERS + phoneKey(phone), []).map((o) =>
    o.id === offerId ? { ...o, status: accept ? ('accepted' as const) : ('declined' as const) } : o,
  );
  writeJson(KEY_OFFERS + phoneKey(phone), items);
  return delay(items, 320);
}

/** کاشتن پیشنهادهای نمونه — با فعال‌سازی پروفایل یک‌بار اجرا می‌شود */
async function ensureDemoOffersSeeded(phone?: string): Promise<void> {
  const key = KEY_OFFERS + phoneKey(phone);
  const items = readJson<PartnerOffer[]>(key, []);
  if (items.length > 0) return;
  const seeded = DEMO_OFFERS.map((o, i) => ({ ...o, id: 9100 + i }));
  writeJson(key, seeded);
}

// ─── API سمت خریدار (ذخیرهٔ پروفایل = عضویت در شبکه) ────────────────────

/** آیا من این همکار را ذخیره کرده‌ام (عضو شبکه‌اش هستم)? */
export async function isPartnerSaved(code: string): Promise<boolean> {
  const saved = readJson<string[]>(KEY_SAVED, []);
  return delay(saved.includes(code), 120);
}

/** ذخیره/حذف ذخیرهٔ پروفایل همکار — toggle؛ همان دکمهٔ «ذخیره کاتالوگ»،
 *  این‌جا یعنی عضویت در شبکهٔ مشتریان او (یا خروج از آن) */
export async function togglePartnerSave(code: string): Promise<boolean> {
  const saved = readJson<string[]>(KEY_SAVED, []);
  const next = saved.includes(code) ? saved.filter((c) => c !== code) : [...saved, code];
  writeJson(KEY_SAVED, next);
  return delay(!saved.includes(code), 260);
}

// ─── API سمت فروشنده (ارسال پیشنهاد) ────────────────────────────────────

/** ارسال پیشنهاد همکاری به یک همکار فروش — فرم صفحهٔ پروفایل عمومی */
export async function sendPartnerOffer(input: {
  partnerCode: string;
  seller: { userName: string; name: string; avatarUrl: string | null; cityName: string | null };
  categoryName: string;
  message: string;
  commissionNote?: string | null;
}): Promise<{ ok: true }> {
  // فاز ماک: اگر همکارِ مقصد روی همین مرورگر پروفایل دارد، پیشنهاد در
  // صندوق او می‌نشیند؛ وگرنه فقط نتیجهٔ موک برمی‌گردد (فاز اتصال: بک‌اند).
  const found = findProfileByCode(input.partnerCode);
  if (found) {
    const key = KEY_OFFERS + found.key.slice(KEY_PROFILE.length);
    const items = readJson<PartnerOffer[]>(key, []);
    items.unshift({
      id: Date.now(),
      sellerUserName: input.seller.userName,
      sellerName: input.seller.name,
      sellerAvatarUrl: input.seller.avatarUrl,
      sellerCityName: input.seller.cityName,
      categoryName: input.categoryName,
      message: input.message.trim(),
      commissionNote: input.commissionNote?.trim() || null,
      status: 'new',
      createdAt: nowFa(),
    });
    writeJson(key, items);
  }
  return delay({ ok: true } as const, 480);
}

// ─── API عمومی (لیست و پروفایل) ─────────────────────────────────────────

/** کارت عمومی همکار جاری — برای ادغام در لیست عمومی پس از فعال‌سازی */
async function myPublicProfile(phone?: string): Promise<PartnerPublicProfile | null> {
  const p = readJson<PartnerProfile | null>(KEY_PROFILE + phoneKey(phone), null);
  if (!p) return null;
  const customers = readJson<PartnerCustomer[]>(KEY_CUSTOMERS + phoneKey(phone), []);
  const breakdownMap = new Map<string, number>();
  for (const c of customers) {
    const label = c.businessName?.trim() || 'بدون نام کسب‌وکار';
    breakdownMap.set(label, (breakdownMap.get(label) ?? 0) + 1);
  }
  const breakdown = Array.from(breakdownMap, ([label, count]) => ({ label, count })).sort(
    (a, b) => b.count - a.count,
  );
  return {
    code: p.code,
    userName: p.userName || undefined,
    name: p.name,
    avatarUrl: p.avatarUrl,
    provinceName: p.provinceName,
    cityName: p.cityName,
    categoryName: p.categoryName,
    categoryKey: p.categoryKey,
    categoryIcon: p.categoryIcon,
    businessName: p.businessName,
    networkCount: customers.length,
    activeMembers: customers.filter((c) => c.active).length,
    successCount: 0,
    ratingAvg: null,
    ratingCount: 0,
    experienceYears: p.experienceYears,
    isVerifiedIdentity: false,
    isCurrentUser: true,
    about: p.about,
    capabilities: p.capabilities,
    createdAt: p.createdAt,
    status: p.status,
    networkBreakdown: breakdown,
  };
}

/** لیست عمومی همکاران فعال — جستجو + فیلتر استان/صنف + مرتب‌سازی */
export async function listPublicPartners(q?: {
  search?: string;
  provinceName?: string;
  categoryName?: string;
  sort?: 'network' | 'rating' | 'newest';
  viewerPhone?: string;
}): Promise<PartnerPublicCard[]> {
  const admin = readAdmin();
  const mine = await myPublicProfile(q?.viewerPhone);
  const all: PartnerPublicCard[] = [
    ...DEMO_PARTNERS.map((p) => ({
      code: p.code,
      name: p.name,
      avatarUrl: p.avatarUrl,
      provinceName: p.provinceName,
      cityName: p.cityName,
      categoryName: p.categoryName,
      businessName: p.businessName,
      networkCount: p.networkCount,
      activeMembers: p.activeMembers,
      successCount: p.successCount,
      ratingAvg: p.ratingAvg,
      ratingCount: p.ratingCount,
      experienceYears: p.experienceYears,
      isVerifiedIdentity: p.isVerifiedIdentity,
    })),
    ...(mine && mine.status === 'active'
      ? [
          {
            code: mine.code,
            name: mine.name,
            avatarUrl: mine.avatarUrl,
            provinceName: mine.provinceName,
            cityName: mine.cityName,
            categoryName: mine.categoryName,
            businessName: mine.businessName,
            networkCount: mine.networkCount,
            activeMembers: mine.activeMembers,
            successCount: mine.successCount,
            ratingAvg: mine.ratingAvg,
            ratingCount: mine.ratingCount,
            experienceYears: mine.experienceYears,
            isVerifiedIdentity: mine.isVerifiedIdentity,
            isCurrentUser: true,
          },
        ]
      : []),
  ]
    .filter((p) => (admin.status?.[p.code] ?? 'active') === 'active')
    .filter((p) => (q?.provinceName ? p.provinceName === q.provinceName : true))
    .filter((p) => (q?.categoryName ? p.categoryName === q.categoryName : true));

  const s = q?.search?.trim();
  const filtered = s
    ? all.filter((p) =>
        [p.name, p.businessName, p.cityName, p.provinceName, p.categoryName].some((f) =>
          f.includes(s),
        ),
      )
    : all;

  const sorted = [...filtered].sort((a, b) => {
    if (q?.sort === 'rating') return (b.ratingAvg ?? 0) - (a.ratingAvg ?? 0);
    if (q?.sort === 'newest') return 0;
    return b.networkCount - a.networkCount; // پیش‌فرض: بزرگ‌ترین شبکه
  });
  return delay(sorted, 320);
}

/** پروفایل عمومی کامل یک همکار — صفحهٔ /sales-partners/[code] */
export async function getPublicPartner(code: string, viewerPhone?: string): Promise<PartnerPublicProfile | null> {
  const admin = readAdmin();
  const demo = DEMO_PARTNERS.find((p) => p.code === code);
  if (demo) {
    const status = admin.status?.[code] ?? demo.status;
    return delay({ ...demo, status }, 260);
  }
  const mine = await myPublicProfile(viewerPhone);
  if (mine && mine.code === code) {
    const myProfile = readJson<PartnerProfile | null>(KEY_PROFILE + phoneKey(viewerPhone), null);
    return delay({ ...mine, userName: myProfile?.userName || undefined }, 240);
  }
  return delay(null, 200);
}

// ─── API ادمین ───────────────────────────────────────────────────────────

/** لیست همهٔ همکاران برای ادمین — با مشتریان و وضعیت */
export async function adminListPartners(viewerPhone?: string): Promise<AdminPartnerRow[]> {
  const admin = readAdmin();
  const mine = await myPublicProfile(viewerPhone);
  const rows: AdminPartnerRow[] = DEMO_PARTNERS.map((p) => ({
    code: p.code,
    name: p.name,
    avatarUrl: p.avatarUrl,
    provinceName: p.provinceName,
    cityName: p.cityName,
    categoryName: p.categoryName,
    businessName: p.businessName,
    networkCount: p.networkCount,
    activeMembers: p.activeMembers,
    successCount: p.successCount,
    ratingAvg: p.ratingAvg,
    ratingCount: p.ratingCount,
    experienceYears: p.experienceYears,
    isVerifiedIdentity: p.isVerifiedIdentity,
    phone: `0912${String(Math.abs(hashCode(p.code)) % 9000000 + 1000000)}`,
    status: admin.status?.[p.code] ?? p.status,
    extraCityIds: admin.grants?.[p.code]?.extraCityIds ?? [],
    extraCategoryIds: admin.grants?.[p.code]?.extraCategoryIds ?? [],
    customers: demoCustomersOf(p),
  }));
  if (mine) {
    const myProfile = readJson<PartnerProfile | null>(KEY_PROFILE + phoneKey(viewerPhone), null);
    rows.unshift({
      code: mine.code,
      name: `${mine.name} (شما)`,
      avatarUrl: mine.avatarUrl,
      provinceName: mine.provinceName,
      cityName: mine.cityName,
      categoryName: mine.categoryName,
      businessName: mine.businessName,
      networkCount: mine.networkCount,
      activeMembers: mine.activeMembers,
      successCount: mine.successCount,
      ratingAvg: mine.ratingAvg,
      ratingCount: mine.ratingCount,
      experienceYears: mine.experienceYears,
      isVerifiedIdentity: true,
      phone: myProfile?.phone ?? '—',
      status: mine.status,
      extraCityIds: myProfile?.extraCityIds ?? [],
      extraCategoryIds: myProfile?.extraCategoryIds ?? [],
      customers: readJson<PartnerCustomer[]>(KEY_CUSTOMERS + phoneKey(viewerPhone), []),
    });
  }
  return delay(rows, 340);
}

function hashCode(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i);
  return h | 0;
}

function demoCustomersOf(p: PartnerPublicProfile): PartnerCustomer[] {
  return p.networkBreakdown.map((b, i) => ({
    id: 9500 + i,
    name: `مشتری ${i + 1} — ${b.label}`,
    businessName: b.label,
    phone: null,
    cityName: p.cityName,
    joinedAt: p.createdAt,
    source: 'save',
    active: i < Math.round((p.activeMembers / p.networkCount) * p.networkBreakdown.length),
  }));
}

/** تغییر وضعیت توسط ادمین — تعلیق/فعال‌سازی */
export async function adminSetPartnerStatus(code: string, status: PartnerStatus): Promise<{ ok: true }> {
  const admin = readAdmin();
  admin.status = { ...(admin.status ?? {}), [code]: status };
  writeJson(KEY_ADMIN, admin);
  return delay({ ok: true } as const, 300);
}

/** اعطای صنف/شهر بیشتر — پاداش رشد (خواستهٔ مالک: «در صورت موفقیت اجازهٔ
 *  فعالیت در شهرها و اصناف بیشتر داده خواهد شد») */
export async function adminGrantPartner(
  code: string,
  grant: { extraCityIds?: number[]; extraCategoryIds?: number[] },
): Promise<{ ok: true }> {
  const admin = readAdmin();
  const prev = admin.grants?.[code] ?? { extraCityIds: [], extraCategoryIds: [] };
  admin.grants = {
    ...(admin.grants ?? {}),
    [code]: {
      extraCityIds: Array.from(new Set([...(prev.extraCityIds ?? []), ...(grant.extraCityIds ?? [])])),
      extraCategoryIds: Array.from(new Set([...(prev.extraCategoryIds ?? []), ...(grant.extraCategoryIds ?? [])])),
    },
  };
  writeJson(KEY_ADMIN, admin);
  return delay({ ok: true } as const, 320);
}
