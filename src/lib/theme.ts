/**
 * سیستم ظاهر آیمچ — تم روشن/تیره + (روزی) رنگ برند قابل انتخاب.
 *
 * ─── وضعیت فعلی (خواستهٔ مالک ۱۷-۱۲ دور ۱) ─────────────────────
 * انتخاب رنگ برند توسط کاربر **موقتیاً از کار افتاده** — «این امکان رو از
 * کاربر بگیریم چون رنگ برندمون رو خراب می‌کنه؛ کدهاشو پاک نکن فقط کامنت
 * کن». بنابراین:
 *   • رنگ سایت برای همه، همیشه رنگ پیش‌فرض برند است — حتی اگر کاربر
 *     قبلاً رنگی را انتخاب/ذخیره کرده باشد (readTheme و اسکریپت بوت
 *     رنگ ذخیره‌شده را نادیده می‌گیرند؛ کد قبلی به‌صورت کامنت حفظ شده).
 *   • حالت نمایش (روشن / تیره / روشن تک‌رنگ) مثل قبل به‌دست کاربر است.
 *   • برای فعال‌سازی دوبارهٔ انتخابگر: در appearance-card.tsx پرچم
 *     ACCENT_PICKER_ENABLED را true کنید و در این فایل «accent: DEFAULT_ACCENT»
 *     اجباری و «t.a=DEF» اسکریپت بوت را برمی‌گردانید (کد کامنت‌شده راهنما).
 *
 * ─── برندبوک v7 (۱۷-۱۲) ───────────────────────────────────────
 * رنگ پیش‌فرض برند = **آبی آیمچ (#2563EB)** — انتخاب مالک: «سبز هم خوشم
 * نمیاد؛ بهتره برای برند از رنگ آبی خوش‌رنگ استفاده کنیم؛ رنگ لوگو رو هم
 * آبی کن». پیش از این سبز شاداب (۱۶-۱۲) و خیلی قبل‌تر نقره‌ای بود.
 *
 * معماری:
 * - همه رنگ‌های برند از توکن‌های CSS می‌آیند (--primary و خانواده‌اش)؛
 *   اسکریپت بوت (THEME_BOOT_SCRIPT) همان‌جا در <head> اجرا می‌شود و قبل از
 *   اولین رنگ‌آمیزی، کلاس .dark و/یا توکن‌های رنگ انتخابی را روی <html> می‌گذارد
 *   → بدون هیچ فلشِ سفید (FOUC).
 * - یک پیاده‌سازی واحد: محاسبه پالت (روشن/تیره) فقط داخل خودِ اسکریپت بوت
 *   است و به‌صورت window.__aimchTheme در دسترس ری‌اکت قرار می‌گیرد؛
 *   این ماژول فقط پوشش TypeScript/UI روی همان توابع است.
 * - ذخیره: localStorage «aimch:theme» = {"m":"light|dark|mono","a":"نام رنگ|#hex","v":2}
 */

export type ThemeMode = 'light' | 'dark' | 'mono';

/** خانوادهٔ رنگ — چیپ‌های نوار افقی بالای انتخابگر */
export type AccentFamilyKey =
  | 'آبی'
  | 'فیروزه‌ای'
  | 'سبز'
  | 'بنفش'
  | 'صورتی'
  | 'قرمز'
  | 'نارنجی'
  | 'زرد'
  | 'قهوه‌ای'
  | 'خنثی';

/** یک رنگ آماده — نام‌ها نام واقعی رنگ در فرهنگ فارسی‌اند */
export interface AccentOption {
  /** کلید ذخیره در localStorage/دیتا-اتریبیوت */
  key: string;
  /** نام نمایشی فارسی */
  name: string;
  /** رنگ پایه (روشن) */
  hex: string;
  /** خانوادهٔ رنگ برای دسته‌بندی انتخابگر */
  family: AccentFamilyKey;
}

