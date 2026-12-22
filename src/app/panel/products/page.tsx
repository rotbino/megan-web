'use client';

/**
 * محصولات من — تب‌های وضعیت تخت و فلت (۱۸-۱۱ دور ۲ — بازطراحی مالک):
 * تب‌های خالی (شمار ۰) اصلاً رندر نمی‌شوند؛ تب فعال با خط نارنجی زیرین و
 * کل نوار با خط جداکننده از لیست جدا می‌شود. کادر تبلیغ نردبان از بالای
 * لیست حذف شد (به مودال نردبان رفت) تا فرم خلوت‌تر باشد.
 * (خواستهٔ مالک ۱-۲) گام «ایمپورت از وب» حذف شد: کالاهای ایمپورتی از قبل
 * روی پنل مالک‌شان دیده می‌شوند و دکمهٔ «ثبت محصول» برای همه مستقیم به
 * فرم ثبت دستی می‌رود.
 * کارت خلوت (خواسته مالک ۷-۱۱ دور هفدهم): بج وضعیت، خط دسته/موقعیت،
 * بازدید و «به‌روزرسانی … پیش» حذف شدند؛ اگر قیمت از پنجرهٔ اعتبارش
 * گذشته باشد بج قابل‌کلیک «قیمت منقضی شده» می‌نشیند.
 * حذف = زیر دکمهٔ سه‌نقطه + دیالوگ تأیید + حذف نرم با حفظ سوابق.
 * (۲۲-۱۲ خواستهٔ مالک) تب «حذف شده» حذف شد — حذف یعنی حذف؛ جایش تب
 * «عدم نمایش» همیشه دیده می‌شود (حتی خالی) تا فروشنده بداند کالای
 * موقتاً تمام‌شده کجاست و با یک کلیک برش گرداند. صفحهٔ عمومی آگهیِ
 * حذف/«عدم‌نمایش»‌شده برای ورودی گوگل با بنر توضیح زنده می‌ماند (سئو).
 */

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  BarChart3,
  Eye,
  EyeOff,
  ImageIcon,
  Layers,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  Tags,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useDeleteMyProduct, useMyProducts, usePanelProfile, useSetMyProductVisibility } from '@/lib/mock/hooks';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { PanelCard, PanelEmptyState } from '@/components/panel/panel-parts';
import { LadderPayDialog } from '@/components/panel/ladder-pay-dialog';
import { DeleteProductDialog } from '@/components/panel/delete-product-dialog';
import { QuickPriceModal } from '@/components/panel/quick-price-modal';
import { CatalogSettingsButton } from '@/components/panel/catalog/catalog-settings-button';
import { REJECTION_REASONS } from '@/lib/mock/data';
import { priceFa, stockFa, toFa } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Product, ProductStatus } from '@/lib/types';
import { productViewUrl } from '@/lib/product-url';

// (۲۲-۱۲ خواستهٔ مالک) تب «حذف شده» حذف شد: آگهیِ حذف‌شده از نظر فروشنده
// و بازار حذف است و دیدنش در پنل لازم نیست؛ جایش تب «عدم نمایش»
// (بازگشت‌پذیر) همیشه رندر می‌شود.
const TABS: { key: ProductStatus; label: string }[] = [
  { key: 'confirmed', label: 'تایید شده' },
  { key: 'pending', label: 'در انتظار تایید' },
  { key: 'rejected', label: 'رد شده' },
];

/** (۱۹-۱۱) تب «عدم نمایش» — شبه‌وضعیت جدا از status: آگهیِ پنهان‌شدهٔ موقتِ
 *  مالک (ownerPaused) در هیچ‌کدام از تب‌های وضعیت نیست و فقط همین‌جاست؛
 *  هر وقت خواست با «نمایش در سایت» برمی‌گرداند. (۲۲-۱۲) این تب همیشه
 *  دیده می‌شود تا قابلیت کشف شود. */
type TabKey = ProductStatus | 'paused';
const PAUSED_LABEL = 'عدم نمایش';

const STATUS_LABEL: Record<ProductStatus, string> = {
  confirmed: 'تایید شده',
  pending: 'در انتظار تایید',
  rejected: 'رد شده',
  deleted: 'حذف شده',
};

