/**
 * ── دانش واحدها — «جدول واحدها» آیمچ (۳۰-۱۲ بازنگری، خواستهٔ مالک) ───────────
 *
 * واحدهای سایت آزادند (هر دسته رشتهٔ unit خودش را دارد: کیلوگرم، کارتن، عدد،
 * شاخه، …)؛ این ماژول همان «جدول نسبتها» است که مالک خواست: نسبت‌های ثابت
 * استاندارد (۱۰۰۰ گرم در کیلوگرم) این‌جا زندگی می‌کنند تا کاربر آن‌ها را
 * تایپ نکند و فرم خودش هوشمند محاسبه کند:
 *
 *  ۱) واحد مصرف == واحد عمده → کادر «تعداد در بسته» حذف و نسبت ۱ («تعداد
 *     کیلوگرم در کیلوگرم» دیگر هرگز دیده نمی‌شود).
 *  ۲) هر دو واحد استانداردِ هم‌بعد (کیلوگرم/گرم، لیتر/سی‌سی، …) → نسبت از
 *     همین جدول می‌آید؛ کاربر واردش نمی‌کند.
 *  ۳) واحدهای بسته‌بندی (کارتن/جعبه/بسته/…) و هر واحد ناشناخته → جنس
 *     «تعداد در بسته» دارد که فقط خودِ فروشنده می‌داند؛ جعبه‌ی ورودی می‌ماند
 *     و پیش‌فرضِ واحد مصرف «عدد» است (پفک، ماکارونی، کنسرو…).
 *
 * فرمول: amount = تعدادِ واحدِ مصرف در هر واحدِ عمده.
 */

/** نرمال‌سازی رشتهٔ واحد — حذف فاصله‌های اضافه + یکسان‌سازی ی/ک عربی.
 *  نیم‌فاصله دست نمی‌خورد (جزو املای درست است: «سی‌سی»)؛ جفت‌های
 *  نیم‌فاصله/فاصله در نام‌های مستعار پوشش داده شده‌اند */
export function normalizeUnit(u?: string | null): string {
  return (u ?? '')
    .replace(/[\u064A\u0643]/g, (c) => (c === '\u064A' ? 'ی' : 'ک'))
    .replace(/\s+/g, ' ')
    .trim();
}

/** نام‌های متناوب رایج → شکل استاندارد (کلیدهای جدول) */
const UNIT_ALIASES: Record<string, string> = {
  کیلو: 'کیلوگرم',
  'کیلو گرم': 'کیلوگرم',
  سیسی: 'سی‌سی',
  'سی سی': 'سی‌سی',
  'میلی لیتر': 'میلی‌لیتر',
  میلیلیتر: 'میلی‌لیتر',
  'میلی گرم': 'میلی‌گرم',
  میلیگرم: 'میلی‌گرم',
  سانتی: 'سانتی‌متر',
  'سانتی متر': 'سانتی‌متر',
  سانتیمتر: 'سانتی‌متر',
  'میلی متر': 'میلی‌متر',
  میلیمتر: 'میلی‌متر',
};

/** تبدیل نام کاربری به شکل استاندارد جدول */
export function canonicalUnit(u?: string | null): string {
  const n = normalizeUnit(u);
  return UNIT_ALIASES[n] ?? n;
}

/**
 * نسبت‌های ثابت استاندارد — کلید = واحد بزرگ‌تر (عمده)، مقدار = تعداد واحد
 * کوچک‌تر در هر واحد بزرگ‌تر. فقط جفت‌های عدد صحیح؛ جهتِ برعکس (گرم →
 * کیلوگرم یعنی ۰٫۰۰۱ در بسته) معنا ندارد و پشتیبانی نمی‌شود.
 */
export const STANDARD_RATIOS: Record<string, Record<string, number>> = {
  تن: { کیلوگرم: 1000, گرم: 1_000_000 },
  کیلوگرم: { گرم: 1000, 'میلی‌گرم': 1_000_000 },
  گرم: { 'میلی‌گرم': 1000 },
  لیتر: { 'سی‌سی': 1000, 'میلی‌لیتر': 1000 },
  متر: { 'سانتی‌متر': 100, 'میلی‌متر': 1000 },
  کیلومتر: { متر: 1000 },
  'سانتی‌متر': { 'میلی‌متر': 10 },
};

/** آیا واحدی استاندارد/فله است؟ (در جدول نسبتها — بزرگ یا کوچک) */
export function isStandardUnit(u?: string | null): boolean {
  const c = canonicalUnit(u);
  if (STANDARD_RATIOS[c]) return true;
  return Object.values(STANDARD_RATIOS).some((m) => c in m);
}

/** آیا واحدِ شمارشی است؟ */
export function isCountUnit(u?: string | null): boolean {
  return canonicalUnit(u) === 'عدد';
}

