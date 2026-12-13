'use client';

/**
 * جریان تماس — اجزای مشترکِ «کاربران منتظر دعوت» و کارتابل (بازطراحی ۱-۱۲ عصر):
 *  · WaitingCard — کارت کاربر: نام/شهر-استان/امتیاز + تماس مستقیم + ثبت نتیجه +
 *    کاتالوگ (لینک مستقیم به /c/{id} در تب جدید — خواستهٔ مالک) + ارسال لینک
 *  · RecordCallDialog — نتیجهٔ تماس: جواب نداد | جواب داد (زمان بعدی) | موافقت
 *    (همان‌جا مدال «ارسال لینک دعوت» باز می‌شود) + ثبت پیامرسان‌های کاربر
 *    («لینک را کجا بفرستم؟ روی چه پیامرسانی دارید؟»)
 *  · PanelLinkDialog — مینیمال (خواستهٔ مالک ۱-۱۲ عصر): یک لینک اصلی = سایت با
 *    کد رفرال + متن آماده (لینک آخر متن) + دکمه‌های ارسال؛ پایین‌تر «لینک‌های
 *    دیگر» (پنل/کاتالوگ با کد دعوت) فقط برای کپی، بدون هیچ توضیحی. بدون رمز
 *    موقت — فروشنده با «ورود» و شمارهٔ خودش وارد می‌شود و تاییدش پشت صحنه است.
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  ClipboardEdit,
  Copy,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Zap,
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
          <Send size={13} /> ارسال لینک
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
  { v: 'AGREED', label: 'موافقت کرد', hint: 'لینک دعوت آماده می‌شود تا برایش بفرستی' },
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
        // موافقت — مدال «ارسال لینک دعوت» از سمت والد باز می‌شود (متن آماده).
        // باطل‌سازی/رفرش عمداً به «بستنِ مدال لینک دعوت» موکول می‌شود: رفرشِ فوری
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

/* ═══════════════ ارسال لینک دعوت — مینیمال (۱-۱۲ عصر) ═══════════════ */

export interface PanelLinkTarget {
  userId?: string;
  leadId?: string | null;
  name: string;
  phone: string;
}

