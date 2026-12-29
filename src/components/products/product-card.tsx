'use client';

import Link from 'next/link';
import { BadgeCheck, History, MapPin, Package, Video } from 'lucide-react';
import { LadderBadge } from '@/components/shared/badges';
import { ProductImage } from '@/components/shared/product-image';
import { ProductPrice } from '@/components/shared/product-price';
import { RelativeTime } from '@/components/shared/relative-time';
import { parseServerDate, stockFa, toFa } from '@/lib/format';
import { productViewUrl } from '@/lib/product-url';
import type { Product } from '@/lib/types';

/**
 * کارت آگهی لیست‌ها (بازار/جستجو/کاتالوگ/مشابه‌ها) — بازطراحی مینیمال
 * (۳۰-۱۲ خواستهٔ مالک: «کارت‌ها ساده تمیز کاربردی و مینیمال — الگوی
 * سلام‌تامین؛ کارت‌های موبایل هم زیبا و حرفه‌ای»):
 *
 * موبایل — افقی یک‌تکه: عکس ۱۱۲px + ستون محتوا (عنوان، شهر+احراز، ردیف
 * فشردهٔ موجودی/حداقل سفارش، قیمت در انتهای ستون). نوار جدا برای قیمت حذف
 * شد و گوشهٔ پایین-چپ برای دکمهٔ ⊕ استعلام کاتالوگ خالی می‌ماند (pe-10).
 *
 * دسکتاپ — عمودی: عکس تمام‌عرض ۴/۳ + همان ستون محتوا؛ قیمت با خط جداکننده.
 *
 * (۳۰-۱۲ سلام‌تامین) بخش قیمت خودِ ProductPrice مصرف‌کننده‌آگاه است: قیمت
 * عمده روی واحد مصرف + سود خریدار + بج «تخفیف پله‌ای» وقتی فروشنده اعلام کرده.
 */
export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  // (۲۱-۱۲) URL رسمی عنوان/گروه/نوع/id — منبع واحد
  const href = productViewUrl(product);
  // «آخرین به‌روزرسانی قیمت»: مهر تغییر قیمت (برای آگهی پاسکالی همان
  // last_price_update پاسکال) اگر باشد، وگرنه آخرین آپدیت آگهی (خواستهٔ
  // مالک ۱۳-۱۱ — مهرهای پاسکال عیناً حفظ می‌شوند)
  const updated = parseServerDate(product.priceUpdatedAt || product.updatedAt);

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-border/80 bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-border hover:shadow-lg">
      <div className="flex flex-1 md:block">
        {/* جعبهٔ عکس */}
        <div className="relative h-28 w-28 shrink-0 overflow-hidden md:aspect-[4/3] md:h-auto md:w-full">
          <Link href={href} className="relative block h-full w-full" aria-label={product.productName}>
            <ProductImage
              photos={product.photos}
              thumbs={product.photoThumbs}
              alt={product.productName}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              priority={priority}
            />
            {/* فروشنده ویژه — گوشهٔ بالا-چپ عکس */}
            {product.isElevated && (
              <span className="absolute left-0 top-0 rounded-br-[6px] bg-amber-400 px-2 py-1 text-[10px] font-bold leading-none text-white shadow-sm ring-1 ring-amber-500/50">
                فروشنده ویژه
              </span>
            )}
            {/* نردبان بدون بکگراند — گوشهٔ پایین-چپ عکس (جای قبلی شهر) */}
            {product.isLadder && (
              <div className="absolute bottom-2 start-2">
                <LadderBadge compact />
              </div>
            )}
            {/* ویدیو — گوشهٔ بالا-راست عکس */}
            {product.hasVideo && (
              <span
                className="absolute end-2 top-2 grid size-7 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm"
                title="ویدیو دارد"
              >
                <Video size={13} />
              </span>
            )}
          </Link>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3 md:gap-2 md:p-3.5">
          {/* عنوان */}
          <Link
            href={href}
            className="line-clamp-2 min-h-10 min-w-0 text-sm font-bold leading-5 text-foreground transition-colors hover:text-primary md:text-[13.5px]"
          >
            {product.productName}
          </Link>

          {/* شهر (رنگ برند) + تیک احراز هویت — یک ردیف جمع‌وجور */}
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="inline-flex min-w-0 items-center gap-0.5 text-[11px] font-medium text-primary">
              <MapPin size={11} className="shrink-0" />
              <span className="max-w-[110px] truncate">{product.cityName.trim()}</span>
            </span>
            {product.seller.isVerified && <BadgeCheck size={14} className="ms-auto shrink-0 text-verified" aria-label="فروشندهٔ احراز هویت‌شده" />}
          </div>

          {/* موجودی + حداقل سفارش — یک ردیف فشردهٔ تمیز (۳۰-۱۲ بازطراحی) */}
          <p className="flex min-w-0 items-center gap-1.5 text-[11.5px] leading-5">
            <Package size={13} className="shrink-0 text-primary/70" aria-hidden />
            <span className="font-num truncate">
              <span className="font-semibold">{stockFa(product.stock, product.unit)}</span>
              <span className="text-muted-foreground">
                {' '}· حداقل {toFa(product.minSaleAmount.toLocaleString('en-US'))} {product.unit}
              </span>
            </span>
          </p>

          {/* قیمت — انتهای کارت؛ (۳۰-۱۲) pe-10 فضای گوشهٔ پایین-چپ را برای
              دکمهٔ ⊕ استعلام کاتالوگ آزاد نگه می‌دارد (فقط موبایل) */}
          <div className="mt-auto flex min-w-0 flex-col border-t border-border/60 pt-2 pe-10 md:pe-0 md:pt-2.5">
            <ProductPrice product={product} />
            <p
              className="mt-1 flex items-center gap-1 text-[10.5px] leading-4 text-muted-foreground"
              title="آخرین به‌روزرسانی قیمت"
            >
              <History size={11} className="shrink-0 text-primary/60" />
              <RelativeTime date={updated} />
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}
