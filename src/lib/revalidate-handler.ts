import { revalidateTag, revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';

/**
 * منطق مشترک وبهوک ابطال کش (on-demand revalidation — خواستهٔ مالک ۲۲-۱۲).
 *
 * دو مسیر آن را اجرا می‌کنند:
 *  • /revalidate        — (۲۳-۱۲) مسیر فعال پروداکشن؛ بیرونِ /api چون
 *     انجین‌اکسِ پروداکشن /api/* را مستقیم به بک‌اند NestJS پراکسی می‌کند
 *     و درخواست وبهوک هرگز به نکست نمی‌رسید (۴۰۴ بی‌صدا از خود بک‌اند).
 *  • /api/revalidate     — مسیر قدیمی برای دولپ/لوکال‌هایی که هنوز فقط
 *     آن را می‌شناسند (بک‌اند fallback همان را صدا می‌زند).
 *
 * بک‌اند مگان بعد از حذف آگهی، «عدم نمایش»/بازگشت، تأیید/رد ادمین و جهش‌های
 * مشابه، fire-and-forget صدا می‌زند تا صفحهٔ عمومی همان آگهی از کش Next
 * (revalidate ۶۰ثانیه‌ای fetch) بیرون بیاید و همان درخواستِ بعدی حالت تازه
 * (مثلاً بنر «این محصول حذف/غیرفعال شده است») را بسازد. سایت‌مپ هم بیات
 * می‌شود تا آگهیِ حذف‌شده از فهرست بیرون بیاید.
 *
 * راز درون REVALIDATE_SECRET است که دو طرف از .env می‌خوانند؛ پیش‌فرض ثابت
 * «megan-revalidate» بدون هیچ تنظیمی روی سرور جفت است و با متغیر محیطی هر
 * دو طرف با هم قابل تعویض است. پاسخ همیشه JSON است تا بک‌اند (بدون
 * منتظرماندن) خطا را آرام ببلعد.
 */
const DEFAULT_SECRET = 'megan-revalidate';

export async function revalidateHandler(req: Request) {
  let body: { secret?: unknown; productId?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'BAD_JSON' }, { status: 400 });
  }

  const expected = process.env.REVALIDATE_SECRET ?? DEFAULT_SECRET;
  if (typeof body.secret !== 'string' || body.secret !== expected) {
    return NextResponse.json({ ok: false, error: 'FORBIDDEN' }, { status: 401 });
  }

  const id = Number(body.productId);
  if (Number.isInteger(id) && id > 0) {
    // تگ فچِ /products/getProductById در صفحهٔ آگهی — دقیقاً همان صفحه.
    // (۲۸-۱۲) امضای revalidateTag در Next 16 دو آرگومان شد؛ profile فوری:
    // 'max' = ابطالِ همان لحظه (بدون انتظار دورهٔ انقضا) — معادل رفتار قبلی.
    revalidateTag(`product-view:${id}`, 'max');
  }
  // سایت‌مپ آگهی‌ها را از getProductList می‌سازد — بیات تا URL حذف‌شده بیرون بیفتد
  try {
    revalidatePath('/sitemap.xml');
  } catch {
    /* در نسخه‌های Next که مسیر سایت‌مپ را قبول نمی‌کنند، TTL یک‌ساعته خودش می‌پوشاند */
  }

  return NextResponse.json({ ok: true, revalidated: { productId: id || null } });
}
