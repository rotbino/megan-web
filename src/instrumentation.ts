/**
 * گرم‌کردن کش صفحهٔ فیلتر پیشرفته (خواستهٔ مالک ۱۵-۱۲ دور ۲: «گرم کردن رو
 * درست کن — البته دقت کن رم سرور من فقط ۳ گیگه») — الگوی «خود-گرم‌کن»:
 *
 *  ریشهٔ مشکل: بعد از هر دیپلوی (pm2 restart) کش ماژول-سطح صفحهٔ فیلتر
 *  (لیست/درخت/استان‌ها با TTL ۵-۳۰ دقیقه) و کش بک‌اند خالی است؛ «اولین»
 *  بازدیدکنندهٔ هر گره سرد، کوئری سرد ۵-۸ ثانیه‌ای بک‌اند را می‌پردازد.
 *
 *  راه‌حل سبک برای رم ۳ گیگ: همین پروسهٔ نکست، بلافاصله بعد از بالا آمدن،
 *  چند «خود-درخواستِ» لوکال‌هاست می‌زند تا همان مسیر واقعی کاربر
 *  (SSR + prefetch سرور + کش بک‌اند) از پیش گرم شود؛ بعد هر ۴ دقیقه —
 *  کمی زودتر از TTL ۵ دقیقه‌ای — دوباره تازه می‌کند تا کش هرگز سرد نشود
 *  (الگوی stale-while-revalidate خودِ صفحه، TTFB را قربانی نمی‌کند).
 *
 *  هزینهٔ رم: صفر نگه‌داری — فقط چند fetch درون-پروسه‌ای (بدون پروسهٔ
 *  اضافه، بدون حافظهٔ اضافه؛ نتیجه‌ها در همان کش موجودِ صفحه می‌نشیند).
 *  هزینهٔ شبکه: ~۲ درخواست در هر ۴ دقیقه به لوکال‌هاست/بک‌اند.
 *
 *  فهرست مسیرها با IMACH_WARM_PATHS قابل تنظیم است (پیش‌فرض: صفحهٔ بازار
 *  و دستهٔ خوراکی — نمونهٔ مالک). فقط در production اجرا می‌شود؛ در build
 *  و dev بی‌اثر است و هرگز بالای سرور را نگه نمی‌دارد (unref).
 */

export async function register(): Promise<void> {
  // فقط ران‌تایم node در production — نه build، نه edge، نه dev
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.NODE_ENV !== 'production') return;
  if (process.env.NEXT_PHASE === 'phase-production-build') return;
  if (process.env.IMACH_WARM_DISABLE === '1') return;

  const port = process.env.PORT || '3000';
  const base = `http://127.0.0.1:${port}`;
  const paths = (process.env.IMACH_WARM_PATHS ?? '/product-filter,/product-filter?node=food')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  /** یک دور گرم‌کردن — sequential و آرام؛ redirect هم دنبال نمی‌شود (30x ok) */
  const warmOnce = async (): Promise<void> => {
    for (const path of paths) {
      try {
        const res = await fetch(base + path, {
          redirect: 'manual',
          headers: { 'user-agent': 'imach-warmup' },
          signal: AbortSignal.timeout(30_000),
        });
        void res; // بدنه خوانده نمی‌شود — هدف فقط گرم‌کردن زنجیرهٔ کش است
      } catch {
        // سرور هنوز بالا نیامده یا خطای موقتی — دورهٔ بعد دوباره
      }
    }
  };

  // register نباید منتظر بماند (ممکن است سرور هنوز listener باز نکرده باشد؛
  // اگر همین‌جا منتظر خودِ خودمان بنشینیم deadlock می‌شود) — پس asynchronous
  void (async () => {
    // بالا آمدن سرور — حداکثر ~۹۰ ثانیه با فاصلهٔ ۳ ثانیه‌ای صبر کن
    for (let i = 0; i < 30; i++) {
      try {
        const res = await fetch(base + '/', { signal: AbortSignal.timeout(5_000) });
        if (res.ok || res.status < 500) break;
      } catch {
        /* هنوز بالا نیامده */
      }
      await new Promise((r) => setTimeout(r, 3_000));
    }
    await warmOnce();
  })();

  // تازه‌سازی دوره‌ای — کمی زودتر از TTL کش ۵ دقیقه‌ای لیست (SWR صفحه)
  const timer = setInterval(() => {
    void warmOnce();
  }, 4 * 60_000);
  timer.unref?.();
}
