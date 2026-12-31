/**
 * ── لودر سفارشی next/image — پاس مستقیم از آروان، بدون هَپ بهینه‌ساز ──────────
 * (۳۱-۱۲ — خواستهٔ مالک: «چرا توی لینک شرط باشه؟ خودش کندی نمی‌شه؟»)
 *
 * پرسش بجاست. تا امروز هر <Image> با منبع آروان چنین رندر می‌شد:
 *   imach.ir/_next/image?url=https%3A%2F%2Fimach.s3…%2Fuploads%2F…&w=3840&q=75
 * یعنی تصویری که روی آروان بود، باز هم از سرور یک‌هسته‌ای ایمچ پاس می‌شد:
 *   مرورگر → nginx → بهینه‌ساز نکست → fetch از آروان → sharp → مرورگر
 * نه‌تنها لینک «شرط‌دار» و تو در تو بود، ترافیک و CPU هم روی ایمچ می‌ماند —
 * همان چیزی که سوییچ آروان قرار بود از دوش سرور بردارد.
 *
 * چرا پاس مستقیم مشکلی ندارد: از ۲۹-۱۲ همهٔ تصاویر آپلودی هنگام آپلود با
 * sharp به WebP بهینه می‌شوند و با Cache-Control: immutable از باکت imach
 * سرو می‌شوند — بهینه‌سازِ نکست دیگر چیزی اضافه نمی‌کند؛ فقط لینک را زشت‌تر
 * و مسیر را یک هَپ کندتر می‌کرد.
 *
 * این لودر در next.config (images.loader=custom) وصل می‌شود:
 *  • src روی باکت imach (ARVAN_PUBLIC_BASE) → پاس مستقیم، بدون هیچ پارامتر:
 *      https://imach.s3.ir-central1.arvanstorage.ir/uploads/…
 *  • data:/blob: → پاس مستقیم (بهینه‌ساز به هر حال کاری با آنها نمی‌کرد)
 *  • بقیهٔ منابع (استاتیک لوکال، CDNهای قدیمی seed، مود local) → همان
 *    بهینه‌ساز پیش‌فرض؛ فرمت URL عین لودر رسمی نکست است تا هیچ چیز نشکند.
 */
import { ARVAN_PUBLIC_BASE } from './image-host';

type LoaderParams = { src: string; width: number; quality?: number };

export default function imachImageLoader({ src, width, quality }: LoaderParams): string {
  const head = src.slice(0, 5).toLowerCase();
  if (head === 'data:' || head === 'blob:' || src.startsWith(`${ARVAN_PUBLIC_BASE}/`)) {
    return src; // پاس مستقیم — مرورگر خودش از CDN آروان می‌گیرد
  }
  // عین لودر پیش‌فرض نکست — رفتار امروز برای هر منبع غیرِ باکت حفظ می‌شود
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality || 75}`;
}
