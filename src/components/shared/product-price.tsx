'use client';

import { BadgePercent, History, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RelativeTime } from '@/components/shared/relative-time';
import { useAuth } from '@/lib/mock/auth';
import { consumerPricingOf } from '@/lib/consumer-price';
import { parseServerDate, priceFa, priceFreshLabel, priceFreshnessFa, toFa } from '@/lib/format';
import type { Product } from '@/lib/types';

/**
 * قیمت آگهی + زمان آخرین به‌روزرسانی (خواسته مالک ۲-۱۱):
 * «هر جایی که قیمت هست، زمانِ به‌روزرسانی هم باشد — به اندازهٔ خود قیمت مهم».
 *   صفحهٔ محصول: کادر مینیمال — فقط قیمت، واحد و زمان (حداقل سفارش/موجودی
 *   بالای صفحه کنار عکس هست و اینجا تکرار نمی‌شود — قانون عدم تکرار RULES.md §۱-ب).
 *   کارت لیست: زیر قیمت، ریزمتنِ زمان.
 * قیمت فقط برای اعضا: مهمان دکمهٔ «مشاهده قیمت» می‌بیند (مودال ورود نیات‌محور).
 *
 * (۳۰-۱۲ سلام‌تامین) اقتصاد واحد مصرف‌کننده روی کارت: وقتی فروشنده اعلام
 * کرده، قیمت عمده روی «واحد مصرف» می‌نشیند (۲۷٬۰۰۰ تومان / عدد) + ریز خطِ
 * قیمت هر بسته + سود خریدار و تخفیف پله‌ای — مقایسه و محاسبهٔ سود همان‌جا.
 *
 * برچسب تازگی قیمت (۲۴-۱۲ — خواستهٔ مالک): اعتبارِ قیمت (مهر + پنجرهٔ اعتبار)
 *   • معتبر → «قیمت به روز» (سبز ملایم، مثبت)
 *   • منقضی → «قیمت این محصول ممکن است به روز نباشد» (خنثی — بدون ذکر ماه/سال)
 */