/** رنگ پیش‌فرض آیمچ — آبی آیمچ: خوش‌رنگ، زنده و اعتمادساز (انتخاب مالک ۱۷-۱۲) */
export const DEFAULT_ACCENT = 'آبی آیمچ';
export const DEFAULT_ACCENT_HEX = '#2563EB';

/** پیش‌فرض دو دورهٔ قبل (سبز شاداب ۱۶-۱۲؛ قبل‌تر نقره‌ای ۸-۱۱) — فقط در
 * تاریخچه؛ با ازکارافتادن انتخابگر، مهاجرت دیگر معنایی ندارد. */
export const PREVIOUS_DEFAULT_ACCENTS = ['سبز شاداب', 'نقره‌ای'] as const;

/** ترتیب خانواده‌ها در نوار افقی — هر خانواده رنگ نمایندهٔ خودش را دارد */
export const ACCENT_FAMILIES: { key: AccentFamilyKey; hex: string }[] = [
  { key: 'آبی', hex: '#245B7A' },
  { key: 'فیروزه‌ای', hex: '#12879B' },
  { key: 'سبز', hex: '#17976B' },
  { key: 'بنفش', hex: '#7A5BD1' },
  { key: 'صورتی', hex: '#D9679C' },
  { key: 'قرمز', hex: '#C23A30' },
  { key: 'نارنجی', hex: '#D97A16' },
  { key: 'زرد', hex: '#C29A17' },
  { key: 'قهوه‌ای', hex: '#8A5F3C' },
  { key: 'خنثی', hex: '#5C6673' },
];

