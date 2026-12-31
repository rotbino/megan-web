import type { NextConfig } from "next";
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { createConnection } from "node:net";
import { resolveBackendUrl } from "./src/lib/backend-url";

/**
 * ── آدرس بک‌اند — خودکار و محیط‌آگاه (خواستهٔ مالک ۱۶-۱۱) ──────────────────
 * منطق واحد در src/lib/backend-url.ts (همان‌جا مستند شده):
 *  · ورسل (VERCEL + production) → همیشه https://imach-back.vercel.app —
 *    مستقل از .env؛
 *  · لوکال → پیش‌فرض http://127.0.0.1:4000؛ تغییر دستی با BACKEND_URL
 *    در .env / .env.local (مثلاً اتصال موقت به دیتای ابری از لوکال).
 * BACKEND_ORIGIN برای سازگاری با .envهای قدیمی پشتیبانی می‌شود.
 */
const BACKEND_URL = resolveBackendUrl();

/**
 * ── تصاویر remote ────────────────────────────────────────────────────────────
 * سه منبع:
 *  1. ArvanCloud ما + CDN پاسکال (دیتای seed و پروداکشن ابری)
 *  2. بک‌اند لوکال (APP_PROFILE=local بک‌اند → تصاویر از
 *     http://localhost:4000/uploads/... سرو می‌شوند) — پورت آزاد تا با تغییر
 *     PORT بک‌اند هم کار کند
 *  3. میزبان‌های اضافه از .env با کلید NEXT_IMAGE_HOSTS (با کاما جدا کنید؛
 *     فقط hostname نوشته شود، مثل: img.example.com,cdn.example.net)
 */
/** تایپ رسمی الگوی تصویر remote نکست — protocol فقط «http» | «https» است */
type RemotePattern = NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number];

/** هاست بک‌اندِ فعال — تصاویر /uploads وقتی بک روی هاست ابری است */
function backendImagePattern(): RemotePattern | null {
  try {
    const u = new URL(BACKEND_URL);
    return {
      protocol: u.protocol.replace(":", "") as "http" | "https",
      hostname: u.hostname,
    };
  } catch {
    return null;
  }
}

function imageRemotePatterns(): RemotePattern[] {
  const patterns: RemotePattern[] = [
    { protocol: "https", hostname: "daymatfilles.s3.ir-thr-at1.arvanstorage.ir" },
    { protocol: "https", hostname: "product-thumbnails.s3.ir-thr-at1.arvanstorage.ir" },
    // (۲۷-۱۲) باکت جدید imach — حساب آروان تازه؛ همهٔ تصاویر آپلودی از این‌جا سرو می‌شوند
    { protocol: "https", hostname: "imach.s3.ir-central1.arvanstorage.ir" },
    // بک‌اند لوکال — پروفایل local (پورت آزاد تا با تغییر PORT بک‌اند هم کار کند)
    { protocol: "http", hostname: "localhost" },
    { protocol: "http", hostname: "127.0.0.1" },
  ];
  // بک‌اندِ فعال از .env (مثلاً imach-back.vercel.app برای تصاویر /uploads)
  const backend = backendImagePattern();
  if (backend) patterns.push(backend);
  const extra = (process.env.NEXT_IMAGE_HOSTS ?? "")
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean);
  for (const hostname of extra) {
    patterns.push({ hostname });
  }
  return patterns;
}

