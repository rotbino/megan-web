'use client';

/**
 * ویژگی‌های کالا — بخش فرم ویرایش/ثبت آگهی (خواستهٔ مالک ۲۸-۱۱ دور ۴).
 *
 * منبع = اتریبیوت‌های تاکسونومی v2 همان دستهٔ برگ (به‌ارث‌بری خانواده)؛
 * فروشنده هر ویژگی را با چیپ تک‌انتخابی ست می‌کند — مینیمال، دسته‌بندی‌شده
 * و ساده. این همان گزینه‌هایی است که صفحهٔ فیلتر پیشرفته فیلتر می‌کند؛
 * پس هرچه کامل‌تر، دیده‌شدن بیشتر.
 *
 *  • گزینه‌های وابسته (دور ۴): گزینهٔ فرزند والدش را خودکار می‌نشاند و
 *    والد عوض‌شده فرزند ناهمخوان را می‌پاکد؛
 *  • «سایر» (دور ۶ — خواستهٔ مالک): اگر برند/مشخصهٔ مورد نظر کاربر در
 *    لیست نیست، چیپ «سایر» یک ورودی آزاد باز می‌کند و کاربر خودش می‌نویسد؛
 *    مقدار آزاد همان جای گزینه در features ذخیره می‌شود (key = کلید ویژگی)؛
 *  • ذخیره = features آگهی با key = کلید ویژگی (ctype/size/brand/…) و
 *    value = برچسب گزینه یا متن آزاد؛ سمت سرور با resolveProductAttrs
 *    خوانده می‌شود؛
 *  • ویژگی‌های آزاد قدیمی (کلید/مقدار بیرون از تعریف دسته) دست‌نخورده
 *    می‌مانند — فقط همان‌هایی که به تعریف دسته می‌خورند مدیریت می‌شوند.
 *
 * (دور ۶): بج «اختیاری» حذف شد و متن سربرگ صریح شد — «رقیبان شما به جای
 * شما دیده می‌شوند» (خواستهٔ مالک: کاربر جدی‌تر پر کند).
 */

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ListChecks, PenLine, PlusCircle } from 'lucide-react';
import {
  attrActive,
  attrImpliedParent,
  chainAttrs,
  chainOf,
  fetchCatalogV2Tree,
  impliedParent,
  pruneAttrSelection,
  visibleAttrOptions,
  type CatalogV2Attr,
} from '@/lib/catalog-v2';
import type { ProductFeature } from '@/lib/types';
import { cn } from '@/lib/utils';

/** (۲۹-۱۱ بازخورد مالک) برند — برچسب‌های «هیچ» و شبه‌گزینه‌های قدیمی؛
 *  لیست برندهای واقعی دسته همین‌ها را نمی‌شمارد */
const BRAND_NONE_LABELS = ['بدون برند', 'بدون برند (فله)'];
const BRAND_LEGACY_META = ['برند ایرانی', 'برند خارجی'];

/** اتریبیوت‌های مؤثر دسته — زنجیرهٔ ریشه تا برگ (خانواده + خودِ برگ)؛
 *  هوک مشترک: فرم و صفحه هر دو همان کش React Query را می‌خورند */
export function useLeafAttrs(leafKey?: string | null): CatalogV2Attr[] {
  const { data: tree } = useQuery({
    queryKey: ['catalog-v2-tree'],
    queryFn: fetchCatalogV2Tree,
    staleTime: 60_000,
  });
  return useMemo(() => {
    if (!tree || !leafKey) return [];
    // (دور ۷) بی‌تکرار — تعریف برگ بر خانواده مقدم (مثل درجه کیفیت سیب)
    return chainAttrs(chainOf(tree.roots, leafKey));
  }, [tree, leafKey]);
}