export function ProductPrice({
  product,
  variant = 'card',
}: {
  product: Product;
  variant?: 'card' | 'page';
}) {
  const { user, requireAuth } = useAuth();
  // تاریخ بک‌اند «YYYY-MM-DD HH:mm:ss» بدون منطقهٔ زمانی است — UTC خوانده شود
  const updated = parseServerDate(product.priceUpdatedAt || product.updatedAt);
  const freshness = priceFreshnessFa(updated, product.priceValidityDays);
  const freshLabel = priceFreshLabel(updated, product.priceValidityDays);

  /** برچسب تازگی — سبز برای معتبر، خنثی برای منقضی (۲۴-۱۲) */
  const freshnessBadge = freshLabel ? (
    <p
      suppressHydrationWarning
      role="status"
      className={
        freshness === 'fresh'
          ? 'mt-2 flex items-center justify-center gap-1.5 text-xs font-bold leading-5 text-success'
          : 'mt-2 text-center text-xs font-medium leading-5 text-muted-foreground'
      }
    >
      {freshness === 'fresh' ? (
        <span className="inline-grid size-3.5 place-items-center rounded-full bg-success/10 text-success">✓</span>
      ) : null}
      {freshLabel}
    </p>
  ) : null;

  if (variant === 'page') {
    if (!user) {
      return (
        <div>
          <Button
            variant="outline"
            onClick={() => requireAuth('price')}
            className="h-12 w-full rounded-md text-base font-medium"
            aria-label={`مشاهده قیمت ${product.productName}`}
          >
            مشاهده قیمت
          </Button>
          {/* تازگی آگهی برای مهمان هم پیام مفیدی است — همان ردیف زمان، جمع‌وجور */}
          <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <History size={13} className="shrink-0 text-primary/70" />
            آخرین به‌روزرسانی
            <RelativeTime date={updated} />
          </p>
          {freshnessBadge}
        </div>
      );
    }
    return (
      <div className="rounded-md border border-primary/25 bg-primary/5 p-4">
        <p className="text-xs font-medium text-muted-foreground">کف قیمت هر {product.unit}</p>
        {product.minSalePrice ? (
          <p className="font-num mt-1 text-2xl font-extrabold leading-9 text-primary">
            {priceFa(product.minSalePrice)}
          </p>
        ) : (
          <p className="mt-1 text-xl font-extrabold leading-9 text-primary">تماس بگیرید</p>
        )}
        {/* زمان به‌روزرسانی قیمت — به اندازهٔ خود قیمت مهم (خواسته مالک ۲-۱۱) */}
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/70 pt-2.5">
          <span className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
            <History size={14} className="shrink-0 text-primary/70" />
            آخرین به‌روزرسانی
          </span>
          <RelativeTime date={updated} className="font-num text-[13px] font-bold text-foreground" />
        </div>
        {freshnessBadge}
      </div>
    );
  }

  // ─── کارت لیست ───
  // خواستهٔ مالک ۹-۱۱: «مشاهده قیمت» دکمه است، اما وقتی قیمت پیدا شد دیگر
  // شکل دکمه ندارد — متن پررنگ ساده بدون قاب/بکگراند. ردیف زمان به‌روزرسانی
  // زیر قیمت می‌نشیند (خواستهٔ مالک ۲-۱۱) و بج تازگی زیر آن (۲۴-۱۲).
  if (!user) {
    return (
      <Button
        variant="outline"
        onClick={() => requireAuth('price')}
        className="h-9 w-full shrink-0 rounded-md px-3 text-xs font-medium md:h-10 md:text-sm"
        aria-label={`مشاهده قیمت ${product.productName}`}
      >
        مشاهده قیمت
      </Button>
    );
  }

  /** (۳۰-۱۲) اقتصاد مصرف‌کننده — قیمت عمده روی واحد مصرف + سود + پله‌ها */
  const c = consumerPricingOf(product);

  if (c) {
    return (
      <div className="min-w-0">
        <div className="font-num flex min-w-0 flex-wrap items-baseline gap-x-1.5">
          <span className="text-[15px] font-extrabold leading-6 text-primary md:text-base">
            {priceFa(c.wholesalePerConsumer).replace(' تومان', '')}
          </span>
          <span className="text-[11px] font-medium text-muted-foreground">
            تومان / {c.consumerUnit}
          </span>
        </div>
        {/* قیمت هر بستهٔ عمده — ریز خط؛ واحد مصرفِ همان واحد عمده = حذف برای تمیزی */}
        <p className="mt-0.5 truncate text-[10.5px] leading-4 text-muted-foreground">
          {c.amount > 1
            ? `هر ${product.unit} ${toFa(c.amount.toLocaleString('en-US'))} ${c.consumerUnit}ی — ${priceFa(product.minSalePrice)}`
            : `هر ${product.unit}`}
        </p>
        {/* سود خریدار + تخفیف پله‌ای — بج‌های ریز رنگی */}
        {(c.profitPercent != null || c.tiers.length > 0) && (
          <p className="mt-1 flex flex-wrap items-center gap-1">
            {c.profitPercent != null && (
              <span
                suppressHydrationWarning
                className={
                  c.profitPercent >= 0
                    ? 'inline-flex items-center gap-0.5 rounded-full bg-success-soft px-1.5 py-0.5 text-[10px] font-extrabold leading-4 text-success-deep'
                    : 'inline-flex items-center gap-0.5 rounded-full bg-destructive/10 px-1.5 py-0.5 text-[10px] font-extrabold leading-4 text-destructive'
                }
                title={`سود خرید و فروش شما از هر ${c.consumerUnit}: ${toFa(String(c.profitPercent))}٪`}
              >
                <TrendingUp size={10} />
                سود {toFa(String(c.profitPercent))}٪
              </span>
            )}
            {c.tiers.length > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-extrabold leading-4 text-amber-600 ring-1 ring-amber-500/30" title="با خرید بیشتر، درصدی ارزان‌تر — جزئیات در صفحهٔ آگهی">
                <BadgePercent size={10} />
                تخفیف پله‌ای
              </span>
            )}
          </p>
        )}
        {freshLabel && (
          <p
            suppressHydrationWarning
            role="status"
            className={
              freshness === 'fresh'
                ? 'mt-0.5 text-[10.5px] font-bold leading-4 text-success'
                : 'mt-0.5 text-[10.5px] font-medium leading-4 text-muted-foreground'
            }
          >
            {freshness === 'fresh' ? '✓ قیمت به روز' : 'قیمت ممکن است به روز نباشد'}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="min-w-0">
      {product.minSalePrice ? (
        <div className="font-num flex min-w-0 flex-wrap items-baseline gap-x-1.5">
          <span className="text-[15px] font-extrabold leading-6 text-primary md:text-base">
            {priceFa(product.minSalePrice).replace(' تومان', '')}
          </span>
          <span className="text-[11px] font-medium text-muted-foreground">
            تومان / {product.unit}
          </span>
        </div>
      ) : (
        <p className="text-sm font-extrabold leading-6 text-foreground">تماس بگیرید</p>
      )}
      {freshLabel && (
        <p
          suppressHydrationWarning
          role="status"
          className={
            freshness === 'fresh'
              ? 'mt-0.5 text-[10.5px] font-bold leading-4 text-success'
              : 'mt-0.5 text-[10.5px] font-medium leading-4 text-muted-foreground'
          }
        >
          {freshness === 'fresh' ? '✓ قیمت به روز' : 'قیمت ممکن است به روز نباشد'}
        </p>
      )}
    </div>
  );
}