function isTabKey(v: string | null): v is TabKey {
  // (۲۲-۱۲) 'deleted' دیگر تب نیست؛ لینک‌های قدیمی ?tab=deleted به تب
  // پیش‌فرض می‌افتند
  return v === 'confirmed' || v === 'pending' || v === 'rejected' || v === 'paused';
}

/** دکمهٔ سه‌نقطهٔ ردیف آگهی (خواسته مالک ۳-۱۱) — «حذف» زندگی‌اش اینجاست،
 *  نه دکمهٔ مستقیم. «عدم نمایش» موقت هم اینجاست (۱۹-۱۱) — بازگشت‌پذیر،
 *  برخلاف حذف. کلیک بیرون یا Escape منو را می‌بندد (الگوی book-record-card).
 *  ۱۹-۱۱: ms-auto حذف شد — سه‌نقطه کنار بقیهٔ دکمه‌های ردیف می‌نشیند.
 *  ۲۸-۱۱ دور ۶ (خواستهٔ مالک): «ویرایش» از منو بیرون آمد — دکمهٔ مستقیم
 *  بعد از «آپدیت قیمت»، چون دکمهٔ بسیار مهمی است و زیر منو گم می‌شد. */
function RowMenu({
  canDelete,
  onDelete,
  paused,
  canPause,
  onToggleVisibility,
}: {
  canDelete: boolean;
  onDelete: () => void;
  paused: boolean;
  canPause: boolean;
  onToggleVisibility: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLSpanElement>(null);

  // بستن منو با کلیک بیرون یا Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onEsc);
    };
  }, [menuOpen]);

  return (
    <span ref={menuRef} className="relative">
      <button
        type="button"
        aria-label="گزینه‌های بیشتر"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((v) => !v)}
        className="inline-grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
      >
        <MoreVertical size={14} />
      </button>
      {menuOpen && (
        <span
          role="menu"
          className="absolute end-0 top-[calc(100%+6px)] z-30 block w-40 rounded-md border bg-card p-1 shadow-lg"
        >
          {canPause && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onToggleVisibility();
              }}
              className="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-xs font-medium transition-colors hover:bg-secondary"
            >
              {paused ? <Eye size={14} /> : <EyeOff size={14} />}
              {/* (۲۲-۱۲ خواستهٔ مالک) واژهٔ گویا: «در سایت» تا معلوم شود
                  پنهان‌سازی فقط از دید عمومی است، نه حذف */}
              {paused ? 'نمایش در سایت' : 'عدم نمایش در سایت'}
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onDelete();
              }}
              className="flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
            >
              <Trash2 size={14} />
              حذف آگهی
            </button>
          )}
        </span>
      )}
    </span>
  );
}

function MyProductsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data, isLoading } = useMyProducts();
  const { data: profile } = usePanelProfile();
  const { toast } = useToast();
  const remove = useDeleteMyProduct();

  const tabParam = searchParams.get('tab');
  // فیلتر لینک تسک‌های «کارهای مهم من» (دور ۶ — خواستهٔ مالک):
  // ?filter=expired → فقط کالاهای قیمت‌منقضی؛ ?filter=attrs → فقط کالاهای
  // ویژگی/شرایط-ناقص؛ خروج با دکمهٔ ✕ نوار بالای لیست (پارامتر URL هم می‌رود)
  const filterParam = searchParams.get('filter');
  const taskFilter: 'expired' | 'attrs' | null =
    filterParam === 'expired' || filterParam === 'attrs' ? filterParam : null;
  const [tab, setTab] = useState<TabKey>(isTabKey(tabParam) ? tabParam : 'confirmed');
  // لینک عمقی ?tab=pending (دکمه موفقیت ثبت) — الگوی «تنظیم state هنگام رندر»
  // برای همگام‌سازی با URL بدون effect (مثل فرم‌های دیگر آیمچ)
  const [lastParam, setLastParam] = useState<string | null>(tabParam);
  if (tabParam !== lastParam) {
    setLastParam(tabParam);
    if (isTabKey(tabParam)) setTab(tabParam);
  }

  const [ladderProduct, setLadderProduct] = useState<Product | null>(null);
  // هدف دیالوگ تأیید حذف (خواسته مالک ۳-۱۱) — حذف فقط بعد از تأیید صریح
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  // هدف مدال سریع آپدیت قیمت (۷-۱۱ دور هفدهم) — دکمهٔ «آپدیت قیمت» و بج
  // «قیمت منقضی شده» هر دو همین مودال را باز می‌کنند
  const [priceTarget, setPriceTarget] = useState<Product | null>(null);
  // «عدم نمایش» موقت (۱۹-۱۱) — بازگشت‌پذیر؛ بدون دیالوگ تأیید
  const visibility = useSetMyProductVisibility();
  const toggleVisibility = (p: Product) => {
    const visible = p.ownerPaused === true;
    visibility.mutate(
      { id: p.id, visible },
      {
        onSuccess: () =>
          toast({
            description: visible
              ? `آگهی «${p.productName}» دوباره در سایت نمایش داده می‌شود.`
              : `آگهی «${p.productName}» موقتاً از سایت کنار رفت — در تب «${PAUSED_LABEL}» است.`,
          }),
        onError: (err: Error) => toast({ description: err.message, variant: 'destructive' }),
      },
    );
  };

  if (isLoading || !data) {
    return <div className="h-64 animate-pulse rounded-lg border bg-card" />;
  }

  // تب‌های قابل‌مشاهده (۱۸-۱۱ دور ۲ — مالک: تب خالی دیده نشود): فقط تب‌هایی
  // که چیزی در آن‌هاست رندر می‌شوند؛ تب فعال اگر مخفی شد (مثلاً بعد از حذف
  // آخرین آیتم) اولین تبِ پُر جایگزین می‌شود؛ یک تبِ تنها هم کل نوار را
  // مخفی می‌کند — با یک تب، تب‌ویو بی‌معنی است و فرم خلوت می‌ماند.
  // (۱۹-۱۱) آگهی‌های «عدم نمایش» از تب‌های وضعیت کنارند و تب خودشان را
  // آخرِ نوار می‌گیرند (فقط وقتی حداقل یکی هست).
  const tabCounts = TABS.map(({ key, label }) => ({
    key: key as TabKey,
    label,
    count: data.items.filter((p) => p.status === key && !p.ownerPaused).length,
  }));
  const pausedCount = data.items.filter((p) => p.ownerPaused && p.status !== 'deleted').length;
  // (۲۲-۱۲ خواستهٔ مالک) تب «عدم نمایش» همیشه رندر می‌شود (حتی خالی) تا
  // جایگزینِ دیده‌شدنیِ تب «حذف شده» باشد و فروشنده راهِ کنارگذاشتن موقت
  // آگهی را کشف کند؛ تب‌های وضعیت مثل قبل فقط وقتی پُرند دیده می‌شوند.
  const visibleTabs: Array<{ key: TabKey; label: string; count: number }> = [
    ...tabCounts.filter((t) => t.count > 0),
    { key: 'paused' as const, label: PAUSED_LABEL, count: pausedCount },
  ];
  const liveCount = data.items.filter((p) => p.status !== 'deleted').length;
  const activeTab: TabKey = visibleTabs.some((t) => t.key === tab)
    ? tab
    : // آگهیِ زنده هست ولی تبِ فعلی خالی شد (مثلاً بعد از حذف آخرین مورد) →
      // اولین تبِ پُر (حتی اگر «عدم نمایش» است)؛ هیچ آگهی‌ای نیست →
      // تب «تایید شده» تا حالت خالی + دکمهٔ ثبت نمایش داده شود
      liveCount > 0
      ? (visibleTabs[0]?.key ?? 'confirmed')
      : 'confirmed';

  const items =
    activeTab === 'paused'
      ? data.items.filter((p) => p.ownerPaused && p.status !== 'deleted')
      : data.items.filter((p) => p.status === activeTab && !p.ownerPaused);
  // اعمال فیلتر تسک (دور ۶) روی تب فعال — همان تعریف بک‌اند برای شمارش
  const attrsEmpty = (p: Product) =>
    (!p.features || p.features.length === 0 || p.features.every((f) => !f.key && !f.value)) &&
    (!p.sellerType || p.sellerType === '') &&
    (!p.paymentTypes || p.paymentTypes.length === 0);
  const shown = taskFilter
    ? items.filter((p) => (taskFilter === 'expired' ? p.priceExpired === true : attrsEmpty(p)))
    : items;
  const balance = profile?.userInfo.walletBalance ?? 0;
  // دکمهٔ «تغییر قیمت گروهی» فقط با بیش از یک آگهی (خواسته مالک ۴-۱۱) —
  // با یک آگهی ویرایش تکی خودش کفایت می‌کند
  const activeCount = data.items.filter((p) => p.status !== 'deleted').length;

  const changeTab = (key: TabKey) => {
    setTab(key);
    // آدرس هم‌گام شود — refresh/back دقیقاً همان تب را نشان می‌دهد
    router.replace(`/panel/products?tab=${key}`, { scroll: false });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      {/* سربرگ + دکمهٔ ثبت (دور ۱۵) — بدون جملهٔ توضیحی اضافه (خواسته مالک ۲-۱۱ دور ۱۸) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-base font-extrabold sm:text-lg">محصولات من</h1>
        <div className="flex flex-wrap items-center gap-2">
          {/* تغییر گروهی قیمت/موجودی (خواسته مالک ۴-۱۱) — فقط با ۲+ آگهی */}
          {activeCount > 1 && (
            <Button asChild size="sm" variant="outline" className="rounded-md text-xs h-9">
              <Link href="/panel/products/bulk-price" title="آپدیت سریع قیمت و موجودی همهٔ آگهی‌ها در یک صفحه">
                <Layers size={14} /> تغییر قیمت گروهی
              </Link>
            </Button>
          )}
          {/* تنظیمات کاتالوگ (خواستهٔ ۱۰-۱۱ دور ۳) — آیدی لینک/برند/رنگ/آیکون
              کاتالوگ (همان صفحهٔ عمومی فروشنده) */}
          <CatalogSettingsButton />
          {/* ثبت محصول — برای همه مستقیم به فرم (خواستهٔ مالک ۱-۲:
              کالاهای ایمپورتی از قبل در پنل است؛ گام ایمپورت حذف شد) */}
          <Button asChild size="sm" className="rounded-md text-xs h-9">
            <Link href="/panel/products/new">
              <Plus size={16} />
              ثبت محصول
            </Link>
          </Button>
        </div>
      </div>

      {/* تب‌های وضعیت (۱۸-۱۱ دور ۲ — مالک): تبویوی فلت و ساده؛ تب خالی مخفی؛
          خط نارنجی زیر تب فعال؛ خود نوار با خط جداکننده از لیست جدا می‌شود.
          کادر تبلیغ نردبان از این‌جا به مودال نردبان رفت (فرم خلوت‌تر) */}
      {visibleTabs.length > 1 && (
        <div className="flex items-center gap-4 overflow-x-auto border-b border-border">
          {visibleTabs.map(({ key, label, count }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => changeTab(key)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative shrink-0 py-2.5 text-xs transition-colors',
                  active ? 'font-extrabold text-foreground' : 'font-bold text-muted-foreground hover:text-foreground',
                )}
              >
                {label}
                <span
                  className={cn(
                    'font-num ms-1.5 text-[10px] font-bold',
                    active ? 'text-emphasis' : 'text-muted-foreground/70',
                  )}
                >
                  ({toFa(count)})
                </span>
                {active && (
                  <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-emphasis" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* دلایل رد شدن — فقط تب رد شده */}
      {activeTab === 'rejected' && (
        <PanelCard className="border-red-200 bg-red-50/50">
          <p className="flex items-center gap-1.5 text-sm font-extrabold text-red-600">
            <AlertTriangle size={16} /> دلایل رد شدن محصولات
          </p>
          <ul className="mt-2 space-y-1.5">
            {REJECTION_REASONS.map((r) => (
              <li key={r} className="flex items-start gap-2 text-xs leading-5 text-red-700/90">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-red-400" aria-hidden />
                {r}
              </li>
            ))}
          </ul>
        </PanelCard>
      )}

      {/* نوار فیلتر تسک (دور ۶) — وقتی از «کارهای مهم من» با ?filter وارد
          شده‌ایم: اعلام حالت + شمارش + خروج با ✕ (پارامتر URL هم پاک می‌شود) */}
      {taskFilter && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
          {taskFilter === 'expired' ? (
            <RefreshCw size={14} className="shrink-0 text-amber-600" />
          ) : (
            <Tags size={14} className="shrink-0 text-amber-600" />
          )}
          <p className="min-w-0 flex-1 text-xs font-bold text-amber-800">
            {taskFilter === 'expired'
              ? `نمایش فقط کالاهای قیمت‌منقضی (${toFa(shown.length)} کالا) — قیمتشان را آپدیت کنید`
              : `نمایش فقط کالاهای ویژگی/شرایط-ناقص (${toFa(shown.length)} کالا) — ویژگی‌ها را کامل کنید`}
          </p>
          <button
            type="button"
            aria-label="حذف فیلتر"
            title="نمایش همهٔ کالاها"
            onClick={() => router.replace('/panel/products', { scroll: false })}
            className="grid size-6 shrink-0 place-items-center rounded-md text-amber-700 transition-colors hover:bg-amber-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* لیست آگهی‌ها */}
      {shown.length === 0 ? (
        <PanelEmptyState
          icon={ImageIcon}
          title={
            activeTab === 'paused'
              ? `موردی در «${PAUSED_LABEL}» ندارید.`
              : activeTab === 'confirmed'
                ? 'محصول تایید شده ای ندارید.'
                : `موردی در «${STATUS_LABEL[activeTab]}» ندارید.`
          }
          hint={
            activeTab === 'paused'
              ? 'کالایی را که موقتاً تمام شده یا نمی‌خواهید فعلاً در سایت دیده شود، از منوی ⋮ همان آگهی با «عدم نمایش در سایت» کنار بگذارید؛ هر وقت خواستید با یک کلیک برمی‌گردد.'
              : 'برای ثبت محصول جدید در آیمچ، از طریق دکمه ثبت محصول اقدام کنید.'
          }
          actionLabel="ثبت محصول"
          actionHref="/panel/products/new"
        />
      ) : (
        <div className="space-y-3">
          {shown.map((p) => {
            /* آگهی تاییدشده — لینک عمومی روی عکس/عنوان (خواسته مالک ۴-۱۱):
               فروشنده محصولش را از دید بقیه کاربران ببیند */
            const publicHref =
              p.status === 'confirmed' && !p.ownerPaused
                ? productViewUrl(p)
                : null;
            return (
            <article key={p.id} className="rounded-lg border bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
              <div className="flex gap-3">
                {publicHref ? (
                  <Link
                    href={publicHref}
                    title={`مشاهدهٔ «${p.productName}» در آیمچ`}
                    className="relative size-20 shrink-0 overflow-hidden rounded-md border bg-secondary transition-opacity hover:opacity-85 sm:size-24"
                  >
                    {/* بدون عکس → هیچ تصویری؛ فقط بک‌گراند سادهٔ کادر (۲۱-۱۲) */}
                    {p.photos[0] ? (
                      <img
                        src={(p.photoThumbs && p.photoThumbs[0]) ?? p.photos[0]}
                        alt={p.productName}
                        className="size-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.visibility = 'hidden';
                        }}
                      />
                    ) : null}
                  </Link>
                ) : (
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-md border bg-secondary sm:size-24">
                    {p.photos[0] ? (
                      <img
                        src={(p.photoThumbs && p.photoThumbs[0]) ?? p.photos[0]}
                        alt={p.productName}
                        className="size-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.visibility = 'hidden';
                        }}
                      />
                    ) : null}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  {/* عنوان + نردبان فعال + قیمت منقضی — بج وضعیت حذف شد؛ تبِ فعال
                      خودش وضعیت را می‌گوید (خواسته مالک ۷-۱۱ دور هفدهم) */}
                  <div className="flex flex-wrap items-center gap-2">
                    {publicHref ? (
                      <Link href={publicHref} title={`مشاهدهٔ «${p.productName}» در آیمچ`} className="truncate text-sm font-extrabold transition-colors hover:text-primary">
                        {p.productName}
                      </Link>
                    ) : (
                      <h2 className="truncate text-sm font-extrabold">{p.productName}</h2>
                    )}
                    {p.isLadder && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">نردبان فعال</span>
                    )}
                    {/* «عدم نمایش» (۱۹-۱۱) — بج خنثی: فعلاً از دید عمومی کنار است */}
                    {p.ownerPaused && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                        <EyeOff size={11} /> {PAUSED_LABEL}
                      </span>
                    )}
                    {/* قیمت منقضی (۷-۱۱ دور هفدهم) — جای «به‌روزرسانی … پیش» نشست؛
                        کلیک = مدال سریع آپدیت قیمت */}
                    {p.priceExpired && p.status !== 'deleted' && (
                      <button
                        type="button"
                        onClick={() => setPriceTarget(p)}
                        title={`قیمت این آگهی بیش از ${toFa(p.priceValidityDays ?? 3)} روز است تازه نشده — برای آپدیت کلیک کنید`}
                        className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 transition-colors hover:bg-amber-100"
                      >
                        <RefreshCw size={11} /> قیمت منقضی شده
                      </button>
                    )}
                  </div>
                  {/* دلایل اختصاصی رد همین آگهی — از بازبینی ادمین */}
                  {p.status === 'rejected' && p.rejectionReasons && p.rejectionReasons.length > 0 && (
                    <div className="mt-2 rounded-md border border-red-200 bg-red-50/60 px-3 py-2">
                      <p className="text-[11px] font-extrabold text-red-600">دلیل رد این آگهی:</p>
                      <ul className="mt-1 space-y-1">
                        {p.rejectionReasons.map((r) => (
                          <li key={r} className="flex items-start gap-1.5 text-[11px] leading-5 text-red-700/90">
                            <span className="mt-1.5 size-1 shrink-0 rounded-full bg-red-400" aria-hidden />
                            {r}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {/* سه‌گانهٔ اصلی — بازدید حذف شد (در آمار است — خواسته مالک ۷-۱۱) */}
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                    <span>
                      موجودی: <b>{stockFa(p.stock, p.unit)}</b>
                    </span>
                    <span>
                      حداقل سفارش: <b>{stockFa(p.minSaleAmount, p.unit)}</b>
                    </span>
                    <span>
                      کف قیمت: <b>{priceFa(p.minSalePrice)}</b>
                    </span>
                  </div>
                </div>
              </div>

              {/* اکشن‌های ظریف (خواسته مالک ۷-۱۱ دور هفدهم) — لینک‌مانند و ریز:
                  کمتر جا می‌گیرد اما گویا می‌ماند؛ نردبان فقط وقتی هنوز نردبان
                  نشده دیده می‌شود (خودِ «نردبان فعال» بالای کارت گویاست) */}
              <div className="mt-2.5 flex flex-wrap items-center gap-x-0.5 gap-y-1 border-t border-dashed pt-2.5">
                <button
                  type="button"
                  onClick={() => setPriceTarget(p)}
                  title={`آپدیت سریع قیمت «${p.productName}»`}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition-colors',
                    p.priceExpired
                      ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                      : 'text-primary hover:bg-primary/5',
                  )}
                >
                  <RefreshCw size={13} /> آپدیت قیمت
                </button>
                {/* ویرایش (خواستهٔ مالک ۲۸-۱۱ دور ۶) — دکمهٔ مستقیم و مهم،
                    بلافاصله بعد از «آپدیت قیمت»؛ زیر سه‌نقطه گم می‌شد */}
                <Link
                  href={`/panel/products/edit/${p.id}`}
                  title={`ویرایش کامل «${p.productName}» — قیمت، موجودی، تصاویر، ویژگی‌ها`}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  <Pencil size={13} /> ویرایش
                </Link>
                <Link
                  href={`/panel/products/stats/${p.id}`}
                  title={`آمار «${p.productName}» — چه کسانی دیدند، تماس زدند و ذخیره کردند`}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  <BarChart3 size={13} /> آمار
                </Link>
                <Link
                  href={`/panel/products/buyers/${p.id}`}
                  title={`خریداران و درخواست‌های خرید «${p.productName}»`}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  <Users size={13} /> خریداران
                </Link>
                {/* (۱۹-۱۱) در تب «عدم نمایش» — بازگشت با یک کلیک؛ برجسته تا
                    کاربر راه برگرداندن را گم نکند */}
                {p.ownerPaused && (
                  <button
                    type="button"
                    onClick={() => toggleVisibility(p)}
                    title={`«${p.productName}» دوباره در آیمچ نمایش داده می‌شود`}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700 transition-colors hover:bg-emerald-100"
                  >
                    <Eye size={13} /> نمایش دوباره
                  </button>
                )}
                {p.status === 'confirmed' && !p.isLadder && !p.ownerPaused && (
                  <button
                    type="button"
                    onClick={() => setLadderProduct(p)}
                    title={`نردبان کردن «${p.productName}» — صدر لیست نتایج`}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold text-muted-foreground transition-colors hover:bg-amber-50 hover:text-amber-700"
                  >
                    <TrendingUp size={13} /> نردبان
                  </button>
                )}
                {/* حذف + عدم نمایش زیر سه‌نقطه (خواسته مالک ۴-۱۱ + ۱۹-۱۱) —
                    ویرایش (دور ۶) بیرون است: بعد از آپدیت قیمت */}
                <RowMenu
                  canDelete={p.status !== 'deleted'}
                  paused={p.ownerPaused === true}
                  canPause={p.status !== 'deleted'}
                  onToggleVisibility={() => toggleVisibility(p)}
                  onDelete={() => setDeleteTarget(p)}
                />
              </div>
            </article>
            );
          })}
        </div>
      )}

      {/* ظرفیت ثبت — فقط بستهٔ رایگان (خواسته مالک ۲-۱۱ دور ۱۸): با بستهٔ
          فعال ظرفیت نامحدود است و این کادر اصلاً نمایش داده نمی‌شود */}
      {data.capacity !== -1 && (
        <PanelCard className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            ظرفیت ثبت محصول: <b className="font-num text-foreground">{toFa(data.items.filter((p) => p.status !== 'deleted').length)}</b> از{' '}
            <span className="font-num">{toFa(data.capacity)}</span> آگهی بسته رایگان
          </p>
          <Button asChild size="sm" variant="outline" className="rounded-md text-xs">
            <Link href="/panel/pricing">افزایش ظرفیت با بسته اشتراک</Link>
          </Button>
        </PanelCard>
      )}

      {/* مودال نردبان — ۱ تا ۴ ماه، پرداخت واقعی از کیف پول (خواسته مالک ۳۱-۱۰)؛
          کامپوننت مشترک با صفحهٔ آمار (خواسته مالک ۳-۱۱) */}
      <LadderPayDialog product={ladderProduct} balance={balance} onClose={() => setLadderProduct(null)} />

      {/* مدال سریع آپدیت قیمت (۷-۱۱ دور هفدهم) — از «آپدیت قیمت» و بج انقضا */}
      <QuickPriceModal product={priceTarget} onClose={() => setPriceTarget(null)} />

      {/* دیالوگ تأیید حذف (خواسته مالک ۳-۱۱) — حذف نرم با حفظ سوابق */}
      <DeleteProductDialog
        product={deleteTarget}
        deleting={remove.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() =>
          deleteTarget &&
          remove.mutate(deleteTarget.id, {
            onSuccess: () => {
              toast({ description: `آگهی «${deleteTarget.productName}» حذف شد.` });
              setDeleteTarget(null);
            },
            onError: (err: Error) => toast({ description: err.message, variant: 'destructive' }),
          })
        }
      />
    </div>
  );
}

export default function MyProductsPage() {
  return (
    <Suspense>
      <MyProductsPageInner />
    </Suspense>
  );
}
