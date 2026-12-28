'use client';

import { useState } from 'react';
import {
  ChevronDown,
  FileSignature,
  Loader2,
  MessageSquareText,
  X,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BottomSheet } from '@/components/shared/bottom-sheet';
import { ChatDialog } from '@/components/products/chat-dialog';
import { RelativeTime } from '@/components/shared/relative-time';
import { Skeleton } from '@/components/ui/skeleton';
import { ProformaDoc } from '@/components/catalog/proforma-doc';
import {
  useDeclineInquiry,
  useQuoteProforma,
  useSellerInquiries,
} from '@/lib/mock/hooks';
import { ApiError } from '@/lib/api/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { toFa } from '@/lib/format';
import type { CatalogInquiry } from '@/lib/mock/api';

/**
 * ─── استعلام‌های کاتالوگ من (۲۸-۱۲) — تب پنل «کاتالوگ من» (فروشنده) ─────────
 * خریدار از صفحهٔ عمومی سبد استعلام فرستاده؛ این‌جا می‌بیند، با پیش‌فاکتور
 * پاسخ می‌دهد (صدور/بازصدور تا قبل از تأیید) و مذاکره در چت ادامه می‌یابد.
 */

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  new: { label: 'جدید', cls: 'bg-primary text-white' },
  quoted: { label: 'پیش‌فاکتور داده‌اید', cls: 'bg-primary/10 text-primary' },
  accepted: { label: 'تأیید شده', cls: 'bg-success-soft text-success-deep' },
  cancelled: { label: 'بسته شده', cls: 'bg-muted text-muted-foreground' },
};

