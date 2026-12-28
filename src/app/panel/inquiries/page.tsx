'use client';

/**
 * ─── استعلام‌های من (۲۸-۱۲ «کاتالوگ حرفه‌ای») — پنل خریدار ──────────────────
 * سابقهٔ استعلام‌هایی که از کاتالوگ فروشندگان فرستاده‌ام: اقلام درخواستی،
 * پیش‌فاکتور فروشنده (سند کامل)، تأیید/درخواست اصلاح/لغو و ادامهٔ مذاکره در چت.
 */

import { useState } from 'react';
import {
  CheckCheck,
  ChevronDown,
  PencilRuler,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { BottomSheet } from '@/components/shared/bottom-sheet';
import { ChatDialog } from '@/components/products/chat-dialog';
import { RelativeTime } from '@/components/shared/relative-time';
import { ProformaDoc } from '@/components/catalog/proforma-doc';
import {
  useAcceptProforma,
  useBuyerInquiries,
  useCancelInquiry,
  useRequestProformaEdit,
} from '@/lib/mock/hooks';
import { ApiError } from '@/lib/api/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { toFa } from '@/lib/format';
import type { CatalogInquiry } from '@/lib/mock/api';

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  new: { label: 'در انتظار پاسخ فروشنده', cls: 'bg-primary/10 text-primary' },
  quoted: { label: 'پیش‌فاکتور آماده', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-400' },
  accepted: { label: 'تأیید شده', cls: 'bg-success-soft text-success-deep' },
  cancelled: { label: 'لغو شده', cls: 'bg-muted text-muted-foreground' },
};

export default function MyInquiriesPage() {
  const { data, isLoading } = useBuyerInquiries();

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-lg font-black">استعلام‌های من</h1>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          استعلام‌هایی که از کاتالوگ فروشندگان ارسال کرده‌اید و پیش‌فاکتورهای دریافتی.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      ) : (data?.items ?? []).length === 0 ? (
        <div className="rounded-lg border bg-card p-10 text-center">
          <p className="text-sm font-bold">هنوز استعلامی نفرستاده‌اید</p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-muted-foreground">
            در کاتالوگ هر فروشنده، کالاهای موردنظر را انتخاب و «ارسال استعلام» بزنید تا
            پیش‌فاکتور بگیرید.
          </p>
        </div>
      ) : (
        <InquiryList items={data!.items} />
      )}
    </div>
  );
}

function InquiryList({ items }: { items: CatalogInquiry[] }) {
  const [expanded, setExpanded] = useState<string | null>(items[0]?.id ?? null);
  const [editFor, setEditFor] = useState<CatalogInquiry | null>(null);

  return (
    <div className="space-y-3">
      {items.map((inq) => (
        <InquiryCard
          key={inq.id}
          inquiry={inq}
          open={expanded === inq.id}
          onToggle={() => setExpanded(expanded === inq.id ? null : inq.id)}
          onRequestEdit={() => setEditFor(inq)}
        />
      ))}
      {editFor && <EditRequestSheet inquiry={editFor} onClose={() => setEditFor(null)} />}
    </div>
  );
}

