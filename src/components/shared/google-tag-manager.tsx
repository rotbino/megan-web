import Script from 'next/script';

/**
 * Google Tag Manager — طبق دستور ثبت GA4 (GTM-TRT5W3J3).
 * در root layout نشسته → یک‌جا برای همهٔ صفحات سرو می‌شود.
 * afterInteractive به‌جای lazyOnload: تحلیل رفتار کاربر نباید تا آخر
 * بارگذاری صفحه صبر کند (هرچه زودتر دیتا لایر پر شود، دادهٔ دقیق‌تر).
 */
export function GoogleTagManager() {
  return (
    <>
      <Script
        id="gtm-load"
        strategy="afterInteractive"
        src="https://www.googletagmanager.com/gtm.js?id=GTM-TRT5W3J3"
        async
      />
      <Script
        id="gtm-boot"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());`,
        }}
      />
    </>
  );
}
