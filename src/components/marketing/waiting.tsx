'use client';

/**
 * «کاربران و دعوت» (بازطراحی ۱-۱۲-۴ — خواستهٔ مالک) — صفحهٔ تب‌دار جایگزینِ
 * تک‌تبِ «کاربران منتظر دعوت»: دنبال‌کردن کاربر از اولین تماس تا خرید بسته.
 *
 *   · تب ۱ «منتظر دعوت» — همان استخر سرنخ‌ها (امتیاز + فیلتر استان/شهر)
 *   · تب ۲ «وارد نشده» — لینک ارسال شده (تیکِ ارسال یا مرحلهٔ LINK_SENT)
 *     اما هنوز وارد نشده — مهم‌ترین تب: پیگیری «لینک را فرستادم، نیامدی»؛
 *     مالِ همین کارشناس (نه لزاماً زیرمجموعه)
 *   · تب ۳ «وارد شده» / تب ۴ «فعال شده» / تب ۵ «بدون پکیج» / تب ۶ «ویژه» —
 *     فقط زیرمجموعه‌های همین کارشناس (User.referredById)؛ مدیر بدونِ بازی،
 *     همهٔ کارشناس‌ها را با برچسب نام کارشناس می‌بیند.
 *
 * تیک «لینک ورود به پنل را ارسال کردم» در مدال ارسال لینک (call-flow) خورده
 * می‌شود؛ تب‌ها با GET /invite-tabs (شمارش + ۱۰۰ ردیف اخیر هر تب) می‌آیند.
 */

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  MapPin,
  PackageOpen,
  Phone,
  PhoneForwarded,
  RefreshCcw,
  Send,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { reportsApi } from '@/lib/importer/client';
import { marketingApi, type InviteTabRow, type WaitingRow, type WaitingResult } from '@/lib/marketing/client';
import { WaitingCard, PanelLinkDialog } from '@/components/marketing/call-flow';
import { toFa, timeAgoFa } from '@/lib/format';
import { cn } from '@/lib/utils';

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

/* ═══════════════ تعریف تب‌ها ═══════════════ */

type TabKey = 'waiting' | 'not-logged-in' | 'logged-in' | 'activated' | 'no-package' | 'vip';

const TAB_DEFS: { key: TabKey; label: string; Icon: typeof Phone; hint: string }[] = [
  { key: 'waiting', label: 'منتظر دعوت', Icon: PhoneForwarded, hint: 'استخر سرنخ‌ها — هنوز دعوتشان نکرده‌ایم؛ مرتب با امتیاز اهمیت' },
  { key: 'not-logged-in', label: 'وارد نشده', Icon: Clock, hint: 'لینک را فرستادیم اما هنوز وارد نشده — پیگیری‌شان کن' },
  { key: 'logged-in', label: 'وارد شده', Icon: UserCheck, hint: 'زیرمجموعه‌هایی که با لینک دعوت وارد آیمچ شده‌اند' },
  { key: 'activated', label: 'فعال شده', Icon: Zap, hint: 'وارد شده و خودشان قیمت/کالایشان را به‌روز کرده‌اند' },
  { key: 'no-package', label: 'بدون پکیج', Icon: PackageOpen, hint: 'وارد شده‌اند اما بسته‌ای نخریده‌اند — هدف فروش بسته' },
  { key: 'vip', label: 'ویژه', Icon: Crown, hint: 'بسته خریده‌اند — مشتریان پرداخت‌کننده' },
];

/* ═══════════════ صفحهٔ اصلی — تب‌بار + محتوای تب فعال ═══════════════ */

