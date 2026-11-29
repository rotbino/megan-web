'use client';

/**
 * پروندهٔ سرنخ — تمام فرایند دعوت یک کاربر در یک صفحه:
 *  · سرتیتر: پروفایل، امتیاز اهمیت، نوار پیشرفت مراحل قیف
 *  · اقدام‌ها: ثبت تماس (نتیجه + پیگیری)، ارسال لینک دعوت، یاداشت آزاد،
 *    زمان‌بندی، فعال/غیرفعال کردن اکانت (درخواست کاربر: «آگهی‌هایم را
 *    نشان ندهید»)
 *  · تایم‌لاین: یاداشت‌های پشتیبان + رویدادهای خودکار سیستم (ورود/ایمپورت/
 *    آپدیت قیمت) — «دعوت هر کاربر مجموعه‌ای از یاداشت‌ها و اقدام‌هاست»
 */

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Ban,
  CalendarPlus,
  CheckCircle2,
  Loader2,
  MessageSquarePlus,
  Phone,
  Send,
  StickyNote,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { crmApi, STAGES, STAGE_COLOR, STAGE_LABEL, scoreColor } from '@/lib/crm/client';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

const OUTCOMES = [
  { v: 'AGREED', label: 'موافقت کرد — لینک می‌فرستم', days: 2 },
  { v: 'CALL_LATER', label: 'بعداً تماس بگیرم', days: 3 },
  { v: 'NO_ANSWER', label: 'پاسخ نداد', days: 2 },
  { v: 'REFUSED', label: 'مخالفت کرد', days: null },
  { v: 'OPT_OUT', label: 'خواست اکانتش غیرفعال شود', days: null },
] as const;

