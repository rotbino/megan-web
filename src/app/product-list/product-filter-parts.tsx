'use client';

/**
 * اجزای صفحهٔ فیلتر پیشرفتهٔ عمده (/product-filter) — بازطراحی «دیواری»
 * (بازخورد مالک ۲۸-۱۱ دور ۲):
 *
 *  • همهٔ فیلترها در «یک نوار افقی» بالای لیست — چه عمومی (شهر/قیمت/حجم/
 *    مرتب‌سازی) چه تخصصی (ویژگی هر دسته) — بدون نام‌گذاری «فیلترهای عمومی»؛
 *    دسکتاپ: پاپ‌آور، موبایل: شیت پایین‌رونده (الگوی دیوار)؛
 *  • سایدبار فقط دسته‌بندی — دریل‌شونده مثل product-list: انتخاب یک گروه =
 *    ورود به محیط تخصصی همان گروه و حذف بقیهٔ گروه‌ها از صحنه؛ با اسکرول
 *    مستقل تا لیست بلنگ گروه‌ها فیلترها را پایین نیندازد؛
 *  • لیست = اسکرول بی‌نهایت + پیش‌واکش ۲ صفحه جلوتر + دکمهٔ «مشاهده آگهی‌های
 *    بیشتر» با href واقعی برای گوگل (عین product-list).
 */

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { imgSrc } from '@/lib/image-host';
import Image from 'next/image';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  BadgeCheck,
  BadgePercent,
  ChevronDown,
  ChevronLeft,
  Layers,
  MapPin,
  Package,
  Search,
  Store,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { priceFa, stockFa, toFa } from '@/lib/format';
import { consumerPricingOf } from '@/lib/consumer-price';
import { useAuth } from '@/lib/mock/auth';
import { getCities } from '@/lib/mock/api';
import { chainOf } from '@/lib/catalog-v2';
import type { City, Province } from '@/lib/types';
import type { CatalogV2Attr, CatalogV2AttrOption, CatalogV2Row, CatalogV2Sort, CatalogV2TreeNode } from '@/lib/catalog-v2';
import { PF_PER_PAGE } from './pf-url';
import { productViewUrl } from '@/lib/product-url';

// ─── ثابت‌ها و ابزارهای نمایش ────────────────────────────────────────────────

export const PER_PAGE = PF_PER_PAGE;

/** مرتبط‌ترین (پیش‌فرض) = امتیاز تطابق سمت سرور؛ امتیاز خودش هرگز نمایش نمی‌یابد */
export const SORTS: { key: CatalogV2Sort; label: string }[] = [
  { key: 'related', label: 'مرتبط‌ترین' },
  { key: 'newest', label: 'جدیدترین' },
  { key: 'price-asc', label: 'ارزان‌ترین' },
  { key: 'price-desc', label: 'گران‌ترین' },
  { key: 'moq-asc', label: 'کمترین حداقل خرید' },
  { key: 'stock-desc', label: 'بیشترین موجودی' },
  /** (۳۰-۱۲ سلام‌تامین) — فقط بین آگهی‌های با حاشیه سود اعلام‌شده */
  { key: 'profit-desc', label: 'بیشترین حاشیه سود' },
];

export const ROOT_ICONS: Record<string, typeof Layers> = {
  sprout: Layers,
  beef: Package,
  utensils: Package,
  shovel: Package,
  cog: Package,
  wrench: Package,
  package: Package,
  'brick-wall': Package,
  anvil: Package,
  flask: Package,
  truck: Package,
  shirt: Package,
  sofa: Package,
  'heart-pulse': Package,
  trophy: Package,
};

/** حالت فیلترها (بدون صفحه — لیست اسکرول بی‌نهایت است) */
export interface FilterState {
  nodeKey: string;
  provinceId?: number;
  cityId?: number;
  attrs: Record<string, string[]>;
  priceMin?: number;
  priceMax?: number;
  moqMin?: number;
  moqMax?: number;
  /** (۲۸-۱۱ دور ۵/۷) شرایط معاملهٔ عمده — (دور ۷) پرداخت = سوییچ چکی؛
   *  حق‌العمل‌کاری فقط محصولات کشاورزی */
  sellerTypes: string[];
  chequeOnly: boolean;
  commissionOnly: boolean;
  analysisOnly: boolean;
  shippingOnly: boolean;
  /** (۲۹-۱۱) هزینهٔ ارسال با خریدار/فروشنده — فقط با shippingOnly */
  shippingPayer?: 'خریدار' | 'فروشنده';
  /** (۳۰-۱۲ سلام‌تامین) حاشیه سود خریدار — کف درصد (۲ = از ۲٪ به بالا) */
  profitMin?: number;
  sort: CatalogV2Sort;
}

