'use client';

/**
 * (۳۰-۱۲ — الهام سلام‌تامین) بخش «قیمت مصرف‌کننده و تخفیف پله‌ای» — کارت
 * مشترک ویزارد ثبت (مرحلهٔ موجودی و قیمت) و فرم ویرایش آگهی.
 *
 * چرا؟ فروشندهٔ عمده قیمتش را روی واحد مصرف (عدد/کیلوگرم) هم اعلام می‌کند تا
 * خریدار سود خرید-و-فروش را همان لحظه روی کارت ببیند — الگوی سلام‌تامین:
 * «قیمت عمده و قیمت مصرف‌کننده روی واحد مصرف‌کننده + محاسبهٔ سود».
 * تخفیف پله‌ای هم اختیاری است: خرید بیشتر ⇒ درصد ارزان‌تر؛ آگهی روی کارت
 * بج «تخفیف پله‌ای» می‌گیرد.
 *
 * مدل ورودی رشته‌ای است (عین بقیهٔ فرم)؛ consumerSubmitValue آن را به
 * مقادیر عددی پاک‌شدهٔ submit تبدیل می‌کند. تنها ورودی معنادار
 * «قیمت مصرف‌کننده» است: خالی = کل بخش بی‌اثر (بدون خطا)؛ تعداد در بسته
 * پیش‌فرض ۱ و واحد مصرف پیش‌فرض همان واحد عمدهٔ آگهی.
 */

import { useMemo } from 'react';
import { BadgePercent, Coins, Plus, Trash2, TrendingUp } from 'lucide-react';
import { UnitInput } from '@/components/shared/unit-input';
import { cn } from '@/lib/utils';
import { toFa } from '@/lib/format';

export interface ConsumerTierDraft {
  min: string;
  percent: string;
}

export interface ConsumerPricingValue {
  /** هر واحد عمده چند واحد مصرف دارد — '12' یا '' (پیش‌فرض ۱) */
  consumerUnitAmount: string;
  /** واحد مصرف‌کننده — '' = همان واحد عمده */
  consumerUnit: string;
  /** قیمت مصرف‌کننده هر واحد مصرف (تومان) — '' = اعلام‌نشده */
  consumerPrice: string;
  /** پله‌های تخفیف — رشته‌ای؛ سقف ۳ پله */
  tiers: ConsumerTierDraft[];
}

export const EMPTY_CONSUMER: ConsumerPricingValue = {
  consumerUnitAmount: '',
  consumerUnit: '',
  consumerPrice: '',
  tiers: [],
};

const num = (v: string) => Number(v.replace(/[^\d]/g, '')) || 0;

/** واحدهای مصرف رایج — چیپ انتخاب سریع */
const COMMON_CONSUMER_UNITS = ['عدد', 'کیلوگرم', 'گرم', 'لیتر'];

/** مقدار submit از فرم — خالی = هیچ چیز اعلام نشده؛ پله‌های تخفیف مستقل
 *  از قیمت مصرف‌کننده‌اند (فروشنده ممکن است فقط تخفیف پله‌ای بخواهد) */
export function consumerSubmitValue(
  v: ConsumerPricingValue,
  wholesaleUnit: string,
): {
  consumerUnitAmount?: number;
  consumerUnit?: string;
  consumerPrice?: number;
  tieredDiscounts?: Array<{ min: number; percent: number }>;
} {
  const price = num(v.consumerPrice);
  const tiers = v.tiers
    .map((t) => ({ min: num(t.min), percent: num(t.percent) }))
    .filter((t) => t.min >= 1 && t.percent >= 1 && t.percent <= 90)
    .sort((a, b) => a.min - b.min);
  if (price <= 0 && tiers.length === 0) return {};
  return {
    // قیمت مصرف‌کننده اعلام‌شده؟ تعداد/واحد هم معنا می‌گیرند — وگرنه نه
    ...(price > 0
      ? {
          consumerUnitAmount: Math.max(1, num(v.consumerUnitAmount) || 1),
          consumerUnit: v.consumerUnit.trim() || wholesaleUnit,
          consumerPrice: price,
        }
      : {}),
    ...(tiers.length > 0 ? { tieredDiscounts: tiers } : {}),
  };
}

