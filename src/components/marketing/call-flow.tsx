'use client';

/**
 * جریان تماس — اجزای مشترکِ «کاربران منتظر دعوت» و کارتابل (بازطراحی ۱-۱۲ شب):
 *  · WaitingCard — کارت کاربر: نام/شهر-استان/امتیاز + تماس مستقیم + ثبت نتیجه +
 *    کاتالوگ (لینک مستقیم به /c/{id} در تب جدید — خواستهٔ مالک) + ارسال لینک پنل
 *  · RecordCallDialog — نتیجهٔ تماس: جواب نداد | جواب داد (زمان بعدی) | موافقت
 *    (همان‌جا مدال «ارسال لینک پنل» باز می‌شود) + ثبت پیامرسان‌های کاربر
 *    («لینک را کجا بفرستم؟ روی چه پیامرسانی دارید؟»)
 *  · PanelLinkDialog — رمز موقت ۴ رقمی تولید می‌شود + متن آمادهٔ پیامک/پیامرسان
 *    با لینک invite-login + لینک کاتالوگ فروشنده با کد دعوت — کپی/پیامک/واتس‌اپ/
 *    تلگرام/بله/ایتا/روبیکا (خواستهٔ مالک ۱-۱۲ شب)
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  ClipboardEdit,
  Copy,
  KeyRound,
  Loader2,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Send,
  Store,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { marketingApi, scoreColor, type WaitingRow } from '@/lib/marketing/client';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';
import { MESSENGER_OPTIONS, ShareButtons } from '@/components/marketing/share-links';

/* ═══════════════ کارت کاربر منتظر دعوت ═══════════════ */

