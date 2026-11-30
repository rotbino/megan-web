'use client';

/**
 * کارتابل روزانهٔ کارشناس فروش — تسک‌های سر‌رسی/امروز/آینده (تا انجام نشوند
 * می‌مانند) + «پیشنهاد تماس امروز» = سرِ «کاربران منتظر دعوت» (۱۰ نفر —
 * با هر ثبت نتیجه، نفر بعدی جایگزین می‌شود). بدون سهمیه/سقف روزانه
 * (خواستهٔ مالک ۳۰-۱۱: از صفر تا هر چند نفر که کارشناس فروش برسد).
 */

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, ClipboardEdit, Loader2, Phone, PhoneForwarded, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { marketingApi, STAGE_COLOR, type TaskRow } from '@/lib/marketing/client';
import { RecordCallDialog, WaitingCard } from '@/components/marketing/call-flow';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

function TaskCard({ title, tasks, tone }: { title: string; tasks: TaskRow[]; tone: 'rose' | 'emerald' | 'slate' }) {
  const qc = useQueryClient();
  const [record, setRecord] = useState<TaskRow | null>(null);
  const cancel = useMutation({
    mutationFn: (t: TaskRow) => marketingApi.taskCancel(t.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['crm', 'tasks'] });
      void qc.invalidateQueries({ queryKey: ['crm', 'task-counts'] });
    },
  });

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className={cn('flex items-center gap-2 text-sm font-bold', tone === 'rose' && 'text-rose-700')}>
          <CalendarClock size={15} /> {title}
          <Badge variant="secondary" className="h-5 px-1.5 text-[10px]">{toFa(tasks.length)}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {tasks.length === 0 && <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">موردی نیست — خوش به حالتان!</p>}
        {tasks.slice(0, 40).map((t) => {
          const overdue = new Date(t.dueAt).getTime() < new Date().setHours(0, 0, 0, 0);
          return (
            <div key={t.id} className={cn('flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs', overdue && 'border-rose-200 bg-rose-50/40')}>
              <div className="min-w-0 flex-1">
                <Link href={`/marketing/leads/${t.leadId}`} className="flex items-center gap-1.5 hover:text-primary">
                  <span className="truncate font-bold">{t.leadName}</span>
                  <span className="hidden text-[10px] font-normal text-muted-foreground sm:inline" dir="ltr">{t.leadPhone}</span>
                </Link>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[10px] text-muted-foreground">
                  <span className={overdue ? 'font-bold text-rose-600' : ''}>
                    {new Date(t.dueAt).toLocaleString('fa-IR', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span>· {t.title}</span>
                  {(t.leadProvinceName || t.leadCityName) && (
                    <span className="hidden sm:inline">· {t.leadCityName ?? t.leadProvinceName ?? '—'}</span>
                  )}
                </p>
              </div>
              <Badge variant="outline" className={cn('shrink-0 border', STAGE_COLOR[t.leadStage])}>{t.leadStageLabel}</Badge>
              <div className="flex shrink-0 items-center gap-1">
                <a
                  href={`tel:${t.leadPhone}`}
                  className="grid h-7 w-7 place-items-center rounded-md border hover:bg-secondary/60"
                  title="شماره‌گیری"
                  aria-label={`تماس با ${t.leadPhone}`}
                >
                  <Phone size={13} className="text-emerald-600" />
                </a>
                <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-[10px]" onClick={() => setRecord(t)}>
                  <ClipboardEdit size={12} className="text-emerald-600" /> ثبت نتیجه
                </Button>
                <button
                  className="grid h-7 w-7 place-items-center rounded-md text-muted-foreground hover:bg-secondary/60"
                  onClick={() => cancel.mutate(t)}
                  title="لغو تسک"
                  aria-label="لغو تسک"
                >
                  <XCircle size={13} />
                </button>
              </div>
            </div>
          );
        })}
        {tasks.length > 40 && <p className="text-center text-[10px] text-muted-foreground">و {toFa(tasks.length - 40)} مورد دیگر…</p>}
      </CardContent>

      {/* ثبت نتیجهٔ تماس — همان دیالوگ واحد */}
      <RecordCallDialog
        open={!!record}
        onOpenChange={(v) => { if (!v) setRecord(null); }}
        target={record ? { leadId: record.leadId, name: record.leadName, phone: record.leadPhone, stage: record.leadStage } : null}
        onDone={() => {
          void qc.invalidateQueries({ queryKey: ['crm', 'tasks'] });
          void qc.invalidateQueries({ queryKey: ['crm', 'task-counts'] });
        }}
      />
    </Card>
  );
}

export function Worklist() {
  const tasks = useQuery({ queryKey: ['crm', 'tasks', true], queryFn: () => marketingApi.tasks(true) });

  if (tasks.isLoading) {
    return <div className="grid min-h-64 place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  const t = tasks.data;
  if (!t) return <p className="rounded-lg border bg-rose-50 p-4 text-sm text-rose-700">خطا در بارگذاری کارتابل</p>;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold">کارتابل</h1>
          <p className="text-xs text-muted-foreground">کارها تا انجام نشوند همین‌جا می‌مانند — سر‌رسی‌ها بالا می‌مانند</p>
        </div>
        {/* تماس‌های امروز — بدون سهمیه؛ هر تعداد که کارشناس فروش برسد آزاد است */}
        <Badge variant="outline" className="gap-1.5 border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-700">
          <Phone size={13} /> تماس‌های امروز: {toFa(t.callsToday)}
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        {t.overdue.length > 0 && <TaskCard title="سر‌رسی" tasks={t.overdue} tone="rose" />}
        <TaskCard title="امروز" tasks={t.today} tone="emerald" />
        {t.overdue.length === 0 && <TaskCard title="آینده" tasks={t.upcoming} tone="slate" />}
      </div>

      {/* پیشنهاد تماس امروز — سرِ «کاربران منتظر دعوت»؛ هر که ثبت شود نفر بعدی می‌آید */}
      {t.suggestions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between gap-2 text-sm font-bold">
              <span className="flex items-center gap-2">
                <PhoneForwarded size={15} className="text-emerald-600" /> پیشنهاد تماس امروز — منتظر دعوت
              </span>
              <Link href="/marketing/waiting" className="flex items-center gap-1 text-[11px] font-bold text-primary hover:underline">
                لیست کامل و فیلتر شهر <ArrowLeft size={12} />
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
              {t.suggestions.slice(0, 6).map((s) => (
                <WaitingCard
                  key={s.id}
                  row={s}
                  compact
                  onRecorded={() => {
                    void tasks.refetch();
                  }}
                />
              ))}
            </div>
            <p className="mt-2 text-center text-[10px] text-muted-foreground">
              با ثبت نتیجهٔ هر تماس، نفر بعدی جایگزین می‌شود — ادامه تا زمانی که کاربران دامنهٔ شما تمام شوند.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
