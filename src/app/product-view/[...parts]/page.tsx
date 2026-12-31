import { Suspense } from 'react';
import { imgSrc, imgSrcAbsolute } from '@/lib/image-host';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import {
  BadgeCheck,
  BookOpen,
  Eye,
  EyeOff,
  Home,
  MapPin,
  Package,
  Phone,
  Store,
  Trash2,
  User,
} from 'lucide-react';
import { ProductHeader } from '@/components/products/product-header';
import { JsonLd } from '@/components/shared/json-ld';
import { ProductPrice } from '@/components/shared/product-price';
import { ConsumerPriceBox } from '@/components/shared/consumer-price-box';
import { PhoneReveal } from '@/components/shared/phone-reveal';
import { OldAdBadge, PremiumSellerBadge } from '@/components/shared/badges';
import { SaveFollowButton } from '@/components/panel/follow/save-follow-button';
import { ProductViewPing } from '@/components/shared/product-view-ping';
import { ChatDialog } from '@/components/products/chat-dialog';
import { ProductGallery } from '@/components/products/product-gallery';
import { ShareButton } from '@/components/products/share-button';
import { ProductReviews } from '@/components/products/product-reviews';
import { SellerProductsRail } from '@/components/products/seller-products-rail';
import { SellerCtaBox } from '@/components/products/seller-cta-box';
import { SimilarProducts } from '@/components/products/similar-products';
import { RelatedSearches } from '@/components/products/related-searches';
import { SellerOnlineBadge } from '@/components/products/seller-online-badge';
import { SellerRatingBadge } from '@/components/products/seller-rating-badge';
import { MobileContactBar } from '@/components/products/mobile-contact-bar';
import { ProductContactFooter } from '@/components/products/product-contact-footer';
import { ArrowLeftIcon } from '@/components/shared/pascal-icons';
import { LazyOnView } from '@/components/shared/lazy-on-view';
import {
  RailSkeleton,
  RelatedLinksSkeleton,
  ReviewsSkeleton,
  SimilarSkeleton,
} from '@/components/shared/page-skeletons';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { stockFa, toFa, priceFa, descToText } from '@/lib/format';
import { cn } from '@/lib/utils';
import { getCategoryTreeSSR, getRelatedProductsSSR, slimRelatedForSeed } from '@/lib/mock/api';
import { findCategoryPath } from '@/lib/categories';
import { apiBase, joinUrl, serverPost } from '@/lib/api/client';
import { chainAttrs, chainOf, type CatalogV2Tree } from '@/lib/catalog-v2';
import { productViewUrl, isCanonicalProductPath, type ProductUrlInfo } from '@/lib/product-url';
import { SITE_URL } from '@/lib/site';
import type { Product } from '@/lib/types';

interface Props {
  params: Promise<{ parts: string[] }>;
}

/**
 * (۲۱-۱۲ خواستهٔ مالک) روت کچ‌آل: همهٔ شکل‌های قدیمی و جدید پذیرفته
 * می‌شوند و ۳۰۸ دائمی به کنونیکال می‌روند — ورود فقط با id ممکن است
 * (/product-view/157120)، لینک‌های ایندکس‌شدهٔ /-/-/id اعتبارشان
 * بدون‌کاهش منتقل می‌شود و URL رسمی عنوان + گروه + نوع دارد (سئو).
 *  • /product-view/{id}
 *  • /product-view/-/-/{id}                (قدیمی — پاسکال-کپی)
 *  • /product-view/{slug}/{v2Key}/{id}     (فرمت ۲۶-۱۱)
 *  • /product-view/{عنوان}/{گروه}/{نوع}/{id}  (کنونیکال جدید)
 */
function parseIdFromParts(parts: string[]): number | null {
  if (!parts?.length || parts.length > 6) return null;
  const last = parts[parts.length - 1];
  if (!/^\d{1,12}$/.test(last)) return null;
  return Number(last);
}

/** SSR — دیتای زنده از بک‌اند مگان (عمومی، بدون توکن).
 *  فالبک ماک حذف شد — آگهی فقط از دیتابیس واقعی می‌آید؛ نبود = ۴۰۴. */