/** ۴۳ رنگ نام‌دار در ۱۰ خانواده — کلیدهای قدیمی (سرمه‌ای، زیتونی، …) حفظ شده‌اند */
export const ACCENT_OPTIONS: AccentOption[] = [
  // ─── خانوادهٔ آبی ───
  { key: 'آبی آیمچ', name: 'آبی آیمچ (پیش‌فرض)', hex: '#2563EB', family: 'آبی' },
  { key: 'آبی نفتی', name: 'آبی نفتی', hex: '#245B7A', family: 'آبی' },
  { key: 'آبی لاجوردی', name: 'آبی لاجوردی', hex: '#26619C', family: 'آبی' },
  { key: 'آبی رویال', name: 'آبی رویال', hex: '#4169E1', family: 'آبی' },
  { key: 'آبی کبالت', name: 'آبی کبالت', hex: '#0047AB', family: 'آبی' },
  { key: 'آبی اقیانوسی', name: 'آبی اقیانوسی', hex: '#1D6FA3', family: 'آبی' },
  { key: 'آبی آسمانی', name: 'آبی آسمانی', hex: '#4C7DD0', family: 'آبی' },
  { key: 'آبی سرمه‌ای', name: 'آبی سرمه‌ای', hex: '#3D59A8', family: 'آبی' },
  // ─── خانوادهٔ فیروزه‌ای ───
  { key: 'فیروزه‌ای', name: 'فیروزه‌ای', hex: '#12879B', family: 'فیروزه‌ای' },
  { key: 'فیروزه‌ای تیفانی', name: 'فیروزه‌ای تیفانی', hex: '#0D9E97', family: 'فیروزه‌ای' },
  { key: 'سبزآبی', name: 'سبزآبی', hex: '#17827E', family: 'فیروزه‌ای' },
  { key: 'آبی زنگاری', name: 'آبی زنگاری', hex: '#43998F', family: 'فیروزه‌ای' },
  // ─── خانوادهٔ سبز ───
  { key: 'سبز شاداب', name: 'سبز شاداب', hex: '#16A34A', family: 'سبز' },
  { key: 'سبز', name: 'سبز', hex: '#17976B', family: 'سبز' },
  { key: 'سبز زمردی', name: 'سبز زمردی', hex: '#0E8A54', family: 'سبز' },
  { key: 'سبز جنگلی', name: 'سبز جنگلی', hex: '#2F6B4F', family: 'سبز' },
  { key: 'سبز زیتونی', name: 'سبز زیتونی', hex: '#74883C', family: 'سبز' },
  // ─── خانوادهٔ بنفش ───
  { key: 'بنفش', name: 'بنفش', hex: '#7A5BD1', family: 'بنفش' },
  { key: 'بنفش سیر', name: 'بنفش سیر', hex: '#5C3D99', family: 'بنفش' },
  { key: 'یاسی', name: 'یاسی', hex: '#9D6BC6', family: 'بنفش' },
  { key: 'ارغوانی', name: 'ارغوانی', hex: '#8E4585', family: 'بنفش' },
  // ─── خانوادهٔ صورتی ───
  { key: 'سرخابی', name: 'سرخابی', hex: '#C2417C', family: 'صورتی' },
  { key: 'صورتی', name: 'صورتی', hex: '#D9679C', family: 'صورتی' },
  { key: 'مجنتی', name: 'مجنتی', hex: '#A62D8C', family: 'صورتی' },
  { key: 'گلبهی', name: 'گلبهی', hex: '#DE8CA5', family: 'صورتی' },
  // ─── خانوادهٔ قرمز ───
  { key: 'قرمز', name: 'قرمز', hex: '#C23A30', family: 'قرمز' },
  { key: 'قرمز لاکی', name: 'قرمز لاکی', hex: '#A32E2A', family: 'قرمز' },
  { key: 'شرابی', name: 'شرابی', hex: '#8E3050', family: 'قرمز' },
  // ─── خانوادهٔ نارنجی ───
  { key: 'نارنجی', name: 'نارنجی', hex: '#D97A16', family: 'نارنجی' },
  { key: 'نارنجی سوخته', name: 'نارنجی سوخته', hex: '#BF5B16', family: 'نارنجی' },
  { key: 'مرجانی', name: 'مرجانی', hex: '#D8664F', family: 'نارنجی' },
  // ─── خانوادهٔ زرد ───
  { key: 'خردلی', name: 'خردلی', hex: '#C29A17', family: 'زرد' },
  { key: 'کهربایی', name: 'کهربایی', hex: '#C87E1F', family: 'زرد' },
  { key: 'زرد طلایی', name: 'زرد طلایی', hex: '#D4AC3E', family: 'زرد' },
  // ─── خانوادهٔ قهوه‌ای ───
  { key: 'قهوه‌ای', name: 'قهوه‌ای', hex: '#8A5F3C', family: 'قهوه‌ای' },
  { key: 'شکلاتی', name: 'شکلاتی', hex: '#6B4A30', family: 'قهوه‌ای' },
  { key: 'حنایی', name: 'حنایی', hex: '#A5794B', family: 'قهوه‌ای' },
  // ─── خانوادهٔ خنثی ───
  { key: 'خاکستری', name: 'خاکستری', hex: '#5C6673', family: 'خنثی' },
  { key: 'زغالی', name: 'زغالی', hex: '#333A42', family: 'خنثی' },
  { key: 'سنگی', name: 'سنگی', hex: '#5E7488', family: 'خنثی' },
  { key: 'دودی', name: 'دودی', hex: '#75808C', family: 'خنثی' },
  { key: 'نقره‌ای', name: 'نقره‌ای', hex: '#64748B', family: 'خنثی' },
  { key: 'بژ', name: 'بژ', hex: '#A89A85', family: 'خنثی' },
];

/* ─── خانوادهٔ «آبی آیمچ» به‌صورت جدایی از فهرست بالا نگه داشته شد که اولین
   رنگ خانوادهٔ آبی باشد و در انتخابگر (روزی که برگردد) بالای فهرست دیده شود. */

