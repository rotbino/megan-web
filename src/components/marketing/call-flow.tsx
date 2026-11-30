'use client';

/**
 * جریان تماس — اجزای مشترکِ «کاربران منتظر دعوت» و کارتابل:
 *  · WaitingCard — کارت کاربر: نام/شهر-استان/امتیاز + تماس مستقیم + کاتالوگ + ثبت نتیجه
 *    (موبایل: دکمهٔ تماس به‌جای نمایش شماره — خواستهٔ مالک ۳۰-۱۱)
 *  · RecordCallDialog — نتیجهٔ تماس: جواب نداد (می‌ماند در منتظرها) | جواب داد
 *    (زمان تماس بعدی: امروز/فردا/پس‌فردا/چند روز دیگر) | موافقت (لینک دعوت)
 *  · CatalogDialog — کاتالوگ فروشنده برای تسلط کارشناس فروش پیش از تماس
 */

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Check,
  ClipboardEdit,
  Copy,
  FileText,
  Loader2,
  MapPin,
  Package,
  Phone,
  Send,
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
  const [catalogOpen, setCatalogOpen] = useState(false);
  const noAnswer = row.stage === 'NO_ANSWER';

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
            <FileText size={11} /> پرونده
          </Link>
        )}
      </div>

      {/* تماس — موبایل: دکمهٔ مستقیم؛ دسکتاپ: شماره + دکمه */}
      <div className="mt-2.5 flex items-center gap-1.5">
        <a
          href={`tel:${row.phone}`}
          className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white transition-colors hover:bg-emerald-700 sm:w-auto"
        >
          <Phone size={14} /> تماس
        </a>
        <span className="hidden select-none text-xs font-normal text-muted-foreground sm:block" dir="ltr">{row.phone}</span>
        <Button
          size="sm"
          variant={noAnswer ? 'default' : 'outline'}
          className={cn('h-9 gap-1.5 px-3 text-xs', noAnswer && 'bg-orange-500 hover:bg-orange-600')}
          onClick={() => setRecordOpen(true)}
        >
          <ClipboardEdit size={13} /> ثبت نتیجه
        </Button>
        <Button size="sm" variant="outline" className="h-9 gap-1.5 px-3 text-xs" onClick={() => setCatalogOpen(true)}>
          <BookOpen size={13} /> کاتالوگ
        </Button>
      </div>

      <RecordCallDialog
        open={recordOpen}
        onOpenChange={setRecordOpen}
        target={{ userId: row.id, leadId: row.leadId, name: row.name, phone: row.phone, stage: row.stage }}
        onDone={onRecorded}
      />
      <CatalogDialog open={catalogOpen} onOpenChange={setCatalogOpen} userId={row.id} name={row.name} />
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
  { v: 'AGREED', label: 'موافقت کرد', hint: 'لینک دعوت آماده می‌شود تا برایش پیامک کنی' },
] as const;