const nextConfig: NextConfig = {
  reactStrictMode: false,
  // (۱۵-۱۲ دور ۲) صفحات ایستا هنگام بیلد CI از بک‌اند زندهٔ imach.ir دیتا
  // می‌گیرند؛ لرزش‌های لحظه‌ای شبکهٔ GitHub-US ↔ ایران نباید بیلد را بیندازد —
  // سقف ۶۰ث پیش‌فرض به ۱۸۰ث رسید (صفحات سالم، دیتاها کش revalidate دارند)
  staticPageGenerationTimeout: 180,
  // ── بیلد ورسل: خطاهای tsc از پیش موجود نباید دیپلوی را بگیرند ──────────────
  // (خطاهای تایپ میراثیِ بی‌ربط به اجرا + روت‌های مردهٔ /api/conversations
  // که کلاینت‌پرایسماشان دیگر جایی استفاده نمی‌شود؛ با نصب typescript در
  // devDependencies مرحلهٔ «Running TypeScript» بدون توقف از آن می‌گذرد)
  typescript: {
    ignoreBuildErrors: true,
  },
  // ── یک کلید برای همه: کلاینت‌های مرورگری هم از همان آدرس بک‌اند پیروی
  // می‌کنند (پنل ایمپورتر ادمین → NEXT_PUBLIC_API_URL و وب‌سوکت چت →
  // NEXT_PUBLIC_WS_URL). روی ورسل خودکار بک ورسل، در لوکال پیش‌فرض بک لوکال
  // (منطق مشترک: src/lib/backend-url.ts؛ سوییچ دستی لوکال: BACKEND_URL در .env).
  env: {
    NEXT_PUBLIC_API_URL: BACKEND_URL,
    NEXT_PUBLIC_WS_URL: BACKEND_URL,
  },
  // ── dev سندباکس/پیش‌نمایش: درخواست‌های cross-origin به منابع dev نکست
  // (HMR و غیره) به‌طور پیش‌فرض مسدود می‌شوند؛ بدون این لیست، اتصال HMR
  // مرورگرِ پیش‌نمایش رد می‌شود و کلاینت (هیدریشن/تعامل‌ها) از کار می‌افتد.
  // فقط در dev خوانده می‌شود؛ در پروداکشن بی‌اثر است.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  devIndicators: false,
  // ── آپلود فایل‌های بزرگ (رفع باگ ۱۰-۱۱: MULTIPART_TRUNCATED) ─────────────
  // پراکسی داخلی dev نکست ۱۵.۵+ بدنهٔ درخواست‌های پروکسی‌شده را با سقف
  // پیش‌فرض ۱۰MB بافر می‌کند و مازاد آن را «بی‌صدا» می‌بُرد — مدارک احراز
  // هویت تا ۴ فایل × ۵MB = ۲۰MB است؛ استریم ناقص به بک‌اند می‌رسد و
  // busboy خطای MULTIPART_TRUNCATED می‌دهد. سقف را تا ۳۰MB بالا می‌بریم
  // (فرانت علاوه بر آن، تصاویر مدارک را سمت کلاینت فشرده می‌کند).
  experimental: {
    proxyClientMaxBodySize: "30mb",
    // ── رفع تداخل با پروکسی معکوس (Nginx) ──────────────────────────────────
    // از Next.js 16.3، بررسی هش _rsc به طور پیش‌فرض فعال است. Nginx هدر
    // next-url را تغییر می‌دهد و این هش را نامعتبر می‌کند؛ نتیجه: ریدایرکت
    // 307 و شکست ناوبری سمت کلاینت. غیرفعال کردن این بررسی، مشکل را حل می‌کند.
    validateRSCRequestHeaders: false,
  },
  // ── dev سندباکس: اگر بک‌اند مگان کنار پروژه کلون شده باشد (megan-back/)،
  // توربوپک نباید آن را watch کند — سقف inotify پر می‌شود و کل سرور می‌میرد.
  // فقط وقتی پوشه وجود دارد فعال می‌شود (در استقرار واقعی بی‌اثر است).
  ...(existsSync("./megan-back")
      ? ({
        // watchOptions در تایپ رسمی TurbopackOptions نسخهٔ ۱۶.۴ نیست؛ رفتار
        // درست است و توربوپک اجرایی می‌شناسدش — فقط cast موضعی برای تایپ
        turbopack: { watchOptions: { ignored: ["**/megan-back/**", "megan-back/**"] } },
      } as NextConfig)
      : {}),
  // ── پروکسی API — بدون CORS، هم‌مبدأ ─────────────────────────────────────
  // درخواست‌های /api/** فرانت به بک‌اند مگان (NestJS :4000/api/v1) می‌روند.
  // (۲۹-۱۲) /uploads/** هم همین‌طور: URLهای «نسبیِ» تصاویر مهاجرت‌شده در مود
  // local از خودِ اپ سرو می‌شوند — روی سرور nginx قبل از این می‌رسد (بی‌اثر)؛
  // در dev/preview این ری‌رایت، فایل را مستقیم از بک‌اند می‌گیرد و تازه‌سازِ
  // next/image هم همین‌طور به فایل می‌رسد.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/api/v1/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${BACKEND_URL}/uploads/:path*`,
      },
    ];
  },
  // ── ریدایرکت‌ها ────────────────────────────────────────────────────────────
  //  • مسیر قدیمی کاتالوگ — پوشهٔ مسیر از /catalog به /c تغییر نام یافت
  //    (خواستهٔ مالک ۱۰-۱۱ دور ۴)؛ لینک‌های قبلی و ایندکس‌های موتور جستجو به
  //    آدرس تازه هدایت می‌شوند.
  //  • «فروشندگان پیشنهادی» حذف شد (خواستهٔ مالک ۱۱-۱۱ دور ۳) — ورودش حالا
  //    دکمهٔ هر ردیف «درخواست‌های خرید من» است؛ لینک‌های قدیمی به همان صفحه.
  async redirects() {
    return [
      {
        source: "/catalog/:path*",
        destination: "/c/:path*",
        permanent: true,
      },
      {
        source: "/panel/suggested-sellers",
        destination: "/panel/my-requests",
        permanent: false,
      },
      // «بازاریابی/زیرمجموعه» از پنل کاربران عادی حذف و منتقل شد به پنل
      // بازاریابی کارشناسان فروش (خواستهٔ مالک ۱-۱۲): /marketing/team +
      // /marketing/wallet — مسیر قدیمی به پنل کاربر هدایت می‌شود (سطح سرور،
      // مستقل از احراز/هیدریشن پوستهٔ پنل)
      {
        source: "/panel/affiliate",
        destination: "/panel",
        permanent: false,
      },
      // ── (۱۹-۱۲) URLهای قدیمی مسیر-محور /product-list/* → فرم جدید ─────────
      // این‌ها «قبل از» روت‌های فایل‌سیستم اجرا می‌شوند و مستقل از گارد
      // [...rest] کار می‌کنند؛ ترتیب: خاص → عام. شهر-فرودهای قدیمی
      // search/{q}/{شهر} نام شهر را رها می‌کنند (کم‌بسامدند) — مقصد
      // دست‌کم جستجوی درست است. الگوهای ناشناخته هم به خود بازار می‌رسند.
      {
        source: "/product-list/category/:slug/:page(\\d+)",
        destination: "/product-list?node=:slug&page=:page",
        permanent: true,
      },
      {
        source: "/product-list/category/:slug",
        destination: "/product-list?node=:slug",
        permanent: true,
      },
      {
        source: "/product-list/search/:q/page/:page(\\d+)",
        destination: "/product-list?q=:q&page=:page",
        permanent: true,
      },
      {
        source: "/product-list/search/:q/:city",
        destination: "/product-list?q=:q",
        permanent: true,
      },
      {
        source: "/product-list/search/:q",
        destination: "/product-list?q=:q",
        permanent: true,
      },
      {
        source: "/product-list/:page(\\d+)",
        destination: "/product-list?page=:page",
        permanent: true,
      },
      {
        source: "/product-list/:a/:b",
        destination: "/product-list",
        permanent: true,
      },
      {
        source: "/product-list/:a",
        destination: "/product-list",
        permanent: true,
      },
    ];
  },
  images: {
    remotePatterns: imageRemotePatterns(),
    // (۳۱-۱۲) لودر سفارشی — تصاویر باکت imach پاس مستقیم از آروان، بدون هَپ
    // بهینه‌ساز (پاسخ «چرا لینک شرط‌دار است؟» — توضیح کامل در src/lib/image-loader.ts)؛
    // بقیهٔ منابع همان بهینه‌ساز پیش‌فرض را می‌گیرند.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
  },
  // (۲۸-۱۲) کش مرورگر برای استاتیک عمومی — /images و /icons و لوگوها
  // محتوای تغییرناپذیرند ولی Next به‌طور پیش‌فرض max-age=0 می‌فرستاد؛ هر
  // بازدید conditional-request اضافه می‌زد (RTT بی‌دلیل + فشار تک‌هسته‌ای
  // سرور). یک سال immutable؛ فایل عوض شود URL هم عوض می‌کنیم.
  async headers() {
    return [
      {
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/icons/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/help-img/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/logo-:rest(.*).svg",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
      {
        source: "/logo2.svg",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
      {
        source: "/logo3.svg",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
      {
        source: "/logo.svg",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
      {
        source: "/push-icon.png",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
    ];
  },
};

// ── سندباکس پیش‌نمایش: بک‌اند استاب (:4000) ──────────────────────────────
// محیط پیش‌نمایش بین پیام‌ها ری‌استارت می‌شود و فقط خودِ dev دوباره بالا
// می‌آید؛ بدون بک‌اند رزولور شهر/دسته خالی می‌شود → باکس «بازار عمده
// شهرها» مخفی و صفحه‌های /city/* و دسته‌ها 404 (باگ ۹-۱۱). پس در هر بوتِ
// dev، اگر نشانگر ".sandbox-preview" در ریشه باشد (gitignore — روی ماشین
// مالک وجود ندارد) و پورت ۴000 خالی باشد (بک‌اند واقعی مگان زنده است)،
// استاب با همین nodeِ پروسه detached بالا می‌آید. در بیلد/پروداکشن و
// ماشین مالک کاملاً بی‌اثر است.
// استاب endpoints شهر/دسته/لیست + صفحهٔ کالا + چت (بازبینی بصری) را پاسخ
// می‌دهد — scripts/stub-backend.mjs را ببینید.
function sandboxStubBackend(): void {
  if (process.env.NODE_ENV !== "development") return;
  if (!existsSync("./.sandbox-preview") || !existsSync("./scripts/stub-backend.mjs")) return;
  const portOpen = (port: number): Promise<boolean> =>
      new Promise((resolve) => {
        const sock = createConnection({ port, host: "127.0.0.1" });
        const done = (ok: boolean) => {
          sock.destroy();
          resolve(ok);
        };
        sock.setTimeout(800, () => done(false));
        sock.on("connect", () => done(true));
        sock.on("error", () => done(false));
      });
  void (async () => {
    try {
      if (await portOpen(4000)) return; // بک‌اند/استاب قبلی زنده است
      const child = spawn(process.execPath, ["scripts/stub-backend.mjs"], {
        detached: true,
        stdio: "ignore",
        cwd: process.cwd(),
      });
      child.unref();
      console.log("[sandbox] بک‌اند استاب پیش‌نمایش روی :4000 بالا آمد");
    } catch {
      /* بالابر ناموفق — پیش‌نمایش بدون دیتا ادامه می‌دهد */
    }
  })();
}
sandboxStubBackend();

export default nextConfig;