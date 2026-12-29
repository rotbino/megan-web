'use client';

import { useMemo, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Loader2,
  MessageSquareText,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BottomSheet } from '@/components/shared/bottom-sheet';
import { ProductCard } from '@/components/products/product-card';
import { useAuth } from '@/lib/mock/auth';
import { createCatalogInquiry } from '@/lib/mock/api';
import type { CatalogInquiry } from '@/lib/mock/api';
import { ApiError } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { toFa } from '@/lib/format';
import type { Product } from '@/lib/types';

/**
 * ─── محصولات کاتالوگ + سبد استعلام (۲۸-۱۲ «کاتالوگ حرفه‌ای») ───────────────
 * لیست SSR کامل به کلاینت می‌آید (سقف getSeller = ۴۸ کالا)؛ جستجو/سورت/فیلتر
 * گروه، همه سمت کلاینت — بدون هیچ درخواست اضافه. خریدار چند کالا را انتخاب
 * می‌کند (⊕ روی کارت)، در نوار شناور مقدار هر قلم را تعیین می‌کند و استعلام
 * یک‌جای قیمت می‌فرستد؛ فروشنده در پنل با پیش‌فاکتور پاسخ می‌دهد.
 */

type SortKey = 'default' | 'newest' | 'cheapest' | 'priciest' | 'stock';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'default', label: 'پیش‌فرض کاتالوگ' },
  { key: 'newest', label: 'جدیدترین' },
  { key: 'cheapest', label: 'ارزان‌ترین' },
  { key: 'priciest', label: 'گران‌ترین' },
  { key: 'stock', label: 'بیشترین موجودی' },
];

/** برچسب گروه کالا — v2 نمای سایت، فالبک باسکول */
const leafOf = (p: Product) => p.v2LeafName || p.subCategoryName || p.categoryName;