export function RecordCallDialog({
  open,
  onOpenChange,
  target,
  onDone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  target: RecordCallTarget | null;
  /** باطل‌کردن کش‌های والد (کارتابل/منتظرها/گزارش‌ها) */
  onDone?: () => void;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [outcome, setOutcome] = useState<'NO_ANSWER' | 'ANSWERED' | 'AGREED'>('ANSWERED');
  const [nextCall, setNextCall] = useState<number>(1);
  const [days, setDays] = useState<number>(3);
  const [text, setText] = useState('');
  /** بعد از موافقت — لینک آماده برای کپی */
  const [linkReady, setLinkReady] = useState<{ referralLink?: string; smsText?: string } | null>(null);

  useEffect(() => {
    if (open) {
      setOutcome('ANSWERED');
      setNextCall(1);
      setDays(3);
      setText('');
      setLinkReady(null);
    }
  }, [open]);

  const record = useMutation({
    mutationFn: () =>
      marketingApi.recordCall({
        ...(target?.leadId ? { leadId: target.leadId } : {}),
        ...(target?.userId && !target.leadId ? { userId: target.userId } : {}),
        outcome,
        text: text.trim() || undefined,
        days: outcome === 'NO_ANSWER' ? undefined : nextCall === -1 ? Math.min(60, Math.max(1, days)) : nextCall,
      }),
    onSuccess: (d) => {
      void qc.invalidateQueries({ queryKey: ['crm'] });
      onDone?.();
      if (d.referralLink) {
        setLinkReady({ referralLink: d.referralLink, smsText: d.smsText });
        return;
      }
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
        {linkReady ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base">
                <Send size={16} className="text-emerald-600" /> لینک دعوت آماده است
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-2.5">
              <p className="text-xs leading-5 text-muted-foreground">
                این متن را برای {target.name || target.phone} پیامک/واتس‌اپ کنید — همان لحظه ثبت شد و پیگیری ورودش در کارتابل
                {needsNextCall ? ` (${nextCall === -1 ? `${toFa(days)} روز دیگر` : nextCall === 0 ? 'امروز' : nextCall === 1 ? 'فردا' : 'پس‌فردا'})` : ''} می‌آید.
              </p>
              <div className="rounded-lg border bg-secondary/40 p-2.5">
                <textarea
                  readOnly
                  value={linkReady.smsText ?? linkReady.referralLink ?? ''}
                  className="h-36 w-full resize-none bg-transparent text-[11px] leading-5 outline-none"
                  dir="rtl"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  className="h-8 flex-1 gap-1.5 bg-emerald-600 text-xs hover:bg-emerald-700"
                  onClick={() => {
                    void navigator.clipboard.writeText(linkReady.smsText ?? linkReady.referralLink ?? '');
                    toast({ title: 'متن دعوت کپی شد' });
                  }}
                >
                  <Copy size={13} /> کپی متن دعوت
                </Button>
                <Button size="sm" variant="outline" className="h-8 gap-1 px-3 text-xs" onClick={() => onOpenChange(false)}>
                  <Check size={13} /> تمام شد
                </Button>
              </div>
            </div>
          </>
        ) : (
          <>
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
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ═══════════════ کاتالوگ فروشنده ═══════════════ */

export function CatalogDialog({
  open,
  onOpenChange,
  userId,
  name,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  userId: string;
  name: string;
}) {
  const cat = useQuery({
    queryKey: ['crm', 'catalog', userId],
    queryFn: () => marketingApi.catalog(userId),
    enabled: open && !!userId,
    staleTime: 5 * 60_000,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <BookOpen size={16} className="text-sky-600" /> کاتالوگ {name || 'فروشنده'}
          </DialogTitle>
        </DialogHeader>
        {cat.isLoading ? (
          <div className="grid place-items-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : cat.error || !cat.data ? (
          <p className="rounded-lg border bg-rose-50 p-3 text-center text-xs text-rose-700">کاتالوگ بارگیری نشد — دوباره تلاش کنید.</p>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-secondary/40 p-2.5 text-xs">
              <Package size={13} className="text-muted-foreground" />
              <b>{toFa(cat.data.total)}</b> کالا ·
              <span className="text-muted-foreground">{cat.data.user.provinceName ?? '—'} / {cat.data.user.cityName ?? '—'}</span>
              {cat.data.user.isPremium && <Badge variant="outline" className="h-4 border-amber-200 bg-amber-50 px-1 text-[9px] text-amber-700">پرمیوم باسکول</Badge>}
            </div>
            <div className="max-h-80 space-y-1.5 overflow-y-auto pl-1">
              {cat.data.products.map((p) => (
                <div key={p.id} className="flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-bold leading-5">{p.name}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {p.categoryName ?? '—'} · موجودی {toFa(p.stock.toLocaleString('fa-IR'))} {p.unit} · حداقل فروش {toFa(p.minSale.toLocaleString('fa-IR'))}
                    </p>
                  </div>
                  <div className="shrink-0 text-left">
                    <p className={cn('font-extrabold', p.price > 0 ? 'text-emerald-700' : 'text-muted-foreground')}>
                      {p.price > 0 ? `${toFa(p.price.toLocaleString('fa-IR'))} ت` : 'تماس بگیرید'}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {p.priceUpdatedAt ? new Date(p.priceUpdatedAt).toLocaleDateString('fa-IR', { day: 'numeric', month: 'numeric' }) : '—'}
                      {p.status !== 'confirmed' && <span className="mr-1 text-amber-600">(تأیید نشد)</span>}
                    </p>
                  </div>
                </div>
              ))}
              {cat.data.total > cat.data.products.length && (
                <p className="text-center text-[10px] text-muted-foreground">و {toFa(cat.data.total - cat.data.products.length)} کالای دیگر…</p>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