/** مهاجرت کلیدهای قدیمی — «آبی» (پیش‌فرض سابق) اکنون آبی نفتی است */
const LEGACY_ACCENTS: Record<string, string> = {
  آبی: 'آبی نفتی',
};

/** نرمال‌سازی انتخاب (مهاجرت کلیدهای قدیمی) */
export function normalizeAccent(accent: string): string {
  return LEGACY_ACCENTS[accent] ?? accent;
}

export const THEME_STORAGE_KEY = 'aimch:theme';

/** هگزِ نمایشی یک انتخاب (نام آماده یا #hex دلخواه) */
export function accentHex(accent: string): string {
  const a = normalizeAccent(accent);
  if (/^#[0-9a-fA-F]{6}$/.test(a)) return a.toLowerCase();
  return ACCENT_OPTIONS.find((o) => o.key === a)?.hex ?? DEFAULT_ACCENT_HEX;
}

/** آیا انتخاب فعلی رنگ دلخواه (نه یکی از رنگ‌های آماده) است؟ */
export function isCustomAccent(accent: string): boolean {
  const a = normalizeAccent(accent);
  return a !== DEFAULT_ACCENT && !ACCENT_OPTIONS.some((o) => o.key === a);
}

declare global {
  interface Window {
    /** توسط اسکریپت بوت تعریف می‌شود — پیاده‌سازی واحد پالت تم */
    __aimchTheme?: {
      apply: (t: { m: string; a: string }) => void;
    };
  }
}

export interface ThemeState {
  mode: ThemeMode;
  accent: string;
}

/** خواندن تم ذخیره‌شده (کلاینت) — پیش‌فرض: روشن + آبی آیمچ.
 *  (۱۷-۱۲) رنگ برند از دست کاربر خارج شد (خواستهٔ مالک: «رنگ سایتم همون
 *  رنگ پیش‌فرض کن حتی اگه کاربر قبلاً رنگش رو تغییر داده باشه») — رنگ
 *  ذخیره‌شده نادیده گرفته می‌شود و همیشه پیش‌فرض برند برگردانده می‌شود؛
 *  فقط حالت نمایش (m) از localStorage خوانده می‌شود. کد قبلی برای
 *  بازگردانی آینده اینجا کامنت شده است: */
export function readTheme(): ThemeState {
  if (typeof window === 'undefined') return { mode: 'light', accent: DEFAULT_ACCENT };
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw) {
      const t = JSON.parse(raw) as { m?: unknown; a?: unknown; v?: unknown };
      /* کد قبلی (برای فعال‌سازی دوبارهٔ انتخابگر این بلوک را برگردانید و
         «accent: DEFAULT_ACCENT» اجباری زیر را حذف کنید):
      const migratedDefault = t?.v !== 2 && t?.a === 'نقره‌ای';
      accent: migratedDefault
        ? DEFAULT_ACCENT
        : typeof t?.a === 'string' && t.a
          ? normalizeAccent(t.a)
          : DEFAULT_ACCENT,
      */
      return {
        mode: t?.m === 'dark' ? 'dark' : t?.m === 'mono' ? 'mono' : 'light',
        accent: DEFAULT_ACCENT, // اجباری (۱۷-۱۲): رنگ سایت همیشه پیش‌فرض برند
      };
    }
  } catch {
    /* سشن خصوصی یا JSON خراب — پیش‌فرض */
  }
  return { mode: 'light', accent: DEFAULT_ACCENT };
}

/** رویداد داخلی — تغییر تم در همین تب را به هوک اعلام می‌کند */
export const THEME_CHANGE_EVENT = 'aimch:theme-change';

/** اعمال + ذخیرهٔ همیشگی تم (کل سایت — توکن‌های CSS سراسری‌اند)؛
 *  v=2 یعنی انتخاب صریح کاربر — مهاجرتِ پیش‌فرضِ کهنه دیگر روی آن اجرا نمی‌شود */