/** تبدیل ارقام فارسی/عربی ورودی عددی به عدد */
export function parseNum(v: string): number | undefined {
  const fa = v.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[^\d]/g, '');
  if (!fa) return undefined;
  const n = parseInt(fa, 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/** واحد کوتاه برای برچسب‌ها — «کیلوگرم ← کیلو» */
export function unitShort(unit: string | undefined): string {
  if (!unit) return '';
  if (unit.includes('کیلوگرم')) return 'کیلو';
  if (unit === 'متر مربع') return 'متر';
  return unit;
}

/** چیپ‌های سریع «حجم خرید» — آستانه‌های معنادارِ هر واحد */
export function moqPresets(unit: string | undefined): { label: string; min?: number; max?: number }[] {
  if (!unit) return [];
  if (unit.includes('کیلوگرم')) {
    return [
      { label: 'تا ۱۰۰ کیلو', max: 100 },
      { label: 'تا ۱ تن', max: 1000 },
      { label: 'از ۱ تن', min: 1000 },
      { label: 'از ۱۰ تن', min: 10000 },
    ];
  }
  if (unit === 'کارتن') {
    return [
      { label: 'تا ۵ کارتن', max: 5 },
      { label: 'تا ۲۵ کارتن', max: 25 },
      { label: 'از ۵۰ کارتن', min: 50 },
      { label: 'از ۱۰۰ کارتن', min: 100 },
    ];
  }
  if (unit === 'بسته') {
    return [
      { label: 'تا ۱۰ بسته', max: 10 },
      { label: 'تا ۱۰۰ بسته', max: 100 },
      { label: 'از ۵۰۰ بسته', min: 500 },
    ];
  }
  return [
    { label: 'تا ۱۰', max: 10 },
    { label: 'تا ۱۰۰', max: 100 },
    { label: 'تا ۱۰۰۰', max: 1000 },
    { label: 'از ۱۰۰۰', min: 1000 },
  ];
}

// ─── چیپ دونمایی — دکمهٔ یکسان، دسکتاپ: پاپ‌آور، موبایل: شیت (الگوی دیوار) ───

/**
 * یک فیلتر در نوار افقی: یک دکمه با ظاهر یکسان در هر دو نما؛ روی دسکتاپ
 * پاپ‌آور باز می‌شود و روی موبایل شیتِ پایین‌رونده. محتوای هر دو از
 * render-prop می‌آید و هر کدام «close» خودش را می‌گیرد تا بعد از انتخاب
 * بسته شود (مثل سورت که با کلیک باید بسته شود).
 */
export function DualChip({
  label,
  value,
  active,
  icon: Icon,
  panel,
  sheet,
  popClass,
  mobileOnly,
  fixedSheet,
}: {
  label: string;
  value?: string;
  active?: boolean;
  icon?: typeof MapPin;
  /** محتوای پاپ‌اور دسکتاپ — (close) => ReactNode */
  panel?: (close: () => void) => ReactNode;
  /** بدنهٔ کامل شیت موبایل (با SheetHeader خودش) — (close) => ReactNode */
  sheet: (close: () => void) => ReactNode;
  popClass?: string;
  /** فقط موبایل (دسته‌بندی — دسکتاپ سایدبار دارد) */
  mobileOnly?: boolean;
  /** شیت موبایل ارتفاع ثابت ~۷۰٪ صفحه بگیرد (دریل‌های چندسطحی) — انتخاب/بازگشت
   *  هیچ پرشی در ارتفاع نمی‌سازد و محتوا اسکرول عمودی مستقل می‌گیرد (خواستهٔ مالک ۲۸-۱۱ دور ۳) */
  fixedSheet?: boolean;
}) {
  const [popOpen, setPopOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const open = popOpen || sheetOpen;

  const btn = (
    <button
      type="button"
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border bg-card px-3 text-[12px] font-bold text-foreground/85 transition-colors',
        active ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-secondary/60',
      )}
      aria-expanded={open}
    >
      {Icon && <Icon size={13} className="shrink-0" />}
      <span className={cn('truncate', value && 'max-w-44')}>
        {value ? `${label}: ${value}` : label}
      </span>
      <ChevronDown size={12} className={cn('shrink-0 opacity-60 transition-transform', open && 'rotate-180')} />
    </button>
  );

  return (
    <>
      {!mobileOnly && (
        <div className="hidden shrink-0 lg:block">
          <Popover open={popOpen} onOpenChange={setPopOpen}>
            <PopoverTrigger asChild>{btn}</PopoverTrigger>
            <PopoverContent align="start" sideOffset={6} className={cn('w-72 p-0', popClass)}>
              {panel?.(() => setPopOpen(false))}
            </PopoverContent>
          </Popover>
        </div>
      )}
      <div className="shrink-0 lg:hidden">
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>{btn}</SheetTrigger>
          {/* ارتفاع ثابت ۷۰٪ برای دریل‌ها — بدون پرش؛ محتوای داخل خودش overflow دارد */}
          <SheetContent
            side="bottom"
            className={cn(
              'gap-0 p-0',
              fixedSheet ? 'h-[70dvh] overflow-hidden' : 'max-h-[85vh] overflow-y-auto',
            )}
          >
            {sheet(() => setSheetOpen(false))}
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}

// ─── اجزای کوچک نمایشی ─────────────────────────────────────────────────────

// ─── جعبهٔ فیلتر سایدبار دسکتاپ (دور ۵ — الگوی دیجی‌کالا/دیوار) ─────────────
// کادرهای بازِ جمع‌شونده در سایدبار — باز پیش‌فرض؛ سربرگ = عنوان + شمار
// انتخاب‌های همان جعبه + شِورون؛ انتخاب فعال = رنگ برند کنار عنوان.
export function SideFilterBox({
  title,
  icon: Icon,
  activeCount = 0,
  children,
  defaultOpen = true,
}: {
  title: string;
  icon?: typeof Layers;
  /** تعداد انتخاب‌های فعال همین جعبه — بج کوچک کنار عنوان */
  activeCount?: number;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 border-b px-3 py-2.5 text-start transition-colors hover:bg-secondary/40"
      >
        {Icon && <Icon size={15} className="shrink-0 text-primary" />}
        <h2 className={cn('text-[13px] font-bold', activeCount > 0 && 'text-primary')}>{title}</h2>
        {activeCount > 0 && (
          <span className="grid size-4.5 shrink-0 place-items-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
            {toFa(activeCount)}
          </span>
        )}
        <ChevronDown
          size={14}
          className={cn('ms-auto shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && <div className="p-2">{children}</div>}
    </section>
  );
}

/** سوییچ سایدبار/شیت — «فقط بارهای دارای گواهی/آنالیز» و «فقط ارسال‌دار (باربری)»
 *  (دور ۵ — خواستهٔ مالک: سوییچ‌هایی که برای خریدار عمده مهم‌اند) */
export function SwitchRow({
  label,
  on,
  onToggle,
  count,
}: {
  label: string;
  on: boolean;
  onToggle: () => void;
  count?: number;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg px-2 py-2">
      <Switch checked={on} onCheckedChange={onToggle} className="shrink-0" aria-label={label} />
      <span className={cn('min-w-0 flex-1 text-[12px]', on && 'font-bold')}>{label}</span>
      <CountLabel n={count} />
    </div>
  );
}

/** چیپ سوییچی نوار موبایل — روشن/خاموش با یک کلیک، بدون شیت (الگوی «فقط…» دیوار) */
export function ToggleChip({
  label,
  on,
  onToggle,
  count,
}: {
  label: string;
  on: boolean;
  onToggle: () => void;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[12px] font-bold transition-colors',
        on ? 'border-primary bg-primary/10 text-primary' : 'bg-card text-foreground/85 hover:bg-secondary/60',
      )}
    >
      <span
        className={cn(
          'grid size-3.5 shrink-0 place-items-center rounded-full border',
          on ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
        )}
        aria-hidden
      >
        {on && <BadgeCheck size={9} />}
      </span>
      {label}
      {count != null && count > 0 && (
        <span
          className={cn(
            'text-[10px] font-bold',
            on ? 'text-primary/70' : 'text-muted-foreground',
          )}
        >
          {toFa(count)}
        </span>
      )}
    </button>
  );
}

/** چیپ فیلتر فعال — حذف‌پذیر تکی؛ پس‌زمینهٔ رنگی تا در نوار از دکمه‌های فیلتر
 *  جدا و چشمگیر باشد (خواستهٔ مالک ۲۸-۱۱ دور ۳) */
export function ActiveChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <span className="inline-flex max-w-full shrink-0 items-center gap-1 rounded-full border border-primary/50 bg-primary/10 py-1 ps-2.5 pe-1 text-[11px] font-bold text-primary">
      <span className="truncate">{label}</span>
      <button
        type="button"
        onClick={onClear}
        className="grid size-4 shrink-0 place-items-center rounded-full text-primary hover:bg-primary/20"
        aria-label={`حذف فیلتر ${label}`}
      >
        <X size={11} />
      </button>
    </span>
  );
}

/** شمارش زندهٔ یک گزینه — (دور ۷) صفر/نامعلوم پنهان: شمارش فقط از دیتای
 *  واقعی می‌آید (دیتای الکی پاک شد)؛ صفرِ بزرگ را نمایش نمی‌دهیم تا صفحهٔ
 *  آزمایشی مرده به‌نظر نرسد — بنر «مرحلهٔ آزمایش» توضیح می‌دهد */
export function CountLabel({ n, className }: { n: number | undefined; className?: string }) {
  if (n == null || n === 0) return null;
  return (
    <span className={cn('text-[10px] font-bold', 'text-muted-foreground', className)}>
      {toFa(n)}
    </span>
  );
}

/** چک‌باکس inline دسکتاپ برای گزینهٔ اتریبیوت (پاپ‌اور/پنل) */
export function AttrCheckboxRow({
  label,
  count,
  on,
  onClick,
}: {
  label: string;
  count: number | undefined;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex min-h-9 w-full items-center gap-2 rounded-lg px-3 py-1 text-start text-[12px] transition-colors',
        on ? 'bg-primary/10 font-bold text-primary' : 'hover:bg-secondary/60',
      )}
    >
      <span
        className={cn(
          'grid size-4 shrink-0 place-items-center rounded-[5px] border',
          on ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
        )}
      >
        {on && <BadgeCheck size={10} />}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <CountLabel n={count} />
    </button>
  );
}