async function getProduct(id: number): Promise<Product | null> {
  try {
    const res = await fetch(joinUrl(apiBase(), '/products/getProductById'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
      // ISR سبک: صفحه هر ۶۰ ثانیه بازتولید می‌شود (سرعت + تازگی)؛ تگ
      // product-view:{id} هم هست تا حذف/«عدم نمایش» از سمت بک‌اند با وبهوک
      // /api/revalidate فوراً ابطال شود (رفع «آگهیِ حذف‌شده هنوز فعال دیده می‌شد»)
      next: { revalidate: 60, tags: [`product-view:${id}`] },
    });
    const json = (await res.json()) as { status: boolean; data: Record<string, unknown> };
    if (!json?.status || !json.data) return null;
    const p = json.data as unknown as {
      id: number; productName: string; slug: string; description: string;
      stock: number; minSalePrice: number; minSaleAmount: number; unit: string;
      categoryId: number; categoryName: string; subCategoryId: number; subCategoryName: string;
      v2Key?: string | null; v2Path?: string[]; v2LeafName?: string | null;
      provinceId: number; provinceName: string; cityId: number; cityName: string;
      myuserId: string; seller: { id: string; userName: string; firstName: string; lastName: string; activePakageType: number; isVerified: boolean; avatarUrl?: string | null };
      isLadder: boolean; isElevated?: boolean; hasVideo: boolean; isOld: boolean; viewCount: number;
      createdAt: string; updatedAt: string; photos: string[]; photoThumbs?: string[];
      features?: Array<{ key: string; value: string }>;
    };
    return {
      ...p,
      isElevated: p.isElevated ?? false,
      photoThumbs: p.photoThumbs ?? p.photos,
      seller: { ...p.seller, activePakageType: p.seller.activePakageType ?? 0 },
    } as Product;
  } catch {
    // بک‌اند در دسترس نیست — دیتای ماک وجود ندارد؛ صفحه ۴۰۴ می‌شود
    return null;
  }
}

/** آدرس مطلق برای OG/JSON-LD — از رزالور مشترک (lib/image-host): نسبی‌ها در
 * مود arvan به باکت آروان و در local به دامنهٔ سایت وصل می‌شوند؛ مطلق‌ها دست‌نخورده */