export function writeTheme(t: ThemeState) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ m: t.mode, a: t.accent, v: 2 }));
  } catch {
    /* حالت ناشناس — فقط همین صفحه اعمال می‌شود */
  }
  window.__aimchTheme?.apply({ m: t.mode, a: t.accent });
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

/** نقشهٔ رنگ‌های آماده برای اسکریپت بوت — از همان دادهٔ واحد بالا ساخته می‌شود
 *  تا تناسب TS/بوت هرگز به‌هم نریزد */
const ACCENTS_JS = JSON.stringify(Object.fromEntries(ACCENT_OPTIONS.map((o) => [o.key, o.hex])));
const LEGACY_JS = JSON.stringify(LEGACY_ACCENTS);

/**
 * اسکریپت بوت — بدون وابستگی، ES5، در <head> قبل از رندر بدنه اجرا می‌شود.
 * منطق پالت:
 *  - روشن: primary = خود رنگ (اگر خیلی روشن بود تا حد خوانایی تیره می‌شود)؛
 *    soft/line = مخلوط با سفید؛ متن دکمه با روشنایی نسبی WCAG انتخاب می‌شود.
 *  - تیره: primary = روشن‌شده با ۲۲٪ سفید تا روی زمینهٔ تیره بنشیند؛
 *    soft/line = مخلوط با کارت تیره.
 *  - مقدار پیش‌فرض (آبی آیمچ) توکنی نمی‌گذارد → مقادیر CSS سراسری
 *    (globals.css) اعمال می‌شوند؛ بقیهٔ رنگ‌ها data-accent + توکن‌های خطی.
 *  - (۱۷-۱۲) ازکارافتادن انتخاب رنگ کاربر: اسکریپت بوت «a» ذخیره‌شده را
 *    نادیده می‌گیرد و همیشه DEF را اعمال می‌کند؛ حالت (m) محفوظ است.
 *  - (۲۴-۱۲) برندبوک از ادمین: DEF دیگر ثابت نیست — root layout hex فعال
 *    را از سرور (SiteSetting.brandTheme) می‌آورد و به makeBootScript پاس
 *    می‌دهد؛ رنگ سایر کاربران همان DEF سروری است. DEFAULT_ACCENT_HEX
 *    فقط fallback است.
 */
export const THEME_BOOT_SCRIPT = makeBootScript(DEFAULT_ACCENT_HEX);

