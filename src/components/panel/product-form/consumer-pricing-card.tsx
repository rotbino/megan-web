'use client';

/**
 * (۳۰-۱۲ — الهام سلام‌تامین) بخش «قیمت مصرف‌کننده و تخفیف پله‌ای» — کارت
 * مشترک ویزارد ثبت (مرحلهٔ موجودی و قیمت) و فرم ویرایش آگهی.
 *
 * (۳۰-۱۲ بازنگری مالک — «کادر هوشمند واحد مصرف‌کننده»):
 *  • واحد مصرف == واحد عمده → کادر «تعداد در بسته» به‌کل حذف می‌شود و نسبت
 *    خودکار ۱ است («تعداد کیلوگرم در کیلوگرم» دیگر هرگز دیده نمی‌شود).
 *  • جفت واحدهای استاندارد (کیلوگرم → گرم و…) → نسبت از «جدول واحدها»
 *    (lib/units) می‌آید و فقط نمایش داده می‌شود؛ کاربر تایپ نمی‌کند.
 *  • واحدهای بسته‌بندی (کارتن/جعبه/…) → پیش‌فرضِ واحد مصرف «عدد» است و
 *    تعداد در بسته را فقط کاربر وارد می‌کند — چون فقط خودش می‌داند.
 *
 * (۳۰-۱۲ بازنگری مالک — تخفیف پله‌ای دوگانه): هر پله هم «درصد» دارد هم
 * «قیمت پس از تخفیف»؛ هر کدام را که کاربر بزند، دیگری همان لحظه محاسبه و
 * پر می‌شود. قیمت دقیقِ واردشدهٔ کاربر ذخیره می‌شود تا خریدار همان را ببیند.
 *
 * مدل ورودی رشته‌ای است (عین بقیهٔ فرم)؛ consumerSubmitValue آن را به
 * مقادیر عددی پاک‌شدهٔ submit تبدیل می‌کند.
 */

import { useEffect, useRef } from 'react';
import { BadgePercent, Coins, Link2, Lock, Plus, Trash2, TrendingUp } from 'lucide-react';
import { UnitInput } from '@/components/shared/unit-input';
import {
  consumerUnitChoices,
  resolveConsumerAmount,
  smartConsumerUnit,
} from '@/lib/units';
import { cn } from '@/lib/utils';
import { toFa } from '@/lib/format';

export interface ConsumerTierDraft {
  min: string;
  percent: string;
  /** قیمت پس از تخفیف هر واحد عمده (تومان) — با درصد هم‌زمان محاسبه می‌شود */
  price: string;
  /** آخرین فیلدی که کاربر دست زده — مبنای محاسبهٔ فیلد دیگر */
  lastEdit: 'percent' | 'price';
}