function absoluteUrl(url: string): string {
  return imgSrcAbsolute(url);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { parts } = await params;
  const id = parseIdFromParts(parts);
  if (!id) return { title: 'محصول یافت نشد' };
  const product = await getProduct(id);
  if (!product) return { title: 'محصول یافت نشد' };

  const city = product.cityName.trim();
  const sellerName = `${product.seller.firstName} ${product.seller.lastName}`.trim();
  const leafName = product.v2LeafName ?? product.subCategoryName;
  // (۲۱-۱۲) کنونیکال = URL رسمی جدید (عنوان/گروه/نوع/id) — هر ورودی شنی
  // با ۳۰۸ به همین می‌رسد؛ سیگنال‌های سئو روی یک URL جمع می‌شوند
  const canonical = productViewUrl(product as ProductUrlInfo);
  // عنوان عمده‌محور (RULES.md §۴): فروش عمده {کالا} در {شهر} | قیمت عمده — آیمچ
  const title = `فروش عمده ${product.productName} در ${city} | قیمت عمده ${leafName}`;
  const description =
    `خرید عمده ${product.productName} از ${sellerName} در ${city}، ${product.provinceName}؛ ` +
    `موجودی ${stockFa(product.stock, product.unit)}، حداقل سفارش ${stockFa(product.minSaleAmount, product.unit)}. ` +
    `قیمت روز ${leafName} و تماس مستقیم با فروشنده در بازار عمده آیمچ.`;

  return {
    title,
    description,
    keywords: [
      `خرید عمده ${product.productName}`,
      `قیمت عمده ${product.productName}`,
      `فروش عمده ${product.productName}`,
      `خرید عمده ${leafName} در ${city}`,
      `فروش عمده ${leafName} در ${product.provinceName}`,
      `خرید عمده ${leafName}`,
      `${sellerName}`,
      `${sellerName} ${city}`,
      'بازار عمده',
      'آیمچ',
    ],
    alternates: { canonical },
    // (۲۲-۱۲ سئو) آگهیِ حذف‌شده از ایندکس خارج می‌شود (noindex + follow تا
    // اعتبار لینک‌هایش به محصولات مشابه نشت کند) ولی «عدم‌نمایش» موقت
    // ایندکس را نگه می‌دارد تا با بازگشت آگهی، رتبه حفظ شده باشد
    ...(product.status === 'deleted' ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title,
      description,
      type: 'website',
      url: `${SITE_URL}${canonical}`,
      siteName: 'آیمچ',
      images: product.photos.slice(0, 3).map((ph) => ({ url: absoluteUrl(ph) })),
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

/** محصولات مشابه — سکشن استریمی (خواستهٔ مالک ۱۸-۱۱): fetch صفحهٔ ۱ دیگر
 *  «شل» صفحه را بلاک نمی‌کند؛ داخل Suspense بعد از مشخصات کالا استریم می‌شود
 *  و همچنان سرور-رندر و داخل HTML می‌ماند (سئو حفظ شد). صفحات بعد در کلاینت
 *  با اسکرول/دکمهٔ «نمایش بیشتر» (خواستهٔ مالک ۱۶-۱۱) — pageSize باید با
 *  PAGE_SIZE کامپوننت (۲۰) یکی باشد؛ کش ۶۰s هم‌گام خود صفحه
 *  (۲۸-۱۲) اول صفحه فقط ۱۲ آیتمِ «لاغر» (بدون description/عکس‌های دوم+)
 *  در HTML می‌نشیند — جزئیاتِ خودِ کالا بدون رقیب نمایش داده می‌شود و
 *  مشابه‌ها سبک‌اند؛ صفحه‌های بعد کامل از API می‌آیند. */
async function SimilarSection({ product, basePath }: { product: Product; basePath: string }) {
  const relatedPage1 = await getRelatedProductsSSR(product, 1, 12, 60);
  const slim =
    relatedPage1 && { ...relatedPage1, items: relatedPage1.items.map(slimRelatedForSeed) };
  return <SimilarProducts product={product} basePath={basePath} initialData={slim} />;
}

export default async function ProductViewPage({ params }: Props) {
  const { parts } = await params;
  const id = parseIdFromParts(parts);
  if (!id) notFound();

  // (۲۱-۱۲ خواستهٔ مالک: «سرعت از نظر تجربهٔ مشتری مهم‌تر است») — دیتای
  // محصول و درخت دسته موازی خوانده می‌شوند؛ درخت با کش layout هم‌رسان
  // است و هزینه‌اش تقریباً صفر است.
  const [product, catTree] = await Promise.all([getProduct(id), getCategoryTreeSSR(3600)]);
  if (!product) notFound();

  // ورودی غیرکنونیکال → ۳۰۸ دائمی به کنونیکال (عنوان/گروه/نوع/id):
  // لینک‌های قدیمی گوگل (/-/-/id و …) اعتبارشان منتقل می‌شود
  if (!isCanonicalProductPath(parts, product as ProductUrlInfo)) {
    permanentRedirect(productViewUrl(product as ProductUrlInfo));
  }

  const city = product.cityName.trim();
  const sellerName = `${product.seller.firstName} ${product.seller.lastName}`.trim();
  // (۲۱-۱۲) URL رسمی از منبع واحد — همهٔ لینک‌ها/سایت‌مپ همین را می‌سازند
  const productUrl = productViewUrl(product as ProductUrlInfo);
  // توضیحات → متن سادهٔ چندخطی: <hr/> جداکنندهٔ خطوط پاسکال به خط نو می‌افتد
  // و تگ/موجودیت HTML دیگری در UI یا JSON-LD دیده نمی‌شود (خواستهٔ مالک ۱۴-۱۱)
  const plainDesc = descToText(product.description);

  // (۲۲-۱۲ خواستهٔ مالک — سئو) آگهیِ پنهان/حذف‌شده: صفحه به‌جای ۴۰۴ زنده
  // می‌ماند تا ورودیِ گوگل بنر توضیح + محصولات مشابه ببیند؛ تماس/چت/ذخیره
  // بسته می‌شوند و کاربر به فروشندگان دیگر همان کالا هدایت می‌شود.
  const isDeleted = product.status === 'deleted';
  const isPaused = !isDeleted && product.ownerPaused === true;
  const isHidden = isDeleted || isPaused;

  // ─── زنجیرهٔ کامل دسته از ریشهٔ درخت (خواستهٔ مالک ۱۷-۱۱) ───
  const catPath = catTree && product.v2Key ? findCategoryPath(catTree, product.v2Key) : null;

  // (۱۹-۱۲) breadcrumbها مستقیم به همان دسته در بازار (/product-list) — slug == key v2
  const categoryHref = (nameOrSlug: string) =>
    `/product-list?node=${encodeURIComponent(nameOrSlug)}`;

  interface Crumb {
    name: string;
    href: string;
  }

  const crumbs: Crumb[] = [];
  if (catPath && catPath.length > 0) {
    // مسیر کامل ریشه → زیردسته: [مواد غذایی، لبنیات، ماست]
    for (const c of catPath) {
      crumbs.push({ name: c.categoryName, href: categoryHref(c.slug) });
    }
  } else if (product.v2Key && product.v2Path?.length) {
    // درخت در دسترس نیست — مسیر v2 از خود آگهی (کلیدهای هر سطح = پیشوند تجزیه‌شده)
    const chain = product.v2Key.split('.');
    product.v2Path.forEach((name, i) => {
      crumbs.push({ name, href: categoryHref(chain.slice(0, i + 1).join('.')) });
    });
  } else {
    // آگهی بدون نگاشت v2 — مسیر قدیمی پاسکال (فالبک امن)
    crumbs.push({ name: 'همه دسته ها', href: '/product-list' });
    crumbs.push({ name: product.categoryName, href: categoryHref(product.categoryName) });
    crumbs.push({ name: product.subCategoryName, href: categoryHref(product.subCategoryName) });
  }

  // ─── ویژگی‌های کالا (خواستهٔ مالک ۱۹-۱۲ — «در عوضِ» بازگشت به لیست) ───
  // فقط مقادیر پرشده نمایش می‌آیند: نه لیبلِ خالی، نه مقدارِ خالی. برچسب
  // فارسی هر کلید از درخت تاکسونومی (زنجیرهٔ دستهٔ همین آگهی) می‌آید — کلیدهای
  // تاریخی/فارسی خودِ کلید نمایش داده می‌شود. درخت فقط وقتی آگهی ویژگی
  // پرشده دارد خوانده می‌شود و کش همان getTree عمومی (layout/بازار) را به
  // اشتراک می‌گذارد — فچ اضافه‌ای نمی‌رود.
  const filledFeatures = (product.features ?? []).filter((x) => x?.value?.trim());
  const attrRows: Array<{ label: string; value: string }> = [];
  if (filledFeatures.length) {
    const rawTree = await serverPost<CatalogV2Tree>('/catalog/v2/getTree', {}, 3600).catch(
      () => undefined,
    );
    const chain = rawTree && product.v2Key ? chainOf(rawTree.roots, product.v2Key) : [];
    // (۲۱-۱۲) برچسب + واحد جدا برای ویژگی‌های عددی (خواستهٔ مالک: واحد
    // مستقل از مقدار) + پاک‌سازی کلیدهای یتیمِ لاتینِ نسل‌های قدیمی
    // تعریف (مثل proc) که دیگر در تعریف دسته نیستند و نباید خام دیده شوند
    const chainAttrsList = chainAttrs(chain);
    const labelOf = new Map(chainAttrsList.map((a) => [a.key, a.label] as const));
    const unitOf = new Map(
      chainAttrsList.filter((a) => a.type === 'number').map((a) => [a.key, a.unit ?? ''] as const),
    );
    const knownKeys = new Set(chainAttrsList.map((a) => a.key));
    const knownLabels = new Set(chainAttrsList.map((a) => a.label));
    const seen = new Set<string>();
    for (const f of filledFeatures) {
      if (seen.has(f.key)) continue;
      seen.add(f.key);
      // کلید یتیمِ لاتین (تعریف حذف‌شده) — نمایش نده؛ کلید فارسی قدیمی (مثل
      // «برند») که کاربر خودش نوشته محترم است
      const isLatinKey = /^[\w .:-]+$/.test(f.key) && !/[\u0600-\u06FF]/.test(f.key);
      if (isLatinKey && !knownKeys.has(f.key)) continue;
      const label = (knownLabels.has(f.key) ? f.key : labelOf.get(f.key) ?? f.key).trim();
      if (!label) continue;
      const unit = unitOf.get(f.key);
      attrRows.push({ label, value: unit ? `${f.value.trim()} ${unit}` : f.value.trim() });
    }
  }

  const info = [
    { icon: User, label: 'نام فروشنده', value: sellerName },
    { icon: MapPin, label: 'آدرس', value: `${product.provinceName} — ${city}` },
    { icon: Package, label: 'میزان موجودی', value: stockFa(product.stock, product.unit) },
    { icon: BadgeCheck, label: 'حداقل سفارش', value: stockFa(product.minSaleAmount, product.unit) },
  ] as const;

  // پرسش‌های متداول — فقط از دیتای واقعی همین آگهی (سئو + شفافیت خریدار)
  const faqs = [
    {
      q: `قیمت عمده ${product.productName} چقدر است؟`,
      a: product.minSalePrice
        ? `کف قیمت هر ${product.unit} از ${priceFa(product.minSalePrice)} شروع می‌شود؛ قیمت نهایی توافقی است و برای مذاکرهٔ خرید عمده مستقیم با ${sellerName} تماس بگیرید.`
        : `قیمت توافقی است؛ برای اطلاع از قیمت روز ${product.productName} با ${sellerName} در ${city} تماس بگیرید.`,
    },
    {
      q: `حداقل سفارش چقدر است؟`,
      a: `حداقل سفارش این فروشنده در هر معامله ${stockFa(product.minSaleAmount, product.unit)} است و در حال حاضر ${stockFa(product.stock, product.unit)} موجودی آمادهٔ فروش دارد.`,
    },
    {
      q: `فروشنده کجاست و چطور با او در تماس شوم؟`,
      a: `${sellerName} در ${city}، استان ${product.provinceName} فعالیت دارد؛ از همین صفحه می‌توانید چت کنید یا با ثبت‌نام/ورود، شماره تماس را دریافت کنید.`,
    },
    {
      q: `چطور خودم آگهی فروش عمده ثبت کنم؟`,
      a: `ثبت آگهی فروش عمده در آیمچ رایگان است؛ با شماره موبایل وارد شوید، دسته و نوع کالا را انتخاب کنید و آگهی شما همان روز در معرض دید خریداران عمده قرار می‌گیرد.`,
    },
  ];

  return (
    <>
      {/* (۳۰-۱۲ خواستهٔ مالک) هدر اختصاصی صفحهٔ آگهی — عنوان + اشتراک‌گذاری؛
          بدون باکس سرچ هدر آیمچ (این صفحه سند آگهی است، نه صفحهٔ بازار) */}
      <ProductHeader title={`فروش عمده ${product.productName}`} url={productUrl} />
      {/* بازدید واقعی فقط برای آگهیِ فعال/در دسترس شمرده می‌شود (سمت بک‌اند
          هم گارد دارد — اینجا فقط درخواست اضافه را هم نمی‌زنیم) */}
      {!isHidden && <ProductViewPing productId={product.id} />}
      <main className="flex-1">
        <div className="mx-auto max-w-7xl px-4 pt-4 lg:px-6">
          {/* ─── نوار ناوبری بالا (بردکرامب) — عین پاسکال ─── */}
          <nav aria-label="مسیر صفحه" className="no-scrollbar mb-3 flex h-9 items-center gap-1 overflow-x-auto text-[13px] md:text-sm">
            {crumbs.map((c, i) => (
              <span key={`${c.href}-${i}`} className="flex shrink-0 items-center gap-1">
                {i > 0 && <ArrowLeftIcon size={16} className="shrink-0 text-muted-foreground/60" aria-hidden />}
                <Link
                  href={c.href}
                  className="flex shrink-0 items-center gap-1 whitespace-nowrap text-muted-foreground hover:text-primary"
                >
                  {i === 0 && <Home size={15} className="shrink-0" aria-hidden />}
                  {c.name}
                </Link>
              </span>
            ))}
            <ArrowLeftIcon size={16} className="shrink-0 text-muted-foreground/60" aria-hidden />
            <span className="shrink-0 whitespace-nowrap font-bold text-foreground" aria-current="page">
              {product.productName}
            </span>
          </nav>
        </div>
        {/* (۲۲-۱۲ خواستهٔ مالک — سئو) بنر حالت پنهان: ورودی گوگل به‌جای ۴۰۴
            همین را می‌بیند و به فروشندگان دیگر همان کالا هدایت می‌شود؛
            حذف‌شده از ایندکس بیرون می‌رود (noindex) و «عدم‌نمایش» موقت به
            حساب آگهی می‌ماند (بازگشتِ بدون‌هزینهٔ رتبه) */}
        {isHidden && (
          <div className="mx-auto max-w-7xl px-4 pb-4 lg:px-6">
            <div
              className={cn(
                'flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3',
                isPaused ? 'border-amber-300 bg-amber-50/80' : 'border-red-200 bg-red-50/60',
              )}
            >
              <div className="flex min-w-0 items-start gap-2.5">
                {isPaused ? (
                  <EyeOff size={18} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
                ) : (
                  <Trash2 size={18} className="mt-0.5 shrink-0 text-red-600" aria-hidden />
                )}
                <div className="min-w-0">
                  <p
                    className={cn(
                      'text-sm font-extrabold',
                      isPaused ? 'text-amber-800' : 'text-red-700',
                    )}
                  >
                    {isPaused
                      ? 'این محصول فعلاً توسط فروشنده غیرفعال (عدم نمایش) شده است.'
                      : 'این محصول توسط فروشنده حذف شده است.'}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {isPaused
                      ? 'فروشنده این آگهی را موقتاً از آیمچ کنار گذاشته و فعلاً امکان استعلام و خرید از آن نیست.'
                      : 'این آگهی دیگر فعال نیست و از نتایج بازار کنار رفته است.'}{' '}
                    از محصولات مشابه و فروشندگان دیگر پایین همین صفحه بازدید کنید.
                  </p>
                </div>
              </div>
              <Button asChild size="sm" variant="outline" className="shrink-0 rounded-md text-xs">
                <Link
                  href={categoryHref(product.v2Key ?? product.subCategoryName)}
                  title={`فهرست فروشندگان و آگهی‌های فعال ${product.v2LeafName ?? product.subCategoryName}`}
                >
                  فروشندگان دیگر {product.v2LeafName ?? product.subCategoryName}
                </Link>
              </Button>
            </div>
          </div>
        )}
        <div
          className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 pb-6 lg:grid-cols-[1fr_360px] lg:px-6"
        >
          {/* ستون اصلی */}
          <div className="space-y-6">
            <div className="grid gap-6 sm:grid-cols-[minmax(0,420px)_1fr]">
              {/* گالری سوییپی — بدون تامبنیل؛ فلش + نقطه (بدون نوشته) و
                  کلیک = تمام‌صفحه (خواستهٔ مالک ۴-۱۱) */}
              <ProductGallery
                photos={product.photos}
                alt={`فروش عمده ${product.productName} در ${city}`}
                isLadder={product.isLadder}
                hasVideo={product.hasVideo}
                priority
                sizes="(max-width: 640px) 100vw, 420px"
              />

              <div className="space-y-4">
                {/* عنوان آگهی فروش — «فروش عمده …» (خواسته مالک ۲-۱۱: خرید زدی؛
                    آگهی فروش است)؛ آیکون‌های اشتراک/نشان پایین‌تر کنار هم‌اند */}
                <h1 className="text-xl font-bold leading-8 sm:text-2xl">
                  فروش عمده {product.productName}
                </h1>
                {product.isOld && <OldAdBadge />}

                <ul className="grid gap-2.5 rounded-md border bg-card p-4 text-sm">
                  {info.map(({ icon: Icon, label, value }) => (
                    <li key={label} className="flex items-center gap-2.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-primary/10 text-primary">
                        <Icon size={15} />
                      </span>
                      <span className="text-muted-foreground">{label}:</span>
                      <span className="font-bold">{value}</span>
                    </li>
                  ))}
                </ul>

                <ProductPrice product={product} variant="page" />

                {/* (۳۰-۱۲ سلام‌تامین) قیمت مصرف‌کننده + سود خرید و فروش +
                    جدول تخفیف پله‌ای — فقط وقتی فروشنده اعلام کرده؛ مهمان
                    همان گیت «مشاهده قیمت» را می‌بیند */}
                <ConsumerPriceBox product={product} />

                {/* بازدید + ذخیره در پیگیری‌ها و اشتراک‌گذاری — دو آیکون بزرگ ۴۴px کنار هم
                    (خواستهٔ مالک ۲-۱۱: اشتراک از رو‌به‌روی عنوان آمد کنار ذخیره؛
                    بزرگ‌تر و واضح‌تر — هدف لمسی RULES.md §۱) — خریدار آگهی را در پروندهٔ
                    پیگیری خود ذخیره می‌کند (CRM خریدار، خواستهٔ مالک ۶-۱۱) */}
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Eye size={13} /> {toFa(product.viewCount)} بازدید
                  </p>
                  <div className="flex items-center gap-2">
                    <ShareButton url={productUrl} title={`فروش عمده ${product.productName} در ${city}`} />
                    {/* ذخیره در پیگیری‌ها فقط برای آگهیِ فعال معنا دارد —
                        آگهیِ حذف/«عدم‌نمایش»‌شده را نمی‌شود دنبال کرد */}
                    {!isHidden && (
                      <SaveFollowButton
                        variant="icon"
                        targetType="product"
                        targetId={product.id}
                        suggestedFolderName={product.v2LeafName || product.subCategoryName || product.productName}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* توضیحات */}
            <section aria-labelledby="desc" className="rounded-md border bg-card p-5">
              <h2 id="desc" className="mb-3 text-base font-bold">توضیحات محصول</h2>
              <p className="whitespace-pre-line text-sm leading-7 text-muted-foreground">
                {plainDesc || '—'}
              </p>
            </section>

            {/* ویژگی‌های کالا (خواستهٔ مالک ۱۹-۱۲) — فقط مقادیر پرشده:
                فروشنده‌ای که ویژگی‌های آگهی‌اش را کامل کرده همین‌جا دیده
                می‌شود؛ خالی = هیچ (نه لیبل، نه مقدار) */}
            {attrRows.length > 0 && (
              <section aria-labelledby="specs-title" className="rounded-md border bg-card p-5">
                <h2 id="specs-title" className="mb-3 text-base font-bold">ویژگی‌های کالا</h2>
                <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {attrRows.map(({ label, value }) => (
                    <div
                      key={label}
                      className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-1.5 text-[13px]"
                    >
                      <dt className="shrink-0 text-muted-foreground">{label}:</dt>
                      <dd className="text-left font-bold">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {/* پرسش‌های متداول — فقط آگهی‌های فعال (پاسخ‌ها به «تماس بگیرید»
                اشاره دارند و برای آگهیِ پنهان گمراه‌کننده است؛ بنر جایگزین است) */}
            {!isHidden && (
              <section aria-labelledby="faq-title" className="rounded-md border bg-card p-5">
                <h2 id="faq-title" className="mb-3 text-base font-bold">
                  پرسش‌های متداول خرید عمده {product.productName}
                </h2>
                <div className="divide-y divide-border/70">
                  {faqs.map((f) => (
                    <details key={f.q} className="group py-3">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[13px] font-bold leading-6 marker:hidden">
                        {f.q}
                        <ArrowLeftIcon size={15} className="shrink-0 text-muted-foreground transition-transform group-open:-rotate-90" />
                      </summary>
                      <p className="mt-2 text-xs leading-6 text-muted-foreground">{f.a}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* سایدبار فروشنده */}
          <aside className="space-y-4" aria-label="اطلاعات فروشنده">
            <div className="rounded-md border bg-card p-5">
              <div className="flex items-center gap-3">
                {/* آواتار فروشنده — اگر تصویر پروفایل ست کرده باشد کنار نامش
                    همان نمایش داده می‌شود (خواستهٔ مالک ۱۴-۱۱)؛ وگرنه آیکون فروشگاه */}
                {product.seller.avatarUrl ? (
                  <span className="relative size-12 shrink-0 overflow-hidden rounded-md border bg-primary/5">
                    <img
                      src={imgSrc(product.seller.avatarUrl)}
                      alt={`تصویر ${sellerName}`}
                      loading="lazy"
                      className="size-full object-cover"
                    />
                  </span>
                ) : (
                  <span className="grid size-12 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                    <Store size={22} />
                  </span>
                )}
                <div className="min-w-0">
                  {/* «فروشنده ویژه» فقط همین‌جا — کنار نام (خواسته مالک: بدون تکرار روی عکس) */}
                  <p className="flex min-w-0 items-center gap-2 font-bold">
                    <span className="truncate">{sellerName}</span>
                    {product.isElevated && <PremiumSellerBadge className="shrink-0" />}
                  </p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <SellerOnlineBadge userName={product.seller.userName} sellerId={product.myuserId} />
                  </div>
                  <div className="mt-1 flex flex-col items-start gap-1">
                    {product.seller.isVerified && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                        <BadgeCheck size={13} /> احراز هویت شده
                      </span>
                    )}
                    <SellerRatingBadge userName={product.seller.userName} />
                  </div>
                </div>
              </div>
              <Separator className="my-4" />
              {/* (۳۰-۱۲ خواستهٔ مالک) تماس/گفتگو فقط دسکتاپ (≥۹۹۲px هم‌قدم با
                  مخفی‌شدن نوار موبایل — نه lg تا شکاف ۹۹۲–۱۰۲۴ دکمه‌بدون نماند) —
                  در موبایل نوار فیکس پایین همین اقدامات را دارد */}
              {!isHidden && (
                <div className="hidden grid-cols-2 gap-2 nav-desktop:grid">
                  <PhoneReveal sellerName={sellerName} productId={product.id}>
                    <Button className="h-11 w-full rounded-md text-sm font-medium">
                      <Phone size={17} />
                      {/* «تماس» — دسکتاپ شماره را نشان می‌دهد (منطق PhoneReveal) */}
                      تماس
                    </Button>
                  </PhoneReveal>
                  <ChatDialog
                    productId={product.id}
                    sellerUserName={product.seller.userName}
                    sellerId={product.myuserId}
                    sellerName={sellerName}
                    productName={product.productName}
                    className="h-11 w-full rounded-md text-sm font-medium"
                    buttonLabel="گفتگو"
                  />
                </div>
              )}
              {/* کاتالوگ کاربر (خواسته مالک ۱۰-۱۱ + بازنگری) — دسکتاپ؛ در
                  موبایل دکمهٔ «کاتالوگ» در نوار فیکس پایین است */}
              <Button asChild variant="outline" className="mt-2 hidden h-11 w-full rounded-md nav-desktop:flex">
                <Link href={`/c/${product.seller.userName}`}>
                  <BookOpen size={16} />
                  کاتالوگ محصولات
                </Link>
              </Button>
              <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
                عضویت از {new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long' }).format(new Date(product.createdAt))}
              </p>
            </div>
          </aside>
        </div>

        {/* ─── نظرات ۵ نظر آخر (اگر باشد) — استریم بعد از شل؛ همچنان SSR/سئو ─── */}
        <Suspense fallback={<ReviewsSkeleton />}>
          <ProductReviews sellerUserName={product.seller.userName} sellerName={sellerName} />
        </Suspense>

        {/* ─── محصولات دیگر همین فروشنده — ریل خودگردان؛ فچ فقط وقتی به
            ویوپورت نزدیک شد (محتوای کلاینت‌فچ است، در HTML نیست → سئو بی‌تأثیر) ─── */}
        <div className="pt-8">
          <LazyOnView fallback={<RailSkeleton />}>
            <SellerProductsRail
              sellerUserName={product.seller.userName}
              sellerName={sellerName}
              excludeId={product.id}
            />
          </LazyOnView>
        </div>

        {/* ─── دعوت به ثبت محصول (کاربران گوگل) ─── */}
        <div className="pt-8">
          <SellerCtaBox />
        </div>

        {/* ─── محصولات مشابه — استریم بعد از شل (SSR/سئو حفظ) + اسکرول
            بی‌پایان و دکمهٔ «نمایش بیشتر» کرال‌پدیر ?sp=N ─── */}
        <div className="pt-8">
          <Suspense fallback={<SimilarSkeleton />}>
            <SimilarSection product={product} basePath={productUrl} />
          </Suspense>
        </div>

        {/* ─── جستجوهای مرتبط (کالا × شهر × فروشنده) — استریم بعد از شل ─── */}
        <div className="pt-8">
          <Suspense fallback={<RelatedLinksSkeleton />}>
            <RelatedSearches
              productName={product.productName}
              subCategoryName={product.v2LeafName ?? product.subCategoryName}
              cityName={city}
              sellerUserName={product.seller.userName}
              sellerName={sellerName}
            />
          </Suspense>
        </div>

        {/* جای نوار فیکس تماس موبایل (۷۲px) تا محتوا زیرش نماند — (۳۱-۱۲)
            نوار ناوبری پایین آیمچ از این صفحه حذف شد؛ نوار تماس به bottom-0 چسبید */}
        <div className="h-[74px] nav-desktop:hidden" aria-hidden />
      </main>

      {/* (۳۱-۱۲ خواستهٔ مالک) فوتر تماس/گفتگو/کاتالوگ — به جای فوتر آیمچ که
          از ۳۰-۱۲ حذف شده بود؛ در جریان صفحه، فقط دسکتاپ (موبایل: نوار فیکس
          بالا). زبان بصری «نسخهٔ آگهی» — عمداً متفاوت از نوار کاتالوگ تا
          کاربر با رفتن به کاتالوگ فکر نکند همان صفحه است */}
      {!isHidden && (
        <ProductContactFooter
          productId={product.id}
          sellerUserName={product.seller.userName}
          sellerId={product.myuserId}
          sellerName={sellerName}
          productName={product.productName}
        />
      )}

      {/* نوار فیکس چت/تماس/کاتالوگ موبایل (۳۰-۱۲ — سه دکمهٔ هم‌اندازه)؛
          فقط آگهیِ فعال */}
      {!isHidden && (
        <MobileContactBar
          productId={product.id}
          sellerUserName={product.seller.userName}
          sellerId={product.myuserId}
          sellerName={sellerName}
          productName={product.productName}
        />
      )}

      {/* (۳۰-۱۲ خواستهٔ مالک) فوتر آیمچ از صفحهٔ جزئیات محصول حذف شد — این
          صفحه جزو صفحات اصلی سایت نیست؛ سند آگهی است و انتهایش را محصولات
          مشابه/جستجوهای مرتبط می‌گیرد */}
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          // هم‌گام با بردکرامبِ دیدنی صفحه (قانون سئو): آیمچ > مواد غذایی > لبنیات > ماست > کالا
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'آیمچ', item: SITE_URL },
            ...crumbs.map((c, i) => ({
              '@type': 'ListItem',
              position: i + 2,
              name: c.name,
              item: `${SITE_URL}${c.href}`,
            })),
            {
              '@type': 'ListItem',
              position: crumbs.length + 2,
              name: product.productName,
              item: `${SITE_URL}${productUrl}`,
            },
          ],
        }}
      />
      {/* (۲۲-۱۲ سئو) JSON-LD «محصول» فقط برای آگهی‌های فعال/«عدم‌نمایش»؛
          حذف‌شده noindex است و نباید پیشنهادِ زنده ادعا کند. آگهیِ «عدم
          نمایش» هم موقتاً ناموجود اعلام می‌شود (قاعدهٔ گوگل برای کالای موقتاً
          تمام‌شده) تا خرده‌فروشِ ایندکس‌شده گمراه نشود */}
      {!isDeleted && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: product.productName,
            description: plainDesc.slice(0, 300),
            category: product.v2LeafName ?? product.subCategoryName,
            image: product.photos.slice(0, 4).map(absoluteUrl),
            url: `${SITE_URL}${productUrl}`,
            sku: String(product.id),
            // (۱۹-۱۲) فقط ویژگی‌های پرشده — هم‌گام با بخش دیدنی صفحه
            additionalProperty:
              attrRows.length > 0
                ? attrRows.map((r) => ({ '@type': 'PropertyValue', name: r.label, value: r.value }))
                : undefined,
            offers: {
              '@type': 'Offer',
              priceCurrency: 'IRT',
              price: product.minSalePrice ?? undefined,
              availability:
                isPaused || product.stock <= 0
                  ? 'https://schema.org/OutOfStock'
                  : 'https://schema.org/InStock',
              url: `${SITE_URL}${productUrl}`,
              areaServed: `${city}، ${product.provinceName}`,
              seller: {
                '@type': 'Organization',
                name: sellerName,
                url: `${SITE_URL}/c/${product.seller.userName}`,
              },
            },
          }}
        />
      )}
      {/* پرسش‌های متداول — دقیقاً هم‌گام با بخش دیدنی صفحه (قانون سئو)؛
          آگهیِ پنهان بخشش هم نیست، JSON-LD هم نباشد (سازگاری دیدنی/داده) */}
      {!isHidden && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faqs.map((f) => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a },
            })),
          }}
        />
      )}
    </>
  );
}
