/**
 * کلاینت API مرکزی آیمچ — همه فراخوانی‌های بک‌اند از همین‌جا می‌گذرند.
 *
 * قرارداد: POST JSON به `/api/{path}` (پروکسی نکست → بک‌اند NestJS :4000/api/v1).
 * پاسخ بک: { status: true, data, message? } | { status: false, message, code? }
 * این کلاینت `data` را بیرون می‌کشد و در خطا ApiError با پیام فارسی می‌دهد.
 *
 * توکن‌ها در localStorage؛ رفرش خودکار تک‌پرواز (single-flight) در 401.
 * سمت سرور (SSR): توکن نیست → فقط اندپوینت‌های عمومی؛ آدرس مستقیم بک.
 */

import { resolveBackendUrl } from '@/lib/backend-url';
import { imageSourceMode, uploadsPathOf } from '@/lib/image-host';

const TOKEN_KEY = 'imach:tokens';

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export class ApiError extends Error {
  /** کد ماشینی پایدار برای منطق فرانت (OTP_WRONG، AUTH_REQUIRED، …) */
  code?: string;
  status: number;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function isServer(): boolean {
  return typeof window === 'undefined';
}

/** آدرس پایه — کلاینت از پروکسی هم‌مبدأ، سرور مستقیم به بک
 *  (منطق محیط‌آگاه مشترک: src/lib/backend-url.ts — ورسل همیشه بک ابری،
 *  لوکال پیش‌فرض 127.0.0.1:4000 و override دستی با BACKEND_URL) */
export function apiBase(): string {
  if (!isServer()) return '/api';
  return `${resolveBackendUrl()}/api/v1`;
}

// ─── توکن‌ها ──────────────────────────────────────────────────────────────────

export function getTokens(): Tokens | null {
  if (isServer()) return null;
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  } catch {
    return null;
  }
}

export function setTokens(tokens: Tokens): void {
  if (isServer()) return;
  try {
    localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
  } catch {
    /* حافظه پر است — فقط در نشست جاری */
  }
}

export function clearTokens(): void {
  if (isServer()) return;
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* noop */
  }
}

// ─── رفرش تک‌پرواز ────────────────────────────────────────────────────────────

let refreshInFlight: Promise<boolean> | null = null;

/** تمدید توکن‌ها با رفرش‌توکن چرخشی — فقط یک بار هم‌زمان.
 *
 * (۳۰-۱۲ «لاگین تلگرامی») توکن‌ها فقط وقتی پاک می‌شوند که سرور «صریحاً»
 * رفرش‌توکن را رد کند (۴۰۱) — خطاهای گذرا (بوت/ری‌بیلد سرور، ۵xx، قطعی
 * شبکه) دیگر نشست کاربر را نمی‌پوشانند؛ بعداً دوباره تلاش می‌شود و همین
 * یک تغییر، «با هر بیلد همه لاگ‌اوت شدند» را می‌بُرَد. */
export async function tryRefreshTokens(): Promise<boolean> {
  if (isServer()) return false;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const tokens = getTokens();
    if (!tokens?.refreshToken) return false;
    try {
      const res = await fetch(`${apiBase()}/auth/refreshToken`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: tokens.refreshToken }),
      });
      const json = (await res.json().catch(() => null)) as {
        status: boolean;
        data?: { accessToken: string; refreshToken: string };
      } | null;
      if (json?.status && json.data) {
        setTokens(json.data);
        return true;
      }
      // فقط ردِ صریح سرور (۴۰۱ = رفرش‌توکن واقعاً مُرده) پاک می‌کند؛
      // ۵۰۲/۵xx/قطعی = توکن‌ها سرِ جایشان؛ دفعهٔ بعد دوباره تلاش
      if (res.status === 401) {
        clearTokens();
        return false;
      }
      return false;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

// ─── نگه‌دارندهٔ نشست (۳۰-۱۲ «لاگین تلگرامی») ─────────────────────────────────

/** عمر باقی‌ماندهٔ اکسس‌توکن (ثانیه) — خواندن payload بدون کتابخانه؛
 *  null = توکن نیست/ناخوانا (همچنین توکن‌های بدون exp) */
