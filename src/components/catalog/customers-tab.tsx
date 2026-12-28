'use client';

import { useState } from 'react';
import {
  BadgeCheck,
  Loader2,
  MessageSquareText,
  NotebookPen,
  Phone,
  Smartphone,
  UserPlus,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BottomSheet } from '@/components/shared/bottom-sheet';
import { ChatDialog } from '@/components/products/chat-dialog';
import { RelativeTime } from '@/components/shared/relative-time';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAddCustomer,
  useImportCustomers,
  useMyCustomers,
  useUnsetCustomer,
  useUpdateCustomer,
} from '@/lib/mock/hooks';
import { ApiError } from '@/lib/api/client';
import { useToast } from '@/hooks/use-toast';
import { toFa } from '@/lib/format';
import { imgSrc } from '@/lib/image-host';
import type { CatalogCustomer } from '@/lib/mock/api';

/**
 * ─── دفتر مشتریان (۲۸-۱۲ «کاتالوگ حرفه‌ای») — تب پنل «کاتالوگ من» ────────────
 * لیست تلفنی مشتریانِ خود فروشنده: افزودن دستی یا مستقیم از مخاطبین گوشی
 * (Contact Picker — اندروید کروم)؛ یادداشت هر مشتری و سوابق استعلامش.
 * عمداً CRM پیچیده نیست — ساده و کاربردی (خواستهٔ مالک).
 */

/** پشتیبانی Contact Picker (Android Chrome) */
function pickerSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof (navigator as { contacts?: { select?: unknown } }).contacts?.select === 'function'
  );
}

/** انتخاب مخاطبین گوشی توسط خود کاربر — null یعنی لغو/خطا */
async function pickPhoneContacts(): Promise<{ name?: string; phone: string }[] | null> {
  try {
    const contacts = (
      navigator as unknown as {
        contacts: { select: (p: string[], o: { multiple: boolean }) => Promise<{ name?: string[]; tel?: string[] }[]> };
      }
    ).contacts;
    const selected = await contacts.select(['name', 'tel'], { multiple: true });
    return selected
      .map((c) => ({ name: c.name?.[0]?.trim() || undefined, phone: (c.tel?.[0] ?? '').trim() }))
      .filter((c) => c.phone);
  } catch {
    return null;
  }
}