/** ساخت اسکریپت بوت با hex برندِ سرور (۲۴-۱۲) — پالت کامل از همان فرمول */
export function makeBootScript(brandHex: string): string {
  return `(function(){
function hexRgb(h){var m=/^#?([0-9a-f]{6})$/i.exec(h||'');if(!m)return null;var v=parseInt(m[1],16);return[(v>>16)&255,(v>>8)&255,v&255];}
function toHex(r,g,b){return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);}
function mix(a,b,t){var A=hexRgb(a),B=hexRgb(b);if(!A||!B)return a;return toHex(Math.round(A[0]+(B[0]-A[0])*t),Math.round(A[1]+(B[1]-A[1])*t),Math.round(A[2]+(B[2]-A[2])*t));}
function lum(h){var c=hexRgb(h);if(!c)return 0;function f(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);}return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]);}
/* قانون متن سفید (خواسته مالک ۲-۱۱ دور ۱۵): فونتِ هر عنصری که پس‌زمینهٔ
   رنگی دارد همیشه سفید است — حتی رنگ‌های کمرنگِ تم؛ «رنگ مشکلی زیاد جالب
   در نمی‌آد». normLight خودش رنگ‌های خیلی روشن را تا حد خوانایی تیره می‌کند */
function fgOf(){return '#ffffff';}
function normLight(h){if(lum(h)<=0.5)return h;var c=h;for(var i=0;i<24;i++){c=mix(c,'#000000',0.08);if(lum(c)<=0.5)break;}return c;}
function normDark(h){if(lum(h)>=0.14)return h;var c=h;for(var i=0;i<24;i++){c=mix(c,'#ffffff',0.08);if(lum(c)>=0.14)break;}return c;}
function accentVars(hex,dark){
var CARD=dark?'#23262b':'#ffffff';
var base=dark?normDark(hex):normLight(hex);
var primary=dark?mix(base,'#ffffff',0.22):base;
var deep=dark?mix(primary,'#000000',0.12):mix(primary,'#000000',0.15);
var soft=dark?mix(primary,CARD,0.92):mix(primary,CARD,0.92);
var line=dark?mix(primary,CARD,0.72):mix(primary,CARD,0.72);
return{
'primary':primary,'primary-deep':deep,'primary-foreground':fgOf(primary),
'primary-soft':soft,'primary-line':line,
'ring':primary,'verified':primary,
/* (۲۴-۱۲ خواستهٔ مالک) emphasis = هم‌رنگ برند — CTAهای بازاریابی
   (ثبت فروشگاه و…) و تصاویرشان با برند عوض می‌شوند */
'emphasis':primary,'emphasis-deep':deep,'emphasis-foreground':fgOf(primary),'emphasis-soft':soft,
'sidebar-primary':primary,'sidebar-primary-foreground':fgOf(primary),
'sidebar-accent':soft,
'sidebar-accent-foreground':dark?primary:mix(primary,'#000000',0.18),
'sidebar-ring':primary};
}
var KEY='aimch:theme';
var ACCENTS=${ACCENTS_JS};
var LEGACY=${LEGACY_JS};
/* (۲۴-۱۲) برندبوک سروری: DEF = hex برند انتخاب‌شده در پنل ادمین —
   نه نام رنگ ثابت؛ کاربرِ عادی همان برند سایت را می‌بیند */
var DEF=${JSON.stringify(brandHex || DEFAULT_ACCENT_HEX)};
var VARS=['primary','primary-deep','primary-foreground','primary-soft','primary-line','ring','verified','emphasis','emphasis-deep','emphasis-foreground','emphasis-soft','sidebar-primary','sidebar-primary-foreground','sidebar-accent','sidebar-accent-foreground','sidebar-ring'];
window.__aimchTheme={apply:function(t){
var root=document.documentElement;
var dark=!!(t&&t.m==='dark');
root.classList.toggle('dark',dark);
/* تم روشن تک‌رنگ (خواستهٔ مالک ۲-۱۱): کلاس mono فقط مقیاس خنثی
   (زمینه/کارت/خط/متن) را در globals.css بازنویسی می‌کند؛ رنگ لهجهٔ
   کاربر (a) مثل قبل روی همان توکن‌های primary می‌نشیند — پس تک‌رنگ
   با هر ۴۱ رنگ و رنگ دلخواه کار می‌کند. */
var mono=!!(t&&t.m==='mono');
root.classList.toggle('mono',mono);
var a=t?String(t.a||''):'';
if(LEGACY[a])a=LEGACY[a];
/* (۲۴-۱۲) «a» کاربر نادیده؛ برند سرور (DEF hex) همیشه اعمال می‌شود.
   آبی آیمچ = همیشه توکن‌گذاری (مثل قبل)؛ بقیه رنگها data-accent + پالت */
var hex=DEF;
if(!a||a===DEF||true){
root.setAttribute('data-accent',hex);
var v=accentVars(hex,dark);
for(var k in v)root.style.setProperty('--'+k,v[k]);
}
}};
try{var s=localStorage.getItem(KEY);if(s){var t=JSON.parse(s);/* (۱۷-۱۲ + ۲۴-۱۲) انتخاب رنگ کاربر از کار افتاده — برند همیشه از سرور (پنل ادمین) می‌آید؛ حالت نمایش (m) از localStorage محفوظ است. */t.a=DEF;window.__aimchTheme.apply(t);}}catch(e){}
})();`;
}