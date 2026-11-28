'use client';

/**
 * شرایط معاملهٔ عمده — بخش فرم ویرایش/ثبت آگهی (دور ۵؛ بازطراحی دور ۷).
 *
 * همان چیزی که صفحهٔ «فیلتر پیشرفتهٔ عمده» فیلتر می‌کند، فروشنده اینجا اعلام
 * می‌کند (خواستهٔ مالک ۲۸-۱۱ دور ۷):
 *  • نوع فروشنده — چیپ تک‌انتخابی (کشاورز/تولیدکننده (کارخانه)/نمایندگی پخش
 *    رسمی/نمایندگی فروش رسمی/عمده‌فروش بازار/صادرکننده/واردکننده — «بسته‌بندی‌کننده»
 *    حذف شد چون بی‌معنی بود)؛
 *  • پرداخت — فقط یک سوییچ «پذیرش چک سررسید» (سه‌گزینه‌ای نباش — خواستهٔ مالک)؛
 *    پیش‌فرض پرداخت نقدی است؛ روشن کردن یعنی چک هم می‌پذیرد؛
 *  • سوییچ «بار دارای گواهی/آنالیز کیفیت» و سوییچ «ارسال با باربری»؛
 *  • سوییچ «فروش حق‌العمل‌کاری» — فقط محصولات کشاورزی (showCommission از فرم).
 *
 * state = خودِ فرمت (draft): sellerType / paymentTypes / hasAnalysis / shipping /
 * commissionSale — paymentTypes فقط [] یا ['چک سررسید'] می‌شود.
 */

import { Handshake, Store } from 'lucide-react';
import { CHEQUE_LABEL, SELLER_TYPE_OPTIONS } from '@/lib/catalog-v2';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

export interface TradeTermsValue {
  sellerType?: string | null;
  paymentTypes?: string[];
  hasAnalysis?: boolean;
  shipping?: boolean;
  /** (دور ۷) فروش حق‌العمل‌کاری — محصولات کشاورزی */
  commissionSale?: boolean;
}

export function TradeTermsCard({
  value,
  onChange,
  /** (دور ۷) دستهٔ انتخابی زیر کشاورزی است؟ — سوییچ حق‌العمل‌کاری فقط همان‌جا */
  showCommission = false,
}: {
  value: TradeTermsValue;
  onChange: (v: TradeTermsValue) => void;
  showCommission?: boolean;
}) {
  const sellerType = value.sellerType ?? null;
  const acceptsCheque = (value.paymentTypes ?? []).includes(CHEQUE_LABEL);

  const pickSellerType = (label: string) => {
    onChange({ ...value, sellerType: sellerType === label ? null : label });
  };
  const toggleCheque = (on: boolean) => {
    // روشن = چک سررسید هم می‌پذیرد؛ خاموش = فقط نقد (پیش‌فرض)
    onChange({ ...value, paymentTypes: on ? [CHEQUE_LABEL] : [] });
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
        بار، ارسال باربری) — هرچه کامل‌تر، آگهی شما در نتایج دقیق‌تر دیده می‌شود و
        رقیبان شما به جای شما دیده نمی‌شوند.
      </p>

      {/* نوع فروشنده — تک‌انتخابی؛ کلیک دوباره = حذف */}
      <div className="space-y-1.5">
        <p className="text-[12.5px] font-bold">
          شما کدام هستید؟
          {sellerType && (
            <span className="ms-1.5 text-[10px] font-normal text-muted-foreground">
              (برای حذف، دوباره انتخابش کن)
            </span>
          )}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {SELLER_TYPE_OPTIONS.map((label) => {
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
                {label === 'کشاورز' && <Store size={11} className="shrink-0" />}
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* سوییچ‌ها — پرداخت چکی / گواهی / باربری / (کشاورزی) حق‌العمل‌کاری */}
      <div className="divide-y rounded-xl border">
        <label className="flex items-center gap-2.5 px-3 py-3">
          <Switch
            checked={acceptsCheque}
            onCheckedChange={toggleCheque}
            aria-label="پذیرش چک سررسید"
          />
          <span className="min-w-0 flex-1 text-[12px] font-bold leading-5">
            چک سررسید هم می‌پذیرم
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
              فروش حق‌العمل‌کاری است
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
            onCheckedChange={(v) => onChange({ ...value, shipping: v })}
            aria-label="ارسال با باربری"
          />
          <span className="min-w-0 flex-1 text-[12px] font-bold leading-5">
            ارسال با باربری انجام می‌شود
            <span className="block text-[10px] font-normal text-muted-foreground">
              بار را به شهر خریدار می‌فرستم (باربری).
            </span>
          </span>
        </label>
      </div>
    </div>
  );
}
