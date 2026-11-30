'use client';

/**
 * کاربران منتظر دعوت — لیست عمودی حداکثر ۱۰ نفر با بالاترین امتیاز (خواستهٔ
 * مالک ۳۰-۱۱): کارشناسان فروش به‌جای استخرِ کامل فقط همین سرِ لیست را می‌بینند.
 * فیلتر استان/شهر انتخاب کاربر است و در مرورگرش می‌ماند تا «یک شهر را تمام
 * کند و برود سراغ بعدی». ثبت نتیجهٔ هر تماس، نفر بعدی را جایگزین می‌کند.
 */

import { useCallback, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Loader2, MapPin, RotateCcw, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { reportsApi } from '@/lib/importer/client';
import { marketingApi } from '@/lib/marketing/client';
import { WaitingCard } from '@/components/marketing/call-flow';
import { toFa } from '@/lib/format';

/** فیلتر استان/شهرِ کارشناس فروش — «توی کوکی انتخاب کاربر بمونه» */
const LS_GEO_KEY = 'marketing:waiting-geo';

function readSavedGeo(): { provinceId: string; cityId: string } {
  try {
    const raw = localStorage.getItem(LS_GEO_KEY);
    if (raw) {
      const v = JSON.parse(raw) as { provinceId?: string; cityId?: string };
      return { provinceId: v.provinceId ?? '', cityId: v.cityId ?? '' };
    }
  } catch {
    /* حالت خصوصی */
  }
  return { provinceId: '', cityId: '' };
}

function saveGeo(provinceId: string, cityId: string): void {
  try {
    localStorage.setItem(LS_GEO_KEY, JSON.stringify({ provinceId, cityId }));
  } catch {
    /* حالت خصوصی */
  }
}

export function WaitingList() {
  const sp = useSearchParams();

  // اولین بار: فیلتر ذخیره‌شده را به URL بیاور (بعد از تغییرِ خودِ کاربر URL منبع حقیقت است)
  useEffect(() => {
    const saved = readSavedGeo();
    if ((!sp.get('province') && !sp.get('city')) && (saved.provinceId || saved.cityId)) {
      const usp = new URLSearchParams();
      if (saved.provinceId) usp.set('province', saved.provinceId);
      if (saved.cityId) usp.set('city', saved.cityId);
      window.history.replaceState(null, '', `/marketing/waiting${usp.toString() ? `?${usp}` : ''}`);
      window.location.reload();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const provinceId = sp.get('province') ?? '';
  const cityId = sp.get('city') ?? '';

  const setGeo = useCallback(
    (patch: { province?: string; city?: string }) => {
      const next = { province: patch.province ?? provinceId, city: patch.city ?? cityId };
      saveGeo(next.province ?? '', next.city ?? '');
      const usp = new URLSearchParams();
      if (next.province) usp.set('province', next.province);
      if (next.city) usp.set('city', next.city);
      const qs = usp.toString();
      window.history.replaceState(null, '', `/marketing/waiting${qs ? `?${qs}` : ''}`);
      window.location.reload();
    },
    [provinceId, cityId],
  );

  const me = useQuery({ queryKey: ['crm', 'me'], queryFn: marketingApi.me });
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

  const waiting = useQuery({
    queryKey: ['crm', 'waiting', provinceId, cityId],
    queryFn: () =>
      marketingApi.waiting({
        provinceId: provinceId ? Number(provinceId) : undefined,
        cityId: cityId ? Number(cityId) : undefined,
      }),
    staleTime: 60_000,
  });

  const rows = waiting.data?.rows ?? [];
  const noCategories = me.data?.role === 'SUPPORTER' && (me.data.categoryNames?.length ?? 0) === 0;

  return (
    <div className="space-y-3">
      {/* سرتیتر */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Users size={19} className="text-emerald-600" /> کاربران منتظر دعوت
          </h1>
          <p className="text-xs text-muted-foreground">
            {noCategories
              ? 'دامنهٔ دسته‌ای برای شما ثبت نشده است'
              : `${waiting.data ? `${toFa(Math.min(10, rows.length))} نفر از ${toFa((waiting.data.total ?? 0).toLocaleString('fa-IR'))} کاربر دامنه — مرتب با بیشترین امتیاز` : 'مرتب با بیشترین امتیاز اهمیت'}`}
          </p>
        </div>
        <p className="hidden max-w-xs text-left text-[10px] leading-4 text-muted-foreground md:block">
          با ثبت نتیجهٔ هر تماس، نفر بعدی جایگزین می‌شود؛ جواب‌نداده‌ها سرجایشان می‌مانند تا دوباره زنگ بزنید.
        </p>
      </div>

      {/* فیلتر استان/شهر — انتخاب کارشناس فروش در مرورگرش می‌ماند */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border bg-secondary/30 p-2">
        <MapPin size={14} className="text-muted-foreground" />
        <Select value={provinceId || 'all'} onValueChange={(v) => setGeo({ province: v === 'all' ? '' : v, city: '' })}>
          <SelectTrigger className="h-8 w-36 text-xs" dir="rtl">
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

        <Select value={cityId || 'all'} onValueChange={(v) => setGeo({ city: v === 'all' ? '' : v })} disabled={!provinceId}>
          <SelectTrigger className="h-8 w-32 text-xs" dir="rtl">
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

        {(provinceId || cityId) && (
          <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs text-muted-foreground" onClick={() => setGeo({ province: '', city: '' })}>
            <RotateCcw size={12} /> پاک‌سازی فیلتر
          </Button>
        )}
        <span className="hidden text-[10px] text-muted-foreground lg:inline">— فیلتر در مرورگر شما می‌ماند: یک شهر را تمام کنید و بروید سراغ بعدی</span>
      </div>

      {/* کارشناس فروش بدون دسته */}
      {noCategories && (
        <p className="rounded-lg border border-dashed bg-amber-50/60 p-3 text-xs text-amber-700">
          هنوز دسته/زیرگروهی به شما سپده نشده — از مدیر بخواهید دامنهٔ شما را در «کارشناسان فروش» تعیین کند.
        </p>
      )}

      {/* لیست عمودی — حداکثر ۱۰ نفر */}
      {waiting.isLoading ? (
        <div className="grid min-h-64 place-items-center text-muted-foreground">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-xs">در حال محاسبهٔ امتیازها… (نتیجه تا یک ساعت کش می‌شود)</p>
          </div>
        </div>
      ) : waiting.error ? (
        <p className="rounded-lg border bg-rose-50 p-4 text-sm text-rose-700">خطا در بارگذاری لیست: {(waiting.error as Error)?.message}</p>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <p className="text-sm font-bold">کاربر منتظر دعوتی در این فیلتر نیست</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {provinceId || cityId ? 'فیلتر شهر/استان را بازتر کنید یا صبر کنید دامنه تازه شود.' : 'کاربران دامنهٔ شما همه در جریان دعوت‌اند — آفرین!'}
          </p>
        </div>
      ) : (
        <div className="grid gap-2 lg:grid-cols-2">
          {rows.map((row) => (
            <WaitingCard key={row.id} row={row} onRecorded={() => void waiting.refetch()} />
          ))}
        </div>
      )}

      {/* پانوشت */}
      {rows.length > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-dashed p-2.5 text-[11px] text-muted-foreground">
          <p>هر بار بیشتر از {toFa(10)} نفر نشان داده نمی‌شود — تماس بگیرید، نتیجه را ثبت کنید، نفر بعدی بیاید.</p>
          <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-[11px] text-primary" onClick={() => void waiting.refetch()}>
            <ArrowLeft size={12} className="rotate-180" /> تازه‌سازی
          </Button>
        </div>
      )}
    </div>
  );
}
