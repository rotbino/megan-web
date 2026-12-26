/**
 * بهینه‌سازی تصویر سمت کلاینت — «کاربر هرگز نباید خطای حجم/اندازه/فرمت ببیند»
 * (گزارش مالک ۲۷-۱۲: «به حجم یا اندازهٔ تصویر گیر می‌دهد»).
 *
 * واقعیت موبایل: ۹۰٪ عکس‌ها با موبایل گرفته می‌شوند — ۴ تا ۱۵ مگابایت، گاهی
 * PNG اسکرین‌شات یا HEIC آیفون. هیچ‌کدام نباید رد شود؛ به‌جای گیر دادن به
 * کاربر، خودمان تبدیل می‌کنیم:
 *  • هر نوع تصویری (jpeg/png/webp/gif/bmp/avif/heic-قابل-decode) پذیرفته می‌شود.
 *  • decode با createImageBitmap (جهت‌دار EXIF با from-image) — fallback به <img>.
 *  • ضلع به حداکثر ۱۲۰۰px کوچک می‌شود؛ تصویر خیلی ریز به ≥۲۲۰px بزرگ می‌شود
 *    (بک‌اند عکس با عرض <۲۰۰px را رد می‌کند — uploads.service).
 *  • خروجی JPEG؛ کیفیت پله‌ای کم می‌شود تا زیر ۵۰۰KB بیاید؛ اگر از ۴.۵KB
 *    هم کم شد (بک حداقل ۴KB می‌خواهد) با کیفیت بالاتر دوباره کد می‌شود.
 *  • فایلِ کوچک و سالمِ فرمت‌مجاز (jpeg/png/webp، ≤۵۰۰KB، ابعاد در بازه) دست‌نخورده
 *    می‌ماند تا کیفیت فدای فشرده‌سازی نشود.
 *
 * چرا کلاینت؟ عکس چند-مگابایتی روی شبکهٔ ضعیف موبایل دقیقه‌ها معلق می‌شود و
 * «آگهی ثبت نمی‌شود» حس می‌شود. بک‌اند هم همین منطق را با sharp به‌عنوان
 * شبکهٔ ایمنی اجرا می‌کند — این‌جا فقط مسیر را کوتاه و نرم می‌کنیم.
 */

export const IMAGE_MAX_EDGE = 1200;
export const IMAGE_MAX_BYTES = 500 * 1024; // ۵۰۰KB — همان سقف MAIN_MAX_BYTES بک
/** بک عکس کوچک‌تر از ۲۰۰px عرض / ۴KB را رد می‌کند — با حاشیهٔ امنیت */
const MIN_EDGE_TARGET = 220;
const MIN_BYTES_TARGET = 4.5 * 1024;

/** آیا اصلاً تصویر است؟ — MIME یا پسوند (بعضی انتخاب‌گرهای اندروید MIME خالی می‌دهند) */
export function isLikelyImageFile(file: File): boolean {
  if ((file.type || '').startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|tiff?)$/i.test(file.name || '');
}

/**
 * آیا بدون تغییر قابل ارسال به بک‌اند است؟ (فرمت‌های مجاز بک: jpeg/jpg/png/webp
 * و سقف ۵MB) — برای وقتی که مرورگر نتوانست decode کند (مثلاً HEIC روی کروم)
 * و باید تصمیم بگیریم فایل را همان‌طور بفرستیم یا به کاربر پیام بدهیم.
 */
export function isBackendFriendlyImage(file: File): boolean {
  if (!/image\/(jpe?g|png|webp)/i.test(file.type || '')) return false;
  return file.size <= 5 * 1024 * 1024;
}

interface DecodedImage {
  width: number;
  height: number;
  source: CanvasImageSource;
  release(): void;
}

function wrapBitmap(bitmap: ImageBitmap): DecodedImage {
  return {
    width: bitmap.width,
    height: bitmap.height,
    source: bitmap,
    release: () => bitmap.close(),
  };
}