export function accessTokenTtlSec(): number | null {
  if (isServer()) return null;
  const t = getTokens()?.accessToken;
  if (!t) return null;
  try {
    const payload = JSON.parse(
      atob(t.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/') ?? ''),
    ) as { exp?: number };
    if (typeof payload.exp !== 'number') return null;
    return payload.exp - Math.floor(Date.now() / 1000);
  } catch {
    return null;
  }
}

/** تمدید بی‌صدای نشست — وقتی اکسس‌توکن نزدیک انقضا/منقضی شده باشد.
 *  «تا خود کاربر خروج نزند لاگین می‌ماند»: تبِ باز/برگشته خودش را تازه
 *  نگه می‌دارد و کاربرِ بعد از یک ماه هم بی‌دردسر برمی‌گردد. */
export async function ensureFreshSession(minTtlSec = 24 * 3600): Promise<boolean> {
  if (isServer()) return false;
  if (!getTokens()?.refreshToken) return false;
  const ttl = accessTokenTtlSec();
  if (ttl != null && ttl > minTtlSec) return true;
  return tryRefreshTokens();
}

// ─── فراخوانی اصلی ────────────────────────────────────────────────────────────

export interface ApiFetchOptions {
  /** false → بدون هدر توکن (عمومی)؛ true → توکن الزامی؛ «optional» → توکن اگر
  *  باشد چسبانده می‌شود و نبودنش خطا نیست (اندپوینت عمومیِ شخصی‌سازی‌شده) */
  auth?: boolean | 'optional';
  /** 401 → یک‌بار رفرش و تکرار (پیش‌فرض روشن) */
  retryOn401?: boolean;
  /** (۱۵-۱۲) سقف زمان انتظار پاسخ (ms) — فچ معلق روی شبکهٔ لرزان دیگر
  *  بی‌پایان نمی‌ماند و به خطای قابل-retry تبدیل می‌شود؛ پیش‌فرض بی‌سقف */
  timeoutMs?: number;
}

/** الحاق مسیر بدون اسلش تکراری — apiBase بدون / پایان می‌یابد، path ممکن است با / شروع شود */
export function joinUrl(base: string, path: string): string {
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function apiFetch<T>(path: string, body?: unknown, opts: ApiFetchOptions = {}): Promise<T> {
  const needAuth = opts.auth !== false && opts.auth !== 'optional';
  const attachToken = opts.auth === 'optional' ? true : needAuth; // optional: اگر هست بچسبد
  const tokens = getTokens();

  const res = await fetch(joinUrl(apiBase(), path), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(attachToken && tokens?.accessToken ? { Authorization: `Bearer ${tokens.accessToken}` } : {}),
    },
    body: JSON.stringify(body ?? {}),
    cache: 'no-store',
    // (۱۵-۱۲) سقف اختیاری — همان الگوی upload؛ فچ «آویزان بی‌پایان» (بای
    //  گاهی علت لودنشدن صفحه روی موبایل) به AbortError قابل-retry تبدیل می‌شود
    ...(opts.timeoutMs &&
    typeof AbortSignal !== 'undefined' &&
    typeof AbortSignal.timeout === 'function'
      ? { signal: AbortSignal.timeout(opts.timeoutMs) }
      : {}),
  });

  // 401 → رفرش تک‌پرواز + یک تکرار (برای optional: توکن مرده نباید صفحهٔ عمومی
  // را بشکند — بدون هدر، همان مهمان تکرار می‌شود)
  if (res.status === 401 && opts.retryOn401 !== false && tokens) {
    if (needAuth) {
      const refreshed = await tryRefreshTokens();
      if (refreshed) return apiFetch<T>(path, body, { ...opts, retryOn401: false });
    } else if (opts.auth === 'optional') {
      return apiFetch<T>(path, body, { ...opts, auth: false, retryOn401: false });
    }
  }

  const json = (await res.json().catch(() => null)) as
    | { status: true; data: T; message?: string }
    | { status: false; message: string; code?: string }
    | null;

  if (!json) {
    throw new ApiError('ارتباط با سرور برقرار نشد.', res.status, 'NETWORK');
  }
  if (json.status === false) {
    throw new ApiError(json.message, res.status, json.code);
  }
  return json.data;
}

