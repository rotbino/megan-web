/**
 * (۳۰-۱۲ — الهام سلام‌تامین) اقتصاد واحد مصرف‌کننده — منطق واحد سمت فرانت.
 *
 * مفهوم: فروشندهٔ عمده قیمتش را روی «واحد مصرف‌کننده» (عدد/کیلوگرم/…) هم
 * تعریف می‌کند: هر جعبه ۱۲ عددی ۳۲۴٬۰۰۰ تومان ⇒ هر عدد ۲۷٬۰۰۰ تومان عمده؛
 * اگر قیمت مصرف‌کننده (خرده) هر عدد هم اعلام شده باشد، خریدار سود
 * خرید-و-فروش خود را همان‌جا روی کارت می‌بیند — مقایسه و تصمیم آسان.
 *
 * همهٔ توابع با دادهٔ ناقص null برمی‌گردانند (آگهی‌های قدیمی/ایمپورتی).
 */

import type { Product } from '@/lib/types';

export interface ConsumerPricing {
  /** قیمت عمدهٔ هر واحد مصرف‌کننده (تومان) — minSalePrice ÷ consumerUnitAmount */
  wholesalePerConsumer: number;
  /** واحد مصرف‌کننده (عدد/کیلوگرم/…) */
  consumerUnit: string;
  /** هر واحد عمده چند واحد مصرف دارد (جعبهٔ ۱۲ عددی → 12) */
  amount: number;
  /** قیمت مصرف‌کننده (خرده) هر واحد مصرف — null = اعلام‌نشده */
  consumerPrice: number | null;
  /** حاشیه سود خریدار (٪) — null = قابل محاسبه نیست */
  profitPercent: number | null;
  /** پله‌های تخفیف خرید — [] = ندارد؛ price = قیمت دقیق پس از تخفیف (۳۰-۱۲) */
  tiers: Array<{ min: number; percent: number; price?: number }>;
}

/** شکل ورودی — هم Product و هم ردیف snake_case لیست بازار را می‌پذیرد */
type ConsumerSource = Pick<Product, 'unit' | 'minSalePrice'> & {
  consumerUnitAmount?: number | null;
  consumerUnit?: string | null;
  consumerPrice?: number | null;
  tieredDiscounts?: Array<{ min: number; percent: number; price?: number }> | null;
  profitPercent?: number | null;
};

/** استخراج اقتصاد مصرف‌کننده — null یعنی «فروشنده اعلام نکرده» */
export function consumerPricingOf(p: ConsumerSource): ConsumerPricing | null {
  const amount = p.consumerUnitAmount ?? null;
  const price = p.minSalePrice ?? null;
  if (!amount || amount <= 0 || !price || price <= 0) return null;
  const per = price / amount;
  if (!Number.isFinite(per) || per <= 0) return null;
  const consumerPrice = p.consumerPrice && p.consumerPrice > 0 ? p.consumerPrice : null;
  const profitPercent =
    p.profitPercent != null
      ? p.profitPercent
      : consumerPrice != null
        ? Math.round(((consumerPrice - per) / per) * 100)
        : null;
  return {
    wholesalePerConsumer: per,
    consumerUnit: p.consumerUnit?.trim() || 'عدد',
    amount,
    consumerPrice,
    profitPercent,
    tiers: (p.tieredDiscounts ?? [])
      .filter((t) => t && Number.isFinite(t.min) && Number.isFinite(t.percent))
      .map((t) => ({
        min: t.min,
        percent: t.percent,
        ...(Number.isFinite(t.price) && (t.price as number) > 0 ? { price: t.price as number } : {}),
      })),
  };
}

/** آیا آگهی «قیمت مصرف‌کننده» دارد؟ — برای تصمیم نمایش سود/تخفیف */
export const hasConsumerPricing = (p: ConsumerSource): boolean =>
  consumerPricingOf(p) != null;

/** پلهٔ برخورده برای مقدار خرید — بزرگ‌ترین min ≤ qty؛ null = بدون تخفیف */
export function tierFor(
  tiers: Array<{ min: number; percent: number; price?: number }> | null | undefined,
  qty: number,
): { min: number; percent: number; price?: number } | null {
  if (!tiers || tiers.length === 0 || !Number.isFinite(qty)) return null;
  let hit: { min: number; percent: number; price?: number } | null = null;
  for (const t of tiers) if (t.min <= qty && (!hit || t.min > hit.min)) hit = t;
  return hit;
}

/** قیمت هر واحد عمده بعد از تخفیف پله‌ای برای مقدار خرید (تومان) —
 *  قیمت دقیقِ ذخیره‌شدهٔ پله (وقتی فروشنده با قیمت وارد کرده) بر درصد ترجیح دارد */
export function tieredUnitPrice(
  unitPrice: number,
  tiers: Array<{ min: number; percent: number; price?: number }> | null | undefined,
  qty: number,
): number {
  const t = tierFor(tiers, qty);
  if (!t) return unitPrice;
  if (t.price && t.price > 0) return t.price;
  return Math.round(unitPrice * (1 - t.percent / 100));
}
