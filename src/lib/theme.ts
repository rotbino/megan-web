/**
 * سیستم ظاهر آیمچ — تم روشن/تیره + رنگ برند ثابت.
 *
 * ─── برندبوک v8 (۲۸-۱۲ — خواستهٔ مالک، رفع ریشه‌ای) ─────────────────────────
 * «رنگ قرمز دیواری رو برای همه اعمال نمیشه فقط برای خودم اعمال میشه؛ اون
 * تنظیم رو از ادمین بردار و بقیهٔ رنگ‌ها رو هم بردار و هاردکدی به کل سایت
 * قرمز دیواری رو اعمال کن که این مشکل ریشه‌ای حل بشه.»
 *
 * ریشهٔ باگِ «فقط برای خودم»: اسکریپت بوت قدیمی فقط وقتی localStorage
 * «aimch:theme» مقدار داشت apply را صدا می‌زد — یعنی فقط مرورگرهایی که
 * روزی حالت نمایش را عوض کرده بودند (مثل ادمین) توکن‌های رنگ برندِ سرور را
 * می‌گرفتند و بقیهٔ دنیا روی آبیِ پیش‌فرض CSS می‌ماندند.
 *
 * وضعیت جدید (همیشه):
 *   • رنگ برند سایت = «قرمز دیواری» (#C32E2E — کد رسمی برند دیوار)، ثابت و
 *     هاردکد در همین فایل؛ هیچ انتخابگری — نه در پنل کاربر، نه در پنل ادمین.
 *   • اسکریپت بوت برای «همه» همیشه اجرا می‌شود — با یا بدون localStorage؛
 *     حالت نمایش (m) هنوز از localStorage خوانده می‌شود.
 *   • پالت پیش‌فرض globals.css هم از همین قرمز ساخته شده (هم‌ارز خروجی
 *     اسکریپت) تا بدون جاوااسکریپت هم سایت قرمز باشد.
 *
 * تاریخچهٔ برند: آبی آیمچ #2563EB (۱۷-۱۲) ← سبز شاداب ← نقره‌ای؛ همه
 * جایگزین شدند. انتخابگر ۴۳ رنگی کاربر (۱۷-۱۲ کامنت‌شده بود) و برندبوک
 * ادمین (۲۴-۱۲) به‌طور کامل حذف شدند (خواستهٔ ۲۸-۱۲: «بقیهٔ رنگ‌ها رو هم
 * بردار»).
 *
 * معماری:
 * - همه رنگ‌های برند از توکن‌های CSS می‌آیند (--primary و خانواده‌اش)؛
 *   اسکریپت بوت (makeBootScript) همان‌جا در <head> اجرا می‌شود و قبل از
 *   اولین رنگ‌آمیزی، کلاس .dark/.mono و توکن‌های رنگ را روی <html> می‌گذارد
 *   → بدون هیچ فلشِ سفید (FOUC).
 * - یک پیاده‌سازی واحد: محاسبهٔ پالت (روشن/تیره) فقط داخل خودِ اسکریپت بوت
 *   است و به‌صورت window.__aimchTheme در دسترس ری‌اکت قرار می‌گیرد؛
 *   این ماژول فقط پوشش TypeScript/UI روی همان توابع است.
 * - ذخیره: localStorage «aimch:theme» = {"m":"light|dark|mono","v":3} —
 *   رنگ (a) دیگر ذخیره نمی‌شود چون ثابت است.
 */

export type ThemeMode = 'light' | 'dark' | 'mono';

/** رنگ برند آیمچ — قرمز دیواری: ثابت برای کل سایت (هیچ انتخابگری نیست) */
export const BRAND_ACCENT_NAME = 'قرمز دیواری';
export const BRAND_ACCENT_HEX = '#c32e2e';

export const THEME_STORAGE_KEY = 'aimch:theme';

export interface ThemeState {
  mode: ThemeMode;
}

declare global {
  interface Window {
    /** توسط اسکریپت بوت تعریف می‌شود — پیاده‌سازی واحد پالت تم */
    __aimchTheme?: {
      apply: (t: { m: string }) => void;
    };
  }
}

/** خواندن حالت نمایش ذخیره‌شده (کلاینت) — پیش‌فرض: روشن.
 *  رنگ برند همیشه ثابت است و ذخیره/خوانده نمی‌شود. */
export function readTheme(): ThemeState {
  if (typeof window === 'undefined') return { mode: 'light' };
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw) {
      const t = JSON.parse(raw) as { m?: unknown; v?: unknown };
      if (t?.m === 'dark') return { mode: 'dark' };
      if (t?.m === 'mono') return { mode: 'mono' };
    }
  } catch {
    /* سشن خصوصی یا JSON خراب — پیش‌فرض */
  }
  return { mode: 'light' };
}

/** رویداد داخلی — تغییر تم در همین تب را به هوک اعلام می‌کند */
export const THEME_CHANGE_EVENT = 'aimch:theme-change';

/** اعمال + ذخیرهٔ حالت نمایش (روشن/تیره/تک‌رنگ)؛ رنگ برند ثابت است. */
export function writeTheme(t: ThemeState) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ m: t.mode, v: 3 }));
  } catch {
    /* حالت ناشناس — فقط همین صفحه اعمال می‌شود */
  }
  window.__aimchTheme?.apply({ m: t.mode });
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

