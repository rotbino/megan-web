'use client';

/**
 * شرایط معاملهٔ عمده — بخش فرم ویرایش/ثبت آگهی (دور ۵؛ بازطراحی دور ۷؛ ۲۹-۱۱).
 *
 * همان چیزی که صفحهٔ «فیلتر پیشرفتهٔ عمده» فیلتر می‌کند، فروشنده اینجا اعلام
 * می‌کند:
 *  • نوع فروشنده («شما کدام هستید؟») — چیپ تک‌انتخابی؛ گزینه‌ها به شاخهٔ
 *    کالا گره خورده‌اند (۲۹-۱۱ بازخورد مالک): کشاورزی/دام = تولیدکننده/
 *    واسطه فروش/عمده‌فروش/واردکننده/نمایندگی غیررسمی؛ کالای صنعتی و پخش‌محور
 *    لیست متناسب خودشان؛ مقادیر قدیمی (کشاورز و…) نرمال می‌شوند؛
 *  • پرداخت — فقط یک سوییچ «پرداخت چکی هم می‌پذیریم» (سه‌گزینه‌ای نباش —
 *    خواستهٔ مالک)؛ پیش‌فرض نقد؛ روشن = چک هم می‌پذیرد؛
 *  • سوییچ «بار دارای گواهی/آنالیز کیفیت»؛
 *  • سوییچ «ارسال بار به محل فروشنده» + رادیوی «هزینه ارسال با خریدار/
 *    فروشنده» (۲۹-۱۱ بازخورد مالک) — رادیو فقط با سوییچ روشن دیده می‌شود؛
 *  • سوییچ «فروش حق‌العمل‌کاری هم مورد قبول است» — فقط محصولات کشاورزی.
 *
 * state = خودِ فرمت (draft): sellerType / paymentTypes / hasAnalysis / shipping /
 * shippingPayer / commissionSale — paymentTypes فقط [] یا ['چک سررسید'] می‌شود.
 */

import { Handshake, Store, Truck } from 'lucide-react';
import {
  CHEQUE_LABEL,
  normalizeSellerType,
  sellerTypeOptionsOf,
  type ShippingPayer,
} from '@/lib/catalog-v2';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

export interface TradeTermsValue {
  sellerType?: string | null;
  paymentTypes?: string[];
  hasAnalysis?: boolean;
  shipping?: boolean;
  /** (۲۹-۱۱) هزینهٔ ارسال با چه کسی است؟ — فقط با shipping=true */
  shippingPayer?: ShippingPayer | null;
  /** (دور ۷) فروش حق‌العمل‌کاری — محصولات کشاورزی */
  commissionSale?: boolean;
}