/**
 * نسبت استاندارد بین دو واحد — تعدادِ consumer در هر wholesale؛
 * null = نسبت ثابت شناخته‌شده‌ای ندارند (باید کاربر بزند یا واحد یکسان است).
 */
export function standardRatio(wholesale: string, consumer: string): number | null {
  const w = canonicalUnit(wholesale);
  const c = canonicalUnit(consumer);
  if (!w || !c || w === c) return null;
  const table = STANDARD_RATIOS[w];
  const hit = table?.[c];
  return typeof hit === 'number' ? hit : null;
}

/** جنس واحد — پیش‌فرضِ «ناشناخته» بسته‌بندی است: بدون نسبت معلوم، تعداد را کاربر می‌داند */
export type UnitKind = 'standard' | 'count' | 'packaging';

export function unitKindOf(u?: string | null): UnitKind {
  if (isCountUnit(u)) return 'count';
  if (isStandardUnit(u)) return 'standard';
  return 'packaging';
}

/**
 * گزینه‌های چیپ «واحد مصرف‌کننده» برای یک واحد عمده:
 *  • استاندارد → همان واحد + واحدهای کوچک‌تر هم‌بعد (نسبت خودکار از جدول؛
 *    واحدهای خیلی ریز مثل میلی‌گرم/میلی‌متر از چیپ حذف می‌شوند — مصرف
 *    خرده‌فروشی با آن‌ها معنا ندارد، فقط جدول می‌شناسدشان)
 *  • عدد → فقط همان (نسبت ۱؛ کادری نیست)
 *  • بسته‌بندی/ناشناخته → عدد (پیش‌فرض) + واحدهای وزن/حجم رایج (محتوای کارتن
 *    می‌تواند وزنی هم باشد: کیسهٔ ۵۰ کیلوگرمی)
 * مقدار '' = «همان واحد عمده».
 */
export function consumerUnitChoices(wholesale: string): string[] {
  const w = canonicalUnit(wholesale);
  const kind = unitKindOf(w);
  if (kind === 'standard') {
    const smaller = Object.keys(STANDARD_RATIOS[w] ?? {}).filter((u) => !/^میلی/.test(u));
    return ['', ...smaller];
  }
  if (kind === 'count') return [''];
  // بسته‌بندی — عدد پیش‌فرض؛ وزن/حجم هم بجا است
  const extras = ['عدد', 'کیلوگرم', 'گرم', 'لیتر'].filter((u) => u !== w);
  return Array.from(new Set(extras));
}

/**
 * پیش‌فرض هوشمند واحد مصرف برای یک واحد عمده:
 *  • استاندارد/عدد → '' (همان واحد عمده؛ نسبت ۱)
 *  • بسته‌بندی/ناشناخته → 'عدد' (قاعدهٔ مالک: کالای برند/بسته‌بندی مصرفی‌اش عدد است)
 */
export function smartConsumerUnit(wholesale: string): string {
  const kind = unitKindOf(wholesale);
  return kind === 'packaging' ? 'عدد' : '';
}

export type ConsumerAmountMode = 'same' | 'auto' | 'manual';

export interface ConsumerAmount {
  /** واحد مصرف مؤثر (نام کاربرپسند — همان چیزی که فرم نشان می‌دهد) */
  unit: string;
  /** تعداد واحد مصرف در هر واحد عمده — همیشه ≥ ۱ */
  amount: number;
  /** same = واحد یکسان (کادر حذف) | auto = نسبت استاندارد جدول (فقط نمایش)
   *  | manual = کاربر وارد می‌کند (بسته‌بندی) */
  mode: ConsumerAmountMode;
}

/**
 * حل نهایی نسبت — تنها منبع حقیقت برای فرم، پیش‌نمایش زنده و submit.
 *  • واحد یکسان → ۱ (هر ورودی کاربر نادیده؛ رفع «تعداد کیلوگرم در کیلوگرم»)
 *  • جفت استاندارد → نسبت جدول (ورودی کاربر نادیده)
 *  • بقیه → ورودی کاربر (حداقل ۱)
 */
export function resolveConsumerAmount(
  wholesaleUnit: string,
  consumerUnitRaw: string,
  enteredAmount: number | string,
): ConsumerAmount {
  const unit = (consumerUnitRaw ?? '').trim() || wholesaleUnit.trim() || 'واحد';
  const same = canonicalUnit(unit) === canonicalUnit(wholesaleUnit);
  if (same) return { unit, amount: 1, mode: 'same' };
  const auto = standardRatio(wholesaleUnit, unit);
  if (auto) return { unit, amount: auto, mode: 'auto' };
  const entered =
    typeof enteredAmount === 'number'
      ? enteredAmount
      : Number(String(enteredAmount).replace(/[^\d.]/g, '')) || 0;
  return { unit, amount: Math.max(1, Math.round(entered || 1)), mode: 'manual' };
}