// ─── SSR/ISR — فقط Server Components صفحات عمومی ────────────────────────────

/**
 * POST با کش دادهٔ نکست (revalidate) — برای SSR/ISR صفحات عمومی سئو.
 * تفاوت با apiFetch: بدون توکن (عمومی)، بدون no-store، کش‌شده تا revalidate ثانیه.
 * فراخوانی از کلاینت ممنوع — فقط در Server Components/پیش‌رندر.
 */
export async function serverPost<T>(
  path: string,
  body: unknown,
  revalidateSec: number,
): Promise<T> {
  const res = await fetch(joinUrl(apiBase(), path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
    next: { revalidate: revalidateSec },
  });

  const json = (await res.json().catch(() => null)) as
    | { status: true; data: T; message?: string }
    | { status: false; message: string; code?: string }
    | null;

  if (!json) throw new ApiError('ارتباط با سرور برقرار نشد.', res.status, 'NETWORK');
  if (json.status === false) throw new ApiError(json.message, res.status, json.code);
  return json.data;
}

// ─── آپلود فایل (multipart) ──────────────────────────────────────────────────

export interface UploadedFile {
  id: string;
  fieldKey: string;
  url: string;
  thumbUrl: string | null;
  description: string | null;
  size: number;
  mimeType: string;
  createdAt: string;
}

/** پیشرفت واقعی آپلود — fetch درصد آپلود نمی‌دهد، XHR می‌دهد */
export interface UploadProgress {
  /** ۰..۱۰۰ */
  percent: number;
  loadedBytes: number;
  totalBytes: number;
}

export interface UploadImageOptions {
  retryOn401?: boolean;
  /** گزارش لحظه‌ای درصد آپلود — برای نوار پیشرفت فرم */
  onUploadProgress?: (p: UploadProgress) => void;
  /** سقف انتظار (ms) — پیش‌فرض ۱۰۰ ثانیه مثل رفتار قبلی */
  timeoutMs?: number;
}

/** آپلود تصویر — عین قرارداد بک‌اند uploads/uploadImage (با رفرش 401 مثل apiFetch) */
export async function uploadImage(
  file: File | Blob,
  params: {
    model: 'User' | 'Product';
    modelId?: string | number | null;
    key: string;
    description?: string | null;
    replace?: boolean;
  },
  opts: { retryOn401?: boolean } = {},
): Promise<UploadedFile> {
  // همان پیاده‌سازی XHR بدون گزارش پیشرفت — رفتار قبلی (سقف ۱۰۰s) حفظ می‌شود
  return uploadImageWithProgress(file, params, opts);
}

/**
 * آپلود تصویر با نوار پیشرفت واقعی (XHR) — همان قرارداد uploadImage؛
 * upload.onprogress درصد واقعی بایت‌های رفته روی سیم را می‌دهد تا فرم
 * «در حال بارگذاری ۴۵٪» نشان بدهد و کاربر حس گیر کردن نکند.
 */