export function CustomersTab() {
  const { data, isLoading } = useMyCustomers();
  const importCustomers = useImportCustomers();
  const unsetCustomer = useUnsetCustomer();
  const { toast } = useToast();
  const [addOpen, setAddOpen] = useState(false);
  const [editRow, setEditRow] = useState<CatalogCustomer | null>(null);

  const canPick = pickerSupported();

  const pickAndImport = async () => {
    const picked = await pickPhoneContacts();
    if (!picked || picked.length === 0) {
      if (picked === null) toast({ description: 'انتخاب مخاطبین انجام نشد.' });
      return;
    }
    importCustomers.mutate(picked, {
      onSuccess: (r) =>
        toast({ description: `${toFa(r.imported)} مشتری جدید به دفتر اضافه شد.` }),
      onError: (e) =>
        toast({
          description: e instanceof ApiError ? e.message : 'افزودن ناموفق بود؛ دوباره تلاش کنید.',
          variant: 'destructive',
        }),
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-16 rounded-lg" />
        ))}
      </div>
    );
  }

  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      {/* سربرگ — ارزش دفتر + دکمه‌های افزودن */}
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1 text-xs leading-6 text-muted-foreground">
          مشتریان خودتان را این‌جا نگه دارید؛ سوابق استعلام هر مشتری کنارش دیده می‌شود و لینک
          کاتالوگ را می‌توانید مستقیم برایشان بفرستید. دفتر شما خصوصی است.
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {canPick && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 rounded-md"
              onClick={pickAndImport}
              disabled={importCustomers.isPending}
            >
              {importCustomers.isPending ? <Loader2 size={14} className="animate-spin" /> : <Smartphone size={15} />}
              از مخاطبین گوشی
            </Button>
          )}
          <Button size="sm" className="h-9 gap-1.5 rounded-md font-bold" onClick={() => setAddOpen(true)}>
            <UserPlus size={15} />
            افزودن مشتری
          </Button>
        </div>
      </div>

      {/* لیست */}
      {items.length === 0 ? (
        <div className="rounded-lg border bg-card p-10 text-center">
          <p className="text-sm font-bold">دفتر مشتریان شما خالی است</p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-muted-foreground">
            {canPick
              ? 'با «از مخاطبین گوشی» مشتریان را یک‌جا از گوشی‌تان اضافه کنید یا تک‌تک با «افزودن مشتری» ثبت کنید.'
              : 'در موبایل (کروم اندروید) می‌توانید مستقیم از مخاطبین گوشی اضافه کنید؛ این‌جا با «افزودن مشتری» دستی ثبت کنید.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {items.map((c) => {
            const title = c.name?.trim() || c.phone;
            const memberName = `${c.memberFirstName ?? ''} ${c.memberLastName ?? ''}`.trim();
            return (
              <li key={c.id} className="flex items-center gap-3 rounded-lg border bg-card p-3">
                <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 text-sm font-black text-primary">
                  {c.memberAvatarUrl ? (
                    <img src={imgSrc(c.memberAvatarUrl)} alt="" className="size-full object-cover" loading="lazy" />
                  ) : (
                    title.trim().charAt(0) || '؟'
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate text-[13px] font-extrabold">
                    {title}
                    {c.isMember && (
                      <BadgeCheck size={14} className="shrink-0 text-primary" aria-label="عضو آیمچ" />
                    )}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-[11px] text-muted-foreground">
                    <span dir="ltr" className="font-num">{c.phone}</span>
                    {c.inquiriesCount > 0 && (
                      <>
                        <span>
                          {toFa(c.inquiriesCount)} استعلام
                          {c.lastInquiryAt && (
                            <>
                              {' · آخرین: '}
                              <RelativeTime date={c.lastInquiryAt} />
                            </>
                          )}
                        </span>
                      </>
                    )}
                    {!c.isMember && <span>عضو آیمچ نیست</span>}
                  </p>
                  {c.note && (
                    <p className="mt-1 truncate text-[11px] leading-5 text-muted-foreground" title={c.note}>
                      {c.note}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <a
                    href={`tel:${c.phone}`}
                    aria-label={`تماس با ${title}`}
                    className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
                  >
                    <Phone size={16} />
                  </a>
                  {c.isMember && (
                    <ChatDialog
                      sellerUserName={c.memberUserName ?? ''}
                      sellerName={memberName || title}
                      sellerAvatarUrl={c.memberAvatarUrl}
                      buttonLabel="گفتگو"
                      buttonVariant="outline"
                      buttonSize="icon"
                      directSubtitle="گفتگوی مستقیم"
                      className="size-9"
                    />
                  )}
                  <button
                    type="button"
                    aria-label={`ویرایش یادداشت ${title}`}
                    title="ویرایش نام/یادداشت"
                    onClick={() => setEditRow(c)}
                    className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-primary"
                  >
                    <NotebookPen size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label={`حذف ${title} از دفتر مشتریان`}
                    title="حذف از دفتر (شماره از مخاطبین نمی‌پرد)"
                    onClick={() =>
                      unsetCustomer.mutate(c.id, {
                        onSuccess: () => toast({ description: 'از دفتر مشتریان حذف شد.' }),
                        onError: () => toast({ description: 'حذف موقتاً ممکن نشد.', variant: 'destructive' }),
                      })
                    }
                    disabled={unsetCustomer.isPending && unsetCustomer.variables === c.id}
                    className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                  >
                    <X size={16} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* فرم افزودن دستی */}
      {addOpen && <CustomerFormSheet onClose={() => setAddOpen(false)} />}
      {/* ویرایش نام/یادداشت */}
      {editRow && <CustomerFormSheet onClose={() => setEditRow(null)} row={editRow} />}
    </div>
  );
}

/** افزودن/ویرایش مشتری — یک فرم مشترک؛ row=ویرایش، بدون row=افزودن */
function CustomerFormSheet({ onClose, row }: { onClose: () => void; row?: CatalogCustomer }) {
  const add = useAddCustomer();
  const update = useUpdateCustomer();
  const { toast } = useToast();
  const editing = Boolean(row);
  const [name, setName] = useState(row?.name ?? '');
  const [phone, setPhone] = useState(row?.phone ?? '');
  const [note, setNote] = useState(row?.note ?? '');
  const [error, setError] = useState('');
  const busy = add.isPending || update.isPending;

  const submit = () => {
    setError('');
    if (!editing) {
      const normalized = phone.trim().replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
      if (!/^\d{4,24}$/.test(normalized)) {
        setError('شماره مشتری معتبر نیست.');
        return;
      }
      add.mutate(
        { name: name.trim() || undefined, phone: normalized, note: note.trim() || undefined },
        {
          onSuccess: () => {
            toast({ description: 'مشتری به دفتر اضافه شد.' });
            onClose();
          },
          onError: (e) => setError(e instanceof ApiError ? e.message : 'افزودن ناموفق بود؛ دوباره تلاش کنید.'),
        },
      );
    } else {
      update.mutate(
        { id: row!.id, name: name.trim() || undefined, note: note.trim() || undefined },
        {
          onSuccess: () => {
            toast({ description: 'مشخصات مشتری ذخیره شد.' });
            onClose();
          },
          onError: (e) => setError(e instanceof ApiError ? e.message : 'ذخیره ناموفق بود؛ دوباره تلاش کنید.'),
        },
      );
    }
  };

  const body = (
    <div className="space-y-4 px-1 py-1">
      <div className="space-y-1.5">
        <label htmlFor="cu-name" className="text-xs font-bold">
          نام مشتری
        </label>
        <Input
          id="cu-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="مثلاً: سوپرمارکت آرمان"
          maxLength={80}
          className="h-11 rounded-md"
        />
      </div>
      {!editing && (
        <div className="space-y-1.5">
          <label htmlFor="cu-phone" className="text-xs font-bold">
            شماره موبایل
          </label>
          <Input
            id="cu-phone"
            dir="ltr"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, ''))}
            placeholder="09123456789"
            maxLength={16}
            className="h-11 rounded-md text-center font-num tracking-wider"
          />
        </div>
      )}
      <div className="space-y-1.5">
        <label htmlFor="cu-note" className="text-xs font-bold">
          یادداشت (اختیاری)
        </label>
        <textarea
          id="cu-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          maxLength={500}
          placeholder="محل تحویل، شرایط پرداخت، سلیقه‌ها و…"
          className="w-full resize-none rounded-md border border-input bg-card px-3 py-2 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
      <Button onClick={submit} disabled={busy} size="lg" className="h-12 w-full rounded-md font-bold">
        {busy ? <Loader2 size={18} className="animate-spin" /> : <UserPlus size={17} />}
        {busy ? 'در حال ذخیره…' : editing ? 'ذخیره تغییرات' : 'افزودن به دفتر مشتریان'}
      </Button>
    </div>
  );

  return (
    <>
      <div className="nav-desktop:hidden">
        <BottomSheet open onClose={onClose} title={editing ? 'ویرایش مشتری' : 'افزودن مشتری'}>
          {body}
        </BottomSheet>
      </div>
      <div
        className="fixed inset-0 z-[60] hidden items-center justify-center p-4 nav-desktop:flex"
        role="dialog"
        aria-modal="true"
        aria-label={editing ? 'ویرایش مشتری' : 'افزودن مشتری'}
      >
        <div className="animate-sheet-fade absolute inset-0 bg-black/40" onClick={onClose} />
        <div className="relative w-full max-w-md rounded-xl bg-card p-5 shadow-2xl">
          <div className="mb-4 flex items-center justify-between border-b border-border/70 pb-3">
            <h2 className="text-base font-bold">{editing ? 'ویرایش مشتری' : 'افزودن مشتری'}</h2>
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
