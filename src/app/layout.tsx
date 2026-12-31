import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Providers } from "./providers";
import { Toaster } from "@/components/ui/toaster";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { ReferralCapture } from "@/components/shared/referral-capture";
import { PresenceProvider } from "@/components/shared/presence-provider";
import { PageViewPing } from "@/components/shared/page-view-ping";
import { GoogleTagManager } from "@/components/shared/google-tag-manager";
import { SiteChatWidget } from "@/components/shared/site-chat-widget";
import { BootSplashHider } from "@/components/shared/boot-splash";
import { NavTracker } from "@/components/shared/nav-tracker";
import { ImageFallbackTracker } from "@/components/shared/image-fallback-tracker";
import { BaseDataProvider } from "@/lib/base-data";
import { getCategoryTreeSSR, getProvincesSSR, slimCategoryTreeForSeed } from "@/lib/mock/api";
import { imageSourceMode } from "@/lib/image-host";
import { SITE_URL } from "@/lib/site";
import { makeBootScript } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  other: { enamad: "60858684" },
  metadataBase: new URL(SITE_URL),
  manifest: "/manifest.webmanifest",
  title: {
    default: "آیمچ | بازار خرید و فروش عمده بدون واسطه",
    template: "%s | آیمچ",
  },
  description:
    "آیمچ بازار خرید و فروش عمده است؛ ارتباط مستقیم خریداران و فروشندگان عمده، مشاهده قیمت روز کالاها و ثبت درخواست خرید بدون واسطه.",
  applicationName: "آیمچ",
  keywords: [
    "خرید عمده",
    "فروش عمده",
    "قیمت روز",
    "بازار عمده",
    "خریدار عمده",
    "فروشنده عمده",
    "آیمچ",
    "آیمچ بازار عمده",
    "imach",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: "آیمچ",
    title: "آیمچ | بازار خرید و فروش عمده بدون واسطه",
    description: "ارتباط مستقیم خریداران و فروشندگان عمده در سراسر ایران",
  },
  twitter: {
    card: "summary_large_image",
    title: "آیمچ | بازار خرید و فروش عمده بدون واسطه",
    description: "ارتباط مستقیم خریداران و فروشندگان عمده در سراسر ایران",
  },
  icons: {
    icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png" }],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  // (۳۰-۱۲ خواستهٔ مالک) دکمهٔ «تایید» مودال ورود زیر صفحه‌کلید موبایل نپرَد:
  // اندروید-کروم با این گزینه «چیدمان» را با کیبورد کوچک می‌کند (نه فقط
  // بخش دیداری) ⇒ هر چیزِ چسبیده به پایین صفحه — مثل بات‌شیت ورود — بالای
  // کیبورد می‌آید و دکمه همان لحظه دیده می‌شود (iOS در بات‌شیت با
  // visualViewport بلند می‌شود — bottom-sheet.tsx)
  interactiveWidget: "resizes-content",
};

/**
 * سرویس‌ورکر (اعلان‌ها و PWA) — فقط در پروداکشن ثبت می‌شود.
 * در dev: خودترمیمی — SWهای به‌جامانده از اجرای قبلیِ پروداکشن (next start)
 * و همهٔ کش‌هایشان را پاک می‌کند؛ وگرنه SW قدیمی چیپ‌های کهنه سرو می‌کند و
 * خطای «module factory is not available» می‌گیرد.
 */
function ServiceWorkerRegister() {
  if (process.env.NODE_ENV === "production") {
    return (
      <script
        id="sw-register"
        dangerouslySetInnerHTML={{
          __html: `if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})}`,
        }}
      />
    );
  }
  return (
    <script
      id="sw-unregister"
      dangerouslySetInnerHTML={{
        __html: `(function(){function clean(){try{if('serviceWorker' in navigator){navigator.serviceWorker.getRegistrations().then(function(rs){for(var i=0;i<rs.length;i++)rs[i].unregister()})}if(window.caches&&caches.keys){caches.keys().then(function(ks){for(var i=0;i<ks.length;i++)caches.delete(ks[i])})}}catch(e){}}if(document.readyState==='complete')clean();else window.addEventListener('load',clean)})()`,
      }}
    />
  );
}

/**
 * (۳۰-۱۲ خواستهٔ مالک) اسپلش شروع سایت — «موقعی که سایت هنوز بالا نیامده
 * لوگوی کامل آیمچ را نشان بده». به‌جای صفحهٔ سفید، لوگوی کامل + نوار
 * بارگذاری ظریف وسط صفحه است. همهٔ استایل inline است تا حتی پیش از لود
 * CSS هم درست دیده شود؛ استایل `var(--background)` تم روشن/تیرهٔ
 * theme-boot را به ارث می‌برد. SSR رندر می‌شود و BootSplashHider پس از
 * هیدریشن حذفش می‌کند؛ تایمر پشتیبان اگر هیدریشن نشد محو‌ش می‌کند تا
 * محتوای SSR هرگز زیرش گروگان نماند.
 */