export interface ConsumerPricingValue {
  /** هر واحد عمده چند واحد مصرف دارد — فقط حالت «بسته‌بندی»؛ '' = نسبت ۱ */
  consumerUnitAmount: string;
  /** واحد مصرف‌کننده — '' = همان واحد عمدهٔ آگهی */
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

const num = (v: string) => Number(String(v).replace(/[^\d]/g, '')) || 0;

/** مقدار submit از فرم — خالی = هیچ چیز اعلام نشده؛ پله‌های تخفیف مستقل
 *  از قیمت مصرف‌کننده‌اند (فروشنده ممکن است فقط تخفیف پله‌ای بخواهد) */
export function consumerSubmitValue(
  v: ConsumerPricingValue,
  wholesaleUnit: string,
): {
  consumerUnitAmount?: number;
  consumerUnit?: string;
  consumerPrice?: number;
  tieredDiscounts?: Array<{ min: number; percent: number; price?: number }>;
} {
  const price = num(v.consumerPrice);
  const tiers = v.tiers
    .map((t) => {
      const min = num(t.min);
      const percent = num(t.percent);
      const tierPrice = num(t.price);
      return { min, percent, ...(tierPrice > 0 ? { price: tierPrice } : {}) };
    })
    .filter((t) => t.min >= 1 && t.percent >= 1 && t.percent <= 90)
    .sort((a, b) => a.min - b.min);
  if (price <= 0 && tiers.length === 0) return {};
  return {
    // قیمت مصرف‌کننده اعلام‌شده؟ تعداد/واحد هم معنا می‌گیرند — وگرنه نه
    ...(price > 0
      ? (() => {
          const r = resolveConsumerAmount(wholesaleUnit, v.consumerUnit, v.consumerUnitAmount);
          return {
            consumerUnitAmount: r.amount,
            consumerUnit: r.unit,
            consumerPrice: price,
          };
        })()
      : {}),
    ...(tiers.length > 0 ? { tieredDiscounts: tiers } : {}),
  };
}

/** خطای اعتبارسنجی — '' = سالم؛ پله‌ها مستقل از قیمت مصرف‌کننده بررسی می‌شوند */
export function consumerError(v: ConsumerPricingValue, wholesalePrice = ''): string {
  if (v.consumerPrice.trim() && num(v.consumerPrice) < 1000)
    return 'قیمت مصرف‌کننده صحیح را وارد کنید (حداقل ۱۰۰۰ تومان).';
  if (v.consumerUnitAmount.trim() && num(v.consumerUnitAmount) < 1)
    return 'تعداد در بسته باید حداقل ۱ باشد.';
  const wp = num(wholesalePrice);
  for (const t of v.tiers) {
    if (!t.min.trim() && !t.percent.trim() && !t.price.trim()) continue; // ردیف خالی — نادیده
    if (t.min.trim() && num(t.min) < 1) return 'آستانهٔ پلهٔ تخفیف باید حداقل ۱ باشد.';
    if (t.price.trim() && wp > 0 && num(t.price) >= wp)
      return 'قیمت پس از تخفیف باید کمتر از کف قیمت عمده باشد.';
    if (!t.percent.trim() || num(t.percent) < 1 || num(t.percent) > 90)
      return 'درصد تخفیف پله باید بین ۱ تا ۹۰ باشد.';
  }
  return '';
}

/** درصد → قیمت پس از تخفیف (تومان، گرد به عدد صحیح) */
function priceFromPercent(percent: number, wp: number): string {
  if (wp > 0 && percent >= 1 && percent <= 90) {
    const p = Math.max(1, Math.round(wp * (1 - percent / 100)));
    return p.toLocaleString('en-US');
  }
  return '';
}

/** قیمت پس از تخفیف → درصد (گرد به عدد صحیح) */
function percentFromPrice(price: number, wp: number): string {
  if (wp > 0 && price > 0 && price < wp) {
    const exact = (1 - price / wp) * 100;
    const rounded = Math.round(exact);
    if (rounded >= 1 && rounded <= 90) return String(rounded);
  }
  return '';
}

export function ConsumerPricingCard({
  value,
  onChange,
  /** واحد عمدهٔ آگهی (کیلوگرم/جعبه/…) */
  wholesaleUnit,
  /** کف قیمت هر واحد عمده — برای پیش‌نمایش زندهٔ سود و قیمت پله‌ها */
  wholesalePrice,
}: {
  value: ConsumerPricingValue;
  onChange: (v: ConsumerPricingValue) => void;
  wholesaleUnit: string;
  /** رشتهٔ عددی مثل بقیهٔ فرم */
  wholesalePrice: string;
}) {
  const resolved = resolveConsumerAmount(wholesaleUnit, value.consumerUnit, value.consumerUnitAmount);
  const unit = resolved.unit;
  const amount = resolved.amount;
  const price = num(value.consumerPrice);
  const wp = num(wholesalePrice);
  const per = wp > 0 ? wp / amount : 0;
  const profit = per > 0 && price > 0 ? Math.round(((price - per) / per) * 100) : null;
  const choices = consumerUnitChoices(wholesaleUnit);

  const setTier = (i: number, patch: Partial<ConsumerTierDraft>) =>
    onChange({
      ...value,
      tiers: value.tiers.map((t, k) => (k === i ? { ...t, ...patch } : t)),
    });

  /** کاربر درصد زد → قیمت همان لحظه حساب می‌شود (و برعکس) */
  const setTierPercent = (i: number, raw: string) =>
    setTier(i, {
      percent: raw,
      price: priceFromPercent(num(raw), wp),
      lastEdit: 'percent',
    });
  const setTierPrice = (i: number, raw: string) =>
    setTier(i, {
      price: raw,
      percent: percentFromPrice(num(raw), wp),
      lastEdit: 'price',
    });

  // ── پیش‌فرض هوشمند واحد مصرف (خواستهٔ مالک ۳۰-۱۲): ──
  //  • مونت با فرمِ بکر → واحد بسته‌بندی؟ «عدد» (کالای برند مصرفی‌اش عدد است)
  //  • تغییر واحد عمده در حیات فرم (ویرایش آگهی، عوض‌کردن دسته) → انتخابِ
  //    ناسازگار با جدول جدید به پیش‌فرض هوشمندِ واحد تازه برمی‌گردد
  const prevWholesaleRef = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevWholesaleRef.current;
    prevWholesaleRef.current = wholesaleUnit;
    if (prev === wholesaleUnit) return;
    const current = value.consumerUnit.trim();
    const def = smartConsumerUnit(wholesaleUnit);
    if (prev === null) {
      // مونت — فقط فرم بکر؛ رکورد ویرایش هرگز بازنویسی نمی‌شود
      if (!current && !value.consumerUnitAmount.trim() && def) {
        onChange({ ...value, consumerUnit: def });
      }
      return;
    }
    if (current && !consumerUnitChoices(wholesaleUnit).includes(current)) {
      onChange({ ...value, consumerUnit: def, consumerUnitAmount: '' });
    } else if (!current && def && !value.consumerUnitAmount.trim()) {
      onChange({ ...value, consumerUnit: def });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- فقط در مونت/تغییر واقعیِ واحد عمده
  }, [wholesaleUnit]);