export function UsersAndInvites() {
  const sp = useSearchParams();

  const initialTab = (TAB_DEFS.find((t) => t.key === sp.get('tab'))?.key ?? 'waiting') as TabKey;
  const [tab, setTab] = useState<TabKey>(initialTab);

  const provinceId = sp.get('province') ?? '';
  const cityId = sp.get('city') ?? '';

  /** تعویض تب — URL (?tab=) هم تازه می‌شود تا با رفرش/اشتراک‌گذاری بماند؛ بدون ریلود */
  const switchTab = useCallback(
    (key: TabKey) => {
      setTab(key);
      const usp = new URLSearchParams(window.location.search);
      if (key === 'waiting') usp.delete('tab');
      else usp.set('tab', key);
      const qs = usp.toString();
      window.history.replaceState(null, '', `/marketing/waiting${qs ? `?${qs}` : ''}`);
    },
    [],
  );

  // اولین بار: فیلتر ذخیره‌شده را به URL بیاور (بعد از تغییرِ خودِ کاربر URL منبع حقیقت است)
  useEffect(() => {
    const saved = readSavedGeo();
    if ((!sp.get('province') && !sp.get('city')) && (saved.provinceId || saved.cityId)) {
      const usp = new URLSearchParams(window.location.search);
      if (saved.provinceId) usp.set('province', saved.provinceId);
      if (saved.cityId) usp.set('city', saved.cityId);
      window.history.replaceState(null, '', `/marketing/waiting${usp.toString() ? `?${usp}` : ''}`);
      window.location.reload();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** فیلتر استان/شهر — ?tab= در URL حفظ می‌شود؛ ریلود برای بازآوری کش سمت سرور */
  const setGeo = useCallback(
    (patch: { province?: string; city?: string }) => {
      const next = { province: patch.province ?? provinceId, city: patch.city ?? cityId };
      saveGeo(next.province ?? '', next.city ?? '');
      const usp = new URLSearchParams(window.location.search);
      if (next.province) usp.set('province', next.province);
      else usp.delete('province');
      if (next.city) usp.set('city', next.city);
      else usp.delete('city');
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

  /** تب ۱ — استخر منتظرها (همان /waiting) */
  const waiting = useQuery({
    queryKey: ['crm', 'waiting', provinceId, cityId],
    queryFn: () =>
      marketingApi.waiting({
        provinceId: provinceId ? Number(provinceId) : undefined,
        cityId: cityId ? Number(cityId) : undefined,
      }),
    staleTime: 60_000,
  });

  /** تب‌های ۲-۶ — واردنشده/واردشده/فعال/بدون‌پکیج/ویژه + شمارش‌ها (۱-۱۲-۴) */
  const inviteTabs = useQuery({
    queryKey: ['crm', 'invite-tabs'],
    queryFn: () => marketingApi.inviteTabs(),
    staleTime: 60_000,
  });

  const it = inviteTabs.data;
  const tabCount = (key: TabKey): number | null => {
    if (key === 'waiting') return waiting.data ? Number(waiting.data.total ?? 0) : null;
    const c = it?.counts;
    if (!c) return null;
    return (
      key === 'not-logged-in' ? c.notLoggedIn
      : key === 'logged-in' ? c.loggedIn
      : key === 'activated' ? c.activated
      : key === 'no-package' ? c.noPackage
      : c.vip
    );
  };
  const def = TAB_DEFS.find((t) => t.key === tab) ?? TAB_DEFS[0];

  return (
    <div className="space-y-3">
      {/* سرتیتر */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Users size={19} className="text-emerald-600" /> کاربران و دعوت
          </h1>
          <p className="text-xs text-muted-foreground">
            {def.hint}
            {it?.managerView ? ' — دید مدیر: همهٔ کارشناسان' : ''}
          </p>
        </div>
        <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs text-primary" onClick={() => { void inviteTabs.refetch(); void waiting.refetch(); }}>
          <RefreshCcw size={12} className="rotate-180" /> تازه‌سازی
        </Button>
      </div>

      {/* تب‌بار — موبایل: اسکرول افقی؛ دسکتاپ: ردیف جمع‌شونده */}
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <div className="flex min-w-max items-stretch gap-1.5">
          {TAB_DEFS.map((t) => {
            const active = t.key === tab;
            const c = tabCount(t.key);
            return (
              <button
                key={t.key}
                onClick={() => switchTab(t.key)}
                aria-current={active ? 'page' : undefined}
                title={t.hint}
                className={cn(
                  'flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors',
                  active
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                    : 'bg-background text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
                )}
              >
                <t.Icon size={14} className={active ? 'text-emerald-600' : 'text-muted-foreground/70'} />
                {t.label}
                {c != null && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                      active ? 'bg-emerald-600 text-white' : 'bg-secondary text-muted-foreground',
                    )}
                  >
                    {toFa(c > 999 ? '999+' : c)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* محتوای تب فعال */}
      {tab === 'waiting' ? (
        <WaitingTabContent
          meNoCategories={me.data?.role === 'SUPPORTER' && (me.data.categoryNames?.length ?? 0) === 0}
          waiting={waiting}
          provinces={provinces}
          cities={cities}
          provinceId={provinceId}
          cityId={cityId}
          setGeo={setGeo}
        />
      ) : inviteTabs.isLoading ? (
        <div className="grid min-h-64 place-items-center text-muted-foreground">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-xs">در حال محاسبهٔ تب‌های دعوت…</p>
          </div>
        </div>
      ) : inviteTabs.error ? (
        <p className="rounded-lg border bg-rose-50 p-4 text-sm text-rose-700">خطا در بارگذاری تب‌ها: {(inviteTabs.error as Error)?.message}</p>
      ) : (
        <InviteTabList
          rows={
            tab === 'not-logged-in' ? it?.notLoggedIn ?? []
            : tab === 'logged-in' ? it?.loggedIn ?? []
            : tab === 'activated' ? it?.activated ?? []
            : tab === 'no-package' ? it?.noPackage ?? []
            : it?.vip ?? []
          }
          tab={tab}
          managerView={it?.managerView ?? false}
        />
      )}
    </div>
  );
}

/* ═══════════════ تب ۱ — منتظر دعوت (همان لیست قبلی) ═══════════════ */

type WaitingQuery = UseQueryResult<WaitingResult>;
type GeoQuery = UseQueryResult<Awaited<ReturnType<typeof reportsApi.geo>>>;

function WaitingTabContent({
  meNoCategories,
  waiting,
  provinces,
  cities,
  provinceId,
  cityId,
  setGeo,
}: {
  meNoCategories: boolean;
  waiting: WaitingQuery;
  provinces: GeoQuery;
  cities: GeoQuery;
  provinceId: string;
  cityId: string;
  setGeo: (patch: { province?: string; city?: string }) => void;
}) {
  const rows: WaitingRow[] = waiting.data?.rows ?? [];

  return (
    <div className="space-y-3">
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
            پاک‌سازی فیلتر
          </Button>
        )}
      </div>

      {/* کارشناس فروش بدون دسته */}
      {meNoCategories && (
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
          <span>
            {toFa(Math.min(10, rows.length))} نفر از {toFa((waiting.data?.total ?? 0).toLocaleString('fa-IR'))} کاربر دامنه — مرتب با بیشترین ارزش دعوت
          </span>
          <Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-[11px] text-primary" onClick={() => void waiting.refetch()}>
            <RefreshCcw size={12} className="rotate-180" /> تازه‌سازی
          </Button>
        </div>
      )}
    </div>
  );
}

/* ═══════════════ تب‌های ۲-۶ — ردیف‌های دعوت ═══════════════ */

function InviteTabList({ rows, tab, managerView }: { rows: InviteTabRow[]; tab: TabKey; managerView: boolean }) {
  const [linkTarget, setLinkTarget] = useState<{ userId: string; leadId: string | null; name: string; phone: string } | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const openSend = (r: InviteTabRow) => {
    setLinkTarget({ userId: r.userId, leadId: r.leadId, name: r.name, phone: r.phone });
    setDialogOpen(true);
  };

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-10 text-center">
        <p className="text-sm font-bold">
          {tab === 'not-logged-in' && 'کاربری با لینک ارسال‌شده که هنوز وارد نشده باشد نیست'}
          {tab === 'logged-in' && 'هنوز زیرمجموعه‌ای با لینک دعوت وارد نشده است'}
          {tab === 'activated' && 'هنوز کاربری از زیرمجموعه‌های شما فعال نشده است'}
          {tab === 'no-package' && 'کاربرِ واردشدهٔ بدون بسته‌ای نیست — همه بسته خریده‌اند!'}
          {tab === 'vip' && 'هنوز زیرمجموعه‌ای بسته نخریده است'}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {tab === 'not-logged-in'
            ? 'بعد از «ارسال لینک» و زدن تیکِ ارسال، کاربر تا وارد نشده همین‌جا می‌ماند.'
            : 'با دعوت موفق و ورود کاربران، این تب پر می‌شود.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="grid gap-2 lg:grid-cols-2">
        {rows.map((r) => (
          <InviteRow key={r.userId} row={r} tab={tab} managerView={managerView} onSend={() => openSend(r)} />
        ))}
      </div>
      {rows.length >= 100 && (
        <p className="rounded-lg border border-dashed p-2 text-center text-[11px] text-muted-foreground">
          ۱۰۰ نفرِ اخیر نمایش داده می‌شود — قدیمی‌ترها از پروندهٔ سرنخ‌ها قابل پیگیری‌اند.
        </p>
      )}
      <PanelLinkDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        target={linkTarget}
      />
    </div>
  );
}

/** ردیف تب دعوت — نام/شهر + برچسب وضعیتِ تب + اقدام‌ها (تماس/پرونده/ارسال لینک/کاتالوگ) */
function InviteRow({
  row,
  tab,
  managerView,
  onSend,
}: {
  row: InviteTabRow;
  tab: TabKey;
  managerView: boolean;
  onSend: () => void;
}) {
  const qc = useQueryClient();

  /** تیکِ جاافتاده — لینک ساخته/ارسال شده اما تیک مدال خورده نشده */
  const tick = useMutation({
    mutationFn: () => marketingApi.linkSent(row.leadId!),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['crm'] });
      void qc.invalidateQueries({ queryKey: ['marketing'] });
    },
  });

  return (
    <div className="rounded-xl border bg-background p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-[10px] font-bold text-muted-foreground">
            {(row.name || row.phone).slice(0, 2)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold leading-5">{row.name || 'بی‌نام'}</p>
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <MapPin size={10} className="shrink-0" />
              <span className="truncate">{row.provinceName ?? '—'} / {row.cityName ?? '—'}</span>
              {row.adsCount > 0 && <span className="hidden sm:inline">· {toFa(row.adsCount)} آگهی</span>}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {/* برچسب وضعیت — مخصوص هر تب */}
          {tab === 'not-logged-in' &&
            (row.linkSentAt ? (
              <Badge variant="outline" className="gap-1 border-emerald-200 bg-emerald-50 text-emerald-700">
                <CheckCircle2 size={11} /> تیک ارسال · {row.sentAt ? timeAgoFa(row.sentAt) : ''}
              </Badge>
            ) : (
              <Badge variant="outline" className="border-orange-200 bg-orange-100 text-orange-700">لینک ساخته شده — تیک نخورده</Badge>
            ))}
          {tab === 'logged-in' && (
            <Badge variant="outline" className="border-sky-200 bg-sky-50 text-sky-700">
              آخرین ورود: {row.lastLoginAt ? timeAgoFa(row.lastLoginAt) : '—'}
            </Badge>
          )}
          {tab === 'activated' && (
            <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
              آخرین فعالیت: {row.activeAt ? timeAgoFa(row.activeAt) : '—'}
            </Badge>
          )}
          {tab === 'no-package' && (
            <Badge variant="outline" className="border-orange-200 bg-orange-50 text-orange-700">
              بدون بسته{row.lastLoginAt ? ` — آخرین ورود ${timeAgoFa(row.lastLoginAt)}` : ''}
            </Badge>
          )}
          {tab === 'vip' && (
            <Badge variant="outline" className="gap-1 border-amber-200 bg-amber-50 text-amber-700">
              <Crown size={11} /> {row.packageTitle ?? 'بستهٔ خریده'}{row.purchasesTotal > 0 ? ` · ${toFa(row.purchasesTotal.toLocaleString('fa-IR'))} تومان` : ''}
            </Badge>
          )}
          {managerView && row.supporterName && (
            <span className="text-[10px] text-muted-foreground">کارشناس: {row.supporterName}</span>
          )}
        </div>
      </div>

      {/* اقدام‌ها — تماس/پرونده/ارسال لینک (تب ۲)/تیک جاافتاده/کاتالوگ */}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:flex">
        <a
          href={`tel:${row.phone}`}
          className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
        >
          <Phone size={14} /> تماس
        </a>
        {row.leadId ? (
          <Link
            href={`/marketing/leads/${row.leadId}`}
            className="flex h-9 items-center justify-center gap-1.5 rounded-lg border bg-background px-3 text-xs font-bold text-primary transition-colors hover:bg-secondary/60"
          >
            پرونده
          </Link>
        ) : (
          <span className="flex h-9 items-center justify-center rounded-lg border border-dashed px-3 text-[11px] text-muted-foreground" title="سرنخی برای این کاربر ساخته نشده">
            پرونده‌ای نیست
          </span>
        )}
        {tab === 'not-logged-in' &&
          (row.linkSentAt ? (
            <Button size="sm" variant="outline" className="h-9 gap-1.5 bg-sky-600 text-xs text-white hover:bg-sky-700" onClick={onSend}>
              <Send size={13} /> ارسال دوباره
            </Button>
          ) : (
            <>
              <Button size="sm" variant="outline" className="h-9 gap-1.5 bg-sky-600 text-xs text-white hover:bg-sky-700" onClick={onSend}>
                <Send size={13} /> ارسال لینک
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-9 gap-1.5 text-xs text-orange-700"
                disabled={tick.isPending}
                title="لینک را از جای دیگری فرستادید؟ همین‌جا تیک «ارسال کردم» را ثبت کنید"
                onClick={() => tick.mutate()}
              >
                {tick.isPending ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} ثبت تیک ارسال
              </Button>
            </>
          ))}
        {row.catalogPublicId && tab !== 'not-logged-in' ? (
          <Link
            href={`/c/${row.catalogPublicId}`}
            target="_blank"
            rel="noopener"
            className="flex h-9 items-center justify-center gap-1.5 rounded-lg border bg-background px-3 text-xs font-bold text-primary transition-colors hover:bg-secondary/60"
            title="کاتالوگ عمومی این فروشنده در تب جدید"
          >
            <BookOpen size={13} /> کاتالوگ
          </Link>
        ) : null}
      </div>
    </div>
  );
}
