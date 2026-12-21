/**
 * URL یکتای صفحهٔ آگهی — «منبع واحد» برای همهٔ لینک‌سازها (کارت‌ها، ریل‌ها،
 * سایت‌مپ، پنل‌ها) و برای کنونیکال/ریدایرکت خود صفحهٔ جزئیات.
 *
 * (۲۱-۱۲ خواستهٔ مالک) ساختار جدید:
 *   /product-view/{عنوان-آگهی}/{گروه}/{نوع}/{id}
 * مثال:
 *   /product-view/فروش-عمده-انارصادراتی-شیراز-334478/میوه/انار/334478
 *
 * قواعد:
 *  • id آخرین سگمنت است و تنها بخش اجباری — ورود با id خالی (مثل
 *    /product-view/157120 یا لینک‌های قدیمی /-/-/id) به‌صورت ۳۰۸ دائمی
 *    به همین URL کنونیکال می‌رسد تا اعتبار سئوی گوگل منتقل شود.
 *  • عنوان از slug دیتابیس می‌آید (فرمت فروش-عمده-…-id)؛ فاصله‌ها «-»
 *    می‌شوند. گروه = سطح دوم تاکسونومی (میوه، صیفی و سبزی…) و نوع = برگ.
 *  • نبود گروه/نوع سگمنت را حذف می‌کند (نه «-» بی‌معنی) — URL همیشه
 *    با همان تابع ساخته می‌شود پس همه‌جا با هم یکی است.
 */

/** فیلدهای لازم برای ساخت URL — با هر شکل DTO بک‌اند کار می‌کند (camel/snake) */
export interface ProductUrlInfo {
  id: number;
  slug?: string | null;
  productName?: string | null;
  v2Path?: string[] | null;
  v2LeafName?: string | null;
  categoryName?: string | null;
  subCategoryName?: string | null;
}

/** یک سگمنت تمیز: فاصله/اسلش → «-»، فشرده‌سازی خط‌تیره‌ها، حذف لبه‌ها */
function seg(v?: string | null): string {
  return (
    (v ?? '')
      .trim()
      .replace(/[\\/]+/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-+|-+$/g, '')
  );
}

/** سگمنت‌های مسیر کنونیکال (بدون انکود، قابل مقایسه با params روت) */
export function productViewSegments(p: ProductUrlInfo): string[] {
  const title =
    seg(p.slug) || seg(`فروش-عمده-${p.productName ?? ''}-${p.id}`) || `آگهی-${p.id}`;
  // گروه = سطح دوم (میوه) و در نبودش ریشه؛ نوع = برگ تاکسونومی
  const group = seg(p.v2Path?.[1] ?? p.v2Path?.[0] ?? p.categoryName);
  const type = seg(p.v2LeafName ?? p.v2Path?.at(-1) ?? p.subCategoryName);
  const parts = [title];
  if (group) parts.push(group);
  if (type && type !== group) parts.push(type);
  return parts;
}

/** آدرس نسبی کامل کنونیکال آگهی — با انکود سگمنت‌ها */
export function productViewUrl(p: ProductUrlInfo): string {
  return `/product-view/${productViewSegments(p)
    .map((s) => encodeURIComponent(s))
    .join('/')}/${p.id}`;
}

/** آیا مسیر ورودی (سگمنت‌های روت، decode شده) با کنونیکال یکی است؟ */
export function isCanonicalProductPath(parts: string[], p: ProductUrlInfo): boolean {
  const expected = [...productViewSegments(p), String(p.id)];
  if (parts.length !== expected.length) return false;
  const soft = (s: string) => {
    try {
      return decodeURIComponent(s).replace(/-+/g, '-').replace(/^-+|-+$/g, '');
    } catch {
      return s;
    }
  };
  return expected.every((e, i) => soft(parts[i]) === soft(e));
}