  // ── قیمت عمده عوض شد → قیمتِ پله‌هایی که با درصد ساخته شده‌اند دوباره
  // محاسبه شوند تا با کف قیمتِ جدید بخوانند (پله‌های «قیمت‌محور» ثابت‌اند و
  // درصدشان تازه می‌شود)
  const prevWpRef = useRef(wholesalePrice);
  useEffect(() => {
    if (prevWpRef.current === wholesalePrice) return;
    prevWpRef.current = wholesalePrice;
    if (!value.tiers.some((t) => t.percent.trim())) return;
    onChange({
      ...value,
      tiers: value.tiers.map((t) =>
        t.lastEdit === 'percent' && num(t.percent) >= 1
          ? { ...t, price: priceFromPercent(num(t.percent), wp) }
          : t,
      ),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- فقط وقتی قیمت عمده واقعاً عوض شد
  }, [wholesalePrice]);

  const tiers = value.tiers;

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

        {/* کادر تعداد در بسته — فقط وقتی لازم است (خواستهٔ مالک ۳۰-۱۲):
            واحد یکسان = حذف کامل | جفت استاندارد = نسبت جدول، فقط نمایش |
            بسته‌بندی = کاربر وارد می‌کند */}
        {resolved.mode === 'manual' ? (
          <div className="space-y-1.5">
            <label htmlFor="consumer-amount" className="text-[12px] font-bold">
              {unit === 'عدد' ? `تعداد در هر ${wholesaleUnit}` : `تعداد ${unit} در هر ${wholesaleUnit}`}
            </label>
            <UnitInput
              id="consumer-amount"
              kind="weight"
              value={value.consumerUnitAmount}
              onValueChange={(v) => onChange({ ...value, consumerUnitAmount: v })}
              unit={`${unit} / ${wholesaleUnit}`}
              placeholder={unit === 'عدد' ? 'مثلاً ۲۴' : 'مثلاً ۱۲'}
            />
          </div>
        ) : resolved.mode === 'auto' ? (
          <div className="space-y-1.5">
            <span className="text-[12px] font-bold">
              نسبت {unit} به {wholesaleUnit}
            </span>
            {/* نسبت استاندارد از «جدول واحدها» — کاربر وارد نمی‌کند (خواستهٔ مالک) */}
            <p className="flex h-13 items-center justify-center gap-1.5 rounded-md border bg-muted/50 px-3 text-[13px] font-bold text-muted-foreground md:h-14">
              <Lock size={13} className="shrink-0" />
              هر {wholesaleUnit} = {toFa(amount.toLocaleString('en-US'))} {unit}
              <span className="text-[10.5px] font-normal">(تبدیل استاندارد)</span>
            </p>
          </div>
        ) : null}
      </div>

      {/* واحد مصرف‌کننده — چیپ‌های هوشمند: جفت‌های معنادارِ همین واحد عمده */}
      <div className="space-y-1.5">
        <p className="text-[12px] font-bold">
          واحد مصرف‌کننده{' '}
          <span className="font-normal text-muted-foreground">
            (واحد عمده: {wholesaleUnit})
          </span>
        </p>
        <div className="flex flex-wrap gap-1.5">
          {choices.map((u) => {
            const selected = value.consumerUnit.trim() === u;
            return (
              <button
                key={u || 'same'}
                type="button"
                onClick={() => onChange({ ...value, consumerUnit: u })}
                aria-pressed={selected}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition-colors',
                  selected
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'bg-background text-foreground/70 hover:bg-secondary',
                )}
              >
                {u ? u : `همان ${wholesaleUnit}`}
              </button>
            );
          })}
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

