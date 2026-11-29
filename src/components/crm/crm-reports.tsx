'use client';

/**
 * گزارش‌های CRM — قیف دعوت با نرخ تبدیل، عملکرد پشتیبان‌ها، پیشرفت
 * دسته‌ها و روند ۱۴ روزهٔ کار تیم. مدیر همه را می‌بیند؛ پشتیبان فقط خودش.
 */

import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { crmApi, STAGES, STAGE_COLOR, STAGE_LABEL } from '@/lib/crm/client';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

const C = {
  primary: '#059669',
  amber: '#d97706',
  sky: '#0284c7',
  slate: '#64748b',
  rose: '#be123c',
};

export function CrmReports() {
  const rep = useQuery({ queryKey: ['crm', 'reports'], queryFn: crmApi.reports });

  if (rep.isLoading) {
    return <div className="grid min-h-64 place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }
  if (!rep.data) return <p className="rounded-lg border bg-rose-50 p-4 text-sm text-rose-700">خطا در بارگذاری گزارش‌ها</p>;
  const r = rep.data;

  const funnelData = r.funnel
    .filter((f) => f.stage !== 'OPTED_OUT')
    .map((f) => ({ stage: STAGE_LABEL[f.stage] ?? f.stage, count: f.count, fill: f.stage === 'ACTIVE' ? C.primary : f.stage === 'LOGGED_IN' || f.stage === 'IMPORTED' ? C.sky : C.slate }));
  const optOut = r.funnel.find((f) => f.stage === 'OPTED_OUT')?.count ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold">گزارش‌ها</h1>
          <p className="text-xs text-muted-foreground">
            {r.scoped ? 'دامنهٔ شما' : 'دید کل تیم'} — {new Date(r.generatedAt).toLocaleString('fa-IR')}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          <Badge variant="outline" className="gap-1 border-emerald-200 bg-emerald-50 text-emerald-700">نرخ تبدیل: {toFa(r.totals.conversion)}٪</Badge>
          <Badge variant="outline">{toFa(r.totals.calls)} تماس</Badge>
          <Badge variant="outline">{toFa(r.totals.sms)} پیامک لینک</Badge>
          <Badge variant="outline">{toFa(r.totals.tasksDone)} کار انجام‌شده</Badge>
          {r.totals.tasksOverdue > 0 && <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700">{toFa(r.totals.tasksOverdue)} کار سر‌رسی</Badge>}
          {optOut > 0 && <Badge variant="outline" className="border-rose-200 bg-rose-50 text-rose-700">{toFa(optOut)} انصراف</Badge>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'سرنخ دعوت‌شده', v: r.totals.leads, cls: '' },
          { label: 'وارد شدند', v: r.totals.loggedIn, cls: 'text-sky-700' },
          { label: 'ایمپورت کردند', v: r.totals.imported, cls: 'text-indigo-700' },
          { label: 'قیمت آپدیت (فعال)', v: r.totals.active, cls: 'text-emerald-700' },
          { label: 'انصراف', v: r.totals.optedOut, cls: 'text-rose-700' },
        ].map((k) => (
          <Card key={k.label}>
            <CardContent className="p-3">
              <p className={cn('text-2xl font-extrabold', k.cls)}>{toFa(k.v)}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{k.label}</p>
              {k.label === 'سرنخ دعوت‌شده' && r.totals.leads > 0 && (
                <p className="mt-1 text-[10px] text-muted-foreground">{toFa(Math.round((k.v / r.totals.leads) * 100))}٪ از کل قیف پایه</p>
              )}
              {k.label === 'وارد شدند' && r.totals.leads > 0 && <p className="mt-1 text-[10px] text-muted-foreground">{toFa(Math.round((k.v / r.totals.leads) * 100))}٪</p>}
              {k.label === 'قیمت آپدیت (فعال)' && r.totals.leads > 0 && <p className="mt-1 text-[10px] text-muted-foreground">{toFa(Math.round((k.v / r.totals.leads) * 100))}٪ از دعوت‌ها</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        {/* قیف */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">قیف دعوت — تعداد در هر مرحله</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={{ count: { color: C.primary } }} className="h-56 w-full">
              <BarChart data={funnelData} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="stage" tick={{ fontSize: 10 }} reversed interval={0} angle={-20} textAnchor="end" height={44} />
                <YAxis tick={{ fontSize: 10 }} width={30} />
                <ChartTooltip content={<ChartTooltipContent nameKey="stage" />} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* روند روزانه */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">روند ۱۴ روزه — شروع دعوت، تماس، ورود و فعال‌شدن</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={{ started: { color: C.slate }, calls: { color: C.amber }, loggedIn: { color: C.sky }, active: { color: C.primary } }} className="h-56 w-full">
              <LineChart data={r.daily} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="day" tick={{ fontSize: 10 }} reversed />
                <YAxis tick={{ fontSize: 10 }} width={30} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line dataKey="started" type="monotone" stroke={C.slate} name="شروع دعوت" dot={false} strokeWidth={2} />
                <Line dataKey="calls" type="monotone" stroke={C.amber} name="تماس" dot={false} strokeWidth={2} />
                <Line dataKey="loggedIn" type="monotone" stroke={C.sky} name="وارد شدند" dot={false} strokeWidth={2} />
                <Line dataKey="active" type="monotone" stroke={C.primary} name="فعال" dot={false} strokeWidth={2} />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      {/* عملکرد پشتیبان‌ها */}
      {r.perSupporter.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">عملکرد پشتیبان‌ها</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="py-2 pr-2 text-right font-medium">پشتیبان</th>
                    <th className="py-2 text-center font-medium">سرنخ</th>
                    <th className="py-2 text-center font-medium">وارد شدند</th>
                    <th className="py-2 text-center font-medium">ایمپورت</th>
                    <th className="py-2 text-center font-medium">فعال</th>
                    <th className="py-2 text-center font-medium">تماس امروز / کل</th>
                    <th className="py-2 text-center font-medium">کارهای باز</th>
                    <th className="py-2 text-center font-medium">زیرمجموعه</th>
                  </tr>
                </thead>
                <tbody>
                  {r.perSupporter.map((s) => (
                    <tr key={s.id} className="border-b last:border-0">
                      <td className="py-2 pr-2 font-bold">{s.name}</td>
                      <td className="py-2 text-center">{toFa(s.leads)}</td>
                      <td className="py-2 text-center text-sky-700">{toFa(s.loggedIn)}</td>
                      <td className="py-2 text-center text-indigo-700">{toFa(s.imported)}</td>
                      <td className="py-2 text-center font-bold text-emerald-700">{toFa(s.active)}</td>
                      <td className="py-2 text-center">
                        <span className={cn('font-bold', s.callsToday >= 30 ? 'text-emerald-600' : 'text-amber-600')}>{toFa(s.callsToday)}</span>
                        <span className="text-muted-foreground"> / {toFa(s.callsTotal)}</span>
                      </td>
                      <td className="py-2 text-center">{toFa(s.openTasks)}</td>
                      <td className="py-2 text-center">{toFa(s.referred)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* پیشرفت دسته‌ها */}
      {r.perCategory.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">پیشرفت دسته‌ها — «گروه به گروه فعال می‌کنیم»</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {r.perCategory.slice(0, 12).map((c) => {
              const pct = c.leads ? Math.round((c.active / c.leads) * 100) : 0;
              return (
                <div key={c.categoryId} className="rounded-lg border px-3 py-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold">{c.label}</span>
                    <span className="text-muted-foreground">
                      {toFa(c.leads)} سرنخ · {toFa(c.loggedIn)} ورود · <span className="font-bold text-emerald-700">{toFa(c.active)} فعال</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
