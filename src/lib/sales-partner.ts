/**
 * ماژول همکار فروش (همکاری در فروش) — v2 متصل به بک‌اند واقعی (۱-۱)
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
 * شهرها و اصناف بیشتری اعطا می‌کند. آستانهٔ فعال‌سازی/درج در لیست عمومی
 * از ۰۲-۰۱ در پنل ادمین است (SiteSetting.salesPartner.minToList؛ پیش‌فرض ۰
 * یعنی هر ثبت‌نام‌شده‌ای بلافاصله در لیست می‌آید) و با فیلد minToList به
 * فرانت می‌رسد — دیگر هیچ عدد آستانه‌ای در کد فرانت نیست.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * فاز اتصال (۱-۱): همهٔ توابع به اندپوینت‌های REST ماژول sales-partners
 * بک‌اند (megan-back) رفتند — امضای توابع و تایپ‌ها دست‌نخورده مانده‌اند
 * تا هوک‌ها و صفحات بدون تغییر کار کنند. تنها تغییر تایپی: idهای عددی
 * ماک → string (ObjectId بک‌اند). توابع ادمین از adminFetch می‌گذرند
 * (توکن ادمین جدا). userName پروفایل‌های دیگر عمداً از بک‌اند نمی‌آید
 * (حریم خصوصی) — فقط در پروفایل خودِ کاربر هست.
 */

import { apiFetch } from '@/lib/api/client';
import { adminFetch } from '@/lib/admin/api';

// ─── تایپ‌ها ─────────────────────────────────────────────────────────────

/** وضعیت همکار — building: در حال ساخت شبکه (زیر آستانه)؛ active: در لیست
 *  عمومی؛ paused: خودِ همکار موقتاً برگه را خموش کرده؛ suspended: تعلیق ادمین */
export type PartnerStatus = 'building' | 'active' | 'paused' | 'suspended';

/** تنظیمات نمایش همکاران از ادمین — پاسخ adminGetPartners */
export interface PartnerAdminSettings {
  /** حداقل مشتری برای درج در لیست عمومی — ۰ = همه (پیش‌فرض ۰۲-۰۱) */
  minToList: number;
}

/** منبع عضویت مشتری در شبکه ('demo' فقط خاطرهٔ فاز ماک است — بک‌اند ندارد) */
export type CustomerSource = 'referral' | 'save';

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
  categoryKey: string; // کلید ریشهٔ تاکسونومی v2 — لینک به بازار همان صنف
  categoryName: string;
  categoryIcon?: string;
  businessName: string; // «نام کسب‌وکار» — برند شخصی همکار
  about: string; // دربارهٔ من و شبکه‌ام
  experienceYears: number;
  capabilities: string[]; // تخصص‌ها/روش‌های فروش
  status: PartnerStatus;
  /** حداقل مشتری برای فعال‌سازی/درج در لیست — از تنظیمات ادمین (۰۲-۰۱) */
  minToList: number;
  createdAt: string; // شروع همکاری
  activatedAt: string | null;
  extraCityIds: number[]; // شهرهای اضافهٔ اعطاشده از ادمین
  extraCategoryKeys: string[]; // اصناف اضافهٔ اعطاشده از ادمین
  isCurrentUser?: boolean;
}

/** مشتریِ شبکهٔ همکار — کاربری که پروفایل همکار را ذخیره کرده */
export interface PartnerCustomer {
  id: string; // userId — ObjectId بک‌اند
  name: string;
  businessName: string | null; // «اگر کسب‌وکار دارید نامش را وارد کنید»
  phone: string | null; // همیشه null — حریم خصوصی؛ تماس از مسیر چت آیمچ
  cityName: string | null;
  joinedAt: string;
  source: CustomerSource;
  active: boolean; // فعال در ۳۰ روز اخیر (استعلام زده)
}

/** پیشنهاد همکاری — فروشنده ← همکار (ساختاریافته؛ پاسخ و ادامه با چت/تماس) */
export interface PartnerOffer {
  id: string; // ObjectId بک‌اند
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
  userName?: string; // فقط روی پروفایل خودِ کاربر (تماس/چت فعال)
  categoryKey: string;
  categoryIcon?: string; // نام آیکون lucide ریشهٔ تاکسونومی v2
  about: string;
  capabilities: string[];
  createdAt: string;
  status: PartnerStatus;
  /** حداقل مشتری برای درج در لیست — از تنظیمات ادمین (۰۲-۰۱) */
  minToList: number;
  /** تفکیک شبکه بر اساس نوع کسب‌وکار مشتریان */
  networkBreakdown: { label: string; count: number }[];
}

/** ردیف ادمین — مدیریت همکاران */
export interface AdminPartnerRow extends PartnerPublicCard {
  userName: string;
  phone: string;
  status: PartnerStatus;
  extraCityIds: number[];
  extraCategoryKeys: string[];
  customers: PartnerCustomer[];
}

// ─── ثابت‌ها و ابزار ─────────────────────────────────────────────────────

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
};