export function ProductAttrsCard({
  leafKey,
  features,
  onChange,
}: {
  /** کلید v2 برگ دستهٔ انتخابی (draft.leaf.key) */
  leafKey?: string | null;
  features: ProductFeature[];
  onChange: (features: ProductFeature[]) => void;
}) {
  const attrs = useLeafAttrs(leafKey);
  /** ورودی «سایر» باز — برای ویژگی‌هایی که کاربر روی سایر کلیک کرده ولی
   *  هنوز متنی ننوشته (مقدار آزادی ذخیره نشده) */
  const [otherOpen, setOtherOpen] = useState<Record<string, boolean>>({});

  /** (۲۲-۱۲ خواستهٔ مالک) پیش‌فرض «نوع معامله» = بار آماده — انتخاب اول فرم
   *  است چون باهاش بخش‌های شرطی (سر باغ/سلف) باز می‌شود؛ اکثر آگهی‌ها بار
   *  آماده است و فروشنده سریع‌تر رد می‌شود. فقط وقتی مقداری ندارد ست می‌شود
   *  (آگهی‌های ویرایش‌شده دست‌نخورده می‌مانند) و یک‌بار به‌ازای هر دسته —
   *  اگر کاربر خودش بردش دارد، دوباره خودسرانه برنمی‌گردد */
  const dealDefaultedFor = useRef<string | null>(null);
  useEffect(() => {
    if (dealDefaultedFor.current === leafKey || leafKey == null || !attrs.length) return;
    dealDefaultedFor.current = leafKey;
    if (!attrs.some((a) => a.key === 'deal')) return;
    const hasValue = features.some(
      (f) => (f.key === 'deal' || f.key === 'نوع معامله') && f.value?.trim(),
    );
    if (!hasValue) onChange([...features, { key: 'deal', value: 'بار آماده' }]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leafKey, attrs.length]);

  /** گزینهٔ «سایر» قدیمیِ تاکسونومی — چیپ اختصاصی «سایر» با اینپوت آزاد جای
   *  آن را می‌گیرد (دور ۶): دوباره‌رندر نشود و حالتِ مقدارِ قدمی هم با
   *  دکمهٔ سایر مدیریت شود */
  const LEGACY_OTHER = 'سایر';

  /** مقدار فعلی ویژگی — هرچه در features باشد (برچسب گزینه یا متن آزاد) */
  const rawOf = (attr: CatalogV2Attr) =>
    features.find((x) => (x.key === attr.key || x.key === attr.label) && x.value?.trim())?.value;

  /** مقدار آزادِ «سایر» — مقداری که جزو گزینه‌های تعریف‌شدهٔ دسته نیست؛
   *  مقدار قدمی «سایر» (گزینهٔ تاکسونومی) هم همین حالت را فعال می‌کند */
  const otherOf = (attr: CatalogV2Attr) => {
    const raw = rawOf(attr);
    if (raw == null) return undefined;
    if (attr.options.some((o) => o.label === raw)) {
      return raw === LEGACY_OTHER ? '' : undefined;
    }
    return raw;
  };

  /** انتخاب فعلی به شکل attrKey → [مقدار] — مقدار آزاد هم می‌نشیند تا
   *  وابستگی گزینه‌های بقیهٔ ویژگی‌ها (کشور ← نوع/برند) درست کار کند */
  const selection = useMemo(() => {
    const out: Record<string, string[]> = {};
    for (const attr of attrs) {
      const raw = rawOf(attr);
      if (raw) out[attr.key] = [raw];
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attrs, features]);

  if (!attrs.length) return null;

  /** (۲۹-۱۱) فقط ویژگی‌های فعال — وابستهٔ سطح‌ویژگی (وضعیت آبستنی فقط
   *  جنسیت=ماده) تا پیش از انتخاب والد نمایش داده نمی‌شود */
  const activeAttrs = attrs.filter((a) => attrActive(a, selection));

  /** جایگزینی مقدار یک ویژگی — مقدار قبلی همان ویژگی (گزینه یا آزاد) می‌رود */
  const setAttrValue = (attr: CatalogV2Attr, value: string | null) => {
    const rest = features.filter((x) => x.key !== attr.key && x.key !== attr.label);
    onChange(value?.trim() ? [...rest, { key: attr.key, value: value.trim() }] : rest);
  };
  /** انتخاب/برداشتن یک گزینه — تک‌انتخابی؛ کلیک دوباره = حذف */
  const pick = (attr: CatalogV2Attr, label: string) => {
    const current = rawOf(attr);
    if (current === label) {
      // برداشتن انتخاب — فقط همین ویژگی پاک می‌شود
      onChange(features.filter((x) => x.key !== attr.key && x.key !== attr.label));
      return;
    }
    setOtherOpen((o) => ({ ...o, [attr.key]: false }));
    // بقیهٔ ویژگی‌ها دست‌نخورده می‌مانند — فقط همین ویژگی عوض می‌شود
    let next: ProductFeature[] = features.filter(
      (x) => x.key !== attr.key && x.key !== attr.label,
    );
    next = [...next, { key: attr.key, value: label }];

    // گزینهٔ وابسته → والدش خودکار (صدری پاکستانی → کشور=پاکستان)
    const opt = attr.options.find((o) => o.label === label);
    const imp = opt ? impliedParent(opt, selection) : undefined;
    if (imp) {
      next = next.filter((x) => x.key !== imp.key);
      next.push({ key: imp.key, value: imp.value });
    }
    // (۲۹-۱۱) خودِ ویژگیِ وابسته → والدش (آبستن → جنسیت=ماده)
    const aimp = attrImpliedParent(attr, selection);
    if (aimp) {
      next = next.filter((x) => x.key !== aimp.key);
      next.push({ key: aimp.key, value: aimp.value });
    }

    // والد عوض شد → فرزند ناهمخوان پاک شود (کشور=ایران، نوع=صدری پاکستانی ✗)
    const selMap: Record<string, string[]> = {};
    for (const a of attrs) {
      const fv = next.find((x) => x.key === a.key || x.key === a.label)?.value;
      if (fv && a.options.some((o) => o.label === fv)) selMap[a.key] = [fv];
    }
    const pruned = pruneAttrSelection(attrs, selMap);

    // بازسازی: ویژگی‌های آزاد/ناشناخته می‌مانند؛ شناخته‌شده‌ها از pruned؛
    // مقدار آزادِ قدیمیِ همان ویژگی که اکنون گزینهٔ معتبر دارد حذف می‌شود
    const rebuilt: ProductFeature[] = features.filter((x) => {
      const a = attrs.find((at) => at.key === x.key || at.label === x.key);
      if (!a) return true; // بی‌اتریبیوت — آزاد
      const known = a.options.some((o) => o.label === x.value);
      if (!known) return !pruned[a.key]?.length; // ناشناخته — فقط تا گزینهٔ معتبر نیامده
      return false; // شناخته — از pruned بازسازی می‌شود
    });
    for (const [k, labels] of Object.entries(pruned)) {
      if (labels[0]) rebuilt.push({ key: k, value: labels[0] });
    }
    onChange(rebuilt);
  };

  /** کلیک چیپ «سایر» — باز/بستن ورودی آزاد (مقدار آزاد هم پاک می‌شود) */
  const toggleOther = (attr: CatalogV2Attr) => {
    const active = otherOf(attr) !== undefined;
    if (active) {
      // بستن: مقدار آزاد حذف می‌شود
      setOtherOpen((o) => ({ ...o, [attr.key]: false }));
      onChange(features.filter((x) => x.key !== attr.key && x.key !== attr.label));
      return;
    }
    setOtherOpen((o) => ({ ...o, [attr.key]: !o[attr.key] }));
  };

  return (
    <div className="space-y-4">
      <h2 className="flex items-center gap-2 text-sm font-extrabold">
        <span className="grid size-7 place-items-center rounded-md bg-primary/10 text-primary">
          <ListChecks size={14} />
        </span>
        ویژگی‌های کالا
      </h2>
      <p className="text-[11px] leading-5 text-muted-foreground">
        اگر می‌خواهید کاربران در فیلترهای پیشرفته شما را پیدا کنند، حتماً
        ویژگی‌های محصول خود را کامل کنید وگرنه رقیبان شما به جای شما دیده
        می‌شوند.
      </p>

      {activeAttrs.map((attr, i) => {
        const current = rawOf(attr);
        const other = otherOf(attr);
        const otherActive = other !== undefined || otherOpen[attr.key] === true;
        const vis = visibleAttrOptions(attr, selection).filter((o) => o.label !== LEGACY_OTHER);
        /** (۲۱-۱۲) سرتیتر بخش — ویژگی‌ها بر اساس group مرتب/دسته‌بندی‌شده‌اند؛
         *  با عوض‌شدن گروه، تیتر همان بخش بالا می‌آید */
        const prevGroup = i > 0 ? activeAttrs[i - 1].group : undefined;
        const showGroupHeader = attr.group && attr.group !== prevGroup;
        /** (۲۱-۱۲) ویژگی عددی — ورودی عددی + واحد جدا (خواستهٔ مالک:
         *  واحد مستقل از مقدار ذخیره شود) */
        const isNumber = attr.type === 'number';
        /** (۲۹-۱۱ بازخورد مالک) برند — بدون برندهای واقعی: دو دکمهٔ «بدون برند /
         *  دارای برند» + ورودی نام برند؛ با برندهای واقعی: چیپ‌ها + «سایر» آزاد */
        const isBrand = attr.key === 'brand';
        const noneOpt = isBrand
          ? vis.find((o) => BRAND_NONE_LABELS.includes(o.label))
          : undefined;
        const realBrands = isBrand
          ? vis.filter(
              (o) =>
                !BRAND_NONE_LABELS.includes(o.label) &&
                !BRAND_LEGACY_META.includes(o.label) &&
                o.label !== LEGACY_OTHER,
            )
          : [];
        const brandHasList = isBrand && realBrands.length > 0;
        /** درجه کیفیت — لیست بسته (خواستهٔ مالک ۲۹-۱۱): گزینه‌های موجود برای
         *  همیشه کافی‌اند؛ چیپ «سایر» و ورودی آزاد ندارد */
        const isClosedList = attr.key === 'grade';
        /** حالت دو-دکمه‌ای: مقدار فعلی یا «بدون برند» است یا نام آزاد برند */
        const brandNone = current != null && BRAND_NONE_LABELS.includes(current);
        const brandNamed = isBrand && current != null && !brandNone;
        const brandInputOpen = brandNamed || otherOpen[attr.key] === true;
        return (
          <Fragment key={attr.key}>
          {showGroupHeader && (
            <div className="mt-4 flex items-center gap-2 first:mt-0">
              <span className="grid size-6 place-items-center rounded-md bg-secondary text-[10px] font-black text-foreground/70">
                {(activeAttrs.slice(0, i + 1).map((a) => a.group).indexOf(attr.group) + 1).toLocaleString('fa-IR')}
              </span>
              <span className="text-[13px] font-extrabold text-foreground/85">{attr.group}</span>
              <span className="h-px flex-1 bg-border" aria-hidden />
            </div>
          )}
          {/* ویژگی عددی — اینپوت + واحد؛ بدون چیپ/سایر */}
          {isNumber ? (
            <div className="space-y-1.5">
              <p className="text-[12.5px] font-bold">
                {attr.label}
                {attr.unit && <span className="ms-1 font-normal text-muted-foreground">({attr.unit})</span>}
              </p>
              {attr.hint && (
                <p className="text-[10.5px] leading-5 text-muted-foreground">{attr.hint}</p>
              )}
              <input
                type="number"
                inputMode="decimal"
                dir="ltr"
                min={0}
                step="any"
                value={current ?? ''}
                onChange={(e) => setAttrValue(attr, e.target.value || null)}
                className="w-full max-w-[200px] rounded-md border bg-background px-3 py-2 text-left text-xs font-medium outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/30"
                aria-label={`${attr.label} (${attr.unit ?? ''})`}
              />
            </div>
          ) : (
          <div className="space-y-1.5">
            <p className="text-[12.5px] font-bold">{attr.label}</p>
            {attr.hint && (
              <p className="text-[10.5px] leading-5 text-muted-foreground">{attr.hint}</p>
            )}

            {/* برند بدون لیست واقعی — «بدون برند» / «دارای برند» + نام برند */}
            {isBrand && !brandHasList ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-pressed={brandNone}
                    onClick={() => {
                      setOtherOpen((o) => ({ ...o, [attr.key]: false }));
                      setAttrValue(attr, brandNone ? null : (noneOpt?.label ?? 'بدون برند'));
                    }}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition-colors',
                      brandNone
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'bg-background text-foreground/75 hover:bg-secondary/60',
                    )}
                  >
                    {noneOpt?.label ?? 'بدون برند'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={brandNamed}
                    onClick={() => {
                      if (brandNamed || otherOpen[attr.key]) {
                        // برداشتن انتخاب — نام برند هم پاک می‌شود
                        setOtherOpen((o) => ({ ...o, [attr.key]: false }));
                        setAttrValue(attr, null);
                      } else {
                        setOtherOpen((o) => ({ ...o, [attr.key]: true }));
                      }
                    }}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition-colors',
                      brandNamed
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'bg-background text-foreground/75 hover:bg-secondary/60',
                    )}
                  >
                    <PlusCircle size={11} className="shrink-0" aria-hidden />
                    دارای برند
                  </button>
                </div>
                {brandInputOpen && (
                  <input
                    type="text"
                    value={brandNamed ? (current ?? '') : ''}
                    onChange={(e) => setAttrValue(attr, e.target.value)}
                    placeholder="نام برند را وارد کنید…"
                    className="w-full max-w-sm rounded-md border bg-background px-3 py-2 text-xs font-medium outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/30"
                  />
                )}
              </>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {vis.map((opt) => {
                    const on = current === opt.label;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => pick(attr, opt.label)}
                        aria-pressed={on}
                        className={cn(
                          'rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition-colors',
                          on
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'bg-background text-foreground/75 hover:bg-secondary/60',
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                  {/* سایر (دور ۶ — خواستهٔ مالک): گزینه‌ای که در لیست نیست را خود
                      کاربر بنویسد — چیپ باز/بسته می‌شود و ورودی متن می‌آورد؛
                      لیست‌های بسته (درجه کیفیت — ۲۹-۱۱) «سایر» ندارند */}
                  {!isClosedList && (
                    <button
                      type="button"
                      onClick={() => toggleOther(attr)}
                      aria-pressed={otherActive}
                      title="در لیست نیست؟ خودتان بنویسید"
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border border-dashed px-3 py-1.5 text-[11.5px] font-bold transition-colors',
                        otherActive
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'bg-background text-muted-foreground hover:bg-secondary/60',
                      )}
                    >
                      <PenLine size={11} className="shrink-0" />
                      سایر
                    </button>
                  )}
                </div>
                {/* ورودی آزاد «سایر» — متن خودِ کاربر جای مقدار همین ویژگی ذخیره
                    می‌شود؛ خالی کردن = حذف مقدار */}
                {otherActive && !isClosedList && (
                  <input
                    type="text"
                    value={other ?? ''}
                    onChange={(e) => setAttrValue(attr, e.target.value)}
                    placeholder={`اگر در لیست نیست، ${attr.label} مورد نظر خود را بنویسید…`}
                    className="w-full max-w-sm rounded-md border bg-background px-3 py-2 text-xs font-medium outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/30"
                  />
                )}
              </>
              )}
          </div>
          )}
          </Fragment>
        );
      })}
    </div>
  );
}