/** خطای اعتبارسنجی — '' = سالم؛ پله‌ها مستقل از قیمت مصرف‌کننده بررسی می‌شوند */
export function consumerError(v: ConsumerPricingValue): string {
  if (v.consumerPrice.trim() && num(v.consumerPrice) < 1000)
    return 'قیمت مصرف‌کننده صحیح را وارد کنید (حداقل ۱۰۰۰ تومان).';
  if (v.consumerUnitAmount.trim() && num(v.consumerUnitAmount) < 1)
    return 'تعداد در بسته باید حداقل ۱ باشد.';
  for (const t of v.tiers) {
    if (!t.min.trim() && !t.percent.trim()) continue; // ردیف خالی — نادیده
    if (t.min.trim() && num(t.min) < 1) return 'آستانهٔ پلهٔ تخفیف باید حداقل ۱ باشد.';
    if (!t.percent.trim() || num(t.percent) < 1 || num(t.percent) > 90)
      return 'درصد تخفیف پله باید بین ۱ تا ۹۰ باشد.';
  }
  return '';
}

export function ConsumerPricingCard({
  value,
  onChange,
  /** واحد عمدهٔ آگهی (کیلوگرم/جعبه/…) */
  wholesaleUnit,
  /** کف قیمت هر واحد عمده — برای پیش‌نمایش زندهٔ سود */
  wholesalePrice,
}: {
  value: ConsumerPricingValue;
  onChange: (v: ConsumerPricingValue) => void;
  wholesaleUnit: string;
  /** رشتهٔ عددی مثل بقیهٔ فرم */
  wholesalePrice: string;
}) {
  const unit = value.consumerUnit.trim() || wholesaleUnit;
  const amount = Math.max(1, num(value.consumerUnitAmount) || 1);
  const price = num(value.consumerPrice);
  const per = num(wholesalePrice) > 0 ? num(wholesalePrice) / amount : 0;
  const profit = per > 0 && price > 0 ? Math.round(((price - per) / per) * 100) : null;

  const setTier = (i: number, patch: Partial<ConsumerTierDraft>) =>
    onChange({
      ...value,
      tiers: value.tiers.map((t, k) => (k === i ? { ...t, ...patch } : t)),
    });

  const tiers = value.tiers;

  const visibleTiers = useMemo(() => tiers, [tiers]);

  return (
    <div className="space-y-4 rounded-xl border bg-secondary/30 p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[13px] font-extrabold">
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
            <Coins size={14} />
          </span>
          قیمت مصرف‌کننده <span className="font-normal text-muted-foreground">(اختیاری)</span>
        </h3>
      </div>
      <p className="text-[11px] leading-5 text-muted-foreground">
        قیمت خرده‌فروشی هر {unit} را وارد کنید تا خریدار <b>سود خرید و فروش</b> خود را همان
        لحظه روی کارت شما ببیند — آگهی‌های دارای سود در فیلتر «حاشیه سود» هم پیدا می‌شوند.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="consumer-price" className="text-[12px] font-bold">
            قیمت مصرف‌کننده هر {unit} <span className="text-muted-foreground">(تومان)</span>
          </label>
          <UnitInput
            id="consumer-price"
            kind="price"
            value={value.consumerPrice}
            onValueChange={(v) => onChange({ ...value, consumerPrice: v })}
            unit={`هر ${unit}`}
            placeholder="مثلاً ۴۰٬۰۰۰"
            invalid={Boolean(value.consumerPrice) && num(value.consumerPrice) < 1000}
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="consumer-amount" className="text-[12px] font-bold">
            تعداد {unit} در هر {wholesaleUnit}
          </label>
          <UnitInput
            id="consumer-amount"
            kind="weight"
            value={value.consumerUnitAmount}
            onValueChange={(v) => onChange({ ...value, consumerUnitAmount: v })}
            unit={`${unit} / ${wholesaleUnit}`}
            placeholder="مثلاً ۱۲"
          />
          {/* چیپ‌های واحد مصرف — کلیک = متن ورودی بالا نیست، این ورودی مستقل است */}
        </div>
      </div>

      {/* واحد مصرف‌کننده — چیپ‌های سریع + پیش‌فرض «همان واحد عمده» */}
      <div className="space-y-1.5">
        <p className="text-[12px] font-bold">
          واحد مصرف‌کننده{' '}
          <span className="font-normal text-muted-foreground">
            (خالی = همان {wholesaleUnit})
          </span>
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ ...value, consumerUnit: '' })}
            aria-pressed={value.consumerUnit.trim() === ''}
            className={cn(
              'rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition-colors',
              value.consumerUnit.trim() === ''
                ? 'border-primary bg-primary/10 text-primary'
                : 'bg-background text-foreground/70 hover:bg-secondary',
            )}
          >
            همان {wholesaleUnit}
          </button>
          {COMMON_CONSUMER_UNITS
            .filter((u) => u !== wholesaleUnit)
            .map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onChange({ ...value, consumerUnit: u })}
                aria-pressed={value.consumerUnit.trim() === u}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition-colors',
                  value.consumerUnit.trim() === u
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'bg-background text-foreground/70 hover:bg-secondary',
                )}
              >
                {u}
              </button>
            ))}
        </div>
      </div>

      {/* پیش‌نمایش زنده — سود خریدار همان‌جا محاسبه می‌شود */}
      {per > 0 && price > 0 && (
        <p
          className={cn(
            'flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-lg px-3 py-2 text-[12px] font-bold leading-6',
            profit != null && profit >= 0
              ? 'bg-success-soft text-success-deep'
              : 'bg-destructive/10 text-destructive',
          )}
          suppressHydrationWarning
        >
          <TrendingUp size={14} className="shrink-0" />
          هر {unit} عمده ≈ {toFa(Math.round(per).toLocaleString('en-US'))} تومان
          {profit != null && (
            <>
              {' '}/ سود خریدار ≈ {toFa(String(profit))}٪
              {profit < 0 && <span className="font-normal">(زیر قیمت خرده — ممکن است عمدی باشد)</span>}
            </>
          )}
        </p>
      )}

      {/* ─── تخفیف پله‌ای (اختیاری) — خرید بیشتر ⇒ درصد ارزان‌تر ─── */}
      <div className="space-y-2 border-t border-border/70 pt-3">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[12.5px] font-bold">
            <BadgePercent size={14} className="text-amber-500" />
            تخفیف پله‌ای خرید <span className="font-normal text-muted-foreground">(اختیاری)</span>
          </p>
          {visibleTiers.length < 3 && (
            <button
              type="button"
              onClick={() => onChange({ ...value, tiers: [...value.tiers, { min: '', percent: '' }] })}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-primary/50 px-2.5 py-1 text-[11px] font-bold text-primary transition-colors hover:bg-primary/5"
            >
              <Plus size={12} /> افزودن پله
            </button>
          )}
        </div>
        {visibleTiers.length === 0 ? (
          <p className="text-[11px] leading-5 text-muted-foreground">
            مثلاً «از ۱۰ {wholesaleUnit} به بالا، ۵٪ ارزان‌تر» — خریداران عمده را ترغیب می‌کند؛
            آگهی روی کارت بج «تخفیف پله‌ای» می‌گیرد.
          </p>
        ) : (
          <div className="space-y-2">
            {visibleTiers.map((t, i) => {
              const badPercent = Boolean(
                (t.min.trim() || t.percent.trim()) &&
                  (!t.percent.trim() || num(t.percent) < 1 || num(t.percent) > 90),
              );
              return (
                <div key={i} className="flex items-center gap-2 rounded-lg border bg-card p-2">
                  <span className="shrink-0 text-[11.5px] font-bold text-muted-foreground">
                    از
                  </span>
                  <UnitInput
                    kind="weight"
                    value={t.min}
                    onValueChange={(v) => setTier(i, { min: v })}
                    unit={wholesaleUnit}
                    placeholder="۱۰"
                    ariaLabel={`آستانهٔ پلهٔ ${i + 1}`}
                    className="w-32"
                    inputClassName="h-9"
                  />
                  <span className="shrink-0 text-[11.5px] font-bold text-muted-foreground">
                    به بالا
                  </span>
                  <UnitInput
                    kind="plain"
                    value={t.percent}
                    onValueChange={(v) => setTier(i, { percent: v })}
                    unit="٪ تخفیف"
                    placeholder="۵"
                    ariaLabel={`درصد پلهٔ ${i + 1}`}
                    invalid={badPercent}
                    className="w-36"
                    inputClassName="h-9"
                  />
                  <button
                    type="button"
                    aria-label={`حذف پلهٔ ${i + 1}`}
                    title="حذف پله"
                    onClick={() => onChange({ ...value, tiers: value.tiers.filter((_, k) => k !== i) })}
                    className="ms-auto grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