export function CatalogProducts({ sellerUserName, products }: { sellerUserName: string; products: Product[] }) {
  const { requireAuth } = useAuth();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<SortKey>('default');
  const [cat, setCat] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [sheetOpen, setSheetOpen] = useState(false);
  // موفقیت — سند استعلام برای لینک گفتگو
  const [sent, setSent] = useState<CatalogInquiry | null>(null);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const leaf = leafOf(p);
      counts.set(leaf, (counts.get(leaf) ?? 0) + 1);
    }
    return [...counts.entries()].map(([name, count]) => ({ name, count }));
  }, [products]);

  const visible = useMemo(() => {
    let list = products;
    const needle = q.trim();
    if (needle) {
      list = list.filter((p) => p.productName.includes(needle) || leafOf(p).includes(needle));
    }
    if (cat) list = list.filter((p) => leafOf(p) === cat);
    const sorted = [...list];
    switch (sort) {
      case 'newest':
        sorted.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
        break;
      // قیمت ۰ = «تماس بگیرید» → ته لیست
      case 'cheapest':
        sorted.sort((a, b) => priceForSort(a) - priceForSort(b));
        break;
      case 'priciest':
        sorted.sort((a, b) => priceForSort(b) - priceForSort(a));
        break;
      case 'stock':
        sorted.sort((a, b) => b.stock - a.stock);
        break;
    }
    return sorted;
  }, [products, q, cat, sort]);

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedProducts = useMemo(
    () => products.filter((p) => selected.has(p.id)),
    [products, selected],
  );

  const tryOpenSheet = () => {
    if (selected.size === 0) return;
    if (!requireAuth('inquiry')) return;
    setSheetOpen(true);
  };

  return (
    <>
      {/* نوار ابزار — جستجو/سورت/گروه؛ فقط وقتی کالایی هست */}
      {products.length > 0 && (
        <div className="mb-4 space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search size={17} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="جستجو در کالاهای این کاتالوگ…"
                aria-label="جستجو در کالاهای کاتالوگ"
                className="h-11 rounded-md bg-card ps-9 pe-3"
              />
              {q && (
                <button
                  type="button"
                  aria-label="پاک کردن جستجو"
                  onClick={() => setQ('')}
                  className="absolute end-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <div className="relative shrink-0">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label="ترتیب کالاها"
                className="h-11 w-full cursor-pointer appearance-none rounded-md border border-input bg-card ps-3 pe-9 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-48"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground">▾</span>
            </div>
          </div>

          {/* چیپ‌های گروه کالا — فقط وقتی بیش از یک گروه هست */}
          {categories.length > 1 && (
            <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5">
              <button
                type="button"
                onClick={() => setCat(null)}
                className={cn(
                  'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors',
                  cat === null
                    ? 'border-(--catalog-accent) bg-(--catalog-accent) text-white'
                    : 'border-border bg-card text-foreground hover:border-(--catalog-accent)/50',
                )}
              >
                همه ({toFa(products.length)})
              </button>
              {categories.map(({ name, count }) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setCat(cat === name ? null : name)}
                  className={cn(
                    'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors',
                    cat === name
                      ? 'border-(--catalog-accent) bg-(--catalog-accent) text-white'
                      : 'border-border bg-card text-foreground hover:border-(--catalog-accent)/50',
                  )}
                >
                  {name} ({toFa(count)})
                </button>
              ))}
            </div>
          )}

          <p className="text-[11.5px] leading-5 text-muted-foreground">
            برای دریافت استعلام یک‌جای چند کالا، کالاهای موردنظر را با دکمه ⊕ انتخاب کنید.
          </p>
        </div>
      )}

      {/* لیست */}
      {visible.length === 0 ? (
        <p className="rounded-md border bg-card p-10 text-center text-sm text-muted-foreground">
          {products.length === 0
            ? 'این فروشنده هنوز آگهی فعالی ثبت نکرده است.'
            : 'کالایی با این جستجو پیدا نشد.'}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
          {visible.map((p) => (
            <div
              key={p.id}
              className={cn(
                'relative rounded-xl transition-shadow',
                selected.has(p.id) && 'ring-2 ring-(--catalog-accent) ring-offset-0',
              )}
            >
              {/* (۳۰-۱۲ بازنگری مالک) دکمهٔ انتخاب استعلام — روی عکس نیست (کم‌دید
                  بود)؛ گوشهٔ پایین-چپ کارت، هم‌جای خودش و هم‌قد نوار قیمت —
                  کارتِ بازطراحی‌شده همان گوشه را با pe-10 آزاد گذاشته */}
              <button
                type="button"
                aria-pressed={selected.has(p.id)}
                aria-label={selected.has(p.id) ? `حذف ${p.productName} از استعلام` : `افزودن ${p.productName} به استعلام`}
                title={selected.has(p.id) ? 'حذف از استعلام' : 'افزودن به استعلام'}
                onClick={() => toggle(p.id)}
                className={cn(
                  'absolute bottom-2.5 left-2.5 z-10 grid size-9 place-items-center rounded-full border-2 shadow-md transition-all active:scale-95',
                  selected.has(p.id)
                    ? 'border-(--catalog-accent) bg-(--catalog-accent) text-white'
                    : 'border-(--catalog-accent)/50 bg-card text-(--catalog-accent) hover:border-(--catalog-accent)',
                )}
              >
                {selected.has(p.id) ? <Check size={17} /> : <Plus size={17} />}
              </button>
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      )}

      {/* فاصلهٔ رزرو وقتی نوار سبد هست — کارت آخر زیر نوار پنهان نشود */}
      {selected.size > 0 && <div className="h-24" aria-hidden />}

      {/* نوار شناور سبد استعلام */}
      {selected.size > 0 && !sheetOpen && (
        <div className="fixed inset-x-3 bottom-[70px] z-40 mx-auto max-w-2xl md:bottom-6 md:inset-x-auto md:w-[420px]">
          <div className="flex items-center gap-2 rounded-xl bg-(--catalog-accent) p-2.5 text-white shadow-2xl">
            <ClipboardCheck size={20} className="ms-1 shrink-0" />
            <p className="min-w-0 flex-1 truncate text-sm font-bold">
              {toFa(selected.size)} کالا برای استعلام انتخاب شد
            </p>
            <button
              type="button"
              onClick={() => setSelected(new Set())}
              className="shrink-0 rounded-lg p-2 text-white/85 transition-colors hover:bg-white/15 hover:text-white"
              aria-label="پاک کردن انتخاب‌ها"
              title="پاک کردن انتخاب‌ها"
            >
              <Trash2 size={17} />
            </button>
            <Button
              onClick={tryOpenSheet}
              className="h-10 shrink-0 rounded-lg bg-white px-4 text-sm font-bold text-(--catalog-accent) hover:bg-white/90"
            >
              ارسال استعلام
            </Button>
          </div>
        </div>
      )}

      {/* بات‌شیت استعلام — موبایل پایین‌رونده / دسکتاپ مودال مرکزی */}
      {sheetOpen && (
        <InquirySheet
          sellerUserName={sellerUserName}
          products={selectedProducts}
          onRemove={(id) => toggle(id)}
          onClose={() => {
            setSheetOpen(false);
            setSent(null);
          }}
          onSent={(inq) => {
            setSent(inq);
            setSelected(new Set());
          }}
          sent={sent}
        />
      )}
    </>
  );
}

/** قیمت برای سورت — ۰ (تماس بگیرید) ته لیست */
const priceForSort = (p: Product) => (p.minSalePrice && p.minSalePrice > 0 ? p.minSalePrice : Number.MAX_SAFE_INTEGER);

/** صفحهٔ موفقیت + فرم استعلام — داخل همان بات‌شیت */
function InquirySheet({
  sellerUserName,
  products,
  onRemove,
  onClose,
  onSent,
  sent,
}: {
  sellerUserName: string;
  products: Product[];
  onRemove: (productId: number) => void;
  onClose: () => void;
  onSent: (inq: CatalogInquiry) => void;
  sent: CatalogInquiry | null;
}) {
  const [quantities, setQuantities] = useState<Record<number, number>>(() =>
    Object.fromEntries(products.map((p) => [p.id, p.minSaleAmount || 1])),
  );
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const invalid = products.filter((p) => (quantities[p.id] ?? 0) < (p.minSaleAmount || 1));

  const submit = async () => {
    setError('');
    if (invalid.length > 0) {
      setError(`حداقل سفارش «${invalid[0].productName}»: ${toFa(invalid[0].minSaleAmount)} ${invalid[0].unit}`);
      return;
    }
    if (products.length === 0) {
      onClose();
      return;
    }
    setBusy(true);
    try {
      const inq = await createCatalogInquiry(
        sellerUserName,
        products.map((p) => ({ productId: p.id, quantity: quantities[p.id] })),
        note.trim() || undefined,
      );
      onSent(inq);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'ارسال استعلام ناموفق بود؛ دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  };

  const body = sent ? (
    <div className="space-y-4 px-1 py-2 text-center">
      <div className="mx-auto grid size-14 place-items-center rounded-full bg-success-soft text-success-deep">
        <Check size={28} />
      </div>
      <h3 className="text-base font-extrabold">استعلام شما ارسال شد</h3>
      <p className="text-xs leading-6 text-muted-foreground">
        فروشنده خبر می‌شود و پیش‌فاکتور را برای شما صادر می‌کند. روند پیگیری و مذاکره در گفتگو با
        فروشنده ادامه پیدا می‌کند.
      </p>
      <div className="flex flex-col gap-2 pt-1">
        {sent.threadId && (
          <Button asChild className="h-12 w-full rounded-md font-bold" size="lg">
            <a href="/panel/messages" className="inline-flex items-center justify-center gap-2">
              <MessageSquareText size={18} />
              مشاهده گفتگو
            </a>
          </Button>
        )}
        <Button variant="outline" size="lg" className="h-12 w-full rounded-md" onClick={onClose}>
          بستن
        </Button>
      </div>
    </div>
  ) : (
    <div className="space-y-4 px-1 py-2">
      <div className="max-h-[46vh] space-y-2.5 overflow-y-auto pe-0.5">
        {products.map((p) => {
          const qty = quantities[p.id] ?? p.minSaleAmount;
          const min = p.minSaleAmount || 1;
          const bad = qty < min;
          return (
            <div key={p.id} className="flex items-center gap-2.5 rounded-lg border bg-card p-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-bold">{p.productName}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  واحد: {p.unit} · حداقل سفارش: {toFa(p.minSaleAmount)} {p.unit}
                </p>
              </div>
              <div className="shrink-0">
                <Input
                  type="number"
                  dir="ltr"
                  inputMode="numeric"
                  min={min}
                  value={qty}
                  onChange={(e) =>
                    setQuantities((prev) => ({ ...prev, [p.id]: Math.max(0, Math.floor(Number(e.target.value) || 0)) }))
                  }
                  aria-label={`مقدار ${p.productName}`}
                  className={cn(
                    'h-10 w-24 rounded-md text-center font-num text-sm',
                    bad && 'border-destructive focus-visible:ring-destructive',
                  )}
                />
                {bad && (
                  <p className="mt-1 text-center text-[10px] text-destructive">
                    حداقل {toFa(min)} {p.unit}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label={`حذف ${p.productName} از استعلام`}
                title="حذف از استعلام"
                onClick={() => onRemove(p.id)}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="inquiry-note" className="text-xs font-bold">
          یادداشت برای فروشنده (اختیاری)
        </label>
        <textarea
          id="inquiry-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="مثلاً: نیاز به بارگیری این هفته دارم / محل تحویل تهران…"
          className="w-full resize-none rounded-md border border-input bg-card px-3 py-2 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">{error}</p>}

      <div className="flex items-center justify-end gap-3">
        <Button onClick={submit} disabled={busy} size="lg" className="h-12 flex-1 rounded-md font-bold">
          {busy ? <Loader2 size={18} className="animate-spin" /> : null}
          {busy ? 'در حال ارسال…' : `ارسال استعلام (${toFa(products.length)} کالا)`}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      {/* موبایل — بات‌شیت */}
      <div className="nav-desktop:hidden">
        <BottomSheet open onClose={onClose} title={sent ? 'استعلام ثبت شد' : 'استعلام قیمت از کاتالوگ'}>
          {body}
        </BottomSheet>
      </div>
      {/* دسکتاپ — مودال مرکزی */}
      <div
        className="fixed inset-0 z-[60] hidden items-center justify-center p-4 nav-desktop:flex"
        role="dialog"
        aria-modal="true"
        aria-label="استعلام قیمت از کاتالوگ"
      >
        <div className="animate-sheet-fade absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative w-full max-w-lg rounded-xl bg-card p-5 shadow-2xl">
          <div className="mb-4 flex items-center justify-between border-b border-border/70 pb-3">
            <h2 className="text-base font-bold">{sent ? 'استعلام ثبت شد' : 'استعلام قیمت از کاتالوگ'}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="flex size-8 items-center justify-center rounded-lg text-foreground hover:bg-accent"
            >
              <X size={20} />
            </button>
          </div>
          {body}
        </div>
      </div>
    </>
  );
}