function InquiryCard({
  inquiry,
  open,
  onToggle,
  onRequestEdit,
}: {
  inquiry: CatalogInquiry;
  open: boolean;
  onToggle: () => void;
  onRequestEdit: () => void;
}) {
  const accept = useAcceptProforma();
  const cancel = useCancelInquiry();
  const { toast } = useToast();
  const badge = STATUS_BADGES[inquiry.status] ?? STATUS_BADGES.new;
  const sellerName = `${inquiry.seller.firstName} ${inquiry.seller.lastName}`.trim() || inquiry.seller.userName;
  const active = inquiry.status === 'new' || inquiry.status === 'quoted';

  const doAccept = () => {
    accept.mutate(inquiry.id, {
      onSuccess: () => toast({ description: 'پیش‌فاکتور تأیید شد.' }),
      onError: (e) =>
        toast({
          description: e instanceof ApiError ? e.message : 'انجام نشد؛ دوباره تلاش کنید.',
          variant: 'destructive',
        }),
    });
  };

  const doCancel = () => {
    cancel.mutate(inquiry.id, {
      onSuccess: () => toast({ description: 'استعلام لغو شد.' }),
      onError: (e) =>
        toast({
          description: e instanceof ApiError ? e.message : 'انجام نشد؛ دوباره تلاش کنید.',
          variant: 'destructive',
        }),
    });
  };

  return (
    <article className="overflow-hidden rounded-lg border bg-card">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-right">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate text-sm font-extrabold">
            {sellerName}
            <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold', badge.cls)}>
              {badge.label}
            </span>
          </p>
          <p className="mt-1 truncate text-[11px] text-muted-foreground">
            استعلام {toFa(inquiry.items.length)} کالا · <RelativeTime date={inquiry.createdAt} />
          </p>
        </div>
        <ChevronDown size={18} className={cn('shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="space-y-3 border-t px-4 py-3">
          {inquiry.note && (
            <p className="rounded-md bg-secondary/50 px-3 py-2 text-xs leading-6">
              <b>یادداشت شما: </b>
              {inquiry.note}
            </p>
          )}

          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b bg-secondary/40 text-muted-foreground">
                  <th className="px-3 py-2 font-bold">کالای درخواستی</th>
                  <th className="px-3 py-2 font-bold">مقدار</th>
                </tr>
              </thead>
              <tbody>
                {inquiry.items.map((it, i) => (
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

          {inquiry.proforma && <ProformaDoc inquiry={inquiry} />}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {active && inquiry.proforma && inquiry.proforma.status === 'sent' && (
              <Button size="sm" className="h-9 gap-1.5 rounded-md font-bold" onClick={doAccept} disabled={accept.isPending}>
                <CheckCheck size={15} />
                تأیید پیش‌فاکتور
              </Button>
            )}
            {active && inquiry.proforma && inquiry.proforma.status === 'sent' && (
              <Button size="sm" variant="outline" className="h-9 gap-1.5 rounded-md" onClick={onRequestEdit}>
                <PencilRuler size={15} />
                درخواست اصلاح
              </Button>
            )}
            <ChatDialog
              sellerUserName={inquiry.seller.userName}
              sellerId={inquiry.seller.id}
              sellerName={sellerName}
              sellerAvatarUrl={inquiry.seller.avatarUrl}
              threadId={inquiry.threadId ?? undefined}
              buttonLabel="گفتگو"
              buttonVariant="outline"
              buttonSize="sm"
              directSubtitle="گفتگوی دربارهٔ این استعلام"
              className="h-9"
            />
            {active && (
              <Button
                size="sm"
                variant="ghost"
                className="h-9 gap-1.5 text-muted-foreground hover:text-destructive"
                onClick={doCancel}
                disabled={cancel.isPending}
              >
                <XCircle size={15} />
                لغو استعلام
              </Button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

/** درخواست اصلاح — یادداشت خریدار به فروشنده */
function EditRequestSheet({ inquiry, onClose }: { inquiry: CatalogInquiry; onClose: () => void }) {
  const requestEdit = useRequestProformaEdit();
  const { toast } = useToast();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const submit = () => {
    setError('');
    if (note.trim().length < 3) {
      setError('بنویسید چه چیزی اصلاح شود.');
      return;
    }
    requestEdit.mutate(
      { inquiryId: inquiry.id, note: note.trim() },
      {
        onSuccess: () => {
          toast({ description: 'درخواست اصلاح برای فروشنده ارسال شد.' });
          onClose();
        },
        onError: (e) => setError(e instanceof ApiError ? e.message : 'ارسال ناموفق بود؛ دوباره تلاش کنید.'),
      },
    );
  };

  const body = (
    <div className="space-y-4 px-1 py-1">
      <div className="space-y-1.5">
        <label htmlFor="edit-note" className="text-xs font-bold">
          چه چیزی اصلاح شود؟
        </label>
        <textarea
          id="edit-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="مثلاً: مقدار سیب را ۲ تن کنید / حمل رایگان شود…"
          className="w-full resize-none rounded-md border border-input bg-card px-3 py-2 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
      <Button onClick={submit} disabled={requestEdit.isPending} size="lg" className="h-12 w-full rounded-md font-bold">
        {requestEdit.isPending ? 'در حال ارسال…' : 'ارسال درخواست اصلاح'}
      </Button>
    </div>
  );

  return (
    <>
      <div className="nav-desktop:hidden">
        <BottomSheet open onClose={onClose} title="درخواست اصلاح پیش‌فاکتور">
          {body}
        </BottomSheet>
      </div>
      <div
        className="fixed inset-0 z-[60] hidden items-center justify-center p-4 nav-desktop:flex"
        role="dialog"
        aria-modal="true"
        aria-label="درخواست اصلاح پیش‌فاکتور"
      >
        <div className="animate-sheet-fade absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative w-full max-w-md rounded-xl bg-card p-5 shadow-2xl">
          <div className="mb-4 flex items-center justify-between border-b border-border/70 pb-3">
            <h2 className="text-base font-bold">درخواست اصلاح پیش‌فاکتور</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن"
              className="flex size-8 items-center justify-center rounded-lg text-foreground hover:bg-accent"
            >
              ✕
            </button>
          </div>
          {body}
        </div>
      </div>
    </>
  );
}