/** decode تصویر — EXIF (چرخش آیفون) با from-image لحاظ می‌شود */
async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      return wrapBitmap(await createImageBitmap(file, { imageOrientation: 'from-image' }));
    } catch {
      /* مرورگر گزینه را نمی‌شناسد یا decode شکست خورد */
    }
    try {
      return wrapBitmap(await createImageBitmap(file));
    } catch {
      /* می‌رویم سراغ <img> */
    }
  }
  // fallback: HTMLImageElement — مرورگرهای مدرن EXIF را هنگام رندر رعایت می‌کنند
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode failed'));
      el.src = url;
    });
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      source: img,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

function drawScaled(src: DecodedImage, w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas context unavailable');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src.source, 0, 0, w, h);
  return canvas;
}

function encodeJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

/**
 * بهینه‌سازی عکس آگهی — همیشه فایلی برمی‌گردد؛ اگر decode ممکن نشد فایل اصلی
 * fail-open برمی‌گردد (فرم با isBackendFriendlyImage تصمیم می‌گیرد چه پیامی بدهد).
 */
export async function optimizeProductImage(file: File): Promise<File> {
  if (!isLikelyImageFile(file) || file.size === 0) return file;

  let src: DecodedImage;
  try {
    src = await decodeImage(file);
  } catch {
    return file; // HEIC روی کروم و… — فرم خودش تصمیم می‌گیرد
  }
  try {
    const w = src.width;
    const h = src.height;
    if (w < 1 || h < 1) return file;

    // آیا از قبل بی‌نیاز از دست‌کاری است؟ (فرمت مجاز بک + حجم + ابعاد در بازه)
    const backendOk = /image\/(jpe?g|png|webp)/i.test(file.type || '');
    if (backendOk && file.size <= IMAGE_MAX_BYTES && w >= MIN_EDGE_TARGET && Math.max(w, h) <= IMAGE_MAX_EDGE) {
      return file;
    }

    // کوچک‌سازی به ضلع ≤۱۲۰۰ و بزرگ‌نمایی عکس خیلی ریز به عرض ≥۲۲۰ (قاعدهٔ بک)
    const scale = Math.min(IMAGE_MAX_EDGE / Math.max(w, h), Math.max(1, MIN_EDGE_TARGET / w));
    const tw = Math.max(1, Math.round(w * scale));
    const th = Math.max(1, Math.round(h * scale));
    const canvas = drawScaled(src, tw, th);

    // پله‌های کیفیت — از بهترین شروع تا زیر سقف بیاید
    const qualityLadder = [0.85, 0.8, 0.74, 0.68, 0.62, 0.56, 0.5, 0.44];
    let best: Blob | null = null;
    for (const q of qualityLadder) {
      best = await encodeJpeg(canvas, q);
      if (best && best.size <= IMAGE_MAX_BYTES) break;
    }
    // باز هم بزرگ؟ عرض را هم پله‌ای کم کن (آخرین راه)
    if (!best || best.size > IMAGE_MAX_BYTES) {
      for (const width of [1000, 850, 700, 560]) {
        const small = drawScaled(src, width, Math.max(1, Math.round((h * width) / w)));
        best = await encodeJpeg(small, 0.6);
        if (best && best.size <= IMAGE_MAX_BYTES) break;
      }
    }
    // خیلی کوچک شد (بک حداقل ۴KB می‌خواهد)؟ با کیفیت بالا دوباره کد کن
    if (best && best.size < MIN_BYTES_TARGET) {
      for (const q of [0.95, 0.9, 0.85]) {
        const richer = await encodeJpeg(canvas, q);
        if (richer && richer.size >= MIN_BYTES_TARGET) {
          best = richer;
          break;
        }
        if (richer) best = richer; // بهترینِ ممکن را نگه می‌داریم
      }
    }
    if (!best) return file; // مرورگر canvas ندارد — فایل اصلی
    if (best.size >= file.size && backendOk) return file; // فشرده‌سازی سودی نداشت

    const name = (file.name || 'photo').replace(/\.[^.]+$/, '') || 'photo';
    return new File([best], `${name}.jpg`, { type: 'image/jpeg' });
  } finally {
    src.release();
  }
}

/** حجم خوانا — «۸۱۲ کیلوبایت» / «۱٫۲ مگابایت» */
export function humanSizeFa(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024);
    return `${Number(mb.toFixed(1)).toLocaleString('fa-IR')} مگابایت`;
  }
  return `${Math.round(bytes / 1024).toLocaleString('fa-IR')} کیلوبایت`;
}
