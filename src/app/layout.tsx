import type { Metadata, Viewport } from "next";
import { Providers } from "./providers";
import { Toaster } from "@/components/ui/toaster";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { ReferralCapture } from "@/components/shared/referral-capture";
import { PresenceProvider } from "@/components/shared/presence-provider";
import { PageViewPing } from "@/components/shared/page-view-ping";
import { GoogleTagManager } from "@/components/shared/google-tag-manager";
import { SiteChatWidget } from "@/components/shared/site-chat-widget";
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
};

/**
 * سرویس‌ورکر (اعلان‌ها و PWA) — فقط در پروداکشن ثبت می‌شود.
 * در dev: خودترمیمی — SWهای به‌جامانده از اجرای قبلیِ پروداکشن (next start)
 * و همه‌ی کش‌هایشان را پاک می‌کند؛ وگرنه SW قدیمی چیپ‌های کهنه سرو می‌کند و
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

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // داده‌های پایه (درخت دسته + استان‌ها) — یک fetch سرورِ کش‌شده برای کل اپ.
  // به کلاینت seed می‌شوند تا هیدریشن با HTML سرور یکسان باشد (رفع React #418
  // و CLS ۰.۴ ناشی از بازتولید کل درخت) و مگامنو/سایدبار از اول پُر رندر شوند.
  // در صفحات ایستا با revalidate صفحه در build پخته می‌شود؛ در خطا undefined → fetch کلاینت.
  // (۲۸-۱۲ برندبوک v8) رنگ برند ثابت «قرمز دیواری» در کد است — دیگر از
  // سرور (SiteSetting.brandTheme) نمی‌آید و fetch حذف شد.
  // (۲۸-۱۲) درخت به‌صورت «لاغر» seed می‌شود (~۴۰٪ کوچکتر): فیلدهای
  // example/score/parentId/min/key فقط UI عمومی را سنگین می‌کردند؛
  // سرور و کلاینت هر دو همین نسخه را می‌بینند → هیدریشن همچنان یکسان.
  const [tree, provinces] = await Promise.all([
    getCategoryTreeSSR(3600),
    getProvincesSSR(3600),
  ]);
  const treeSeed = tree ? slimCategoryTreeForSeed(tree) : undefined;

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
        {/* Google Tag Manager (GTM-TRT5W3J3) — یک‌جا برای همهٔ صفحات */}
        <GoogleTagManager />
        <Providers>
          <BaseDataProvider tree={treeSeed} provinces={provinces ?? undefined}>
            <div className="flex min-h-screen flex-col">{children}</div>
            <MobileBottomNav />
            {/* (۲۴-۱۲) چت عمومی سایت — ویجت شناور صفحات عمومی؛ خودش مسیرهای
                خصوصی (پنل/محصول/ادمین/چت) را تشخیص می‌دهد و مخفی می‌شود */}
            <SiteChatWidget />
            {/* کد رفرال بازاریاب از لینک دعوت (?ref=) — کوکی ۹۰ روزه */}
            <ReferralCapture />
            <PresenceProvider />
            <PageViewPing />
            <Toaster />
          </BaseDataProvider>
        </Providers>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