const BOOT_SPLASH = (
  <div
    id="imach-boot"
    aria-hidden="true"
    style={{
      position: "fixed",
      inset: "0",
      zIndex: 2147483000,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: "14px",
      background: "var(--background, #ffffff)",
      transition: "opacity .2s ease",
    }}
  >
    <style
      dangerouslySetInnerHTML={{
        __html: `#imach-boot .imach-boot-bar{width:132px;height:4px;border-radius:999px;background:rgba(195,46,46,.12);overflow:hidden;position:relative}#imach-boot .imach-boot-bar::after{content:'';position:absolute;top:0;bottom:0;width:42%;border-radius:999px;background:var(--primary,#c32e2e);animation:imach-boot-slide 1.1s ease-in-out infinite}@keyframes imach-boot-slide{0%{transform:translateX(-160%)}100%{transform:translateX(240%)}}`,
      }}
    />
    <img
      src="/logo2.svg"
      alt=""
      width={143}
      height={56}
      style={{ height: 56, width: "auto", display: "block" }}
    />
    <span className="imach-boot-bar" />
  </div>
);

/** تایمر پشتیبان حذف اسپلش — اگر هیدریشن JS به هر دلیل انجام نشد (خطا/شکست
 *  باندل)، اسپلش بعد از ~۹ ثانیه به‌هرحال مخفی می‌شود و محتوای SSR دیده می‌شود */
const BOOT_SPLASH_FALLBACK = (
  <script
    id="boot-splash-fallback"
    dangerouslySetInnerHTML={{
      __html: `setTimeout(function(){var e=document.getElementById('imach-boot');if(e){e.style.display='none'}},9000)`,
    }}
  />
);

/**
 * دادهٔ پایهٔ کلاینت (درخت دسته + استان‌ها) — (۳۰-۱۲) به داخل مرز Suspense
 * منتقل شد: تا resolve شدن این فچ‌های layout، شلِ صفحه (همراه اسپلش) فوراً
 * flush می‌شود و «صفحهٔ سفید تا رسیدن درخت» دیگر وجود ندارد. کش‌ها همان
 * قبلی‌اند (revalidate ۳۶۰۰) پس در حالت گرم هزینه‌اش تقریباً صفر است.
 */
async function BaseData({ children }: { children: React.ReactNode }) {
  const [tree, provinces] = await Promise.all([
    getCategoryTreeSSR(3600),
    getProvincesSSR(3600),
  ]);
  const treeSeed = tree ? slimCategoryTreeForSeed(tree) : undefined;
  return (
    <BaseDataProvider tree={treeSeed} provinces={provinces ?? undefined}>
      <div className="flex min-h-screen flex-col">{children}</div>
      <MobileBottomNav />
      {/* (۲۴-۱۲) چت عمومی سایت — (۳۰-۱۲ خواستهٔ مالک) فقط صفحهٔ اول؛
          صفحهٔ کاتالوگ آیکون خودش را دارد که به چت فروشنده وصل است */}
      <SiteChatWidget />
      <PresenceProvider />
      <PageViewPing />
    </BaseDataProvider>
  );
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // (۲۹-۱۲) مود سوییچ تصاویر (arvan/local) برای سمت کلاینت — چون
  // IMAGE_SOURCE فقط سمت سرورِ runtime خوانده می‌شود (سوییچ = .env + ری‌استارت،
  // بدون rebuild)، مقدارش با همین اسکریپت به HTML تزریق می‌شود تا رزالور
  // تصاویر (lib/image-host) در HTML سرور و کلاینت هم‌ارزش بماند.
  const imgMode = imageSourceMode();

  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body className="font-sans antialiased bg-background text-foreground">
        {/* تم روشن/تیره + رنگ برند — قبل از رندر بدنه اعمال می‌شود تا
            هیچ فلشِ سفید دیده نشود؛ کلاس/استایل روی <html> با suppressHydrationWarning
            پوشش داده شده است. پیاده‌سازی واحد پالت داخل خود اسکریپت است.
            (۲۸-۱۲) رنگ برند ثابت «قرمز دیواری» — هاردکد در lib/theme. */}
        <script id="theme-boot" dangerouslySetInnerHTML={{ __html: makeBootScript() }} />
        {/* (۲۹-۱۲) مود منبع تصاویر — تزریق پیش از رندر برای هم‌ارزنی SSR/کلاینت */}
        <script
          id="image-source-boot"
          dangerouslySetInnerHTML={{ __html: `window.__IMACH_IMAGE_SOURCE__=${JSON.stringify(imgMode)};` }}
        />
        {/* (۳۰-۱۲) اسپلش شروع + تایمر پشتیبان — اولین چیزی که دیده می‌شود */}
        {BOOT_SPLASH}
        {BOOT_SPLASH_FALLBACK}
        {/* Google Tag Manager (GTM-TRT5W3J3) — یک‌جا برای همهٔ صفحات */}
        <GoogleTagManager />
        <Providers>
          <Suspense fallback={null}>
            <BaseData>{children}</BaseData>
          </Suspense>
          {/* (۳۰-۱۲) حذف اسپلش بعد از هیدریشن — کنار بقیهٔ افکت‌های سراسری */}
          <BootSplashHider />
          {/* (۳۱-۱۲) ردیاب ناوبری درون‌برنامه‌ای — تصمیم back/فالبک دکمه‌های
              بازگشت؛ باید در layout بنشیند تا کاتالوگ (بدون هدر آیمچ) هم
              ناوبری‌هایش شمرده شود */}
          <NavTracker />
          {/* (۳۱-۱۲) فالبک سراسری تصاویر: بایت روی باکت آروان نبود →
              همان لحظه یک‌بار از دیسک ایمچ — تصویر هیچ‌وقت خالی نمی‌ماند */}
          <ImageFallbackTracker />
          {/* کد رفرال بازاریاب از لینک دعوت (?ref=) — کوکی ۹۰ روزه */}
          <ReferralCapture />
          <Toaster />
        </Providers>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