export function SellerInquiriesTab() {
  const { data, isLoading } = useSellerInquiries();
  const decline = useDeclineInquiry();
  const { toast } = useToast();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [quoteFor, setQuoteFor] = useState<CatalogInquiry | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 rounded-lg" />
        ))}
      </div>
    );
  }

  const items = data?.items ?? [];
  const newCount = data?.newCount ?? 0;

  if (items.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-10 text-center">
        <p className="text-sm font-bold">هنوز استعلامی دریافت نکرده‌اید</p>
        <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-muted-foreground">
          وقتی خریدار از صفحهٔ کاتالوگ شما چند کالا را انتخاب و «ارسال استعلام» بزند، این‌جا
          می‌بینید و با صدور پیش‌فاکتور پاسخ می‌دهید. لینک کاتالوگ را برای مشتریان‌تان
          بفرستید تا استعلام‌ها شروع شود.
        </p>
      </div>
    );
  }

  const closeInquiry = (id: string) => {
    decline.mutate(id, {
      onSuccess: () => toast({ description: 'استعلام بسته شد.' }),
      onError: (e) =>
        toast({
          description: e instanceof ApiError ? e.message : 'انجام نشد؛ دوباره تلاش کنید.',
          variant: 'destructive',
        }),
    });
  };

  return (
    <div className="space-y-3">
      {newCount > 0 && (
        <p className="rounded-md bg-primary/10 px-3 py-2 text-xs font-bold text-primary">
          {toFa(newCount)} استعلام جدید پاسخ‌داده‌نشده دارید.
        </p>
      )}
      {items.map((inq) => {
        const badge = STATUS_BADGES[inq.status] ?? STATUS_BADGES.new;
        const open = expanded === inq.id;
        const buyerName = `${inq.buyer.firstName} ${inq.buyer.lastName}`.trim() || inq.buyer.userName;
        return (
          <article key={inq.id} className="overflow-hidden rounded-lg border bg-card">
            {/* سربرگ کارت — همیشه دیده می‌شود */}
            <button
              type="button"
              onClick={() => setExpanded(open ? null : inq.id)}
              className="flex w-full items-center gap-3 px-4 py-3 text-right"
              aria-expanded={open}
            >
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 truncate text-sm font-extrabold">
                  {buyerName}
                  <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold', badge.cls)}>
                    {badge.label}
                  </span>
                </p>
                <p className="mt-1 truncate text-[11px] text-muted-foreground">
                  استعلام {toFa(inq.items.length)} کالا · <RelativeTime date={inq.createdAt} />
                </p>
              </div>
              <ChevronDown
                size={18}
                className={cn('shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')}
              />
            </button>

            {/* جزئیات */}
            {open && (
              <div className="space-y-3 border-t px-4 py-3">
                {inq.note && (
                  <p className="rounded-md bg-secondary/50 px-3 py-2 text-xs leading-6">
                    <b>یادداشت خریدار: </b>
                    {inq.note}
                  </p>
                )}

                {/* اقلام درخواستی */}
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="border-b bg-secondary/40 text-muted-foreground">
                        <th className="px-3 py-2 font-bold">کالا</th>
                        <th className="px-3 py-2 font-bold">مقدار درخواستی</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inq.items.map((it, i) => (
                        <tr key={i} className="border-b last:border-0">
                          <td className="px-3 py-2 font-bold">{it.productName}</td>
                          <td className="whitespace-nowrap px-3 py-2 font-num">
                            {toFa(it.quantity)} {it.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* پیش‌فاکتور صادره */}
                {inq.proforma && <ProformaDoc inquiry={inq} />}

                {/* اقدام‌ها */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {inq.status !== 'accepted' && inq.status !== 'cancelled' && (
                    <Button size="sm" className="h-9 rounded-md font-bold" onClick={() => setQuoteFor(inq)}>
                      <FileSignature size={15} />
                      {inq.proforma ? 'ویرایش پیش‌فاکتور' : 'صدور پیش‌فاکتور'}
                    </Button>
                  )}
                  <ChatDialog
                    sellerUserName={inq.buyer.userName}
                    sellerId={inq.buyer.id}
                    sellerName={buyerName}
                    sellerAvatarUrl={inq.buyer.avatarUrl}
                    threadId={inq.threadId ?? undefined}
                    buttonLabel="گفتگو"
                    buttonVariant="outline"
                    buttonSize="sm"
                    directSubtitle="گفتگوی دربارهٔ این استعلام"
                    className="h-9"
                  />
                  {inq.status !== 'accepted' && inq.status !== 'cancelled' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-9 gap-1.5 text-muted-foreground hover:text-destructive"
                      onClick={() => closeInquiry(inq.id)}
                      disabled={decline.isPending && decline.variables === inq.id}
                    >
                      <XCircle size={15} />
                      بستن استعلام
                    </Button>
                  )}
                </div>
              </div>
            )}
          </article>
        );
      })}

      {/* مودال صدور/ویرایش پیش‌فاکتور */}
      {quoteFor && <QuoteSheet inquiry={quoteFor} onClose={() => setQuoteFor(null)} />}
    </div>
  );
}

/** قلم قابل ویرایش پیش‌فاکتور — seed از اقلام استعلام */
interface QuoteRow {
  productName: string;
  unit: string;
  quantity: number;
  unitPrice: string;
}

/** صدور/بازصدور پیش‌فاکتور — موبایل بات‌شیت / دسکتاپ مودال */
function QuoteSheet({ inquiry, onClose }: { inquiry: CatalogInquiry; onClose: () => void }) {
  const quote = useQuoteProforma();
  const { toast } = useToast();
  const [rows, setRows] = useState<QuoteRow[]>(() =>
    inquiry.items.map((it) => ({
      productName: it.productName,
      unit: it.unit,
      quantity: it.quantity,
      unitPrice: inquiry.proforma?.items.find((p) => p.productName === it.productName)?.unitPrice
        ? String(inquiry.proforma.items.find((p) => p.productName === it.productName)!.unitPrice)
        : '',
    })),
  );
  const [shippingCost, setShippingCost] = useState(
    inquiry.proforma && inquiry.proforma.shippingCost > 0 ? String(inquiry.proforma.shippingCost) : '',
  );
  const [validDays, setValidDays] = useState(String(inquiry.proforma?.validDays ?? 7));
  const [paymentTerms, setPaymentTerms] = useState(inquiry.proforma?.paymentTerms ?? '');
  const [note, setNote] = useState(inquiry.proforma?.note ?? '');
  const [error, setError] = useState('');

  const setRow = (i: number, patch: Partial<QuoteRow>) =>
    setRows((prev) => prev.map((r, j) => (i === j ? { ...r, ...patch } : r)));

  const total = rows.reduce((a, r) => a + (Number(r.unitPrice) || 0) * (Number(r.quantity) || 0), 0) + (Number(shippingCost) || 0);

  const submit = () => {
    setError('');
    if (rows.some((r) => !r.productName.trim() || !r.quantity)) {
      setError('نام و مقدار همهٔ اقلام لازم است.');
      return;
    }
    const days = Number(validDays) || 7;
    if (days < 1 || days > 90) {
      setError('اعتبار پیش‌فاکتور باید بین ۱ تا ۹۰ روز باشد.');
      return;
    }
    quote.mutate(
      {
        inquiryId: inquiry.id,
        items: rows.map((r) => ({
          productName: r.productName.trim(),
          unit: r.unit.trim() || 'عدد',
          quantity: Number(r.quantity) || 1,
          unitPrice: Math.max(0, Number(r.unitPrice) || 0),
        })),
        shippingCost: Math.max(0, Number(shippingCost) || 0),
        validDays: days,
        paymentTerms: paymentTerms.trim() || undefined,
        note: note.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast({ description: 'پیش‌فاکتور صادر و به خریدار پیامک/پیام شد.' });
          onClose();
        },
        onError: (e) =>
          setError(e instanceof ApiError ? e.message : 'صدور پیش‌فاکتور ناموفق بود؛ دوباره تلاش کنید.'),
      },
    );
  };

  const body = (
    <div className="space-y-4 px-1 py-1">
      <p className="text-[11px] leading-5 text-muted-foreground">
        مقدار و قیمت را طبق توافق تنظیم کنید؛ سند برای خریدار ارسال می‌شود و تا قبل از تأیید او
        قابل ویرایش است.
      </p>

      <div className="max-h-[38vh] space-y-2 overflow-y-auto pe-0.5">
        {rows.map((r, i) => (
          <div key={i} className="space-y-1.5 rounded-lg border bg-card p-2.5">
            <div className="flex items-center gap-2">
              <Input
                value={r.productName}
                onChange={(e) => setRow(i, { productName: e.target.value })}
                aria-label="نام کالا"
                className="h-9 min-w-0 flex-1 rounded-md text-[13px] font-bold"
              />
              <Input
                type="number"
                dir="ltr"
                value={String(r.quantity)}
                onChange={(e) => setRow(i, { quantity: Number(e.target.value) || 0 })}
                aria-label="مقدار"
                className="h-9 w-20 rounded-md text-center font-num text-[13px]"
              />
              <span className="shrink-0 text-[11px] text-muted-foreground">{r.unit}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-[11px] text-muted-foreground">قیمت واحد (تومان):</span>
              <Input
                type="number"
                dir="ltr"
                inputMode="numeric"
                value={r.unitPrice}
                onChange={(e) => setRow(i, { unitPrice: e.target.value })}
                placeholder="توافقی"
                aria-label="قیمت واحد"
                className="h-9 w-full rounded-md font-num text-[13px]"
              />
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label htmlFor="pf-shipping" className="text-[11px] font-bold text-muted-foreground">
            هزینه حمل (تومان — اختیاری)
          </label>
          <Input
            id="pf-shipping"
            type="number"
            dir="ltr"
            inputMode="numeric"
            value={shippingCost}
            onChange={(e) => setShippingCost(e.target.value)}
            placeholder="۰"
            className="h-10 rounded-md font-num"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="pf-valid" className="text-[11px] font-bold text-muted-foreground">
            اعتبار (روز)
          </label>
          <Input
            id="pf-valid"
            type="number"
            dir="ltr"
            inputMode="numeric"
            value={validDays}
            onChange={(e) => setValidDays(e.target.value)}
            className="h-10 rounded-md font-num"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label htmlFor="pf-terms" className="text-[11px] font-bold text-muted-foreground">
          شرایط پرداخت (اختیاری)
        </label>
        <Input
          id="pf-terms"
          value={paymentTerms}
          onChange={(e) => setPaymentTerms(e.target.value)}
          placeholder="مثلاً: نقد یا چک ۴۵ روزه"
          maxLength={200}
          className="h-10 rounded-md"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="pf-note" className="text-[11px] font-bold text-muted-foreground">
          یادداشت روی سند (اختیاری)
        </label>
        <textarea
          id="pf-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          maxLength={500}
          className="w-full resize-none rounded-md border border-input bg-card px-3 py-2 text-sm leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      {/* جمع زنده */}
      <div className="flex items-center justify-between rounded-md bg-secondary/50 px-3 py-2.5 text-xs">
        <span className="font-bold">مبلغ نهایی پیش‌فاکتور</span>
        <span className="font-num text-sm font-black text-primary">
          {toFa(total)} تومان
        </span>
      </div>

      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}

      <Button onClick={submit} disabled={quote.isPending} size="lg" className="h-12 w-full rounded-md font-bold">
        {quote.isPending ? <Loader2 size={18} className="animate-spin" /> : null}
        {quote.isPending ? 'در حال صدور…' : 'صدور و ارسال پیش‌فاکتور'}
      </Button>
    </div>
  );

  return (
    <>
      <div className="nav-desktop:hidden">
        <BottomSheet open onClose={onClose} title="صدور پیش‌فاکتور">
          {body}
        </BottomSheet>
      </div>
      <div
        className="fixed inset-0 z-[60] hidden items-center justify-center p-4 nav-desktop:flex"
        role="dialog"
        aria-modal="true"
        aria-label="صدور پیش‌فاکتور"
      >
        <div className="animate-sheet-fade absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-xl bg-card p-5 shadow-2xl">
          <div className="mb-4 flex items-center justify-between border-b border-border/70 pb-3">
            <h2 className="text-base font-bold">صدور پیش‌فاکتور</h2>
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
