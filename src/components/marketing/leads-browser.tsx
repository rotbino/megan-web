'use client';

/**
 * سرنخ‌ها و استخر دعوت — نمای مدیر (خواستهٔ مالک ۳۰-۱۱: استخر کامل فقط
 * برای ادمین تا داده‌های کاربران حریم داشته باشد):
 *  · استخر (پول): کاربران داغِ هنوز دعوت‌نشده با امتیاز اهمیت + فیلترهای
 *    غنی (جستجو/استان/شهر/تازگی آپدیت باسکول/تعداد آگهی/پرمیوم/ورود) —
 *    انتخاب دسته‌جمعی و «شروع دعوت».
 *  · سرنخ‌های در جریان: قیف با چیپ‌های مرحله + تماس بعدی.
 * کارشناسان فروش به «کاربران منتظر دعوت» هدایت می‌شوند.
 *
 * فیلترها همه در URL می‌مانند (خواستهٔ مالک: «با رفرش از بین نرود تا طبق
 * همان فیلتر اولیه جلو برم») — همین الان bookmark/share هم می‌شود.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Loader2,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { reportsApi } from '@/lib/importer/client';
import { marketingApi, STAGES, STAGE_COLOR, STAGE_LABEL, scoreColor, type LeadRow, type PoolRow } from '@/lib/marketing/client';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

type View = 'pool' | 'mine';

const SORTS = [
  { v: 'score', label: 'امتیاز اهمیت' },
  { v: 'recency', label: 'تازگی آپدیت باسکول' },
  { v: 'ads', label: 'تعداد آگهی' },
];

const RECENCIES = [
  { v: 7, label: 'هفتهٔ اخیر' },
  { v: 30, label: 'ماه اخیر' },
  { v: 90, label: 'سه ماه اخیر' },
  { v: 365, label: 'سال اخیر' },
  { v: 0, label: 'همه (حتی بدون آپدیت)' },
];

/** تازگی نسبی آپدیت باسکول */
function agoFa(iso: string | null): string {
  if (!iso) return 'بدون آپدیت';
  const d = Date.now() - new Date(iso).getTime();
  const days = Math.floor(d / 86400000);
  if (days <= 0) return 'امروز';
  if (days === 1) return 'دیروز';
  if (days < 30) return `${toFa(days)} روز پیش`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${toFa(months)} ماه پیش`;
  return `${toFa(Math.floor(days / 365))} سال پیش`;
}

export function LeadsBrowser() {
  const router = useRouter();
  const sp = useSearchParams();
  const qc = useQueryClient();
  const { toast } = useToast();

  const me = useQuery({ queryKey: ['crm', 'me'], queryFn: marketingApi.me });
  /* استخر و سرنخ‌ها فقط مدیر — کارشناس فروش به «کاربران منتظر دعوت» می‌رود (حریم داده‌ها) */
  useEffect(() => {
    if (me.data?.role === 'SUPPORTER') router.replace('/marketing/waiting');
  }, [me.data?.role, router]);

  const view = (sp.get('view') === 'mine' ? 'mine' : 'pool') as View;
  const stage = sp.get('stage') ?? (view === 'mine' ? 'OPEN' : 'ALL');
  const q = sp.get('q') ?? '';
  const provinceId = sp.get('province') ?? '';
  const cityId = sp.get('city') ?? '';
  const recency = sp.get('recency') ?? '';
  const adsMin = sp.get('ads') ?? '';
  const premium = sp.get('premium') === '1';
  const login = sp.get('login') ?? '';
  const sort = sp.get('sort') ?? 'score';
  const page = Math.max(1, Number(sp.get('page') ?? '1') || 1);

  /** به‌روزرسانی فیلتر در URL — منبع حقیقت وضعیت */
  const setParam = useCallback(
    (patch: Record<string, string | null>, resetPage = true) => {
      const usp = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v == null || v === '') usp.delete(k);
        else usp.set(k, v);
      }
      if (resetPage) usp.delete('page');
      router.replace(`/marketing/leads${usp.toString() ? `?${usp}` : ''}`, { scroll: false });
    },
    [router, sp],
  );

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onSearch = useCallback(
    (v: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => setParam({ q: v || null }), 500);
    },
    [setParam],
  );

  /* استان‌ها/شهرها از گزارش جغرافیایی ایمپورتر (id + نام + شمار کاربر) */
  const provinces = useQuery({
    queryKey: ['crm', 'geo-provinces'],
    queryFn: () => reportsApi.geo(),
    staleTime: 10 * 60_000,
  });
  const cities = useQuery({
    queryKey: ['crm', 'geo-cities', provinceId],
    queryFn: () => reportsApi.geo(Number(provinceId)),
    enabled: !!provinceId,
    staleTime: 10 * 60_000,
  });

  const pool = useQuery({
    queryKey: ['crm', 'pool', q, provinceId, cityId, recency, adsMin, premium, login, sort, page, view],
    queryFn: () =>
      marketingApi.pool({
        q: q || undefined,
        provinceId: provinceId ? Number(provinceId) : undefined,
        cityId: cityId ? Number(cityId) : undefined,
        recencyDays: recency ? Number(recency) || undefined : undefined,
        adsMin: adsMin ? Number(adsMin) : undefined,
        premiumOnly: premium || undefined,
        loginStatus: login === 'never' || login === 'logged' ? login : undefined,
        sort: sort as 'score' | 'recency' | 'ads',
        page,
        pageSize: 20,
      }),
    enabled: view === 'pool' && me.data?.role === 'MANAGER',
    placeholderData: (prev) => prev,
  });

  const leads = useQuery({
    queryKey: ['crm', 'leads', stage, page, sort],
    queryFn: () => marketingApi.leads({ stage, page, pageSize: 20, sort: sort === 'recency' ? 'ads' : sort }),
    enabled: view === 'mine' && me.data?.role === 'MANAGER',
    placeholderData: (prev) => prev,
  });

  /* ─── شروع دعوت ─── */
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allIds = pool.data?.rows.map((r) => r.id) ?? [];
  /** انتخاب‌های معتبرِ همین صفحه — انتخاب ردیف‌های صفحات قبلی با فیلتر جدید بی‌اثر می‌شود */
  const pageSelected = new Set(allIds.filter((id) => selected.has(id)));
  const allOnPage = allIds.length > 0 && allIds.every((id) => pageSelected.has(id));

  const start = useMutation({
    mutationFn: (ids: string[]) => marketingApi.startLeads(ids),
    onSuccess: (d) => {
      setSelected(new Set());
      void qc.invalidateQueries({ queryKey: ['crm'] });
      toast({
        title: 'شروع دعوت ثبت شد',
        description: `${toFa(d.started)} سرنخ با تسک «تماس اول» به کارتابل اضافه شد${d.skipped ? ` — ${toFa(d.skipped)} نفر قبلاً در جریان بود` : ''}`,
      });
      router.push('/marketing/tasks');
    },
    onError: (e: Error) => toast({ title: 'شروع دعوت ناموفق', description: e.message, variant: 'destructive' }),
  });

  const activeFilters = !!(recency || adsMin || premium || login || provinceId || cityId);
  const total = view === 'pool' ? pool.data?.total : leads.data?.total;
  const pageCount = Math.max(1, Math.ceil((total ?? 0) / 20));
  const loading = view === 'pool' ? pool.isFetching : leads.isFetching;

  return (
    <div className="space-y-3">
      {/* سرتیتر + تب دید */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold">سرنخ‌ها و استخر دعوت</h1>
          <p className="text-xs text-muted-foreground">
            {view === 'pool'
              ? 'کاربران باسکولی که هنوز فرایند دعوتشان شروع نشده — مرتب با امتیاز اهمیت (تازگی آپدیت + تعداد آگهی + پرمیوم)'
              : 'فرایندهای در جریان — با چیپ‌های مرحله فیلتر کنید'}
          </p>
        </div>
        <div className="flex items-center rounded-lg border bg-secondary/40 p-0.5 text-xs">
          <button
            className={cn('rounded-md px-3 py-1.5 font-bold transition-colors', view === 'pool' ? 'bg-background shadow-sm' : 'text-muted-foreground')}
            onClick={() => setParam({ view: 'pool' })}
          >
            استخر دعوت
          </button>
          <button
            className={cn('rounded-md px-3 py-1.5 font-bold transition-colors', view === 'mine' ? 'bg-background shadow-sm' : 'text-muted-foreground')}
            onClick={() => setParam({ view: 'mine', stage: 'OPEN' })}
          >
            {me.data?.role === 'MANAGER' ? 'همهٔ سرنخ‌ها' : 'سرنخ‌های من'}
          </button>
        </div>
      </div>

      {/* نوار فیلتر — استخر */}
      {view === 'pool' && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border bg-secondary/30 p-2">
          <SearchBox key={q} initial={q} onCommit={onSearch} />

          <Select value={provinceId || 'all'} onValueChange={(v) => setParam({ province: v === 'all' ? null : v, city: null })}>
            <SelectTrigger className="h-8 w-32 text-xs" dir="rtl">
              <SelectValue placeholder="همهٔ استان‌ها" />
            </SelectTrigger>
            <SelectContent dir="rtl">
              <SelectItem value="all">همهٔ استان‌ها</SelectItem>
              {(provinces.data?.rows ?? []).map((p) => (
                <SelectItem key={p.id} value={String(p.id)}>
                  {p.name} ({toFa(p.users)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={cityId || 'all'} onValueChange={(v) => setParam({ city: v === 'all' ? null : v })} disabled={!provinceId}>
            <SelectTrigger className="h-8 w-28 text-xs" dir="rtl">
              <SelectValue placeholder={provinceId ? 'همهٔ شهرها' : 'اول استان…'} />
            </SelectTrigger>
            <SelectContent dir="rtl">
              <SelectItem value="all">همهٔ شهرها</SelectItem>
              {(cities.data?.rows ?? []).map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.name} ({toFa(c.users)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={recency || 'any'} onValueChange={(v) => setParam({ recency: v === 'any' ? null : v })}>
            <SelectTrigger className="h-8 w-32 text-xs" dir="rtl">
              <SelectValue placeholder="تازگی آپدیت باسکول" />
            </SelectTrigger>
            <SelectContent dir="rtl">
              <SelectItem value="any">هر زمان (امتیاز خودش مرتب می‌کند)</SelectItem>
              {RECENCIES.map((r) => (
                <SelectItem key={r.v} value={String(r.v)}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={adsMin || 'any'} onValueChange={(v) => setParam({ ads: v === 'any' ? null : v })}>
            <SelectTrigger className="h-8 w-28 text-xs" dir="rtl">
              <SelectValue placeholder="حداقل آگهی" />
            </SelectTrigger>
            <SelectContent dir="rtl">
              <SelectItem value="any">هر تعداد آگهی</SelectItem>
              {[1, 2, 3, 5, 10, 20, 50].map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {toFa(n)}+ آگهی
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={login || 'any'} onValueChange={(v) => setParam({ login: v === 'any' ? null : v })}>
            <SelectTrigger className="h-8 w-28 text-xs" dir="rtl">
              <SelectValue placeholder="وضعیت ورود" />
            </SelectTrigger>
            <SelectContent dir="rtl">
              <SelectItem value="any">ورود: هر</SelectItem>
              <SelectItem value="never">هرگز وارد نشده</SelectItem>
              <SelectItem value="logged">وارد شده</SelectItem>
            </SelectContent>
          </Select>

          <button
            className={cn('flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-bold', premium && 'border-amber-300 bg-amber-50 text-amber-700')}
            onClick={() => setParam({ premium: premium ? null : '1' })}
          >
            <Sparkles size={13} /> پرمیوم باسکول
          </button>

          <Select value={sort} onValueChange={(v) => setParam({ sort: v }, false)}>
            <SelectTrigger className="h-8 w-28 text-xs" dir="rtl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent dir="rtl">
              {SORTS.map((s) => (
                <SelectItem key={s.v} value={s.v}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {activeFilters && (
            <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs text-muted-foreground" onClick={() => setParam({ province: null, city: null, recency: null, ads: null, premium: null, login: null, q: null })}>
              <RotateCcw size={13} /> پاک‌سازی فیلترها
            </Button>
          )}
        </div>
      )}

      {/* چیپ‌های مرحله — نمای سرنخ‌ها */}
      {view === 'mine' && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {([['OPEN', 'در جریان'], ['DONE', 'رسیده‌ها'], ['ALL', 'همه']] as [string, string][]).concat(STAGES.map((s) => [s, STAGE_LABEL[s]] as [string, string])).map(
            ([key, label]) => {
              const active = stage === key;
              return (
                <button
                  key={key}
                  onClick={() => setParam({ stage: key })}
                  className={cn(
                    'shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors',
                    active ? STAGE_COLOR[key] ?? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'border-border bg-background text-muted-foreground hover:bg-secondary/60',
                  )}
                >
                  {label}
                </button>
              );
            },
          )}
        </div>
      )}

      {/* خروجی استخر — کارشناس فروش بدون دسته: راهنما */}
      {view === 'pool' && me.data?.role === 'SUPPORTER' && (me.data.categoryNames?.length ?? 0) === 0 && (
        <p className="rounded-lg border border-dashed bg-amber-50/60 p-3 text-xs text-amber-700">
          هنوز دسته/زیرگروهی به شما سپرده نشده — استخر خالی است. از مدیر بخواهید دامنهٔ شما را در «کارشناسان فروش» تعیین کند.
        </p>
      )}

      {/* جدول */}
      {loading && !pool.data && !leads.data ? (
        <div className="grid min-h-64 place-items-center text-muted-foreground">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-xs">استخر در حال محاسبهٔ امتیازها روی دیتای زنده است… (اولین بار چند لحظه)</p>
          </div>
        </div>
      ) : view === 'pool' ? (
        <PoolTable
          rows={pool.data?.rows ?? []}
          selected={pageSelected}
          allOnPage={allOnPage}
          onToggle={toggle}
          onToggleAll={() => setSelected(allOnPage ? new Set(allIds.filter((i) => !selected.has(i))) : new Set(allIds))}
        />
      ) : (
        <LeadsTable rows={leads.data?.rows ?? []} isManager={me.data?.role === 'MANAGER'} />
      )}

      {/* نوار صفحه‌بندی */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <p>
          {total != null && (
            <>
              مجموع: <b className="text-foreground">{toFa(total.toLocaleString('fa-IR'))}</b>
              {view === 'pool' && ' کاربر آمادهٔ دعوت'}
            </>
          )}
        </p>
        {pageCount > 1 && (
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" className="h-7 px-2" disabled={page <= 1} onClick={() => setParam({ page: String(page - 1) }, false)}>
              <ArrowRight size={13} />
            </Button>
            <span>
              صفحهٔ {toFa(page)} از {toFa(pageCount)}
            </span>
            <Button variant="outline" size="sm" className="h-7 px-2" disabled={page >= pageCount} onClick={() => setParam({ page: String(page + 1) }, false)}>
              <ArrowLeft size={13} />
            </Button>
          </div>
        )}
      </div>

      {/* نوار عمل جمعی — شروع دعوت */}
      {view === 'pool' && pageSelected.size > 0 && (
        <div className="sticky bottom-3 z-20 mx-auto flex w-fit items-center gap-2 rounded-full border bg-background/95 px-4 py-2.5 shadow-lg backdrop-blur">
          <Users size={16} className="text-emerald-600" />
          <span className="text-xs font-bold">{toFa(pageSelected.size)} نفر انتخاب شده</span>
          <span className="hidden text-[11px] text-muted-foreground sm:inline">— شروع دعوت با تسک «تماس اول»</span>
          <Button size="sm" className="h-8 gap-1 rounded-full px-3" disabled={start.isPending} onClick={() => start.mutate([...pageSelected])}>
            {start.isPending ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            شروع دعوت
          </Button>
          <Button size="sm" variant="ghost" className="h-8 rounded-full px-2 text-muted-foreground" onClick={() => setSelected(new Set())}>
            انصراف
          </Button>
        </div>
      )}
    </div>
  );
}

/* ─────────────────── جدول استخر ─────────────────── */

function PoolTable({
  rows,
  selected,
  allOnPage,
  onToggle,
  onToggleAll,
}: {
  rows: PoolRow[];
  selected: Set<string>;
  allOnPage: boolean;
  onToggle: (id: string) => void;
  onToggleAll: () => void;
}) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-10 text-center">
        <p className="text-sm font-bold">با این فیلترها سرنخی نیست</p>
        <p className="mt-1 text-xs text-muted-foreground">فیلترها را بازتر کنید — مثلاً «هر زمان» برای تازگی آپدیت.</p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b bg-secondary/40 text-muted-foreground">
            <th className="w-8 py-2 pr-2">
              <Checkbox checked={allOnPage} onCheckedChange={onToggleAll} aria-label="انتخاب همه" className="h-3.5 w-3.5" />
            </th>
            <th className="py-2 pr-2 text-right font-medium">کاربر</th>
            <th className="py-2 text-center font-medium">امتیاز</th>
            <th className="py-2 text-center font-medium">آگهی‌ها</th>
            <th className="py-2 text-center font-medium">آخرین آپدیت باسکول</th>
            <th className="py-2 text-right font-medium">استان / شهر</th>
            <th className="py-2 text-center font-medium">ورود</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={cn('border-b transition-colors last:border-0 hover:bg-secondary/30', selected.has(r.id) && 'bg-emerald-50/60')}>
              <td className="py-2 pr-2">
                <Checkbox checked={selected.has(r.id)} onCheckedChange={() => onToggle(r.id)} className="h-3.5 w-3.5" aria-label={`انتخاب ${r.name || r.phone}`} />
              </td>
              <td className="py-2 pr-2">
                <div className="flex items-center gap-2">
                  <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-secondary text-[10px] font-bold text-muted-foreground">
                    {(r.name || r.phone).slice(0, 2)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-bold">{r.name || 'بی‌نام'}</p>
                    <p className="text-[10px] text-muted-foreground" dir="ltr">
                      {r.phone}
                      {r.bUserName ? ` · ${r.bUserName}` : ''}
                    </p>
                  </div>
                  {r.isPremium && <Badge variant="outline" className="h-4 shrink-0 border-amber-200 bg-amber-50 px-1 text-[9px] text-amber-700">پرمیوم</Badge>}
                </div>
              </td>
              <td className="py-2 text-center">
                <span className={cn('text-sm font-extrabold', scoreColor(r.score))}>{toFa(r.score)}</span>
              </td>
              <td className="py-2 text-center font-bold">{toFa(r.adsCount)}</td>
              <td className="py-2 text-center text-muted-foreground">{agoFa(r.lastPriceUpdateAt)}</td>
              <td className="py-2 text-right text-muted-foreground">
                <span className="flex items-center justify-end gap-1">
                  <MapPin size={11} />
                  {r.provinceName ?? '—'} / {r.cityName ?? '—'}
                </span>
              </td>
              <td className="py-2 text-center">
                {r.lastLoginAt ? (
                  <Badge variant="outline" className="h-4 border-sky-200 bg-sky-50 px-1 text-[9px] text-sky-700">وارد شده</Badge>
                ) : (
                  <Badge variant="outline" className="h-4 border-slate-200 bg-slate-50 px-1 text-[9px] text-slate-500">هرگز</Badge>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ─────────────────── جدول سرنخ‌ها ─────────────────── */

function LeadsTable({ rows, isManager }: { rows: LeadRow[]; isManager: boolean }) {
  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-10 text-center">
        <p className="text-sm font-bold">در این مرحله سرنخی نیست</p>
        <p className="mt-1 text-xs text-muted-foreground">از تب «استخر دعوت» شروع کنید — سرنخ‌های همین مرحله این‌جا می‌آیند.</p>
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b bg-secondary/40 text-muted-foreground">
            <th className="py-2 pr-3 text-right font-medium">کاربر</th>
            <th className="py-2 text-center font-medium">مرحله</th>
            <th className="py-2 text-center font-medium">امتیاز</th>
            <th className="py-2 text-center font-medium">آگهی</th>
            <th className="py-2 text-right font-medium">تماس بعدی</th>
            <th className="py-2 text-center font-medium">آخرین رویداد</th>
            <th className="py-2 text-right font-medium">استان / شهر</th>
            {isManager && <th className="py-2 text-right font-medium">کارشناس فروش</th>}
            <th className="py-2" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b transition-colors last:border-0 hover:bg-secondary/30">
              <td className="py-2 pr-3">
                <div className="min-w-0">
                  <p className="truncate font-bold">{r.name || r.phone}</p>
                  <p className="text-[10px] text-muted-foreground" dir="ltr">{r.phone}</p>
                </div>
              </td>
              <td className="py-2 text-center">
                <Badge variant="outline" className={cn('border', STAGE_COLOR[r.stage])}>{r.stageLabel}</Badge>
              </td>
              <td className="py-2 text-center">
                <span className={cn('font-extrabold', scoreColor(r.score))}>{toFa(r.score)}</span>
              </td>
              <td className="py-2 text-center font-bold">{toFa(r.adsCount)}</td>
              <td className="py-2 text-right">
                {r.nextTask ? (
                  <span className="flex items-center justify-end gap-1 text-[11px]">
                    <Phone size={11} className={new Date(r.nextTask.dueAt).getTime() < Date.now() ? 'text-rose-500' : 'text-muted-foreground'} />
                    {new Date(r.nextTask.dueAt).toLocaleString('fa-IR', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                ) : (
                  <span className="text-[10px] text-muted-foreground">—</span>
                )}
              </td>
              <td className="py-2 text-center text-[11px] text-muted-foreground">
                {r.lastEventAt ? new Date(r.lastEventAt).toLocaleDateString('fa-IR', { day: 'numeric', month: 'numeric' }) : '—'}
              </td>
              <td className="py-2 text-right text-muted-foreground">
                {r.provinceName ?? '—'} / {r.cityName ?? '—'}
              </td>
              {isManager && (
                <td className="py-2 text-right">
                  <span className="text-[11px]">{r.supporterName ?? <span className="text-muted-foreground">رهاشده</span>}</span>
                </td>
              )}
              <td className="py-2 pl-2">
                <Link href={`/marketing/leads/${r.id}`} className="flex items-center gap-1 text-[11px] font-bold text-primary hover:underline">
                  پرونده <ChevronDown size={12} className="-rotate-90" />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


/* ─────────────────── جعبهٔ جستجو — key=<url q> تا با تغییر URL دوباره مقدار بگیرد ─────────────────── */
function SearchBox({ initial, onCommit }: { initial: string; onCommit: (v: string) => void }) {
  const [v, setV] = useState(initial);
  return (
    <div className="relative min-w-44 flex-1">
      <Search size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={v}
        onChange={(e) => {
          setV(e.target.value);
          onCommit(e.target.value);
        }}
        placeholder="نام، شماره موبایل یا یوزرنیم باسکول…"
        className="h-8 pr-8 text-xs"
      />
    </div>
  );
}