export async function uploadImageWithProgress(
  file: File | Blob,
  params: {
    model: 'User' | 'Product';
    modelId?: string | number | null;
    key: string;
    description?: string | null;
    replace?: boolean;
  },
  opts: UploadImageOptions = {},
): Promise<UploadedFile> {
  const tokens = getTokens();
  if (!tokens?.accessToken) {
    throw new ApiError('برای آپلود ابتدا وارد حساب خود شوید.', 401, 'AUTH_REQUIRED');
  }

  const query = new URLSearchParams({
    model: params.model,
    key: params.key,
    ...(params.modelId != null ? { modelId: String(params.modelId) } : {}),
    ...(params.description ? { description: params.description } : {}),
    ...(params.replace !== undefined ? { replace: String(params.replace) } : {}),
  });

  const doUpload = (accessToken: string): Promise<UploadedFile> =>
    new Promise<UploadedFile>((resolve, reject) => {
      const form = new FormData();
      form.append('file', file);

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${apiBase()}/uploads/uploadImage?${query.toString()}`);
      xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
      // سقف انتظار آپلود (درس تست ۲۸-۱۰-۲۰۲۶): فچ/XHR معلق روی شبکهٔ لرزان
      // دقیقه‌ها می‌ماند؛ این‌جا دیر یا زود جواب می‌گیریم → پیام واضح + تلاش دوباره.
      xhr.timeout = opts.timeoutMs ?? 100_000;

      const report = (loaded: number, total: number) => {
        if (!opts.onUploadProgress) return;
        if (total > 0) {
          opts.onUploadProgress({
            percent: Math.min(100, (loaded / total) * 100),
            loadedBytes: loaded,
            totalBytes: total,
          });
        }
      };
      // در برخی مرورگرها آخرین لحظه (100٪) دیر می‌آید — پاسخ سرور را هم صبر می‌کنیم؛
      // درصد نمایشی فرم تا رسیدن پاسخ در ۹۹ قفل می‌شود (دروغ نگو، سردرگم نکن).
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) report(e.loaded, e.total);
      };
      xhr.onload = () => {
        const json = safeJson(xhr.response);
        if (xhr.status === 401) {
          reject(new ApiError('نشست منقضی شد.', 401, 'AUTH_REQUIRED'));
          return;
        }
        if (!json) {
          reject(new ApiError('آپلود ناموفق بود.', xhr.status, 'NETWORK'));
          return;
        }
        if (json.status === false) {
          reject(new ApiError(json.message, xhr.status, json.code));
          return;
        }
        // (۲۹-۱۲) ذخیرهٔ دوگانهٔ پس‌زمینه: آپلود روی پارس‌پک نشست؛ نسخهٔ ابری
        // را بی‌صدا و بدون انتظار کاربر به آروان هم بفرست (فقط در مود arvan).
        void backgroundArvanSync(json.data);
        resolve(json.data);
      };
      xhr.onerror = () => reject(new ApiError('ارتباط با سرور قطع شد.', 0, 'NETWORK'));
      xhr.ontimeout = () =>
        reject(new ApiError('آپلود بیش از حد طول کشید — اتصال اینترنت را بررسی کنید.', 0, 'TIMEOUT'));
      xhr.send(form);
    });

  try {
    return await doUpload(tokens.accessToken);
  } catch (err) {
    // 401 → رفرش تک‌پرواز + یک تکرار (فرم طولانی ممکن است توکن را کهنه کند)
    if (err instanceof ApiError && err.status === 401 && opts.retryOn401 !== false) {
      const refreshed = await tryRefreshTokens();
      if (refreshed) {
        const tokens2 = getTokens();
        if (tokens2?.accessToken) return await doUpload(tokens2.accessToken);
      }
    }
    throw err;
  }
}

/**
 * همگام‌سازی پس‌زمینه به آروان (۲۹-۱۲ — خواستهٔ مالک: «آپلود در پشت صحنه به
 * ابر هم برود و کاربر متوجه نشود»): فقط وقتی سوییچ arvan فعال است، مسیر
 * /uploads فایل تازه را به /images-arvan-sync می‌دهیم و فرص می‌رویم؛
 * خطا هرگز به کاربر نمی‌رسد — سرور در اولین همگام‌سازی بعدی هم جبران می‌کند.
 * (۲۹-۱۲ دور ۲) مسیر بیرونِ /api — انجین‌اکسِ پروداکشن /api/* را مستقیم به
 * بک‌اند NestJS می‌برد و روت فرانت اجرا نمی‌شد؛ الگوی /revalidate (۲۳-۱۲).
 */
function backgroundArvanSync(uploaded: { url?: string | null }): void {
  try {
    if (typeof window === 'undefined' || imageSourceMode() !== 'arvan') return;
    const p = uploadsPathOf(uploaded?.url);
    if (!p) return;
    void fetch('/images-arvan-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: p }),
      keepalive: true,
    }).catch(() => {/* پشت صحنه — بی‌صدا */});
  } catch {
    /* هیچ‌وقت آپلود اصلی را خراب نکن */
  }
}

/** parse امن پاسخ XHR — responseType json در همهٔ مرورگرها یکسان نیست */
function safeJson(
  raw: unknown,
): { status: true; data: UploadedFile; message?: string } | { status: false; message: string; code?: string } | null {
  try {
    const json = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!json || typeof json !== 'object') return null;
    return json as
      | { status: true; data: UploadedFile; message?: string }
      | { status: false; message: string; code?: string };
  } catch {
    return null;
  }
}

/** خروجی آپلود پیوست چت — قرارداد POST /chat/uploadFile */
export interface ChatUploadedFile {
  url: string;
  key: string;
  name: string;
  size: number;
  mime: string;
  kind: 'image' | 'video' | 'file';
}

/**
 * آپلود پیوست چت — تصویر/ویدئو/سند تا ۵MB (multipart، با رفرش 401 مثل apiFetch).
 * لیست سفید پسوند + بایت‌های جادویی سمت سرور چک می‌شود؛ این‌جا فقط انتقال.
 */
export async function uploadChatFile(
  file: File | Blob,
  opts: { retryOn401?: boolean } = {},
): Promise<ChatUploadedFile> {
  const tokens = getTokens();
  if (!tokens?.accessToken) {
    throw new ApiError('برای آپلود ابتدا وارد حساب خود شوید.', 401, 'AUTH_REQUIRED');
  }

  const form = new FormData();
  form.append('file', file);

  const res = await fetch(`${apiBase()}/chat/uploadFile`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokens.accessToken}` },
    body: form,
    ...(typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? { signal: AbortSignal.timeout(100_000) }
      : {}),
  });

  // 401 → رفرش تک‌پرواز + یک تکرار
  if (res.status === 401 && opts.retryOn401 !== false) {
    const refreshed = await tryRefreshTokens();
    if (refreshed) return uploadChatFile(file, { retryOn401: false });
  }

  const json = (await res.json().catch(() => null)) as
    | { status: true; data: ChatUploadedFile; message?: string }
    | { status: false; message: string; code?: string }
    | null;

  if (!json) throw new ApiError('آپلود ناموفق بود.', res.status, 'NETWORK');
  if (json.status === false) throw new ApiError(json.message, res.status, json.code);
  return json.data;
}

