'use client';

/**
 * نمای کلی CRM — قیف دعوت، کارتابل امروز، سهمیهٔ تماس، آخرین رویدادهای
 * کاربران دعوت‌شده و (برای مدیر) عملکرد تیم پشتیبان‌ها.
 */

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Flame,
  Gauge,
  Loader2,
  Phone,
  UserCheck,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { crmApi, STAGES, STAGE_COLOR, STAGE_LABEL, scoreColor, type TaskRow } from '@/lib/crm/client';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

/* ─── قیف دعوت — نوار مراحل ─── */
function FunnelStrip({ funnel, total }: { funnel: Record<string, number>; total: number }) {
  const stages = STAGES.filter((s) => s !== 'OPTED_OUT');
  const max = Math.max(1, ...stages.map((s) => funnel[s] ?? 0));
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-7">
      {stages.map((s) => (
        <Link
          key={s}
          href={`/crm/leads?stage=${s}`}
          className={cn(
            'group rounded-xl border p-3 transition-shadow hover:shadow-md',
            STAGE_COLOR[s],
          )}
        >
          <p className="text-[11px] font-medium opacity-80">{STAGE_LABEL[s]}</p>
          <p className="mt-1 text-xl font-extrabold">{toFa(funnel[s] ?? 0)}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10">
            <div className="h-full rounded-full bg-current opacity-60" style={{ width: `${Math.round(((funnel[s] ?? 0) / max) * 100)}%` }} />
          </div>
        </Link>
      ))}
      {total > 0 && (funnel['OPTED_OUT'] ?? 0) > 0 && (
        <Link href="/crm/leads?stage=OPTED_OUT" className={cn('rounded-xl border p-3 transition-shadow hover:shadow-md', STAGE_COLOR.OPTED_OUT)}>
          <p className="text-[11px] font-medium opacity-80">{STAGE_LABEL.OPTED_OUT}</p>
          <p className="mt-1 text-xl font-extrabold">{toFa(funnel['OPTED_OUT'] ?? 0)}</p>
          <p className="mt-2 text-[10px] opacity-70">درخواست غیرفعال‌سازی — آگهی‌ها پنهان</p>
        </Link>
      )}
    </div>
  );
}