export function LeadDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();

  const lead = useQuery({ queryKey: ['crm', 'lead', id], queryFn: () => crmApi.lead(id) });
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['crm', 'lead', id] });
    void qc.invalidateQueries({ queryKey: ['crm', 'leads'] });
    void qc.invalidateQueries({ queryKey: ['crm', 'overview'] });
    void qc.invalidateQueries({ queryKey: ['crm', 'tasks'] });
  };

  /* ─── دیالوگ‌های اقدام ─── */
  const [callOpen, setCallOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [schedOpen, setSchedOpen] = useState(false);
  const [outcome, setOutcome] = useState<string>('AGREED');
  const [callText, setCallText] = useState('');
  const [followDays, setFollowDays] = useState<number>(2);
  const [noteText, setNoteText] = useState('');
  const [schedDate, setSchedDate] = useState('');
  const [schedTitle, setSchedTitle] = useState('');

  const call = useMutation({
    mutationFn: (body: { outcome: string; text?: string; followUpDays?: number }) => crmApi.call(id, body),
    onSuccess: (d) => {
      invalidate();
      setCallOpen(false);
      setCallText('');
      toast({
        title: 'تماس ثبت شد',
        description: d.followUpDue ? `پیگیری بعدی: ${new Date(d.followUpDue).toLocaleString('fa-IR')}` : undefined,
      });
    },
    onError: (e: Error) => toast({ title: 'خطا', description: e.message, variant: 'destructive' }),
  });

  const sms = useMutation({
    mutationFn: () => crmApi.smsLink(id),
    onSuccess: (d) => {
      invalidate();
      toast({ title: 'لینک دعوت ثبت و «ارسال» شد', description: d.text.slice(0, 160) + '…' });
    },
    onError: (e: Error) => toast({ title: 'خطا', description: e.message, variant: 'destructive' }),
  });

  const note = useMutation({
    mutationFn: (text: string) => crmApi.note(id, text),
    onSuccess: () => {
      invalidate();
      setNoteOpen(false);
      setNoteText('');
    },
    onError: (e: Error) => toast({ title: 'خطا', description: e.message, variant: 'destructive' }),
  });

  const schedule = useMutation({
    mutationFn: (body: { title?: string; dueAt: string }) => crmApi.schedule(id, { ...body, type: 'FOLLOWUP' }),
    onSuccess: () => {
      invalidate();
      setSchedOpen(false);
      toast({ title: 'موعد ثبت شد', description: 'تا انجام نشود در کارتابل می‌ماند' });
    },
    onError: (e: Error) => toast({ title: 'خطا', description: e.message, variant: 'destructive' }),
  });

  const account = useMutation({
    mutationFn: (active: boolean) => crmApi.account(id, active),
    onSuccess: (d) => {
      invalidate();
      toast({ title: d.isActive ? 'اکانت فعال شد — آگهی‌ها برمی‌گردند' : 'اکانت غیرفعال شد — آگهی‌ها دیگر نمایش داده نمی‌شوند' });
    },
    onError: (e: Error) => toast({ title: 'خطا', description: e.message, variant: 'destructive' }),
  });

  const taskDone = useMutation({
    mutationFn: (taskId: string) => crmApi.taskDone(taskId),
    onSuccess: invalidate,
  });

  if (lead.isLoading) {
    return <div className="grid min-h-64 place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (lead.error || !lead.data) {
    return (
      <div className="space-y-3 rounded-xl border p-6 text-center">
        <p className="text-sm font-bold text-rose-700">پرونده پیدا نشد یا به شما سپرده نشده است.</p>
        <Button variant="outline" size="sm" onClick={() => router.push('/crm/leads')}>بازگشت به سرنخ‌ها</Button>
      </div>
    );
  }

  const d = lead.data;
  const l = d.lead;
  const stageIdx = STAGES.indexOf(l.stage as (typeof STAGES)[number]);

  return (
    <div className="space-y-3">
      {/* سرتیتر پرونده */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border bg-gradient-to-l from-emerald-50/60 to-background p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-secondary text-sm font-extrabold">
            {(l.name || l.phone).slice(0, 2)}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-extrabold">{l.name || 'بی‌نام'}</h1>
              <Badge variant="outline" className={cn('border', STAGE_COLOR[l.stage])}>{l.stageLabel}</Badge>
              <span className={cn('text-sm font-extrabold', scoreColor(l.score))} title="امتیاز اهمیت">★ {toFa(l.score)}</span>
              {!l.userIsActive && <Badge variant="destructive" className="text-[10px]">اکانت غیرفعال</Badge>}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span dir="ltr">{l.phone}</span>
              <span>{l.provinceName ?? '—'} / {l.cityName ?? '—'}</span>
              <span>{toFa(l.adsCount)} آگهی ({toFa(d.products.confirmed)} تأییدشده)</span>
              <span>پشتیبان: {l.supporterName ?? '—'}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" className="h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-700" onClick={() => setCallOpen(true)}>
            <Phone size={14} /> ثبت تماس
          </Button>
          <Button size="sm" variant="outline" className="h-8 gap-1.5" disabled={sms.isPending} onClick={() => sms.mutate()}>
            {sms.isPending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} ارسال لینک دعوت
          </Button>
          <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={() => setNoteOpen(true)}>
            <StickyNote size={14} /> یاداشت
          </Button>
          <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={() => setSchedOpen(true)}>
            <CalendarPlus size={14} /> زمان‌بندی پیگیری
          </Button>
          <Button size="sm" variant={l.userIsActive ? 'destructive' : 'default'} className="h-8 gap-1.5" onClick={() => account.mutate(!l.userIsActive)}>
            <Ban size={14} /> {l.userIsActive ? 'غیرفعال کردن اکانت' : 'فعال کردن اکانت'}
          </Button>
          <a href={`tel:${l.phone}`} className="flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-bold text-primary hover:bg-secondary/60">
            <Phone size={14} className="text-emerald-600" /> شماره‌گیری
          </a>
        </div>
      </div>

      {/* نوار پیشرفت قیف */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl border p-2.5" aria-label="پیشرفت قیف دعوت">
        {STAGES.filter((s) => s !== 'OPTED_OUT').map((s, i) => {
          const reached = l.stage !== 'OPTED_OUT' && i <= stageIdx;
          return (
            <div key={s} className="flex min-w-0 items-center gap-1">
              {i > 0 && <div className={cn('h-0.5 w-4 shrink-0 rounded-full', i <= stageIdx && l.stage !== 'OPTED_OUT' ? 'bg-emerald-400' : 'bg-border')} />}
              <div
                className={cn(
                  'grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1.5 text-[10px] font-bold',
                  reached ? 'bg-emerald-600 text-white' : 'bg-secondary text-muted-foreground',
                )}
              >
                {reached ? '✓' : toFa(i + 1)}
              </div>
              <span className={cn('whitespace-nowrap text-[10px]', reached ? 'font-bold text-emerald-700' : 'text-muted-foreground')}>{STAGE_LABEL[s]}</span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* تایم‌لاین — یاداشت‌ها و رویدادها */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">تایم‌لاین دعوت — یاداشت‌ها و رویدادها</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="max-h-[520px] space-y-2 overflow-y-auto pl-1">
              {d.notes.length === 0 && <p className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">هنوز یاداشتی نیست.</p>}
              {d.notes.map((n) => (
                <div
                  key={n.id}
                  className={cn(
                    'rounded-lg border px-3 py-2.5 text-xs leading-5',
                    n.authorType === 'SYSTEM' ? 'border-sky-200 bg-sky-50/50' : 'bg-background',
                  )}
                >
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 font-bold">
                      {n.authorType === 'SYSTEM' ? (
                        <Badge variant="outline" className="h-4 border-sky-200 bg-sky-50 px-1 text-[9px] text-sky-700">سیستم</Badge>
                      ) : (
                        <Badge variant="outline" className="h-4 border-emerald-200 bg-emerald-50 px-1 text-[9px] text-emerald-700">
                          {n.authorType === 'MANAGER' ? 'مدیر' : 'پشتیبان'}
                        </Badge>
                      )}
                      {n.authorName && <span className="text-[10px] text-muted-foreground">{n.authorName}</span>}
                      {n.kind === 'CALL' && <Phone size={11} className="text-muted-foreground" />}
                      {n.kind === 'SMS' && <Send size={11} className="text-muted-foreground" />}
                      {n.kind === 'EVENT' && <CheckCircle2 size={11} className="text-sky-600" />}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(n.createdAt).toLocaleString('fa-IR', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap">{n.text}</p>
                  {n.kind === 'CALL' && n.meta?.outcome ? (
                    <Badge variant="secondary" className="mt-1.5 h-4 px-1.5 text-[9px]">{String(n.meta.outcome)}</Badge>
                  ) : null}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* ستون کناری: کارهای این پرونده + فعل‌های خود کاربر */}
        <div className="space-y-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold">کارهای این پرونده</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {d.tasks.length === 0 && <p className="text-xs text-muted-foreground">موردی نیست.</p>}
              {d.tasks.slice(0, 8).map((t) => {
                const overdue = t.status === 'OPEN' && new Date(t.dueAt).getTime() < Date.now();
                return (
                  <div key={t.id} className={cn('flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs', overdue && 'border-rose-200 bg-rose-50/50')}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{t.title}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {t.status === 'OPEN' ? (
                          <>
                            موعد: {new Date(t.dueAt).toLocaleString('fa-IR', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            {overdue && <span className="ml-1 font-bold text-rose-600">سر‌رسی!</span>}
                          </>
                        ) : (
                          <span>{t.status === 'DONE' ? `انجام شد${t.result ? ` — ${t.result}` : ''}` : 'لغو شد'}</span>
                        )}
                      </p>
                    </div>
                    {t.status === 'OPEN' && (
                      <Button size="sm" variant="outline" className="h-7 px-2 text-[10px]" disabled={taskDone.isPending} onClick={() => taskDone.mutate(t.id)}>
                        <CheckCircle2 size={12} className="text-emerald-600" /> انجام شد
                      </Button>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold">وضعیت کاربر در ایمچ</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5 text-xs">
              <Row label="آخرین ورود" value={l.lastLoginAt ? new Date(l.lastLoginAt).toLocaleString('fa-IR') : 'هرگز'} />
              <Row label="آخرین آپدیت قیمت باسکول" value={d.products.lastPriceUpdateAt ? new Date(d.products.lastPriceUpdateAt).toLocaleDateString('fa-IR') : '—'} />
              <Row label="آخرین حضور" value={d.user.lastSeenAt ? new Date(d.user.lastSeenAt).toLocaleDateString('fa-IR') : '—'} />
              <Row label="یوزرنیم باسکول" value={d.user.bUserName ?? '—'} />
              <Row label="پرمیوم باسکول" value={d.user.isPremium ? 'بله' : 'نه'} />
              <Row label="تماس‌های ثبت‌شده در باسکول" value={d.user.bContactedAt ? new Date(d.user.bContactedAt).toLocaleDateString('fa-IR') : '—'} />
              <div className="rounded-lg border bg-secondary/40 px-2.5 py-2 text-[11px] text-muted-foreground">
                فعل‌های خودِ کاربر (بعد از شروع دعوت):
                {d.ownActions.length === 0 ? ' هنوز چیزی — وقتی کالایش را ایمپورت یا قیمت بگذارد، همین‌جا می‌آید.' : ''}
                <ul className="mt-1 space-y-0.5">
                  {d.ownActions.slice(0, 4).map((a, i) => (
                    <li key={i} className="flex items-center justify-between">
                      <span>{a.action === 'edit' ? 'ویرایش قیمت/موجودی' : a.action === 'create' ? 'آگهی جدید' : a.action === 'web-import' ? 'ایمپورت از وب' : a.action}</span>
                      <span>{new Date(a.at).toLocaleDateString('fa-IR', { day: 'numeric', month: 'numeric' })}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          <Button variant="outline" size="sm" className="w-full gap-1 text-xs" asChild>
            <Link href="/crm/leads">
              <ArrowRight size={13} /> بازگشت به فهرست سرنخ‌ها
            </Link>
          </Button>
        </div>
      </div>

      {/* دیالوگ ثبت تماس */}
      <Dialog open={callOpen} onOpenChange={setCallOpen}>
        <DialogContent dir="rtl" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Phone size={16} className="text-emerald-600" /> ثبت تماس با {l.name || l.phone}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">نتیجهٔ تماس</Label>
              <div className="mt-1.5 grid gap-1.5">
                {OUTCOMES.map((o) => (
                  <button
                    key={o.v}
                    className={cn(
                      'flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-bold transition-colors',
                      outcome === o.v ? 'border-emerald-400 bg-emerald-50 text-emerald-800' : 'hover:bg-secondary/60',
                    )}
                    onClick={() => {
                      setOutcome(o.v);
                      setFollowDays(o.days ?? 0);
                    }}
                  >
                    <span>{o.label}</span>
                    {o.days != null && <span className="text-[10px] font-normal text-muted-foreground">پیگیری {toFa(o.days)} روز بعد</span>}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label className="text-xs">یاداشت گفتگو (چه گفت، چه جوابی داد)</Label>
              <Textarea
                value={callText}
                onChange={(e) => setCallText(e.target.value)}
                placeholder="مثلاً: معرفی ایمچ؛ کالاهایش از قبل آماده است؛ فقط قیمت‌ها را آپدیت کند…"
                className="mt-1.5 min-h-20 text-xs"
              />
            </div>
            <div className="flex items-center gap-2">
              <Label className="whitespace-nowrap text-xs">پیگیری بعدی (روز):</Label>
              <Input type="number" min={0} max={60} value={followDays} onChange={(e) => setFollowDays(Number(e.target.value) || 0)} className="h-8 w-20 text-xs" />
              <span className="text-[10px] text-muted-foreground">۰ = بدون تسک پیگیری</span>
            </div>
          </div>
          <DialogFooter dir="rtl">
            <Button variant="outline" onClick={() => setCallOpen(false)}>انصراف</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={call.isPending} onClick={() => call.mutate({ outcome, text: callText || undefined, followUpDays: followDays })}>
              {call.isPending && <Loader2 size={14} className="animate-spin" />} ثبت و ادامه
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* دیالوگ یاداشت */}
      <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
        <DialogContent dir="rtl" className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <MessageSquarePlus size={16} /> یاداشت روی پرونده
            </DialogTitle>
          </DialogHeader>
          <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="هر چیزی که برای ادامهٔ کار لازم است…" className="min-h-24 text-xs" />
          <DialogFooter dir="rtl">
            <Button variant="outline" onClick={() => setNoteOpen(false)}>انصراف</Button>
            <Button disabled={!noteText.trim() || note.isPending} onClick={() => note.mutate(noteText)}>
              {note.isPending && <Loader2 size={14} className="animate-spin" />} ثبت یاداشت
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* دیالوگ زمان‌بندی */}
      <Dialog open={schedOpen} onOpenChange={setSchedOpen}>
        <DialogContent dir="rtl" className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <CalendarPlus size={16} /> زمان‌بندی پیگیری
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">عنوان کار</Label>
              <Input value={schedTitle} onChange={(e) => setSchedTitle(e.target.value)} placeholder="مثلاً: آموزش ایمپورت کالاها" className="mt-1.5 h-8 text-xs" />
            </div>
            <div>
              <Label className="text-xs">موعد</Label>
              <Input type="datetime-local" value={schedDate} onChange={(e) => setSchedDate(e.target.value)} className="mt-1.5 h-8 text-xs" />
            </div>
            <p className="text-[10px] text-muted-foreground">تا انجامش ثبت نشود، در کارتابل روز موعد می‌ماند و بعدش هم (سر‌رسی).</p>
          </div>
          <DialogFooter dir="rtl">
            <Button variant="outline" onClick={() => setSchedOpen(false)}>انصراف</Button>
            <Button disabled={!schedDate || schedule.isPending} onClick={() => schedule.mutate({ title: schedTitle || undefined, dueAt: new Date(schedDate).toISOString() })}>
              {schedule.isPending && <Loader2 size={14} className="animate-spin" />} ثبت موعد
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-md px-1 py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-bold">{value}</span>
    </div>
  );
}