export const PARTNER_STATUS_FA: Record<PartnerStatus, string> = {
  building: 'در حال ساخت شبکه',
  active: 'فعال',
  paused: 'موقتاً غیرفعال',
  suspended: 'معلق (ادمین)',
};

// ─── API سمت همکار (پنل همکاری) ─────────────────────────────────────────

/**
 * پروفایل همکاریِ کاربر جاری — null = هنوز ثبت‌نام نکرده (آنبوردینگ).
 * پارامتر phone فقط برای یکسان‌ماندن امضای فاز ماک است؛ بک‌اند کاربر را
 * از توکن می‌شناسد.
 */
export async function getMyPartnerProfile(phone?: string): Promise<PartnerProfile | null> {
  const data = await apiFetch<{ profile: PartnerProfile | null }>(
    '/sales-partners/getMineV2',
    {},
    { auth: 'optional' },
  );
  return data?.profile ?? null;
}

/** ثبت‌نام همکاری — یک شهر + یک صنف (قاعدهٔ شروع متمرکز) */
export async function createPartnerProfile(
  input: {
    user: { userName: string; name: string; avatarUrl: string | null; phone: string };
    provinceId: number;
    provinceName: string;
    cityId: number;
    cityName: string;
    category: { id: number; categoryName: string; key: string; icon?: string };
    businessName: string;
    about: string;
    experienceYears: number;
    capabilities: string[];
  },
  _phone?: string,
): Promise<PartnerProfile> {
  const data = await apiFetch<{ profile: PartnerProfile }>('/sales-partners/createV2', {
    provinceId: input.provinceId,
    cityId: input.cityId,
    categoryKey: input.category.key,
    businessName: input.businessName,
    about: input.about,
    experienceYears: input.experienceYears,
    capabilities: input.capabilities,
  });
  return data.profile;
}

/** ویرایش بخش‌های آزاد پروفایل (شهر/صنف با ادمین) */
export async function updateMyPartnerProfile(
  patch: Pick<PartnerProfile, 'about' | 'experienceYears' | 'capabilities' | 'businessName'>,
  _phone?: string,
): Promise<PartnerProfile> {
  const data = await apiFetch<{ profile: PartnerProfile }>('/sales-partners/updateV2', patch);
  return data.profile;
}

/** توقف/ادامهٔ موقت نمایش در لیست — خودِ همکار */
export async function setMyPartnerStatus(
  status: 'active' | 'paused',
  _phone?: string,
): Promise<PartnerProfile> {
  const data = await apiFetch<{ profile: PartnerProfile }>('/sales-partners/setMyStatusV2', {
    status,
  });
  return data.profile;
}

/** مشتریانِ من — شبکهٔ مشتریان */
export async function getMyPartnerCustomers(_phone?: string): Promise<PartnerCustomer[]> {
  const data = await apiFetch<{ items: PartnerCustomer[] }>('/sales-partners/getMyCustomersV2', {});
  return data?.items ?? [];
}

/** حذف مشتری از شبکه — یا توسط خودِ مشتری (حذف ذخیره) یا توسط همکار */
export async function removeMyPartnerCustomer(
  customerId: string,
  _phone?: string,
): Promise<PartnerCustomer[]> {
  const data = await apiFetch<{ items: PartnerCustomer[] }>(
    '/sales-partners/removeMyCustomerV2',
    { customerId },
  );
  return data?.items ?? [];
}

/** ثبت مشتری پس از ثبت‌نام با لینک دعوت (?ref=کد) — از فرم ثبت‌نام صدا
 *  زده می‌شود؛ بک‌اند ذخیرهٔ خودکار پروفایل همکار را می‌سازد (idempotent). */
export async function recordReferralCustomer(
  refCode: string,
  _newUser: { name: string; phone: string; cityName?: string | null },
): Promise<void> {
  await apiFetch('/sales-partners/claimReferral', { code: refCode.trim() }).catch(() => undefined);
}

/** پیشنهادهای همکاری من — صندوق ورودی فروشنده‌ها */
export async function getMyPartnerOffers(_phone?: string): Promise<PartnerOffer[]> {
  const data = await apiFetch<{ items: PartnerOffer[] }>('/sales-partners/getMyOffersV2', {});
  return data?.items ?? [];
}

/** پاسخ به پیشنهاد — پذیرش/رد؛ ادامهٔ گفتگو با چت/تماس */
export async function respondMyPartnerOffer(
  offerId: string,
  accept: boolean,
  _phone?: string,
): Promise<PartnerOffer[]> {
  // پاسخ → بعد لیست تازه
  await apiFetch('/sales-partners/respondProposal', {
    id: offerId,
    action: accept ? 'accept' : 'reject',
  });
  return getMyPartnerOffers();
}

// ─── API سمت خریدار (ذخیرهٔ پروفایل = عضویت در شبکه) ────────────────────

/** آیا من این همکار را ذخیره کرده‌ام (عضو شبکه‌اش هستم)? */
export async function isPartnerSaved(code: string): Promise<boolean> {
  const data = await apiFetch<{ saved: boolean }>(
    '/sales-partners/isSavedPartner',
    { code },
    { auth: 'optional' },
  ).catch(() => ({ saved: false }));
  return data?.saved === true;
}