export function WaitingCard({
  row,
  compact = false,
  onRecorded,
}: {
  row: WaitingRow;
  compact?: boolean;
  /** بعد از ثبت نتیجه — برای باطل‌کردن کش صفحهٔ والد */
  onRecorded?: () => void;
}) {
  const [recordOpen, setRecordOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTarget, setPanelTarget] = useState<PanelLinkTarget | null>(null);
  const noAnswer = row.stage === 'NO_ANSWER';

  const openPanel = (leadId?: string | null) => {
    setPanelTarget({ userId: row.id, leadId: leadId ?? row.leadId, name: row.name, phone: row.phone });
    setPanelOpen(true);
  };

  return (
    <div
      className={cn(
        'rounded-xl border p-3',
        noAnswer ? 'border-orange-200 bg-orange-50/40' : 'bg-background',
        compact && 'p-2.5',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className={cn('grid shrink-0 place-items-center rounded-full text-[10px] font-bold', compact ? 'h-7 w-7' : 'h-8 w-8', noAnswer ? 'bg-orange-100 text-orange-700' : 'bg-secondary text-muted-foreground')}>
            {(row.name || row.phone).slice(0, 2)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold leading-5">{row.name || 'بی‌نام'}</p>
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <MapPin size={10} className="shrink-0" />
              <span className="truncate">{row.provinceName ?? '—'} / {row.cityName ?? '—'}</span>
              <span className="hidden sm:inline">· {toFa(row.adsCount)} آگهی</span>
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={cn('text-sm font-extrabold', scoreColor(row.score))} title="امتیاز اهمیت">★ {toFa(row.score)}</span>
          {row.isPremium && <Badge variant="outline" className="h-4 border-amber-200 bg-amber-50 px-1 text-[9px] text-amber-700">پرمیوم</Badge>}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {noAnswer ? (
          <Badge variant="outline" className="border-orange-200 bg-orange-100 text-orange-700">جواب نداد — تماس دوباره</Badge>
        ) : (
          <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">منتظر دعوت</Badge>
        )}
        {row.leadId && (
          <Link href={`/marketing/leads/${row.leadId}`} className="flex items-center gap-1 text-[11px] font-bold text-primary hover:underline">
            پرونده
          </Link>
        )}
      </div>

      {/* اقدام‌ها — موبایل: ۲×۲ همه پهن؛ دسکتاپ: یک ردیف */}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:flex">
        <a
          href={`tel:${row.phone}`}
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
        >
          <Phone size={14} /> تماس
        </a>
        <Button
          size="sm"
          variant={noAnswer ? 'default' : 'outline'}
          className={cn('h-9 gap-1.5 text-xs', noAnswer && 'bg-orange-500 hover:bg-orange-600')}
          onClick={() => setRecordOpen(true)}
        >
          <ClipboardEdit size={13} /> ثبت نتیجه
        </Button>
        {row.catalogPublicId ? (
          <Link
            href={`/c/${row.catalogPublicId}`}
            target="_blank"
            rel="noopener"
            className="flex h-9 items-center justify-center gap-1.5 rounded-lg border bg-background px-3 text-xs font-bold text-primary transition-colors hover:bg-secondary/60"
            title="کاتالوگ عمومی این فروشنده در تب جدید"
          >
            <BookOpen size={13} /> کاتالوگ
          </Link>
        ) : (
          <Button size="sm" variant="outline" className="h-9 gap-1.5 text-xs text-muted-foreground" disabled title="کاتالوگ عمومی ندارد">
            <BookOpen size={13} /> کاتالوگ
          </Button>
        )}
        <Button size="sm" variant="outline" className="h-9 gap-1.5 bg-sky-600 text-xs text-white hover:bg-sky-700" onClick={() => openPanel()}>
          <Send size={13} /> لینک پنل
        </Button>
      </div>

      <RecordCallDialog
        open={recordOpen}
        onOpenChange={setRecordOpen}
        target={{ userId: row.id, leadId: row.leadId, name: row.name, phone: row.phone, stage: row.stage }}
        onDone={onRecorded}
        onAgreed={(leadId) => openPanel(leadId)}
      />
      <PanelLinkDialog
        open={panelOpen}
        onOpenChange={setPanelOpen}
        target={panelTarget}
        onDone={onRecorded}
      />
    </div>
  );
}

/* ═══════════════ ثبت نتیجهٔ تماس ═══════════════ */

export interface RecordCallTarget {
  leadId?: string | null;
  userId?: string;
  name: string;
  phone: string;
  stage?: string;
}

const OUTCOME_CARDS = [
  { v: 'NO_ANSWER', label: 'جواب نداد', hint: 'در لیست «کاربران منتظر دعوت» می‌ماند — بعداً دوباره تماس' },
  { v: 'ANSWERED', label: 'جواب داد', hint: 'زمان تماس بعدی را مشخص کن؛ در کارتابل ظاهر می‌شود' },
  { v: 'AGREED', label: 'موافقت کرد', hint: 'لینک پنل + رمز موقت آماده می‌شود تا برایش بفرستی' },
] as const;

export function RecordCallDialog({
  open,
  onOpenChange,
  target,
  onDone,
  onAgreed,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  target: RecordCallTarget | null;
  /** باطل‌کردن کش‌های والد (کارتابل/منتظرها/گزارش‌ها) */
  onDone?: () => void;
  /** بعد از «موافقت کرد» — والد مدال ارسال لینک پنل را باز می‌کند */
  onAgreed?: (leadId: string) => void;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [outcome, setOutcome] = useState<'NO_ANSWER' | 'ANSWERED' | 'AGREED'>('ANSWERED');
  const [nextCall, setNextCall] = useState<number>(1);
  const [days, setDays] = useState<number>(3);
  const [text, setText] = useState('');
  /** پیامرسان‌های کاربر — «لینک را کجا بفرستم؟» (خواستهٔ مالک ۱-۱۲ شب) */
  const [messengers, setMessengers] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      setOutcome('ANSWERED');
      setNextCall(1);
      setDays(3);
      setText('');
      setMessengers([]);
    }
  }, [open]);

  const toggleMessenger = (m: string) => {
    setMessengers((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const record = useMutation({
    mutationFn: () =>
      marketingApi.recordCall({
        ...(target?.leadId ? { leadId: target.leadId } : {}),
        ...(target?.userId && !target.leadId ? { userId: target.userId } : {}),
        outcome,
        text: text.trim() || undefined,
        days: outcome === 'NO_ANSWER' ? undefined : nextCall === -1 ? Math.min(60, Math.max(1, days)) : nextCall,
        messengers: messengers.length ? messengers : undefined,
      }),
    onSuccess: (d) => {
      if (outcome === 'AGREED') {
        // موافقت — مدال «ارسال لینک پنل» از سمت والد باز می‌شود (رمز موقت + متن آماده).
        // باطل‌سازی/رفرش عمداً به «بستنِ مدال لینک پنل» موکول می‌شود: رفرشِ فوری
        // کارت را از لیست برمی‌دارد و مدالِ داخل همان کارت هم‌زمان unmount می‌شد.
        onOpenChange(false);
        onAgreed?.(d.leadId);
        return;
      }
      void qc.invalidateQueries({ queryKey: ['crm'] });
      void qc.invalidateQueries({ queryKey: ['marketing'] });
      onDone?.();
      onOpenChange(false);
      if (outcome === 'NO_ANSWER') toast({ title: 'جواب نداد ثبت شد', description: 'سرنخ در «کاربران منتظر دعوت» می‌ماند تا دوباره تماس بگیرید.' });
      else toast({
        title: 'نتیجهٔ تماس ثبت شد',
        description: d.followUpDue ? `تماس بعدی: ${new Date(d.followUpDue).toLocaleDateString('fa-IR', { weekday: 'long', day: 'numeric', month: 'numeric' })} — در کارتابل می‌آید.` : undefined,
      });
    },
    onError: (e: Error) => toast({ title: 'خطا در ثبت نتیجه', description: e.message, variant: 'destructive' }),
  });

  if (!target) return null;

  const needsNextCall = outcome !== 'NO_ANSWER';
  const customDays = nextCall === -1;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!record.isPending) onOpenChange(v); }}>
      <DialogContent dir="rtl" className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Phone size={16} className="text-emerald-600" /> ثبت نتیجهٔ تماس — {target.name || target.phone}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid gap-1.5">
            {OUTCOME_CARDS.map((o) => (
              <button
                key={o.v}
                className={cn(
                  'rounded-lg border px-3 py-2 text-right transition-colors',
                  outcome === o.v
                    ? o.v === 'NO_ANSWER'
                      ? 'border-orange-300 bg-orange-50'
                      : o.v === 'AGREED'
                        ? 'border-emerald-400 bg-emerald-50'
                        : 'border-sky-300 bg-sky-50'
                    : 'hover:bg-secondary/60',
                )}
                onClick={() => setOutcome(o.v)}
              >
                <span className={cn('text-xs font-bold', outcome === o.v && o.v === 'NO_ANSWER' && 'text-orange-700', outcome === o.v && o.v === 'AGREED' && 'text-emerald-700')}>
                  {o.label}
                </span>
                <p className="mt-0.5 text-[10px] text-muted-foreground">{o.hint}</p>
              </button>
            ))}
          </div>

          {needsNextCall && (
            <div>
              <Label className="text-xs">زمان تماس بعدی</Label>
              <div className="mt-1.5 flex items-center gap-1.5">
                {([0, 1, 2, -1] as const).map((v) => (
                  <button
                    key={v}
                    className={cn(
                      'h-8 flex-1 rounded-md border text-xs font-bold transition-colors',
                      nextCall === v ? 'border-emerald-400 bg-emerald-50 text-emerald-700' : 'text-muted-foreground hover:bg-secondary/60',
                    )}
                    onClick={() => setNextCall(v)}
                  >
                    {v === 0 ? 'امروز' : v === 1 ? 'فردا' : v === 2 ? 'پس‌فردا' : 'چند روز دیگر'}
                  </button>
                ))}
                {customDays && (
                  <Input
                    type="number"
                    min={1}
                    max={60}
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value) || 1)}
                    className="h-8 w-16 text-center text-xs"
                    dir="ltr"
                    aria-label="تعداد روز"
                  />
                )}
                {customDays && <span className="text-[10px] text-muted-foreground">روز بعد</span>}
              </div>
            </div>
          )}

          {/* پیامرسان‌های کاربر — ثبت برای ارسال بعدی (۱-۱۲ شب) */}
          <div>
            <Label className="text-xs">لینک را کجا برایش بفرستید؟ — پیامرسان‌های کاربر</Label>
            <p className="mt-0.5 text-[10px] leading-4 text-muted-foreground">
              بپرسید «روی بله یا پیام‌رسان دیگری هستید؟» — چند مورد را می‌توانید انتخاب کنید؛ بعداً ارسال غیر از پیامک هم ممکن می‌شود.
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {MESSENGER_OPTIONS.map((m) => {
                const on = messengers.includes(m.v);
                return (
                  <button
                    key={m.v}
                    type="button"
                    aria-pressed={on}
                    className={cn(
                      'flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors',
                      on ? 'border-emerald-400 bg-emerald-50 text-emerald-700' : 'text-muted-foreground hover:bg-secondary/60',
                    )}
                    onClick={() => toggleMessenger(m.v)}
                  >
                    <m.icon size={13} /> {m.v}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <Label className="text-xs">یاداشت گفتگو — چه اتفاقی افتاد؟</Label>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="مثلاً: آیمچ را معرفی کردم و لینک دعوت را ارسال کردم. تشکر کرد و گفت وارد میشم."
              className="mt-1.5 min-h-20 text-xs"
            />
          </div>
        </div>
        <DialogFooter dir="rtl">
          <Button variant="outline" onClick={() => onOpenChange(false)}>انصراف</Button>
          <Button
            className="gap-1 bg-emerald-600 hover:bg-emerald-700"
            disabled={record.isPending || (needsNextCall && customDays && (!days || days < 1))}
            onClick={() => record.mutate()}
          >
            {record.isPending && <Loader2 size={14} className="animate-spin" />} ثبت نتیجه
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ═══════════════ ارسال لینک پنل — رمز موقت + متن آماده (۱-۱۲ شب) ═══════════════ */

export interface PanelLinkTarget {
  userId?: string;
  leadId?: string | null;
  name: string;
  phone: string;
}

export function PanelLinkDialog({
  open,
  onOpenChange,
  target,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  target: PanelLinkTarget | null;
  /** باطل‌کردن کش‌های والد */
  onDone?: () => void;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();
  /** هر باز شدن = رمز موقت تازه — nonce در کلید کوئری تا کش قدیمی نیاید */
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (open) setNonce((n) => n + 1);
  }, [open]);

  const link = useQuery({
    queryKey: ['marketing', 'panel-link', target?.userId ?? target?.leadId ?? 'x', nonce],
    queryFn: () => marketingApi.panelLink({ userId: target?.userId, leadId: target?.leadId ?? undefined }),
    enabled: open && !!target && Boolean(target.userId || target.leadId),
    staleTime: 0,
    gcTime: 0,
  });

  const close = (v: boolean) => {
    if (!v) {
      void qc.invalidateQueries({ queryKey: ['crm'] });
      void qc.invalidateQueries({ queryKey: ['marketing'] });
      onDone?.();
    }
    onOpenChange(v);
  };

  if (!target) return null;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent dir="rtl" className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Send size={16} className="text-sky-600" /> ارسال لینک پنل — {target.name || target.phone}
          </DialogTitle>
        </DialogHeader>
        {link.isLoading ? (
          <div className="grid place-items-center py-10">
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
              <p className="text-xs">در حال ساخت رمز موقت و متن آماده…</p>
            </div>
          </div>
        ) : link.error || !link.data ? (
          <div className="space-y-2">
            <p className="rounded-lg border bg-rose-50 p-3 text-center text-xs text-rose-700">ساخت لینک پنل ناموفق بود — دوباره تلاش کنید.</p>
            <div className="flex justify-center gap-1.5">
              <Button size="sm" variant="outline" className="h-8" onClick={() => void link.refetch()}>تلاش دوباره</Button>
              <Button size="sm" variant="ghost" className="h-8" onClick={() => close(false)}>بستن</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* رمز موقت — جایگزین رمز قبلی؛ فروشنده با شمارهٔ خودش و همین رمز وارد می‌شود */}
            <p className="flex items-center justify-center gap-2 rounded-lg border border-sky-200 bg-sky-50/60 px-3 py-2 text-xs font-bold text-sky-800">
              <KeyRound size={14} /> رمز موقت جدید: <span className="font-num text-sm" dir="ltr">{toFa(link.data.tempPassword)}</span>
              <button
                className="flex items-center gap-1 rounded-md border border-sky-300 bg-background px-2 py-1 text-[10px] font-bold text-sky-700 hover:bg-white"
                onClick={() => {
                  void navigator.clipboard.writeText(link.data!.tempPassword);
                  toast({ title: 'رمز موقت کپی شد' });
                }}
              >
                <Copy size={11} /> کپی
              </button>
            </p>

            {/* متن آماده — لینک بالا + سلام و معرفی و راهنما (متن زیر لینک، مثل پیامک) */}
            <div>
              <p className="mb-1 text-[11px] font-bold text-muted-foreground">متن آمادهٔ پیامک/پیامرسان — فروشنده با شمارهٔ خودش و رمز موقت وارد می‌شود</p>
              <div className="rounded-lg border bg-secondary/40 p-2.5">
                <textarea
                  readOnly
                  value={link.data.smsText}
                  className="h-40 w-full resize-none bg-transparent text-[11px] leading-5 outline-none"
                  dir="rtl"
                  aria-label="متن دعوت"
                />
              </div>
              <ShareButtons className="mt-1.5" text={link.data.smsText} link={link.data.link} phone={target.phone} />
            </div>

            {/* لینک کاتالوگ فروشنده با کد دعوت — برای پیامک کاتالوگ (خواستهٔ مالک) */}
            {link.data.catalogLink && link.data.catalogSmsText && (
              <div className="rounded-lg border border-dashed p-2.5">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
                  <Store size={13} className="text-primary" /> لینک کاتالوگ این فروشنده (با کد دعوت شما) — برای پیامک کاتالوگ
                </p>
                <div className="mt-1.5 rounded-md border bg-background px-2 py-1.5 font-mono text-[10px]" dir="ltr">
                  {link.data.catalogLink}
                </div>
                <div className="mt-1.5 rounded-md border bg-secondary/40 p-2">
                  <textarea
                    readOnly
                    value={link.data.catalogSmsText}
                    className="h-28 w-full resize-none bg-transparent text-[11px] leading-5 outline-none"
                    dir="rtl"
                    aria-label="متن پیامک کاتالوگ"
                  />
                </div>
                <ShareButtons className="mt-1.5" compact text={link.data.catalogSmsText} link={link.data.catalogLink} phone={target.phone} />
                <p className="mt-1 flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Package size={10} /> کلیک فروشنده روی این لینک هم کد دعوت شما را در کوکی مرورگرش ثبت می‌کند.
                </p>
              </div>
            )}
          </div>
        )}
        <DialogFooter dir="rtl">
          <Button variant="outline" onClick={() => close(false)}>بستن</Button>
          {link.data && (
            <Button className="gap-1 bg-emerald-600 hover:bg-emerald-700" onClick={() => close(false)}>
              <MessageCircle size={14} /> ارسال کردم — تمام
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