/** ردیف کپیِ «لینک‌های دیگر» — فقط لیبل + لینک + دکمهٔ کپی؛ بی‌توضیح */
function OtherLinkRow({ label, url }: { label: string; url: string }) {
  const { toast } = useToast();
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-14 shrink-0 text-[11px] font-bold text-muted-foreground">{label}</span>
      <span className="min-w-0 flex-1 truncate rounded-md border bg-background px-2 py-1.5 font-mono text-[10px]" dir="ltr" title={url}>
        {url}
      </span>
      <button
        className="grid size-7 shrink-0 place-items-center rounded-md border text-muted-foreground transition-colors hover:bg-secondary/70"
        aria-label={`کپی ${label}`}
        title={`کپی ${label}`}
        onClick={() => {
          void navigator.clipboard.writeText(url).then(() => toast({ title: `${label} کپی شد` }));
        }}
      >
        <Copy size={12} />
      </button>
    </div>
  );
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
  /** تیک «لینک ورود به پنل را برای کاربر ارسال کردم» (خواستهٔ مالک ۱-۱۲-۴) —
   *  کارشناس بعد از ارسالِ واقعی تیک می‌زند؛ مهر linkSentAt ثبت و تب «وارد نشده»
   *  از همان ساخته می‌شود. بدون تیک، بستن مدال چیزی ثبت نمی‌کند. */
  const [sentTick, setSentTick] = useState(false);

  const link = useQuery({
    queryKey: ['marketing', 'panel-link', target?.userId ?? target?.leadId ?? 'x'],
    queryFn: () => marketingApi.panelLink({ userId: target?.userId, leadId: target?.leadId ?? undefined }),
    enabled: open && !!target && Boolean(target.userId || target.leadId),
    staleTime: 0,
    gcTime: 0,
  });

  useEffect(() => {
    if (open) setSentTick(false);
  }, [open]);

  const confirmSent = useMutation({
    mutationFn: (leadId: string) => marketingApi.linkSent(leadId),
    onSuccess: (d) => {
      void qc.invalidateQueries({ queryKey: ['crm'] });
      void qc.invalidateQueries({ queryKey: ['marketing'] });
      toast({
        title: 'تیک «لینک ارسال شد» ثبت شد',
        description: `مهر ارسال: ${new Date(d.linkSentAt).toLocaleDateString('fa-IR')} — کاربر در تب «وارد نشده» می‌ماند تا وارد شود`,
      });
      onDone?.();
      onOpenChange(false);
    },
    onError: (e: Error) => toast({ title: 'ثبت تیک ارسال لینک ناموفق بود', description: e.message, variant: 'destructive' }),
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
            <Send size={16} className="text-sky-600" /> ارسال لینک دعوت — {target.name || target.phone}
          </DialogTitle>
        </DialogHeader>
        {link.isLoading ? (
          <div className="grid place-items-center py-8">
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
              <p className="text-xs">در حال ساخت لینک ورود مستقیم…</p>
            </div>
          </div>
        ) : link.error || !link.data ? (
          <div className="space-y-2">
            <p className="rounded-lg border bg-rose-50 p-3 text-center text-xs text-rose-700">ساخت لینک دعوت ناموفق بود — دوباره تلاش کنید.</p>
            <div className="flex justify-center gap-1.5">
              <Button size="sm" variant="outline" className="h-8" onClick={() => void link.refetch()}>تلاش دوباره</Button>
              <Button size="sm" variant="ghost" className="h-8" onClick={() => close(false)}>بستن</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* متن آماده — سلام + معرفی + منفعت؛ لینک (توکن‌دارِ ورود مستقیم) آخر متن */}
            <div>
              <p className="mb-1 text-[11px] font-bold text-muted-foreground">متن آمادهٔ پیامک/پیامرسان</p>
              <p className="mb-1.5 flex items-center gap-1 text-[10px] leading-4 text-muted-foreground">
                <Zap size={11} className="shrink-0 text-emerald-600" />
                با کلیک فروشنده روی لینک، او بدون شماره و رمز مستقیم وارد پنل می‌شود و محصولاتش را حاضر می‌بیند.
              </p>
              <div className="rounded-lg border bg-secondary/40 p-2.5">
                <textarea
                  readOnly
                  value={link.data.smsText}
                  className="h-36 w-full resize-none bg-transparent text-[11px] leading-5 outline-none"
                  dir="rtl"
                  aria-label="متن دعوت"
                />
              </div>
              <ShareButtons className="mt-1.5" text={link.data.smsText} link={link.data.link} phone={target.phone} />
            </div>

            {/* لینک‌های دیگر — فقط برای کپی، بدون توضیح (خواستهٔ مالک) */}
            <div className="space-y-1.5 rounded-lg border border-dashed p-2.5">
              <p className="text-[11px] font-bold text-muted-foreground">لینک‌های دیگر</p>
              <OtherLinkRow label="پنل" url={link.data.panelLink} />
              {link.data.catalogLink && <OtherLinkRow label="کاتالوگ" url={link.data.catalogLink} />}
            </div>

            {/* تیک «لینک را ارسال کردم» (خواستهٔ مالک ۱-۱۲-۴) — ثبت مهر linkSentAt */}
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5">
              <input
                type="checkbox"
                checked={sentTick}
                onChange={(e) => setSentTick(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-emerald-600"
                disabled={confirmSent.isPending}
              />
              <span className="text-xs font-bold leading-5 text-emerald-800">
                لینک ورود به پنل را برای این کاربر ارسال کردم
                <span className="block text-[10px] font-normal text-emerald-700/80">
                  تیک را فقط بعد از ارسالِ واقعی بزنید — ثبت می‌شود و کاربر تا وارد شدن، در تب «وارد نشده» می‌ماند.
                </span>
              </span>
            </label>
          </div>
        )}
        <DialogFooter dir="rtl">
          <Button variant="outline" onClick={() => close(false)}>بستن</Button>
          {link.data && (
            <Button
              className="gap-1 bg-emerald-600 hover:bg-emerald-700"
              disabled={!sentTick || confirmSent.isPending}
              title={sentTick ? undefined : 'اول تیک «لینک را ارسال کردم» را بزنید'}
              onClick={() => confirmSent.mutate(link.data!.leadId)}
            >
              {confirmSent.isPending ? <Loader2 size={14} className="animate-spin" /> : <MessageCircle size={14} />} ارسال کردم — ثبت تیک
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