      {/* ─── تخفیف پله‌ای (اختیاری) — خرید بیشتر ⇒ ارزان‌تر؛ درصد ⇄ قیمت ─── */}
      <div className="space-y-2 border-t border-border/70 pt-3">
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[12.5px] font-bold">
            <BadgePercent size={14} className="text-amber-500" />
            تخفیف پله‌ای خرید <span className="font-normal text-muted-foreground">(اختیاری)</span>
          </p>
          {tiers.length < 3 && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  tiers: [...value.tiers, { min: '', percent: '', price: '', lastEdit: 'percent' }],
                })
              }
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-primary/50 px-2.5 py-1 text-[11px] font-bold text-primary transition-colors hover:bg-primary/5"
            >
              <Plus size={12} /> افزودن پله
            </button>
          )}
        </div>
        {tiers.length === 0 ? (
          <p className="text-[11px] leading-5 text-muted-foreground">
            مثلاً «از ۱۰ {wholesaleUnit} به بالا، ۵٪ ارزان‌تر» — خریداران عمده را ترغیب می‌کند؛
            تخفیف را می‌توانید با درصد یا با قیمتِ پس از تخفیف وارد کنید.
          </p>
        ) : (
          <div className="space-y-2">
            {tiers.map((t, i) => {
              const badPercent = Boolean(
                (t.min.trim() || t.percent.trim() || t.price.trim()) &&
                  (!t.percent.trim() || num(t.percent) < 1 || num(t.percent) > 90),
              );
              const badPrice = Boolean(t.price.trim() && wp > 0 && num(t.price) >= wp);
              return (
                <div key={i} className="rounded-lg border bg-card p-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="shrink-0 text-[11.5px] font-bold text-muted-foreground">از</span>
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
                  {/* درصد ⇄ قیمت — هر کدام را بزنی اونیکی خودش حساب می‌شود (خواستهٔ مالک ۳۰-۱۲) */}
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <UnitInput
                      kind="plain"
                      value={t.percent}
                      onValueChange={(v) => setTierPercent(i, v)}
                      unit="٪ تخفیف"
                      placeholder="۵"
                      ariaLabel={`درصد پلهٔ ${i + 1}`}
                      invalid={badPercent}
                      className="w-32"
                      inputClassName="h-9"
                    />
                    <Link2 size={14} className="shrink-0 rotate-90 text-muted-foreground" aria-hidden />
                    <UnitInput
                      kind="plain"
                      value={t.price}
                      onValueChange={(v) => setTierPrice(i, v)}
                      unit="تومان"
                      placeholder={wp > 0 ? priceFromPercent(5, wp) : '۳۰٬۰۰۰'}
                      ariaLabel={`قیمت پس از تخفیف پلهٔ ${i + 1}`}
                      invalid={badPrice}
                      className="min-w-[150px] flex-1"
                      inputClassName="h-9"
                    />
                  </div>
                  <p className="mt-1.5 text-[10px] leading-4 text-muted-foreground">
                    قیمت پس از تخفیف هر {wholesaleUnit} — یکی از دو فیلد را وارد کنید، دیگری خودش پر می‌شود.
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