/** فرم بازهٔ دو-ورودی — مشترک پاپ‌اور دسکتاپ و شیت موبایل */
export function RangeInputs({
  min,
  max,
  onMin,
  onMax,
  unit,
}: {
  min?: number;
  max?: number;
  onMin: (v?: number) => void;
  onMax: (v?: number) => void;
  unit?: string;
}) {
  return (
    <div className="flex items-stretch gap-2 px-1 py-1.5">
      <div className="flex h-10 min-w-0 flex-1 items-center rounded-lg bg-muted px-3">
        <input
          inputMode="numeric"
          value={min != null ? toFa(min) : ''}
          onChange={(e) => onMin(parseNum(e.target.value))}
          placeholder="از"
          className="w-full bg-transparent text-center text-[12px] outline-none placeholder:text-muted-foreground/70"
        />
      </div>
      <span className="grid place-items-center text-muted-foreground/60">—</span>
      <div className="flex h-10 min-w-0 flex-1 items-center rounded-lg bg-muted px-3">
        <input
          inputMode="numeric"
          value={max != null ? toFa(max) : ''}
          onChange={(e) => onMax(parseNum(e.target.value))}
          placeholder="تا"
          className="w-full bg-transparent text-center text-[12px] outline-none placeholder:text-muted-foreground/70"
        />
      </div>
      {unit && <span className="grid w-14 shrink-0 place-items-center text-[10px] text-muted-foreground">{unitShort(unit)}</span>}
    </div>
  );
}