/* ─── ردیف تسک کارتابل ─── */
function TaskLine({ t, onDone, busy }: { t: TaskRow; onDone: (t: TaskRow) => void; busy: boolean }) {
  const overdue = new Date(t.dueAt).getTime() < Date.now();
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-background px-2.5 py-2 text-xs">
      <div className="min-w-0 flex-1">
        <Link href={`/crm/leads/${t.leadId}`} className="flex items-center gap-1.5 font-bold hover:text-primary">
          <span className="truncate">{t.leadName}</span>
          <span className="text-[10px] font-normal text-muted-foreground" dir="ltr">{t.leadPhone}</span>
        </Link>
        <p className="mt-0.5 flex items-center gap-1.5 text-muted-foreground">
          <CalendarClock size={12} className={overdue ? 'text-rose-500' : ''} />
          <span className={overdue ? 'font-bold text-rose-600' : ''}>
            {new Date(t.dueAt).toLocaleString('fa-IR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </span>
          <span className="text-[10px]">{t.title}</span>
        </p>
      </div>
      <Badge variant="outline" className={cn('shrink-0 border', STAGE_COLOR[t.leadStage])}>{t.leadStageLabel}</Badge>
      <Button size="sm" variant="outline" className="h-7 shrink-0 gap-1 px-2 text-[11px]" disabled={busy} onClick={() => onDone(t)}>
        <CheckCircle2 size={13} className="text-emerald-600" />
        انجام شد
      </Button>
    </div>
  );
}

export function CrmDashboard() {
  const qc = useQueryClient();
  const [acting, setActing] = useState(false);

  const me = useQuery({ queryKey: ['crm', 'me'], queryFn: crmApi.me });
  const overview = useQuery({
    queryKey: ['crm', 'overview'],
    queryFn: crmApi.overview,
    refetchInterval: 60_000,
  });

  const tasks = useQuery({ queryKey: ['crm', 'tasks', true], queryFn: () => crmApi.tasks(true) });

  const doneTask = useMutation({
    mutationFn: (t: TaskRow) => crmApi.taskDone(t.id, 'انجام شد'),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['crm', 'tasks'] });
      void qc.invalidateQueries({ queryKey: ['crm', 'overview'] });
    },
  });

  if (overview.isLoading || me.isLoading) {
    return (
      <div className="grid min-h-40 place-items-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  if (overview.error || !overview.data) {
    return <p className="rounded-lg border bg-rose-50 p-4 text-sm text-rose-700">خطا در بارگذاری داشبورد: {(overview.error as Error)?.message}</p>;
  }
  const o = overview.data;
  const funnelTotal = Object.entries(o.funnel).reduce((a, [, v]) => a + v, 0);
  const quotaPct = Math.min(100, Math.round((o.quota.done / Math.max(1, o.quota.target)) * 100));

  return (
    <div className="space-y-4">
      {/* سرتیتر */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold">نمای کلی دعوت</h1>
          <p className="text-xs text-muted-foreground">
            {me.data?.role === 'MANAGER'
              ? `دید مدیر — استخر باقی‌مانده: ${toFa((o.pool?.total ?? 0).toLocaleString('fa-IR'))} کاربر`
              : `دامنهٔ شما: ${me.data?.categoryNames.join('، ') || 'بدون دسته'}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {me.data?.referral.link && (
            <Badge variant="outline" className="gap-1 border-emerald-200 bg-emerald-50 text-emerald-700" dir="ltr">
              {me.data.referral.link}
            </Badge>
          )}
        </div>
      </div>

      {/* قیف */}
      <section aria-label="قیف دعوت">
        <FunnelStrip funnel={o.funnel} total={funnelTotal} />
      </section>

      {/* کارت‌ها */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-bold">
              <Phone size={16} className="text-emerald-600" /> سهمیهٔ تماس امروز
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-extrabold">
              {toFa(o.quota.done)}
              <span className="text-sm font-normal text-muted-foreground"> / {toFa(o.quota.target)}</span>
            </p>
            <Progress value={quotaPct} className="mt-2 h-2" />
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {quotaPct >= 100 ? 'سهمیهٔ امروز کامل شد — آفرین!' : `${toFa(o.quota.target - o.quota.done)} تماس باقی‌مانده تا سهمیه`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-bold">
              <CalendarClock size={16} className={o.tasks.overdue ? 'text-rose-600' : 'text-muted-foreground'} /> کارتابل
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-xs">
            <Link href="/crm/tasks" className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-secondary/60">
              <span className="text-rose-600">سررسی</span>
              <b>{toFa(o.tasks.overdue)}</b>
            </Link>
            <Link href="/crm/tasks" className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-secondary/60">
              <span>امروز</span>
              <b>{toFa(o.tasks.today)}</b>
            </Link>
            <Link href="/crm/tasks" className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-secondary/60">
              <span className="text-muted-foreground">آینده</span>
              <b>{toFa(o.tasks.upcoming)}</b>
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-bold">
              <Gauge size={16} className="text-sky-600" /> نرخ تبدیل
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span>دعوت‌ها</span>
              <b>{toFa(funnelTotal)}</b>
            </div>
            <div className="flex items-center justify-between">
              <span>وارد شدند</span>
              <b>{toFa((o.funnel.LOGGED_IN ?? 0) + (o.funnel.IMPORTED ?? 0) + (o.funnel.ACTIVE ?? 0))}</b>
            </div>
            <div className="flex items-center justify-between text-emerald-700">
              <span>فعال (قیمت آپدیت)</span>
              <b>{toFa(o.funnel.ACTIVE ?? 0)}</b>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-bold">
              <UserCheck size={16} className="text-amber-600" /> زنگولهٔ رویدادها
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs">
            <p className="text-2xl font-extrabold">{toFa(o.notifications.unread)}</p>
            <p className="mt-1.5 text-[11px] text-muted-foreground">خبرهای خوانده‌نشده از ورود/ایمپورت/آپدیت قیمت کاربران دعوت‌شده — از زنگولهٔ بالا بخوانید.</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-3">
        {/* کارتابل امروز */}
        <Card className="xl:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-bold">
              کارتابل امروز <span className="text-[11px] font-normal text-muted-foreground">— تا انجامش نکنید همین‌جا می‌ماند</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {!tasks.data ? (
              <div className="grid place-items-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
            ) : tasks.data.overdue.length + tasks.data.today.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
                کاری برای امروز نیست — از «سرنخ‌ها و استخر دعوت» سرنخ داغ بردارید.
              </div>
            ) : (
              <>
                {tasks.data.overdue.length > 0 && (
                  <p className="text-[11px] font-bold text-rose-600">سررسی ({toFa(tasks.data.overdue.length)})</p>
                )}
                {[...tasks.data.overdue.slice(0, 3), ...tasks.data.today.slice(0, 5)].map((t, i) => (
                  <TaskLine key={t.id} t={t} onDone={(x) => doneTask.mutate(x)} busy={doneTask.isPending} />
                ))}
                {(tasks.data.overdue.length > 3 || tasks.data.today.length > 5) && (
                  <Link href="/crm/tasks" className="flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-bold text-primary hover:underline">
                    همهٔ کارها <ArrowLeft size={14} />
                  </Link>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* آخرین رویدادهای کاربران */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">آخرین فعالیت کاربران دعوت‌شده</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {o.recentActivity.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                وقتی کاربر دعوت‌شده‌ای وارد ایمچ شود یا کالایش را ایمپورت/آپدیت کند، همین‌جا گزارش می‌شود.
              </p>
            ) : (
              o.recentActivity.map((a, i) => (
                <div key={i} className="rounded-lg border bg-secondary/30 px-2.5 py-2 text-xs">
                  <p className="leading-5">{a.text}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    <span dir="ltr">{a.leadPhone}</span> · {new Date(a.at).toLocaleString('fa-IR', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* پیشنهاد شروع دعوت */}
      {tasks.data && tasks.data.suggestions.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-bold">
              <Flame size={16} className="text-orange-500" /> پیشنهاد شروع دعوت — داغ‌ترین‌های استخر (امتیاز اهمیت)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {tasks.data.suggestions.map((s) => (
                <Link
                  key={s.id}
                  href="/crm/leads?view=pool"
                  className="rounded-lg border p-2.5 text-xs transition-shadow hover:shadow-md"
                >
                  <p className="truncate font-bold">{s.name || s.phone}</p>
                  <p className="mt-1 flex items-center gap-2 text-muted-foreground">
                    <span className={cn('font-extrabold', scoreColor(s.score))}>{toFa(s.score)}</span>
                    <span>· {toFa(s.adsCount)} آگهی</span>
                    {s.isPremium && <Badge variant="outline" className="h-4 px-1 text-[9px]">پرمیوم</Badge>}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                    {s.provinceName ?? '—'} · {s.cityName ?? '—'}
                  </p>
                </Link>
              ))}
            </div>
            <Link href="/crm/leads?view=pool" className="mt-2 flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-bold text-primary hover:underline">
              رفتن به استخر دعوت <ArrowLeft size={14} />
            </Link>
          </CardContent>
        </Card>
      )}

      {/* عملکرد تیم — فقط مدیر */}
      {o.team && o.team.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-bold">
              <Users size={16} className="text-emerald-600" /> عملکرد تیم امروز
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="py-2 pr-2 text-right font-medium">پشتیبان</th>
                    <th className="py-2 text-center font-medium">سرنخ‌ها</th>
                    <th className="py-2 text-center font-medium">فعال‌شده</th>
                    <th className="py-2 text-center font-medium">تماس امروز</th>
                    <th className="py-2 text-center font-medium">کارهای باز</th>
                  </tr>
                </thead>
                <tbody>
                  {o.team.map((s) => (
                    <tr key={s.id} className="border-b last:border-0">
                      <td className="py-2 pr-2 font-bold">{s.name}</td>
                      <td className="py-2 text-center">{toFa(s.leads)}</td>
                      <td className="py-2 text-center text-emerald-700">{toFa(s.active)}</td>
                      <td className="py-2 text-center">
                        <span className={cn('font-bold', s.callsToday >= 30 ? 'text-emerald-600' : 'text-amber-600')}>{toFa(s.callsToday)}</span>
                      </td>
                      <td className="py-2 text-center">{toFa(s.openTasks)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Link href="/crm/supporters" className="mt-2 flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-bold text-primary hover:underline">
              مدیریت پشتیبان‌ها و دامنه‌ها <ArrowLeft size={14} />
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