/**
 * آپلود پیوست گفتگوی پشتیبانی — همان قواعد چت (خواسته مالک ۸-۱۱)؛
 * فقط endpoint متفاوت است تا مالکیت فایل (support/<userId>/…) سمت سرور اثبات‌پذیر بماند.
 */
export async function uploadSupportFile(
  file: File | Blob,
  opts: { retryOn401?: boolean } = {},
): Promise<ChatUploadedFile> {
  const tokens = getTokens();
  if (!tokens?.accessToken) {
    throw new ApiError('برای آپلود ابتدا وارد حساب خود شوید.', 401, 'AUTH_REQUIRED');
  }

  const form = new FormData();
  form.append('file', file);

  const res = await fetch(`${apiBase()}/support/uploadFile`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokens.accessToken}` },
    body: form,
    ...(typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? { signal: AbortSignal.timeout(100_000) }
      : {}),
  });

  // 401 → رفرش تک‌پرواز + یک تکرار
  if (res.status === 401 && opts.retryOn401 !== false) {
    const refreshed = await tryRefreshTokens();
    if (refreshed) return uploadSupportFile(file, { retryOn401: false });
  }

  const json = (await res.json().catch(() => null)) as
    | { status: true; data: ChatUploadedFile; message?: string }
    | { status: false; message: string; code?: string }
    | null;

  if (!json) throw new ApiError('آپلود ناموفق بود.', res.status, 'NETWORK');
  if (json.status === false) throw new ApiError(json.message, res.status, json.code);
  return json.data;
}

/** حذف فایل (بایت + ردیف) — مالک یا ادمین */
export async function deleteImage(fileId: string): Promise<void> {
  await apiFetch('/uploads/deleteImage', { fileId }, { auth: true });
}