/** ذخیره/حذف ذخیرهٔ پروفایل همکار — toggle؛ همان دکمهٔ «ذخیره کاتالوگ»،
 *  این‌جا یعنی عضویت در شبکهٔ مشتریان او (یا خروج از آن) */
export async function togglePartnerSave(code: string): Promise<boolean> {
  const data = await apiFetch<{ saved: boolean }>('/sales-partners/savePartner', { code });
  return data?.saved === true;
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
  await apiFetch('/sales-partners/sendOfferV2', {
    partnerCode: input.partnerCode,
    categoryName: input.categoryName,
    message: input.message,
    commissionNote: input.commissionNote ?? null,
  });
  return { ok: true } as const;
}

// ─── API عمومی (لیست و پروفایل) ─────────────────────────────────────────

/** لیست عمومی همکاران فعال — جستجو + فیلتر استان/صنف + مرتب‌سازی.
 *  viewerPhone فقط برای یکسان‌ماندن امضای ماک است؛ «کارت خودم» را بک‌اند
 *  با توکن (اختیاری) نشانه‌گذاری می‌کند. */
export async function listPublicPartners(q?: {
  search?: string;
  provinceName?: string;
  categoryName?: string;
  sort?: 'network' | 'rating' | 'newest';
  viewerPhone?: string;
}): Promise<PartnerPublicCard[]> {
  const data = await apiFetch<{ items: PartnerPublicCard[] }>(
    '/sales-partners/getListV2',
    {
      q: q?.search ?? '',
      provinceName: q?.provinceName ?? '',
      categoryName: q?.categoryName ?? '',
      sort: q?.sort ?? 'network',
    },
    { auth: 'optional' },
  );
  return data?.items ?? [];
}

/** پروفایل عمومی کامل یک همکار — صفحهٔ /sales-partners/[code].
 *  اگر صفحه برای خودِ همکار باز شده (viewerPhone آمده)، userName را از
 *  پروفایل خودش اضافه می‌کنیم — بک‌اند userName را عمومی نمی‌دهد (حریم خصوصی). */
export async function getPublicPartner(
  code: string,
  viewerPhone?: string,
): Promise<PartnerPublicProfile | null> {
  const profile = await apiFetch<PartnerPublicProfile | null>(
    '/sales-partners/getPublicV2',
    { code },
    { auth: 'optional' },
  );
  if (!profile) return null;
  if (viewerPhone && profile.isCurrentUser) {
    const mine = await getMyPartnerProfile(viewerPhone).catch(() => null);
    if (mine && mine.code === code) profile.userName = mine.userName;
  }
  return profile;
}

// ─── API ادمین (توکن ادمین — جدا از نشست کاربر) ──────────────────────────

/** لیست همهٔ همکاران برای ادمین — با مشتریان، وضعیت و تنظیمات نمایش */
export async function adminListPartners(
  _viewerPhone?: string,
): Promise<{ items: AdminPartnerRow[]; settings: PartnerAdminSettings }> {
  const data = await adminFetch<{ items: AdminPartnerRow[]; settings: PartnerAdminSettings }>(
    '/sales-partners/adminGetPartners',
    {},
  );
  return { items: data?.items ?? [], settings: data?.settings ?? { minToList: 0 } };
}

/** تغییر وضعیت توسط ادمین — تعلیق/فعال‌سازی */
export async function adminSetPartnerStatus(
  code: string,
  status: PartnerStatus,
): Promise<{ ok: true }> {
  await adminFetch('/sales-partners/adminSetPartnerStatus', { code, status });
  return { ok: true } as const;
}

/** اعطای صنف/شهر بیشتر — پاداش رشد (خواستهٔ مالک: «در صورت موفقیت اجازهٔ
 *  فعالیت در شهرها و اصناف بیشتر داده خواهد شد») */
export async function adminGrantPartner(
  code: string,
  grant: { extraCityIds?: number[]; extraCategoryKeys?: string[] },
): Promise<{ ok: true }> {
  await adminFetch('/sales-partners/adminGrant', {
    code,
    extraCategoryKeys: grant.extraCategoryKeys ?? [],
    extraCityIds: grant.extraCityIds ?? [],
  });
  return { ok: true } as const;
}

/** تنظیمات نمایش همکاران (۰۲-۰۱) — حداقل مشتری برای درج در لیست عمومی؛
 *  ۰ = همهٔ ثبت‌نام‌شده‌ها حتی بدون شبکه. بک‌اند کش لیست را بیات می‌کند. */
export async function adminSetPartnerSettings(settings: {
  minToList: number;
}): Promise<{ ok: true; settings: PartnerAdminSettings }> {
  const data = await adminFetch<{ ok: true; settings: PartnerAdminSettings }>(
    '/sales-partners/adminSetPartnerSettings',
    { minToList: settings.minToList },
  );
  return data;
}