/**
 * اسکریپت بوت — بدون وابستگی، ES5، در <head> قبل از رندر بدنه اجرا می‌شود.
 * منطق پالت:
 *  - روشن: primary = خود قرمز دیواری؛ soft/line = مخلوط با سفید؛ متن دکمه
 *    همیشه سفید (قانون مالک ۲-۱۱: فونتِ روی زمینهٔ رنگی همیشه سفید).
 *  - تیره: primary = روشن‌شده با ۲۲٪ سفید تا روی زمینهٔ تیره بنشیند؛
 *    soft/line = مخلوط با کارت تیره.
 *  - DEF ثابت است و پارامتری ندارد — رنگ برند از هیچ سروری نمی‌آید.
 *  - (رفع باگ ۲۸-۱۲) بدون توجه به localStorage، «همیشه» apply اجرا
 *    می‌شود؛ فقط حالت نمایش (m) از localStorage خوانده می‌شود.
 */
export function makeBootScript(): string {
  return `(function(){
function hexRgb(h){var m=/^#?([0-9a-f]{6})$/i.exec(h||'');if(!m)return null;var v=parseInt(m[1],16);return[(v>>16)&255,(v>>8)&255,v&255];}
function toHex(r,g,b){return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);}
function mix(a,b,t){var A=hexRgb(a),B=hexRgb(b);if(!A||!B)return a;return toHex(Math.round(A[0]+(B[0]-A[0])*t),Math.round(A[1]+(B[1]-A[1])*t),Math.round(A[2]+(B[2]-A[2])*t));}
/* قانون متن سفید (خواسته مالک ۲-۱۱ دور ۱۵): فونتِ هر عنصری که پس‌زمینهٔ
   رنگی دارد همیشه سفید است. normLight خودش رنگ‌های خیلی روشن را تا حد
   خوانایی تیره می‌کند — قرمز دیواری تیره است و دست‌نخورده می‌ماند. */
function lum(h){var c=hexRgb(h);if(!c)return 0;function f(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);}return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]);}
function normLight(h){if(lum(h)<=0.5)return h;var c=h;for(var i=0;i<24;i++){c=mix(c,'#000000',0.08);if(lum(c)<=0.5)break;}return c;}
function normDark(h){if(lum(h)>=0.14)return h;var c=h;for(var i=0;i<24;i++){c=mix(c,'#ffffff',0.08);if(lum(c)>=0.14)break;}return c;}
var DEF='${BRAND_ACCENT_HEX}';
function accentVars(hex,dark){
var CARD=dark?'#23262b':'#ffffff';
var base=dark?normDark(hex):normLight(hex);
var primary=dark?mix(base,'#ffffff',0.22):base;
var deep=dark?mix(primary,'#000000',0.12):mix(primary,'#000000',0.15);
var soft=dark?mix(primary,CARD,0.92):mix(primary,CARD,0.92);
var line=dark?mix(primary,CARD,0.72):mix(primary,CARD,0.72);
return{
'primary':primary,'primary-deep':deep,'primary-foreground':'#ffffff',
'primary-soft':soft,'primary-line':line,
'ring':primary,'verified':primary,
/* emphasis = هم‌رنگ برند — CTAهای بازاریابی (ثبت فروشگاه و…) با برند عوض می‌شوند */
'emphasis':primary,'emphasis-deep':deep,'emphasis-foreground':'#ffffff','emphasis-soft':soft,
'sidebar-primary':primary,'sidebar-primary-foreground':'#ffffff',
'sidebar-accent':soft,
'sidebar-accent-foreground':dark?primary:mix(primary,'#000000',0.18),
'sidebar-ring':primary};
}
var KEY='${THEME_STORAGE_KEY}';
var VARS=['primary','primary-deep','primary-foreground','primary-soft','primary-line','ring','verified','emphasis','emphasis-deep','emphasis-foreground','emphasis-soft','sidebar-primary','sidebar-primary-foreground','sidebar-accent','sidebar-accent-foreground','sidebar-ring'];
window.__aimchTheme={apply:function(t){
var root=document.documentElement;
var dark=!!(t&&t.m==='dark');
root.classList.toggle('dark',dark);
/* تم روشن تک‌رنگ: کلاس mono فقط مقیاس خنثی (زمینه/کارت/خط/متن) را در
   globals.css بازنویسی می‌کند؛ رنگ برند ثابت روی همان توکن‌ها می‌نشیند. */
var mono=!!(t&&t.m==='mono');
root.classList.toggle('mono',mono);
/* رنگ برند ثابت است — DEF همیشه؛ پالت از همان فرمول globals.css */
root.setAttribute('data-accent',DEF);
var v=accentVars(DEF,dark);
for(var k in v)root.style.setProperty('--'+k,v[k]);
}};
/* (رفع باگ ۲۸-۱۲) همیشه اجرا می‌شود — با یا بدون localStorage؛ فقط m خوانده می‌شود */
var m='light';
try{var s=localStorage.getItem(KEY);if(s){var t=JSON.parse(s);if(t&&t.m)m=t.m;}}catch(e){}
window.__aimchTheme.apply({m:m});
})();`;
}
