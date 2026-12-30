'use client';

/**
 * (۳۰-۱۲ — الهام سلام‌تامین) جعبهٔ «قیمت مصرف‌کننده و سود خریدار» صفحهٔ آگهی —
 * زیر کادر کف قیمت. فروشنده‌ای که قیمت خردهٔ هر واحد مصرف را اعلام کرده باشد،
 * خریدار همین‌جا می‌بیند: قیمت عمده بر واحد مصرف، قیمت مصرف‌کننده و سود
 * خرید-و-فروشش؛ اگر تخفیف پله‌ای هم دارد، جدول پله‌ها زیرش می‌آید.
 * مهمان هیچ نمی‌بیند (قیمت‌ها همان گیت اعضای ProductPrice را دارند).
 */

import { BadgePercent, Coins, TrendingUp } from 'lucide-react';
import { useAuth } from '@/lib/mock/auth';
import { consumerPricingOf } from '@/lib/consumer-price';
import { priceFa, toFa } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Product } from '@/lib/types';

export function ConsumerPriceBox({ product }: { product: Product }) {
  const { user } = useAuth();
  if (!user) return null;
  const c = consumerPricingOf(product);
  if (!c) return null;

  return (
    <div className="space-y-3 rounded-md border border-success/30 bg-success-soft/60 p-4">
      <p className="flex items-center gap-2 text-[13px] font-extrabold text-success-deep">
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-success/15 text-success">
          <Coins size={14} />
        </span>
        سود خرید و فروش شما
      </p>

      <dl className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-lg bg-card p-2.5">
          <dt className="text-[10.5px] font-medium leading-4 text-muted-foreground">
            قیمت عمده هر {c.consumerUnit}
          </dt>
          <dd className="font-num mt-1 text-[15px] font-extrabold leading-6 text-foreground">
            {priceFa(c.wholesalePerConsumer).replace(' تومان', '')}
            <span className="text-[10px] font-medium text-muted-foreground"> تومان</span>
          </dd>
        </div>
        <div className="rounded-lg bg-card p-2.5">
          <dt className="text-[10.5px] font-medium leading-4 text-muted-foreground">
            قیمت مصرف‌کننده هر {c.consumerUnit}
          </dt>
          <dd className="font-num mt-1 text-[15px] font-extrabold leading-6 text-foreground">
            {priceFa(c.consumerPrice)}
          </dd>
        </div>
      </dl>

      {c.profitPercent != null && (
        <p
          suppressHydrationWarning
          className={cn(
            'flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-extrabold leading-6',
            c.profitPercent >= 0
              ? 'bg-success/15 text-success-deep'
              : 'bg-destructive/10 text-destructive',
          )}
        >
          <TrendingUp size={16} className="shrink-0" />
          سود خرید و فروش: {toFa(String(c.profitPercent))}٪
          <span className="text-[11px] font-medium text-muted-foreground">
            (از هر {c.consumerUnit})
          </span>
        </p>
      )}

      {c.amount > 1 && (
        <p className="text-center text-[11px] leading-5 text-muted-foreground">
          هر {product.unit} این کالا {toFa(c.amount.toLocaleString('en-US'))} {c.consumerUnit} است
          — کف قیمت هر {product.unit}: {priceFa(product.minSalePrice)}
        </p>
      )}

      {/* ── تخفیف پله‌ای خرید — جدول پله‌ها (خواستهٔ مالک ۳۰-۱۲) ── */}
      {c.tiers.length > 0 && (
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 p-2.5">
          <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-amber-600">
            <BadgePercent size={14} className="shrink-0" />
            تخفیف پله‌ای خرید
          </p>
          <table className="mt-1.5 w-full text-[11.5px] leading-5">
            <tbody>
              {c.tiers.map((t, i) => {
                const nextTier = c.tiers[i + 1];
                return (
                  <tr key={t.min} className="border-t border-amber-500/15 first:border-t-0">
                    <td className="py-1 text-muted-foreground">
                      خرید از {toFa(t.min.toLocaleString('en-US'))} {product.unit}
                      {nextTier ? ` تا زیر ${toFa(nextTier.min.toLocaleString('en-US'))}` : ' به بالا'}
                    </td>
                    <td className="py-1 text-start font-extrabold text-amber-600">
                      {toFa(String(t.percent))}٪ تخفیف
                    </td>
                    <td className="font-num py-1 text-start font-bold text-foreground">
                      {/* (۳۰-۱۲) قیمت دقیقِ واردشدهٔ فروشنده برتر است؛ نبود = از درصد */}
                      {priceFa(
                        t.price && t.price > 0
                          ? t.price
                          : Math.round((product.minSalePrice ?? 0) * (1 - t.percent / 100)),
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
            قیمت‌های پله‌ای روی کف قیمت هر {product.unit} اعمال می‌شوند؛ نهایی‌سازی با فروشنده.
          </p>
        </div>
      )}
    </div>
  );
}