/** چیپ‌های سریع حجم خرید */
export function MoqChips({
  unit,
  f,
  onPick,
}: {
  unit?: string;
  f: FilterState;
  onPick: (preset: { min?: number; max?: number }) => void;
}) {
  const presets = moqPresets(unit);
  if (!presets.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 px-1 pt-1.5">
      {presets.map((p) => {
        const on =
          f.moqMin === p.min && f.moqMax === p.max && (f.moqMin != null || f.moqMax != null);
        return (
          <button
            key={p.label}
            type="button"
            onClick={() => onPick(p)}
            className={cn(
              'rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition-colors',
              on ? 'border-primary bg-primary/10 text-primary' : 'bg-background text-foreground/75 hover:bg-secondary/60',
            )}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

// ─── سایدبار دسته‌بندی دریل‌شونده (الگوی product-list) ─────────────────────

// chainOf به lib/catalog-v2.ts منتقل شد (مشترک با فرم ویژگی‌های پنل)


/**
 * سایدبار دسته‌ها — بدون درختِ کامل بازشونده: مثل product-list، سطحِ مرتبط
 * با دستهٔ فعال نشان داده می‌شود (ورود به گروه = محیط تخصصی همان گروه) و
 * بقیهٔ گروه‌های ریشه از صحنه حذف می‌شوند. لیستِ داخل max-h با اسکرول
 * مستقل رانده می‌شود تا فیلترها هرگز پایینِ لیستِ بی‌انتها نروند.
 */
export function SideCategories({
  tree,
  loading,
  selected,
  onSelect,
  onWarm,
}: {
  tree?: CatalogV2TreeNode[];
  loading?: boolean;
  selected: string;
  onSelect: (key: string) => void;
  /** (۱۵-۱۲) گرم‌کردن کش بک‌اند با هاور — سوئیچ دستهٔ سرد ~۵ث را به ~۱ث می‌رساند */
  onWarm?: (key: string) => void;
}) {
  const chain = useMemo(() => chainOf(tree, selected), [tree, selected]);

  if (loading) {
    return (
      <div className="space-y-2 p-2">
        {Array.from({ length: 9 }).map((_, i) => (
          <div key={i} className="h-8 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  // نمای ریشه — فقط گروه‌های اول (بدون درخت کامل) — بدون بولد (خواستهٔ مالک ۲۸-۱۱ دور ۵)
  if (!chain.length) {
    return (
      <nav className="p-1.5">
        <TreeRow label="همهٔ دسته‌ها" count={0} active={selected === 'all'} onClick={() => onSelect('all')} allLabel />
        {(tree ?? []).map((root) => {
          const Icon = root.icon ? ROOT_ICONS[root.icon] : undefined;
          return (
            <div key={root.key} className="flex items-center">
              <TreeRow
                label={root.name}
                count={root.count}
                active={selected === root.key}
                onClick={() => onSelect(root.key)}
                onWarm={onWarm ? () => onWarm(root.key) : undefined}
                icon={Icon ? <Icon size={14} className="shrink-0 text-primary" /> : undefined}
              />
              {!!root.children?.length && (
                <button
                  type="button"
                  onClick={() => onSelect(root.key)}
                  className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-secondary/60"
                  aria-label={`ورود به ${root.name}`}
                >
                  <ChevronLeft size={13} />
                </button>
              )}
            </div>
          );
        })}
      </nav>
    );
  }

  // محیط تخصصی گروه — تمرکز روی فرزندانِ سطح فعلی (برگ → هم‌ترازها)
  const current = chain[chain.length - 1];
  const parent = chain.length > 1 ? chain[chain.length - 2] : undefined;
  const focus = current.children?.length ? current : (parent ?? current);
  const focusIndex = chain.indexOf(focus);
  const backKey = focusIndex > 0 ? chain[focusIndex - 1].key : 'all';

  return (
    <nav aria-label="زیردسته‌ها" className="p-1.5">
      {/* بازگشت به سطح بالاتر — فلش راست‌گرد (قانون RTL: بازگشت به سمت راست؛
          خواستهٔ مالک ۲۸-۱۱ دور ۵ — قبلاً چپ‌گرد بود و جهتش برعکس دیده می‌شد) */}
      <button
        type="button"
        onClick={() => onSelect(backKey)}
        className="mb-1.5 flex w-full items-center gap-1.5 rounded-lg px-2.5 py-2 text-[12.5px] font-bold text-primary transition-colors hover:bg-primary/5"
      >
        <ArrowRight size={15} className="shrink-0" strokeWidth={2.5} aria-hidden />
        {focusIndex > 0 ? chain[focusIndex - 1].name : 'همهٔ دسته‌ها'}
      </button>

      {/* انتخاب خودِ این سطح — همهٔ آگهی‌های {focus} */}
      {focus.key !== selected && (
        <TreeRow
          label={`همهٔ آگهی‌های ${focus.name}`}
          count={focus.count}
          active={false}
          onClick={() => onSelect(focus.key)}
          onWarm={onWarm ? () => onWarm(focus.key) : undefined}
        />
      )}

      {/* فرزندان سطح فعال — بدون اسکرول داخلی؛ کل سایدبار خودش اسکرول دارد (دور ۵) */}
      <div className="space-y-0.5 pe-1">
        {(focus.children ?? []).map((child) => (
          <div key={child.key} className="flex items-center">
            <TreeRow
              label={child.name}
              count={child.count}
              active={selected === child.key}
              onClick={() => onSelect(child.key)}
              onWarm={onWarm ? () => onWarm(child.key) : undefined}
              depth={1}
            />
            {!!child.children?.length && (
              <button
                type="button"
                onClick={() => onSelect(child.key)}
                className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground/70 hover:bg-secondary/60"
                aria-label={`ورود به ${child.name}`}
              >
                <ChevronLeft size={12} />
              </button>
            )}
          </div>
        ))}
      </div>
    </nav>
  );
}

/** ردیف درخت سایدبار — نام + شمار آگهی؛ وزن معمولی (بدون بولد — دور ۵) */
export function TreeRow({
  label,
  count,
  active,
  onClick,
  onWarm,
  icon,
  depth = 0,
  allLabel,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
  /** هاور روی این ردیف → گرم‌کردن کش سرور برای سوئیچ سریع (۱۵-۱۲) */
  onWarm?: () => void;
  icon?: ReactNode;
  depth?: number;
  allLabel?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onWarm}
      /* (۱۵-۱۲) لمس روی لپ‌تاپ‌های تاچ‌دار hover ندارد — لحظهٔ لمس هم گرم می‌کند */
      onPointerDown={onWarm}
      style={{ paddingInlineStart: 6 + depth * 14 }}
      className={cn(
        'flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1.5 pe-2 text-start text-[12px] transition-colors',
        active ? 'bg-primary/10 font-bold text-primary' : 'hover:bg-secondary/60',
        count === 0 && !active && !allLabel && 'opacity-50',
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {!allLabel && (
        <span
          className={cn(
            'shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-bold',
            active ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground',
          )}
        >
          {toFa(count)}
        </span>
      )}
    </button>
  );
}

// ─── بدنه‌های شیت موبایل ───────────────────────────────────────────────────

/** دریل چندسطحی دسته‌ها — بدنهٔ مشترک شیت دسته‌بندی (تمام‌قد) و فرم فیلتر
 *  مجتمع موبایل (۱۵-۱۲ دور ۲، compact — داخل سکشن، اسکرول کوتاه). onPick در
 *  هر دو فقط کلید را می‌دهد؛ بستن/اعمال کار فراخواننده است. */
export function CategoryDrill({
  tree,
  selected,
  onPick,
  compact = false,
}: {
  tree?: CatalogV2TreeNode[];
  selected: string;
  onPick: (key: string) => void;
  /** حالت فشرده داخل فرم فیلتر — ارتفاع سقف‌دار به‌جای پرکردن شیت */
  compact?: boolean;
}) {
  const [path, setPath] = useState<string[]>([]);
  const nodesAt = (keys: string[]): CatalogV2TreeNode[] => {
    let list = tree ?? [];
    let cur: CatalogV2TreeNode | null = null;
    for (const k of keys) {
      const n = list.find((x) => x.key === k) ?? null;
      if (!n) return [];
      cur = n;
      list = n.children ?? [];
    }
    return list;
  };
  const current = path.length ? nodesAt(path.slice(0, -1)).find((x) => x.key === path[path.length - 1]) : null;
  const level = nodesAt(path);

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', compact && 'flex-none')}>
      {!compact && (
        <p className="shrink-0 px-1 pb-1 text-[10.5px] font-bold text-muted-foreground">
          {current ? current.name : 'همهٔ دسته‌بندی‌ها'}
        </p>
      )}

      {/* breadcrumb دریل */}
      <div className="flex shrink-0 flex-wrap gap-1.5 px-4 pb-2">
        <button
          type="button"
          onClick={() => setPath([])}
          className={cn('rounded-lg bg-secondary px-2.5 py-1 text-[11px]', !path.length && 'bg-foreground font-bold text-white')}
        >
          همه
        </button>
        {path.map((k, i) => {
          const node = nodesAt(path.slice(0, i)).find((x) => x.key === k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => setPath(path.slice(0, i + 1))}
              className={cn('rounded-lg bg-secondary px-2.5 py-1 text-[11px]', i === path.length - 1 && 'bg-foreground font-bold text-white')}
            >
              {node?.name ?? k}
            </button>
          );
        })}
      </div>

      {current && (
        <button
          type="button"
          onClick={() => onPick(current.key)}
          className={cn(
            'mx-4 mb-2 flex shrink-0 items-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-3 py-2.5 text-[12px] font-bold text-primary',
            compact && 'mx-1',
          )}
        >
          <ChevronLeft size={15} />
          <span>{compact ? `انتخاب ${current.name}` : `مشاهدهٔ آگهی‌های ${current.name}`}</span>
          <span className="ms-auto rounded-full bg-white px-2 py-0.5 text-[10px]">{toFa(current.count)} آگهی</span>
        </button>
      )}

      <div className={cn('min-h-0 flex-1 overflow-y-auto', compact && 'max-h-56 flex-none')}>
        {level.map((n) => (
          <button
            key={n.key}
            type="button"
            onClick={() => {
              if (n.children?.length) setPath([...path, n.key]);
              else onPick(n.key);
            }}
            className={cn(
              'flex w-full items-center gap-3 px-4 py-3 text-start hover:bg-secondary/40',
              selected === n.key && 'bg-primary/10',
              compact && 'px-2 py-2.5',
            )}
          >
            <Layers size={16} className="shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{n.name}</span>
            {n.count > 0 && (
              <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                {toFa(n.count)}
              </span>
            )}
            {n.children?.length ? (
              <ChevronLeft size={16} className="shrink-0 text-muted-foreground/50" />
            ) : (
              selected === n.key && <BadgeCheck size={15} className="shrink-0 text-primary" />
            )}
          </button>
        ))}
        {!tree && (
          <div className="p-4 text-center text-[12px] text-muted-foreground">درخت دسته‌بندی در حال بارگذاری…</div>
        )}
      </div>
    </div>
  );
}

/** شیت دسته‌بندی (شیت ۷۰٪ خودش) — سربرگ + دریل مشترک؛ ارتفاع ثابت و اسکرول
 *  عمودی مستقل — ورود به هر سطح ارتفاع را عوض نمی‌کند (خواستهٔ مالک ۲۸-۱۱ دور ۳) */
export function CategorySheetBody({
  tree,
  selected,
  onPick,
}: {
  tree?: CatalogV2TreeNode[];
  selected: string;
  onPick: (key: string) => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SheetHeader className="shrink-0 px-4 pt-4 pb-1 text-start">
        <SheetTitle className="text-[14px]">همهٔ دسته‌بندی‌ها</SheetTitle>
        <SheetDescription className="text-[11px]">
          تا خودِ کالا — شمار آگهی هر شاخه کنارش است.
        </SheetDescription>
      </SheetHeader>
      <CategoryDrill tree={tree} selected={selected} onPick={onPick} />
    </div>
  );
}

// ─── (دور ۸) دراپ‌داون سادهٔ سرچ‌دار — استان/شهر سایدبار دسکتاپ ─────────────

/** دراپ‌داون جمع با فیلتر متنی — جایگزینِ دریل دو-مرحله‌ای در سایدبار دسکتاپ
 *  (خواستهٔ مالک ۲۸-۱۱ دور ۸: «خیلی ساده یک دراپ‌داون استان و یک دراپ‌داون
 *  شهر — نه اینکه شهرها را لیست کنی؛ دراپ‌داون‌ها بهتره سرچ داشته باشند»).
 *  یک دکمهٔ مقدار + پاپ‌اورِ لیست با اینپوت جستجو؛ گزینهٔ اول «همه» = پاک‌کردن
 *  انتخاب. شهر تا پیش از انتخاب استان خاموش می‌ماند (disabled). جستجو فارسی
 *  را نرمال می‌کند (ی/ک عربی، نیم‌فاصله، فاصله‌های تکراری). */
export function SearchDropdown({
  placeholder,
  options,
  selectedId,
  onPick,
  allLabel,
  disabled = false,
  emptyText = 'موردی پیدا نشد',
}: {
  /** متن دکمه وقتی چیزی انتخاب نشده */
  placeholder: string;
  options: { id: number; name: string; count?: number }[];
  selectedId?: number | null;
  /** انتخاب گزینه؛ null = «همه» (پاک‌کردن) */
  onPick: (id: number | null) => void;
  /** برچسب گزینهٔ اول — پاک‌کردن انتخاب */
  allLabel: string;
  /** خاموش تا پیش‌نیاز انتخاب نشده باشد (شهر بدون استان) */
  disabled?: boolean;
  /** متن حالت خالی/بارگذاری لیست */
  emptyText?: string;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  /** بسته‌شدن = پاک‌شدن جستجو (بدون افکت — همون لحظه در هندلر) */
  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setTerm('');
  };

  /** نرمال‌سازی متن فارسی جستجو — ی/ک عربی→فارسی، نیم‌فاصله→فاصله، فاصله‌های تکراری */
  const norm = (s: string) =>
    s
      .replace(/[يى]/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/\u200c/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  const q = norm(term);
  const list = q ? options.filter((o) => norm(o.name).includes(q)) : options;

  const selected = options.find((o) => o.id === selectedId) ?? null;

  const btn = (
    <button
      type="button"
      disabled={disabled}
      aria-expanded={disabled ? undefined : open}
      className={cn(
        'flex h-10 w-full items-center gap-1.5 rounded-xl border bg-card px-3 text-[12px] transition-colors',
        disabled ? 'cursor-not-allowed text-muted-foreground/60' : 'text-foreground/85 hover:bg-secondary/60',
      )}
    >
      <MapPin size={13} className="shrink-0 text-primary/70" aria-hidden />
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-start',
          selected ? 'font-bold' : 'font-normal text-muted-foreground/70',
        )}
      >
        {selected ? selected.name : placeholder}
      </span>
      {!disabled && (
        <ChevronDown size={13} className={cn('shrink-0 opacity-60 transition-transform', open && 'rotate-180')} />
      )}
    </button>
  );

  if (disabled) return <div>{btn}</div>;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{btn}</PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} className="w-64 p-0">
        {/* اینپوت جستجو — سرچ داخل دراپ‌داون (خواستهٔ مالک دور ۸) */}
        <div className="border-b p-2">
          <div className="flex h-9 items-center gap-1.5 rounded-lg bg-muted px-2.5">
            <Search size={13} className="shrink-0 text-muted-foreground/70" aria-hidden />
            <input
              autoFocus
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="جستجو…"
              aria-label={`جستجو در ${allLabel}`}
              className="w-full bg-transparent text-[12px] outline-none placeholder:text-muted-foreground/60"
            />
            {!!term && (
              <button
                type="button"
                onClick={() => setTerm('')}
                aria-label="پاک‌کردن جستجو"
                className="grid size-5 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary"
              >
                <X size={11} />
              </button>
            )}
          </div>
        </div>

        {/* لیست گزینه‌ها — اسکرول عمودی مستقل */}
        <div className="max-h-64 overflow-y-auto p-1">
          <button
            type="button"
            onClick={() => {
              onPick(null);
              setOpen(false);
            }}
            className={cn(
              'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-[12px] transition-colors',
              !selected ? 'bg-primary/10 font-bold text-primary' : 'hover:bg-secondary/60',
            )}
          >
            <span className="truncate">{allLabel}</span>
            {!selected && <BadgeCheck size={14} className="shrink-0 text-primary" />}
          </button>
          {list.map((o) => {
            const on = o.id === selectedId;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  onPick(o.id);
                  setOpen(false);
                }}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-[12px] transition-colors',
                  on ? 'bg-primary/10 font-bold text-primary' : 'hover:bg-secondary/60',
                )}
              >
                <span className="min-w-0 truncate">{o.name}</span>
                <CountLabel n={o.count} />
              </button>
            );
          })}
          {list.length === 0 && (
            <p className="px-3 py-4 text-center text-[11px] leading-5 text-muted-foreground">{emptyText}</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** انتخابگر مکان دو-مرحله‌ای — الگوی دریل دسته‌بندی (خواستهٔ مالک ۲۸-۱۱ دور ۳):
 *  مرحلهٔ ۱ استان‌ها؛ با انتخاب استان، شهرهای همان استان می‌آیند + گزینهٔ
 *  «کل استان». یک انتخابگرِ مشترک دسکتاپ/موبایل — فقط تیترش فرق دارد. اگر
 *  فیلتر استان از قبل فعال باشد دریل همان‌جا باز می‌شود (ادامهٔ مسیر).
 *  شهرهای هر استان را خودش می‌آورد (کش مشترک با بقیهٔ صفحه). */
export function LocationPickerBody({
  variant = 'sheet',
  provinces,
  provinceId,
  cityId,
  provinceCount,
  cityCount,
  onAll,
  onProvince,
  onCity,
}: {
  variant?: 'sheet' | 'popover' | 'inline';
  provinces: Province[];
  provinceId?: number;
  cityId?: number;
  provinceCount: (id: number) => number | undefined;
  cityCount: (id: number) => number | undefined;
  onAll: () => void;
  onProvince: (id: number) => void;
  /** انتخاب شهر — همراه با استانش می‌آید تا برچسب/چیپ و کش شهرها درست کار کند */
  onCity: (provinceId: number, cityId: number) => void;
}) {
  /** دریل محلی — با فیلتر فعلی هم‌قدم شروع می‌شود (هر بازشدن تازه mount است) */
  const [pid, setPid] = useState<number | null>(provinceId ?? null);
  const province = provinces.find((p) => p.id === pid) ?? null;

  /** شهرهای استانِ در حال نمایش — کلید کش مشترک با صفحهٔ اصلی */
  const { data: cities } = useQuery({
    queryKey: ['catalog-v2-cities', pid],
    queryFn: () => getCities(pid!),
    enabled: pid != null,
    staleTime: 10 * 60_000,
  });

  const title =
    variant === 'sheet' ? (
      <SheetHeader className="shrink-0 px-4 pt-4 pb-1 text-start">
        <SheetTitle className="text-[14px]">
          {province ? `شهرهای ${province.name}` : 'انتخاب استان'}
        </SheetTitle>
        <SheetDescription className="text-[11px]">
          {province
            ? 'شهر را انتخاب کن یا کل استان را — شمار آگهی کنار هر گزینه است.'
            : 'اول استان؛ با انتخابش شهرهای همان استان می‌آیند.'}
        </SheetDescription>
      </SheetHeader>
    ) : (
      <p className={cn('shrink-0 text-[12px] font-bold text-muted-foreground', variant === 'popover' && 'border-b px-3 py-2.5 text-[12.5px] text-foreground')}>
        {province ? `شهرهای ${province.name}` : 'انتخاب استان'}
      </p>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {title}

      {/* breadcrumb دریل — فقط وقتی داخل استان هستیم (در سطح استان، خودِ
          دکمهٔ «همهٔ ایران» همان نقش را دارد) */}
      {province && (
        <div className="flex shrink-0 items-center gap-1.5 px-3 pb-1 pt-2">
          <button
            type="button"
            onClick={() => setPid(null)}
            className="rounded-lg bg-secondary px-2.5 py-1 text-[11px]"
          >
            همهٔ ایران
          </button>
          <span className="rounded-lg bg-foreground px-2.5 py-1 text-[11px] font-bold text-white">
            {province.name}
          </span>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {!province ? (
          <>
            <button
              type="button"
              onClick={onAll}
              className={cn(
                'mb-1 flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-[12.5px] font-bold transition-colors',
                !provinceId && !cityId ? 'bg-primary/10 text-primary' : 'hover:bg-secondary/60',
              )}
            >
              همهٔ ایران
              {!provinceId && !cityId && <BadgeCheck size={14} />}
            </button>
            <div className="grid grid-cols-2 gap-1">
              {provinces.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPid(p.id)}
                  className="flex items-center justify-between rounded-lg px-3 py-2.5 text-[12px] transition-colors hover:bg-secondary/60"
                >
                  {p.name}
                  <span className="text-[10px] text-muted-foreground">
                    {provinceCount(p.id) != null ? toFa(provinceCount(p.id)!) : ''}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onProvince(province.id)}
              className={cn(
                'flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-[12.5px] font-bold transition-colors',
                provinceId === province.id && !cityId ? 'bg-primary/10 text-primary' : 'hover:bg-secondary/60',
              )}
            >
              کل استان {province.name}
              {provinceId === province.id && !cityId && <BadgeCheck size={14} />}
            </button>
            <p className="px-3 pb-1 pt-2 text-[10.5px] font-bold text-muted-foreground">شهرها</p>
            <div className="grid grid-cols-2 gap-1">
              {(cities ?? []).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onCity(province.id, c.id)}
                  className={cn(
                    'flex items-center justify-between rounded-lg px-3 py-2.5 text-[12px] transition-colors',
                    cityId === c.id ? 'bg-primary/10 font-bold text-primary' : 'hover:bg-secondary/60',
                  )}
                >
                  {c.name}
                  <span className="text-[10px] text-muted-foreground">
                    {cityCount(c.id) != null ? toFa(cityCount(c.id)!) : ''}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** شیت گزینه‌های یک ویژگی — چندانتخابی + «همه» + شمارش زنده؛
 *  options (اختیاری) = لیست مرئیِ پیش‌پاک‌سازی‌شده (وابستگی کشور/نوع — دور ۴) */
export function OptionsSheetBody({
  attr,
  options,
  selected,
  counts,
  onApply,
}: {
  attr: CatalogV2Attr;
  /** لیست گزینه‌های مرئی — پیش‌فرض همهٔ گزینه‌ها */
  options?: CatalogV2AttrOption[];
  selected: string[];
  counts?: Record<string, number>;
  onApply: (vals: string[]) => void;
}) {
  const list = options ?? attr.options;
  const [temp, setTemp] = useState<string[]>(selected);
  useEffect(() => setTemp(selected), [attr.key, selected.join('|')]);

  const toggle = (label: string) => {
    setTemp((cur) => (cur.includes(label) ? cur.filter((l) => l !== label) : [...cur, label]));
  };

  return (
    <div className="pb-6">
      <SheetHeader className="px-4 pt-4 pb-1 text-start">
        <SheetTitle className="text-[14px]">{attr.label}</SheetTitle>
        {attr.hint && <SheetDescription className="text-[11px]">{attr.hint}</SheetDescription>}
      </SheetHeader>
      <div className="max-h-[56vh] overflow-y-auto">
        <button
          type="button"
          onClick={() => setTemp([])}
          className={cn(
            'flex w-full items-center justify-between px-4 py-3 text-[12.5px] transition-colors hover:bg-secondary/40',
            temp.length === 0 && 'bg-primary/10 font-bold text-primary',
          )}
        >
          همه
          {temp.length === 0 && <BadgeCheck size={15} />}
        </button>
        {list.map((opt) => {
          const n = counts?.[opt.label];
          const on = temp.includes(opt.label);
          return (
            <button
              key={opt.label}
              type="button"
              onClick={() => toggle(opt.label)}
              className={cn(
                'flex w-full items-center gap-3 px-4 py-3 text-start text-[13px] transition-colors hover:bg-secondary/40',
                on && 'bg-primary/10 font-bold text-primary',
              )}
            >
              <span
                className={cn(
                  'grid size-4 shrink-0 place-items-center rounded-[5px] border',
                  on ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
                )}
              >
                {on && <BadgeCheck size={10} />}
              </span>
              <span className="min-w-0 flex-1">{opt.label}</span>
              <CountLabel n={n} />
            </button>
          );
        })}
      </div>
      <div className="border-t p-3">
        <button
          type="button"
          onClick={() => onApply(temp)}
          className="h-11 w-full rounded-xl bg-primary text-[13.5px] font-extrabold text-primary-foreground"
        >
          نمایش آگهی‌ها{temp.length ? ` (${toFa(temp.length)} گزینه)` : ''}
        </button>
      </div>
    </div>
  );
}

/** شیت بازه (قیمت/حجم) — ورودی عددی + چیپ سریع + دکمهٔ تایید */
export function RangeSheetBody({
  kind,
  unit,
  bounds,
  current,
  onApply,
}: {
  kind: 'price' | 'moq';
  unit?: string;
  bounds: { price: { min: number | null; max: number | null }; moq: { min: number | null; max: number | null } };
  current: { min?: number; max?: number };
  onApply: (min?: number, max?: number) => void;
}) {
  const isPrice = kind === 'price';
  const [min, setMin] = useState<number | undefined>(current.min);
  const [max, setMax] = useState<number | undefined>(current.max);

  const presets = isPrice ? [] : moqPresets(unit);
  const bound = isPrice ? bounds.price : bounds.moq;

  return (
    <div className="pb-6">
      <SheetHeader className="px-4 pt-4 pb-1 text-start">
        <SheetTitle className="text-[14px]">
          {isPrice ? `قیمت هر ${unitShort(unit) || 'واحد'} — تومان` : `حجم خرید${unit ? ` — ${unit}` : ''}`}
        </SheetTitle>
        <SheetDescription className="text-[11px]">
          {isPrice
            ? 'هر دو را خالی بگذار تا قیمت محدود نباشد.'
            : 'حداقل سفارشی که فروشنده می‌پذیرد در این بازه باشد؛ خالی = همهٔ حجم‌ها.'}
        </SheetDescription>
      </SheetHeader>
      <div className="px-4 pt-2">
        <div className="flex items-stretch gap-2">
          <div className="flex h-11 min-w-0 flex-1 items-center rounded-xl bg-muted px-3">
            <input
              inputMode="numeric"
              value={min != null ? toFa(min) : ''}
              onChange={(e) => setMin(parseNum(e.target.value))}
              placeholder="از"
              className="w-full bg-transparent text-center text-[12.5px] outline-none"
            />
          </div>
          <span className="grid place-items-center text-muted-foreground/60">—</span>
          <div className="flex h-11 min-w-0 flex-1 items-center rounded-xl bg-muted px-3">
            <input
              inputMode="numeric"
              value={max != null ? toFa(max) : ''}
              onChange={(e) => setMax(parseNum(e.target.value))}
              placeholder="تا"
              className="w-full bg-transparent text-center text-[12.5px] outline-none"
            />
          </div>
        </div>
        {bound.min != null &&
          bound.max != null &&
          bound.min > 0 &&
          bound.max / bound.min < 1000 && (
            <p className="pt-2 text-center text-[10px] text-muted-foreground">
              بازهٔ واقعی این دسته: {isPrice ? priceFa(bound.min) : toFa(bound.min)} تا{' '}
              {isPrice ? priceFa(bound.max) : toFa(bound.max)}
              {isPrice ? ' تومان' : ` ${unitShort(unit)}`}
            </p>
          )}
        {presets.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-3">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setMin(p.min);
                  setMax(p.max);
                }}
                className="rounded-full border bg-card px-2.5 py-1 text-[10.5px] font-bold text-foreground/75"
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="border-t p-3">
        <button
          type="button"
          onClick={() => onApply(min, max)}
          className="h-11 w-full rounded-xl bg-primary text-[13.5px] font-extrabold text-primary-foreground"
        >
          تایید
        </button>
      </div>
    </div>
  );
}

// ─── (۳۰-۱۲ سلام‌تامین) شیت حاشیه سود — آیتم جذاب خرده‌فروش‌ها ────────────────

/** چیپ‌های سریع حاشیه سود — درصدهای معنادار برای خریدار عمده‌ای که می‌خواهد
 *  بفروشد: از ۲٪ (خرده‌فروش نازک) تا از ۱۰۰٪ (واسطه‌گری پرسود) */
export const PROFIT_PRESETS = [2, 5, 10, 20, 50, 100];

/**
 * شیت «حاشیه سود» — کف درصد سود خرید و فروش خریدار (از قیمت مصرف‌کنندهٔ
 * اعلام‌شدهٔ فروشنده). شمارِ آگهی‌های دارای سود (بقیهٔ فیلترها جز خودِ سود)
 * کنار عنوان می‌آید تا خریدار بداند چند آگهی اصلاً سود اعلام کرده‌اند.
 * «همه» = برداشتن فیلتر.
 */
export function ProfitSheetBody({
  current,
  count,
  onApply,
}: {
  current?: number;
  /** شمار آگهی‌های با حاشیه سود اعلام‌شده — از فاست سرور */
  count?: number;
  onApply: (min?: number) => void;
}) {
  const [min, setMin] = useState<number | undefined>(current);

  return (
    <div className="pb-6">
      <SheetHeader className="px-4 pt-4 pb-1 text-start">
        <SheetTitle className="text-[14px]">حاشیه سود خرید و فروش</SheetTitle>
        <SheetDescription className="text-[11px]">
          سودی که با فروش خرده از قیمت مصرف‌کنندهٔ اعلام‌شدهٔ فروشنده می‌ماند
          {count != null ? ` — ${toFa(count)} آگهی دارای حاشیه سود` : ''}.
        </SheetDescription>
      </SheetHeader>
      <div className="px-4 pt-2">
        <div className="flex flex-wrap gap-1.5">
          {PROFIT_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setMin(min === p ? undefined : p)}
              className={cn(
                'rounded-full border px-2.5 py-1 text-[10.5px] font-bold transition-colors',
                min === p
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'bg-card text-foreground/75 hover:bg-secondary',
              )}
            >
              از {toFa(p)}٪
            </button>
          ))}
        </div>
        <div className="mt-3 flex items-stretch gap-2">
          <div className="flex h-11 min-w-0 flex-1 items-center rounded-xl bg-muted px-3">
            <input
              inputMode="numeric"
              value={min != null ? toFa(min) : ''}
              onChange={(e) => setMin(parseNum(e.target.value))}
              placeholder="حداقل درصد سود (اختیاری)"
              className="w-full bg-transparent text-center text-[12.5px] outline-none"
            />
          </div>
        </div>
      </div>
      <div className="space-y-2 border-t p-3">
        <button
          type="button"
          onClick={() => onApply(min)}
          className="h-11 w-full rounded-xl bg-primary text-[13.5px] font-extrabold text-primary-foreground"
        >
          تایید
        </button>
        {current != null && (
          <button
            type="button"
            onClick={() => onApply(undefined)}
            className="h-10 w-full rounded-xl border text-[12.5px] font-bold text-muted-foreground transition-colors hover:bg-secondary"
          >
            برداشتن فیلتر سود
          </button>
        )}
      </div>
    </div>
  );
}

// ─── کارت دعوت فروشنده (دور ۴) ─────────────────────────────────────────────

/** کارت دعوت فروشنده — «محصول برای فروش عمده دارید؟» + دکمهٔ ساخت ویترین
 *  محصولات + تصویر register-banner (خواستهٔ مالک ۲۸-۱۱ دور ۴؛ جایگزین پیام
 *  متنی «فروشنده هستید؟ ویژگی‌های آگهی را…»). واردشده → ثبت کالای تازه در
 *  پنل؛ مهمان → ثبت‌نام. هم سایدبار دسکتاپ، هم انتهای لیست موبایل. */
export function SellerCtaCard({ className }: { className?: string }) {
  const { user } = useAuth();
  return (
    <Link
      href={user ? '/panel/products/new' : '/register'}
      className={cn(
        'group mt-2.5 block overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary/40',
        className,
      )}
      aria-label="ساخت ویترین محصولات در آیمچ"
    >
      <div className="relative h-28 bg-secondary/60">
        <Image
          src="/images/register-banner.png"
          alt="ساخت ویترین عمده در آیمچ"
          fill
          sizes="(max-width: 1024px) 100vw, 264px"
          className="object-contain p-2.5"
        />
      </div>
      <div className="space-y-1.5 p-3 text-center">
        <p className="text-[12.5px] font-extrabold leading-6">محصول برای فروش عمده دارید؟</p>
        <p className="text-[10px] leading-5 text-muted-foreground">
          ویترین بسازید و ویژگی‌های کالا را کامل کنید تا در نتایج فیلتر پیشرفته دیده شوید.
        </p>
        <span className="mt-1 inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[11.5px] font-bold text-primary-foreground transition-colors group-hover:bg-primary-deep">
          <Store size={13} />
          ساخت ویترین محصولات
        </span>
      </div>
    </Link>
  );
}

// ─── کارت آگهی — مینیمال (۱۵-۱۲ خواستهٔ مالک) ────────────────────────────

/** اسکلتون کارت — هم‌شکل کارت واقعی: عکس + عنوان + قیمت + متا؛ نه مکعب خام
 *  (انتظار قابل‌درک، بدون پرش چیدمان). عینِ گرید اصلی همین کلاس‌ها را دارد. */
export function CatalogCardSkeleton() {
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card">
      <div className="aspect-[5/3] w-full shrink-0 animate-pulse bg-muted" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3">
        <div className="h-3.5 w-4/5 animate-pulse rounded bg-muted" />
        {/* استان/شهر */}
        <div className="h-2.5 w-1/2 animate-pulse rounded bg-muted" />
        {/* موجودی */}
        <div className="h-3 w-3/5 animate-pulse rounded bg-muted" />
        {/* قیمت درشت آخر کارت */}
        <div className="mt-auto border-t pt-2">
          <div className="h-9 w-full animate-pulse rounded-md bg-muted" />
        </div>
      </div>
    </div>
  );
}

/**
 * کارت آگهی — مینیمال و خلوتر (خواستهٔ مالک ۱۵-۱۲: «کارتها کمی شلوغ‌اند»؛
 * الگو از کارت‌های /product-list ولی نه همه‌چیزش). حذف‌شده‌ها: خط دستهٔ کالا،
 * ویژگی‌های تخصصی/آزاد، تاریخ آپدیت و نام فروشنده. مانده‌ها: عکس (+نردبان)،
 * عنوان، قیمت/موجودی، دکمهٔ «مشاهده قیمت» کم‌گردِ قاب‌دار، و شهر قرمز غلیظ
 * + تیک احراز هویت.
 * (۳۰-۱۲ سلام‌تامین) قیمت مصرف‌کننده‌آگاه: وقتی فروشنده اعلام کرده، قیمت
 * عمده روی واحد مصرف می‌نشیند + سود خریدار + بج «تخفیف پله‌ای».
 */
export function CatalogCard({ row }: { row: CatalogV2Row }) {
  const { user, requireAuth } = useAuth();
  /** (۳۰-۱۲) اقتصاد مصرف‌کنندهٔ همین ردیف — snake_case به شکل lib */
  const c = user
    ? consumerPricingOf({
        unit: row.unit,
        minSalePrice: row.min_sale_price,
        consumerUnitAmount: row.consumer_unit_amount,
        consumerUnit: row.consumer_unit,
        consumerPrice: row.consumer_price,
        tieredDiscounts: row.tiered_discounts,
        profitPercent: row.profit_percent,
      })
    : null;

  return (
    <Link
      // (۲۱-۱۲) URL رسمی با عنوان/گروه/نوع — منبع واحد؛ slug از بک‌اند
      href={productViewUrl({
        id: row.id,
        slug: row.slug,
        productName: row.product_name,
        v2Path: row.v2_path,
      })}
      className="group flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md"
    >
      {/* ── عکس — تمام‌عرض، نسبت ثابت؛ لِیزی‌لود + دکودینگ غیرمسدودکننده ── */}
      <div className="relative aspect-[5/3] w-full shrink-0 overflow-hidden bg-muted">
        {/* بدون عکس → هیچ تصویری نیست؛ بک‌گراند سادهٔ کانتینر کافی است
            (خواستهٔ مالک ۲۱-۱۲ — نه placeholder). عکس مرده هم فقط پنهان می‌شود. */}
        {row.photo && (
          <img
            src={imgSrc(row.photo)}
            alt={row.product_name}
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading="lazy"
            decoding="async"
            onError={(e) => {
              e.currentTarget.style.visibility = 'hidden';
            }}
          />
        )}
        {row.is_ladder && (
          <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-amber-500 px-1.5 py-0.5 text-[9px] font-bold text-white">
            <TrendingUp size={9} /> نردبان
          </span>
        )}
        {/* (۳۰-۱۲ خواستهٔ مالک) بج «فروشنده ویژه» روی کارت بازار — عین کارت
            محصول؛ گوشهٔ دیگرِ عکس تا با نردبان تداخل نکند */}
        {row.is_elevated && (
          <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-bold text-white ring-1 ring-amber-500/50">
            <BadgeCheck size={10} />
            فروشنده ویژه
          </span>
        )}
      </div>

      {/* ── بدنه — (۲۱-۱۲ خواستهٔ مالک) کارت ساده و مرتب:
          استان/شهر بالاتر (زیر عنوان)، موجودی پررنگ، قیمتِ درشت آخرِ کارت،
          حذف «تومان/واحد» و «حداقل خرید» ── */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3">
        <h3 className="line-clamp-2 min-h-[2.6em] text-[12.5px] font-semibold leading-relaxed">
          {row.product_name}
        </h3>

        {/* استان + شهر — قرمز غلیظ، همان الگوی قبلی ولی با استان */}
        <div className="flex items-center gap-1">
          <MapPin size={11} className="shrink-0 text-red-700" aria-hidden />
          <b className="min-w-0 truncate text-[10.5px] font-bold text-red-700">
            {row.province_name} · {row.city_name}
          </b>
          {row.seller.is_verified && (
            <BadgeCheck
              size={13}
              className="ms-auto shrink-0 text-verified"
              aria-label="فروشندهٔ احراز هویت‌شده"
            />
          )}
        </div>

        {/* (۳۰-۱۲ خواستهٔ مالک) چیپ‌های شرایط معامله (تولیدکننده/ارسال بار/…)
            و بقیهٔ ویژگی‌های آگهی از کارت حذف شدند — کارتِ ساده می‌ماند و
            جزئیات در صفحهٔ آگهی/فیلتر پیشرفته است؛ «ویژگی‌ها را حذف کن» */}

        {/* (۳۰-۱۲ بازطراحی مینیمال — هم‌زبان با کارت /product-list) موجودی +
            حداقل سفارش در یک ردیف فشرده بدون برچسبِ «موجودی:» — درشت‌تر و تمیزتر */}
        <p className="flex min-w-0 items-center gap-1.5 text-[11.5px] leading-5">
          <Package size={13} className="shrink-0 text-primary/70" aria-hidden />
          <span className="font-num truncate">
            <b className="text-[12px] font-extrabold text-foreground">
              {stockFa(row.stock, row.unit)}
            </b>
            {row.min_sale_amount > 0 && (
              <span className="text-muted-foreground">
                {' '}· حداقل {toFa(row.min_sale_amount.toLocaleString('en-US'))} {row.unit}
              </span>
            )}
          </span>
        </p>

        {/* ── قیمت — درشت، آخرِ کارت. (۳۰-۱۲ سلام‌تامین) اگر فروشنده قیمت
              مصرف‌کننده اعلام کرده باشد: قیمت عمده روی واحد مصرف + ریز خطِ
              قیمت هر بسته + سود خریدار + بج «تخفیف پله‌ای». دکمهٔ «مشاهده
              قیمت» مهمان دقیقاً همان جای قیمت می‌نشیند ── */}
        <div className="mt-auto border-t pt-2">
          {user ? (
            c ? (
              <div className="min-w-0 text-center">
                <p className="font-num flex h-9 items-baseline justify-center gap-1 leading-none">
                  <span className="text-[15.5px] font-black text-foreground">
                    {priceFa(c.wholesalePerConsumer).replace(' تومان', '')}
                  </span>
                  <span className="text-[10.5px] font-medium text-muted-foreground">
                    تومان / {c.consumerUnit}
                  </span>
                </p>
                {c.amount > 1 && (
                  <p className="mt-0.5 truncate text-[10px] leading-4 text-muted-foreground">
                    هر {row.unit} {toFa(c.amount.toLocaleString('en-US'))} {c.consumerUnit}ی
                  </p>
                )}
                {(c.profitPercent != null || c.tiers.length > 0) && (
                  <p className="mt-1 flex flex-wrap items-center justify-center gap-1">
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
                      <span
                        className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-extrabold leading-4 text-amber-600 ring-1 ring-amber-500/30"
                        title="با خرید بیشتر، درصدی ارزان‌تر — جزئیات در صفحهٔ آگهی"
                      >
                        <BadgePercent size={10} />
                        تخفیف پله‌ای
                      </span>
                    )}
                  </p>
                )}
              </div>
            ) : row.min_sale_price > 0 ? (
              <p className="flex h-9 items-center justify-center font-num text-[15.5px] font-black leading-none text-foreground">
                {priceFa(row.min_sale_price)}
              </p>
            ) : (
              <p className="flex h-9 items-center justify-center text-[12px] font-bold text-muted-foreground">
                تماس بگیرید
              </p>
            )
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                requireAuth('price');
              }}
              className="flex h-9 w-full items-center justify-center rounded-md border-[1.5px] border-primary bg-card text-[12.5px] font-extrabold text-primary transition-colors hover:bg-primary-soft hover:text-primary-deep"
            >
              مشاهده قیمت
            </button>
          )}
        </div>
      </div>
    </Link>
  );
}

// ─── دعوت «فروشنده شوید» — فشرده، بالای سایدبار دسکتاپ (۱۵-۱۲) ───────────

/**
 * جای نوار زیر هدر («دسته بندی | فروشنده شوید») که در این صفحه حذف شده
 * (خواستهٔ مالک ۱۵-۱۲: «فروشنده شوید بالای ساید منو در دسکتاپ، بدون ایجاد
 * شلوغی») — یک ردیف جمع‌وجور: آیکون + عنوان + توضیح یک‌خطی؛ لینک همان
 * مقصد نوار هدر است (واردشده → ثبت کالای تازه در پنل، مهمان → ثبت‌نام).
 */
export function SellerCtaTop() {
  const { user } = useAuth();
  return (
    <Link
      href={user ? '/panel/products/new' : '/register'}
      className="group flex items-center gap-2.5 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2.5 transition-colors hover:border-primary/60 hover:bg-primary/10"
      aria-label="فروشنده شوید — ثبت آگهی عمده در آیمچ"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
        <Store size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[12px] font-extrabold leading-5">فروشنده شوید</span>
        <span className="block truncate text-[10px] leading-4 text-muted-foreground">
          ثبت آگهی عمده، رایگان و فوری
        </span>
      </span>
      <ChevronLeft
        size={14}
        className="shrink-0 text-primary transition-transform group-hover:-translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}
