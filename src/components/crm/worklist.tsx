'use client';

/**
 * کارتابل روزانهٔ پشتیبان — تسک‌های سر‌رسی/امروز/آینده (تا انجام نشوند
 * می‌مانند — خواستهٔ مالک) + سهمیهٔ تماس امروز + پیشنهاد سرنخ داغ برای
 * شروع دعوت.
 */

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, CheckCircle2, Flame, Loader2, Phone, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { crmApi, STAGE_COLOR, type TaskRow } from '@/lib/crm/client';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

function TaskCard({ title, tasks, tone }: { title: string; tasks: TaskRow[]; tone: 'rose' | 'emerald' | 'slate' }) {
  const qc = useQueryClient();
  const done = useMutation({
    mutationFn: (t: TaskRow) => crmApi.taskDone(t.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['crm', 'tasks'] });
      void qc.invalidateQueries({ queryKey: ['crm', 'overview'] });
    },
  });
  const cancel = useMutation({
    mutationFn: (t: TaskRow) => crmApi.taskCancel(t.id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['crm', 'tasks'] }),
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
                <Link href={`/crm/leads/${t.leadId}`} className="flex items-center gap-1.5 hover:text-primary">
                  <span className="truncate font-bold">{t.leadName}</span>
                  <span className="text-[10px] font-normal text-muted-foreground" dir="ltr">{t.leadPhone}</span>
                </Link>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[10px] text-muted-foreground">
                  <span className={overdue ? 'font-bold text-rose-600' : ''}>
                    {new Date(t.dueAt).toLocaleString('fa-IR', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span>· {t.title}</span>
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
                <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-[10px]" disabled={done.isPending} onClick={() => done.mutate(t)}>
                  <CheckCircle2 size={12} className="text-emerald-600" /> انجام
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
    </Card>
  );
}

export function Worklist() {
  const { toast } = useToast();
  const tasks = useQuery({ queryKey: ['crm', 'tasks', true], queryFn: () => crmApi.tasks(true) });
  const start = useMutation({
    mutationFn: (ids: string[]) => crmApi.startLeads(ids),
    onSuccess: (d) => {
      toast({ title: 'شروع دعوت ثبت شد', description: `${toFa(d.started)} سرنخ با تسک «تماس اول» اضافه شد` });
      void tasks.refetch();
    },
  });

  if (tasks.isLoading) {
    return <div className="grid min-h-64 place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  const t = tasks.data;
  if (!t) return <p className="rounded-lg border bg-rose-50 p-4 text-sm text-rose-700">خطا در بارگذاری کارتابل</p>;

  const quotaPct = Math.min(100, Math.round((t.quota.done / Math.max(1, t.quota.target)) * 100));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold">کارتابل روزانه</h1>
          <p className="text-xs text-muted-foreground">کارها تا انجام نشوند همین‌جا می‌مانند — سر‌رسی‌ها بالا می‌مانند</p>
        </div>
        <Card className="w-full sm:w-72">
          <CardContent className="p-3">
            <p className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1">
                <Phone size={13} className="text-emerald-600" /> تماس‌های امروز
              </span>
              <span>
                {toFa(t.quota.done)} / {toFa(t.quota.target)}
              </span>
            </p>
            <Progress value={quotaPct} className="mt-2 h-2" />
            <p className="mt-1 text-[10px] text-muted-foreground">
              {quotaPct >= 100 ? 'سهمیهٔ امروز کامل شد' : `${toFa(Math.max(0, t.quota.target - t.quota.done))} تماس تا سهمیهٔ روزانه`}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        {t.overdue.length > 0 && <TaskCard title="سر‌رسی" tasks={t.overdue} tone="rose" />}
        <TaskCard title="امروز" tasks={t.today} tone="emerald" />
        {t.overdue.length === 0 && <TaskCard title="آینده" tasks={t.upcoming} tone="slate" />}
      </div>

      {/* پیشنهاد شروع دعوت — اگر سهمیه مانده و استخر پر است */}
      {t.suggestions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-bold">
              <Flame size={15} className="text-orange-500" /> برای پر کردن سهمیه — داغ‌ترین‌های استخر
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {t.suggestions.map((s) => (
                <div key={s.id} className="rounded-lg border p-2.5 text-xs">
                  <p className="truncate font-bold">{s.name || s.phone}</p>
                  <p className="mt-1 text-muted-foreground" dir="ltr">{s.phone}</p>
                  <p className="mt-1 flex items-center gap-2">
                    <span className="font-extrabold text-emerald-600">{toFa(s.score)}</span>
                    <span>· {toFa(s.adsCount)} آگهی</span>
                  </p>
                  <Button
                    size="sm"
                    className="mt-2 h-7 w-full gap-1 bg-emerald-600 text-[10px] hover:bg-emerald-700"
                    disabled={start.isPending}
                    onClick={() => start.mutate([s.id])}
                  >
                    شروع دعوت
                  </Button>
                </div>
              ))}
            </div>
            <Link href="/crm/leads?view=pool" className="mt-2 flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-bold text-primary hover:underline">
              استخر کامل <ArrowLeft size={13} />
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