export function TradeTermsCard({
  value,
  onChange,
  /** کلید v2 دستهٔ انتخابی — لیست «شما کدام هستید؟» از ریشهٔ همین کلید می‌آید */
  leafKey,
  /** (دور ۷) دستهٔ انتخابی زیر کشاورزی است؟ — سوییچ حق‌العمل‌کاری فقط همان‌جا */
  showCommission = false,
}: {
  value: TradeTermsValue;
  onChange: (v: TradeTermsValue) => void;
  leafKey?: string | null;
  showCommission?: boolean;
}) {
  // مقدار قدیمی (مثل «کشاورز») → برچسب فعلی تا چیپ درست انتخاب بماند
  const sellerType = normalizeSellerType(value.sellerType) ?? null;
  const acceptsCheque = (value.paymentTypes ?? []).includes(CHEQUE_LABEL);
  const options = sellerTypeOptionsOf(leafKey);

  const pickSellerType = (label: string) => {
    onChange({ ...value, sellerType: sellerType === label ? null : label });
  };
  const toggleCheque = (on: boolean) => {
    // روشن = چک سررسید هم می‌پذیرد؛ خاموش = فقط نقد (پیش‌فرض)
    onChange({ ...value, paymentTypes: on ? [CHEQUE_LABEL] : [] });
  };
  const toggleShipping = (on: boolean) => {
    // خاموش → پرداخت‌کننده هم پاک می‌شود؛ روشن → بی‌انتخاب تا فروشنده رادیو بزند
    onChange(on ? { ...value, shipping: true } : { ...value, shipping: false, shippingPayer: null });
  };
  const pickPayer = (payer: ShippingPayer) => {
    // کلیک دوباره روی گزینهٔ انتخاب‌شده = برداشتن انتخاب
    onChange({
      ...value,
      shippingPayer: value.shippingPayer === payer ? null : payer,
    });
  };

  return (
    <div className="space-y-4">
      <h2 className="flex items-center gap-2 text-sm font-extrabold">
        <span className="grid size-7 place-items-center rounded-md bg-primary/10 text-primary">
          <Handshake size={14} />
        </span>
        شرایط معامله
      </h2>
      <p className="text-[11px] leading-5 text-muted-foreground">
        خریدارهای عمده با همین فیلترها جستجو می‌کنند (نوع فروشنده، پرداخت چکی، گواهی
        بار، ارسال بار) — هرچه کامل‌تر، آگهی شما در نتایج دقیق‌تر دیده می‌شود و
        رقیبان شما به جای شما دیده نمی‌شوند.
      </p>

      {/* نوع فروشنده — تک‌انتخابی متناسب با شاخهٔ کالا؛ کلیک دوباره = حذف */}
      <div className="space-y-1.5">
        <p className="text-[12.5px] font-bold">شما کدام هستید؟</p>
        <div className="flex flex-wrap gap-1.5">
          {options.map((label) => {
            const on = sellerType === label;
            return (
              <button
                key={label}
                type="button"
                onClick={() => pickSellerType(label)}
                aria-pressed={on}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition-colors',
                  on
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'bg-background text-foreground/75 hover:bg-secondary/60',
                )}
              >
                {label === 'تولیدکننده' && <Store size={11} className="shrink-0" />}
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* سوییچ‌ها — پرداخت چکی / حق‌العمل‌کاری / گواهی / ارسال بار + رادیوی هزینهٔ ارسال */}
      <div className="divide-y rounded-xl border">
        <label className="flex items-center gap-2.5 px-3 py-3">
          <Switch
            checked={acceptsCheque}
            onCheckedChange={toggleCheque}
            aria-label="پرداخت چکی"
          />
          <span className="min-w-0 flex-1 text-[12px] font-bold leading-5">
            پرداخت چکی هم می‌پذیریم
            <span className="block text-[10px] font-normal text-muted-foreground">
              پیش‌فرض پرداخت نقدی است؛ اگر چک هم می‌پذیرید روشن کنید.
            </span>
          </span>
        </label>
        {showCommission && (
          <label className="flex items-center gap-2.5 px-3 py-3">
            <Switch
              checked={value.commissionSale === true}
              onCheckedChange={(v) => onChange({ ...value, commissionSale: v })}
              aria-label="فروش حق‌العمل‌کاری"
            />
            <span className="min-w-0 flex-1 text-[12px] font-bold leading-5">
              فروش حق‌العمل‌کاری هم مورد قبول است
              <span className="block text-[10px] font-normal text-muted-foreground">
                کالا به‌نمایندگی و به‌حساب مالک آن (حق‌العمل‌کاری) فروخته می‌شود.
              </span>
            </span>
          </label>
        )}
        <label className="flex items-center gap-2.5 px-3 py-3">
          <Switch
            checked={value.hasAnalysis === true}
            onCheckedChange={(v) => onChange({ ...value, hasAnalysis: v })}
            aria-label="بار دارای گواهی یا آنالیز کیفیت است"
          />
          <span className="min-w-0 flex-1 text-[12px] font-bold leading-5">
            بار دارای گواهی / آنالیز کیفیت است
            <span className="block text-[10px] font-normal text-muted-foreground">
              آزمون کیفیت یا به‌سایت استاندارد همراه بار ارائه می‌شود.
            </span>
          </span>
        </label>
        <label className="flex items-center gap-2.5 px-3 py-3">
          <Switch
            checked={value.shipping === true}
            onCheckedChange={toggleShipping}
            aria-label="ارسال بار به محل فروشنده"
          />
          <span className="min-w-0 flex-1 text-[12px] font-bold leading-5">
            ارسال بار به محل فروشنده
            <span className="block text-[10px] font-normal text-muted-foreground">
              خریدار بار را از محل شما حمل می‌کند.
            </span>
          </span>
        </label>
        {/* رادیوی هزینهٔ ارسال — فقط وقتی «ارسال بار به محل فروشنده» روشن است؛
            تک‌انتخابی، کلیک دوباره = برداشتن انتخاب */}
        {value.shipping === true && (
          <div className="flex items-center gap-2 bg-secondary/30 px-3 py-2.5">
            <Truck size={13} className="shrink-0 text-muted-foreground" aria-hidden />
            <div className="flex flex-1 flex-wrap gap-1.5" role="radiogroup" aria-label="هزینه ارسال با کیست؟">
              {(['خریدار', 'فروشنده'] as const).map((payer) => {
                const on = value.shippingPayer === payer;
                return (
                  <button
                    key={payer}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => pickPayer(payer)}
                    className={cn(
                      'rounded-full border px-3 py-1 text-[11px] font-bold transition-colors',
                      on
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'bg-background text-foreground/70 hover:bg-secondary/60',
                    )}
                  >
                    هزینه ارسال با {payer}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
