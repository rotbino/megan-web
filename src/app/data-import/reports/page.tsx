'use client';

/**
 * داشبورد گزارش آگهی‌ها (۲۹-۱۱) — «دیتا ایمپورت → داشبورد گزارش».
 *
 * همهٔ گزارش‌های ممیزی آگهی‌ها (آن‌هایی که در بررسی ناهمخوانی ۵۵٬۷۷۸ فروشنده /
 * ۶۲٬۸۱۱ آگهی استخراج شد) حالا همیشه زنده و یک‌جا:
 *   • KPIها: کل کاربران/آگهی/عکس، آگهی‌به‌کاربر، فروشندگان دارای/بدون آگهی،
 *     بسته‌های فعال، هرگزواردنشده‌ها…
 *   • نمودارها: هیستوگرام آگهی‌به‌کاربر (سطل‌های ۰/۱/۲/۳-۵/…/۱۰۰+)، بسته‌های
 *     پاسکال، وضعیت آگهی‌ها، منبع کاربران، ۱۰ دستهٔ پرآگهی، رشد ماهانه،
 *     کهنگی قیمت، پوشش تصویر.
 *   • پراکندگی‌ها (۳۰-۱۱): کاربران/آگهی‌ها به تفکیک استان (کلیک = نمودار
 *     شهرهای همان استان) و به تفکیک گروه‌های اصلی کالا (کلیک = زیرگروه‌ها؛
 *     دریل چندسطحی با بردکرامب)؛ آپدیت قیمت‌ها در ۱..۱۲ ماه اخیر با دریل
 *     کاربرانِ مرتب از جدیدترین مهر قیمت.
 *   • دریل‌داون: کلیک روی خیلی از تکه‌ها → لیست کاربران/آگهی‌های همان تکه با
 *     صفحه‌بندی (Sheet کنار صفحه) — مثلاً «کاربران دارای بسته فعال».
 * بک‌اند: GET importer/reports/{overview,users,ads,geo,categories,price-updates} — کش ۲ دقیقه‌ای.
 */

import { useState } from 'react';
import { imgSrc } from '@/lib/image-host';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  BadgeCheck,
  Boxes,
  CalendarClock,
  Camera,
  ChartColumnBig,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Crown,
  ImageOff,
  Loader2,
  LogIn,
  MapPin,
  PackageCheck,
  PackageX,
  PencilLine,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  Users,
  Video,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  reportsApi,
  type CategoryReport,
  type GeoReport,
  type GeoReportRow,
  type PriceUpdatesReport,
  type ReportAdRow,
  type ReportUserRow,
  type ReportsOverview,
  type ReportsPage,
} from '@/lib/importer/client';
import { dateFa, priceFa, toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

/* ─── پالت نمودارها — هم‌خانوادهٔ نقره‌ای/سبز برند ─── */
const C = {
  primary: '#64748b',
  deep: '#556376',
  silver: '#9aa6b5',
  success: '#0e9f6e',
  amber: '#d97706',
  sky: '#0284c7',
  rose: '#be123c',
  slate: '#a8b0bb',
  teal: '#0d9488',
};
const STATUS_COLORS: Record<string, string> = {
  confirmed: C.success,
  pending: C.amber,
  rejected: C.rose,
  deleted: C.slate,
};

/* ─── حالت دریل‌داون ─── */
interface Drill {
  kind: 'users' | 'ads';
  segment: string;
  title: string;
  hint?: string;
}

/* ═════════════════ اجزای کوچک ═════════════════ */

function pct(n: number, total: number): string {
  if (!total) return '۰٪';
  return `${toFa(Math.round((n / total) * 1000) / 10)}٪`;
}

function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  color,
  onClick,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  color?: string;
  onClick?: () => void;
}) {
  const interactive = !!onClick;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!interactive}
      className={cn(
        'group relative overflow-hidden rounded-xl border bg-card p-3.5 text-right transition-shadow',
        interactive && 'cursor-pointer hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary',
        !interactive && 'cursor-default',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
          <p className="mt-1 text-xl font-extrabold tabular-nums leading-7">{value}</p>
          {hint ? <p className="mt-0.5 text-[10px] leading-4 text-muted-foreground">{hint}</p> : null}
        </div>
        <span
          className="grid size-8 shrink-0 place-items-center rounded-lg"
          style={{ background: `${color ?? C.primary}18`, color: color ?? C.primary }}
        >
          <Icon size={16} />
        </span>
      </div>
      {interactive ? (
        <span className="pointer-events-none absolute bottom-2 left-2 text-[9px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
          دیدن لیست ←
        </span>
      ) : null}
    </button>
  );
}

function ChartCard({
  title,
  subtitle,
  icon: Icon,
  children,
  badge,
}: {
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  children: React.ReactNode;
  badge?: string;
}) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-primary/10 text-primary">
            <Icon size={15} />
          </span>
          <div>
            <h3 className="text-[13px] font-extrabold leading-5">{title}</h3>
            {subtitle ? <p className="text-[10px] text-muted-foreground">{subtitle}</p> : null}
          </div>
        </div>
        {badge ? <Badge variant="secondary" className="text-[10px]">{badge}</Badge> : null}
      </div>
      {children}
    </section>
  );
}

function UsersCell({ user }: { user: ReportUserRow }) {
  const initial = (user.name || user.userName || '؟').trim().charAt(0);
  return (
    <div className="flex items-center gap-2">
      <Avatar className="size-8">
        {user.avatarUrl ? <AvatarImage src={imgSrc(user.avatarUrl)} alt={user.name} /> : null}
        <AvatarFallback className="text-[11px]">{initial}</AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate text-[12px] font-bold leading-4">{user.name || user.userName}</p>
        <p className="text-[10px] leading-4 text-muted-foreground" dir="ltr">{user.phone}</p>
      </div>
    </div>
  );
}

/* ═════════════════ دریل‌داون (Sheet) ═════════════════ */

type DrillPage = ReportsPage<ReportUserRow> | ReportsPage<ReportAdRow>;

function DrillTable({ drill, onClose }: { drill: Drill; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const { data, isLoading, isFetching } = useQuery<DrillPage, Error>({
    queryKey: ['report-drill', drill.kind, drill.segment, page],
    queryFn: async (): Promise<DrillPage> =>
      drill.kind === 'users'
        ? reportsApi.users(drill.segment, page, pageSize)
        : reportsApi.ads(drill.segment, page, pageSize),
    placeholderData: (prev) => prev,
  });

  const total = data?.total ?? 0;
  const pageCount = data?.pageCount ?? 1;
  const userRows = drill.kind === 'users' ? ((data?.rows ?? []) as ReportUserRow[]) : [];
  const adRows = drill.kind === 'ads' ? ((data?.rows ?? []) as ReportAdRow[]) : [];

  return (
    <SheetContent dir="rtl" side="left" className="flex w-full flex-col gap-0 sm:max-w-2xl">
      <SheetHeader dir="rtl" className="border-b pb-3 text-right">
        <SheetTitle className="text-[14px]">{drill.title}</SheetTitle>
        <SheetDescription className="text-[11px]">
          {drill.hint ? `${drill.hint} — ` : ''}
          {toFa(total)} مورد
        </SheetDescription>
      </SheetHeader>

      <div className="flex-1 overflow-hidden">
        {isLoading ? (
          <div className="grid h-full place-items-center">
            <Loader2 className="size-7 animate-spin text-muted-foreground" />
          </div>
        ) : (drill.kind === 'users' ? userRows : adRows).length === 0 ? (
          <div className="grid h-full place-items-center text-[12px] text-muted-foreground">
            موردی نیست
          </div>
        ) : (
          <ScrollArea className="h-full" dir="rtl">
            <div className="px-4 pb-2">
              {drill.kind === 'users'
                ? userRows.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-3 border-b py-2.5 last:border-0"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <UsersCell user={u} />
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {u.isPremium ? (
                          <Badge className="gap-1 bg-amber-100 text-[10px] text-amber-800 hover:bg-amber-100">
                            <Crown size={10} /> {u.packageTitle ?? 'ویژه'}
                          </Badge>
                        ) : null}
                        {u.failedImport ? (
                          <Badge variant="destructive" className="text-[10px]">شکست ایمپورت</Badge>
                        ) : null}
                        <Badge variant="secondary" className="text-[10px] tabular-nums">
                          {toFa(u.productsCount)} آگهی
                        </Badge>
                        {u.lastPriceUpdateAt ? (
                          <Badge
                            variant="outline"
                            className="gap-1 text-[10px] tabular-nums"
                            style={{ color: C.amber, borderColor: `${C.amber}55` }}
                            title="آخرین به‌روزشدن قیمت در این پنجره"
                          >
                            <CircleDollarSign size={10} />
                            {toFa(u.priceUpdatedCount ?? 0)} به‌روزشده · {dateFa(u.lastPriceUpdateAt)}
                          </Badge>
                        ) : null}
                        <span className="hidden text-[10px] text-muted-foreground sm:block">
                          {u.lastLoginAt ? `ورود: ${dateFa(u.lastLoginAt)}` : 'بدون ورود'}
                        </span>
                      </div>
                    </div>
                  ))
                : adRows.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between gap-3 border-b py-2.5 last:border-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-bold leading-5">{a.name}</p>
                        <p className="text-[10px] leading-4 text-muted-foreground">
                          {a.categoryName ?? '—'}
                          {' · '}
                          {a.ownerUserName ?? '—'}
                          {a.minSalePrice > 0 ? ` · ${priceFa(a.minSalePrice)}` : ' · تماس بگیرید'}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {a.isLadder || a.isElevated ? (
                          <Badge variant="outline" className="gap-1 text-[10px]">
                            <TrendingUp size={10} /> {a.isLadder ? 'نردبان' : 'ویژه'}
                          </Badge>
                        ) : null}
                        <Badge
                          className="text-[10px]"
                          style={{
                            background: `${STATUS_COLORS[a.status] ?? C.primary}1a`,
                            color: STATUS_COLORS[a.status] ?? C.primary,
                          }}
                        >
                          {a.statusLabel}
                        </Badge>
                        <Badge variant="secondary" className="gap-1 text-[10px] tabular-nums">
                          <Camera size={10} /> {toFa(a.photosCount)}
                        </Badge>
                      </div>
                    </div>
                  ))}
            </div>
          </ScrollArea>
        )}
      </div>

      <div dir="rtl" className="flex items-center justify-between border-t px-4 py-3">
        <p className="text-[11px] text-muted-foreground tabular-nums">
          صفحهٔ {toFa(page)} از {toFa(Math.max(1, pageCount))}
        </p>
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" className="h-8 rounded-md text-[11px]" onClick={onClose}>
            بستن
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 rounded-md"
            disabled={page <= 1 || isFetching}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronRight size={14} />
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 rounded-md"
            disabled={page >= pageCount || isFetching}
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
          >
            <ChevronLeft size={14} />
          </Button>
        </div>
      </div>
    </SheetContent>
  );
}

/* ═════════════════ پراکندگی‌های ۳۰-۱۱ ═════════════════ */

/** متریک یک نمودار پراکندگی */
interface Metric {
  key: 'users' | 'ads';
  label: string;
  color: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

/** نمودار میله‌ای افقی HTML — هر میله: نام + طول نسبی + تعداد و درصد + دکمهٔ لیست */
function DispersionRows({
  rows,
  metric,
  onRow,
  onList,
  rowHint,
  listHint,
}: {
  rows: { id: number; name: string; users: number; userPercent: number; ads: number; adPercent: number }[];
  metric: Metric;
  onRow: (row: { id: number; name: string }) => void;
  onList: (row: { id: number; name: string }) => void;
  rowHint: (row: { id: number; name: string; childrenCount?: number }) => string;
  listHint: string;
}) {
  const Icon = metric.icon;
  const max = Math.max(1, ...rows.map((r) => (metric.key === 'users' ? r.users : r.ads)));
  if (rows.length === 0) {
    return <p className="py-6 text-center text-[11.5px] text-muted-foreground">موردی نیست</p>;
  }
  return (
    <div className="max-h-[420px] space-y-1 overflow-y-auto pl-1 pt-1">
      {rows.map((r) => {
        const value = metric.key === 'users' ? r.users : r.ads;
        const percent = metric.key === 'users' ? r.userPercent : r.adPercent;
        return (
          <div
            key={r.id}
            role="button"
            tabIndex={0}
            onClick={() => onRow(r)}
            onKeyDown={(e) => e.key === 'Enter' && onRow(r)}
            title={rowHint(r)}
            className="group flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 transition-colors hover:bg-primary/5"
          >
            <span className="w-[128px] shrink-0 text-[11px] font-medium leading-4 break-words">{r.name}</span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted" dir="rtl">
              <span
                className="block h-full rounded-full transition-all"
                style={{ width: `${Math.max(1.5, (value / max) * 100)}%`, background: metric.color }}
              />
            </span>
            <span className="w-[86px] shrink-0 text-left text-[11px] font-bold tabular-nums leading-4">
              {toFa(value)}
              <span className="mr-0.5 text-[9px] font-normal text-muted-foreground">
                {toFa(Math.round(percent * 10) / 10)}٪
              </span>
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onList(r);
              }}
              title={listHint}
              aria-label={listHint}
              className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground opacity-60 transition-all hover:bg-primary/10 hover:text-primary hover:opacity-100"
            >
              <Icon size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/** سربرگ بخش دریل‌شده — بردکرامب مسیر + دکمهٔ بازگشت */
function DrillHeader({
  crumbs,
  onBack,
  scopeLabel,
}: {
  crumbs: { id: number | null; name: string; onClick?: () => void }[];
  onBack: () => void;
  scopeLabel?: string;
}) {
  return (
    <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-bold transition-colors hover:border-primary/40 hover:bg-primary/5"
      >
        <ChevronRight size={12} /> {crumbs.length > 1 ? 'سطح بالاتر' : 'همه'}
      </button>
      {crumbs.map((c, i) => (
        <span key={`${c.id ?? 'root'}-${i}`} className="flex items-center gap-1">
          <ChevronLeft size={10} className="text-muted-foreground" />
          {c.onClick ? (
            <button
              type="button"
              onClick={c.onClick}
              className="rounded px-1 text-[10.5px] text-muted-foreground transition-colors hover:text-primary hover:underline"
            >
              {c.name}
            </button>
          ) : (
            <span className="px-1 text-[10.5px] font-bold">{c.name}</span>
          )}
        </span>
      ))}
      {scopeLabel ? (
        <Badge variant="secondary" className="mr-auto text-[9.5px]">{scopeLabel}</Badge>
      ) : null}
    </div>
  );
}

function SectionSpinner() {
  return (
    <div className="grid h-[200px] place-items-center">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  );
}

/* ─── بخش پراکندگی جغرافیایی: دو نمودار (کاربران/آگهی‌ها) با دریل استان→شهر ─── */
function GeoSection({
  openUsers,
  openAds,
}: {
  openUsers: (segment: string, title: string, hint?: string) => void;
  openAds: (segment: string, title: string, hint?: string) => void;
}) {
  const [province, setProvince] = useState<{ id: number; name: string } | null>(null);
  const { data, isLoading } = useQuery<GeoReport, Error>({
    queryKey: ['importer-reports', 'geo', province?.id ?? 'provinces'],
    queryFn: () => reportsApi.geo(province?.id ?? undefined),
    staleTime: 60_000,
  });

  const usersMetric: Metric = { key: 'users', label: 'کاربران', color: C.primary, icon: Users };
  const adsMetric: Metric = { key: 'ads', label: 'آگهی‌ها', color: C.deep, icon: Boxes };

  const drillUsers = (row: { id: number; name: string }) => {
    // کارت کاربران: در سطح استان، میله = دریل به شهرها؛ در سطح شهر = لیست کاربران شهر
    if (province == null) setProvince({ id: row.id, name: row.name });
    else openUsers(`geo-c-${row.id}`, `کاربران شهر ${row.name}`, `استان ${province.name}`);
  };
  const listUsers = (row: { id: number; name: string }) =>
    openUsers(
      province == null ? `geo-p-${row.id}` : `geo-c-${row.id}`,
      province == null ? `کاربران استان ${row.name}` : `کاربران شهر ${row.name}`,
    );
  const drillAds = (row: { id: number; name: string }) => {
    if (province == null) setProvince({ id: row.id, name: row.name });
    else openAds(`geo-c-${row.id}`, `آگهی‌های شهر ${row.name}`, `استان ${province.name}`);
  };
  const listAds = (row: { id: number; name: string }) =>
    openAds(
      province == null ? `geo-p-${row.id}` : `geo-c-${row.id}`,
      province == null ? `آگهی‌های استان ${row.name}` : `آگهی‌های شهر ${row.name}`,
    );

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <ChartCard
        title={`پراکندگی کاربران در ${province ? `شهرهای استان ${province.name}` : 'استان‌ها'}`}
        subtitle={`از بیشترین به کمترین — کلیک روی میله ${province ? 'لیست کاربران شهر' : 'نمودار شهرهای همان استان'}؛ آیکون = لیست کاربران ${province ? 'شهر' : 'استان'}`}
        icon={MapPin}
        badge={data ? `${toFa(data.totals.users)} کاربر` : undefined}
      >
        {province ? (
          <DrillHeader
            crumbs={[
              { id: null, name: 'همهٔ استان‌ها', onClick: () => setProvince(null) },
              { id: province.id, name: province.name },
            ]}
            onBack={() => setProvince(null)}
            scopeLabel={`درصد نسبت به کاربران استان ${province.name}`}
          />
        ) : null}
        {isLoading ? (
          <SectionSpinner />
        ) : data ? (
          <DispersionRows
            rows={[...data.rows].sort((a, b) => b.users - a.users)}
            metric={usersMetric}
            onRow={drillUsers}
            onList={listUsers}
            rowHint={() => (province == null ? 'نمودار شهرهای این استان' : 'لیست کاربران این شهر')}
            listHint="لیست کاربران"
          />
        ) : null}
        {data && (data.unknown.users > 0 || data.unknown.ads > 0) ? (
          <p className="mt-1 border-t pt-1 text-[10px] text-muted-foreground">
            بدون {province ? 'شهر معتبر' : 'استان'}: {toFa(data.unknown.users)} کاربر / {toFa(data.unknown.ads)} آگهی
          </p>
        ) : null}
      </ChartCard>

      <ChartCard
        title={`پراکندگی آگهی‌ها در ${province ? `شهرهای استان ${province.name}` : 'استان‌ها'}`}
        subtitle={`از بیشترین به کمترین — کلیک روی میله ${province ? 'لیست آگهی‌های شهر' : 'نمودار شهرهای همان استان'}؛ آیکون = لیست آگهی‌های ${province ? 'شهر' : 'استان'}`}
        icon={Boxes}
        badge={data ? `${toFa(data.totals.ads)} آگهی` : undefined}
      >
        {province ? (
          <DrillHeader
            crumbs={[
              { id: null, name: 'همهٔ استان‌ها', onClick: () => setProvince(null) },
              { id: province.id, name: province.name },
            ]}
            onBack={() => setProvince(null)}
            scopeLabel={`درصد نسبت به آگهی‌های استان ${province.name}`}
          />
        ) : null}
        {isLoading ? (
          <SectionSpinner />
        ) : data ? (
          <DispersionRows
            rows={[...data.rows].sort((a, b) => b.ads - a.ads)}
            metric={adsMetric}
            onRow={drillAds}
            onList={listAds}
            rowHint={(r) => (province == null ? `نمودار شهرهای ${r.name}` : `لیست آگهی‌های ${r.name}`)}
            listHint="لیست آگهی‌ها"
          />
        ) : null}
      </ChartCard>
    </div>
  );
}

/* ─── بخش پراکندگی دسته‌ای: دو نمودار (کاربران/آگهی‌ها) با دریل گروه→زیرگروه ─── */
function CategorySection({
  openUsers,
  openAds,
}: {
  openUsers: (segment: string, title: string, hint?: string) => void;
  openAds: (segment: string, title: string, hint?: string) => void;
}) {
  const [node, setNode] = useState<{ id: number; name: string } | null>(null);
  const { data, isLoading } = useQuery<CategoryReport, Error>({
    queryKey: ['importer-reports', 'categories', node?.id ?? 'root'],
    queryFn: () => reportsApi.categories(node?.id ?? undefined),
    staleTime: 60_000,
  });

  const usersMetric: Metric = { key: 'users', label: 'فروشندگان', color: C.success, icon: Users };
  const adsMetric: Metric = { key: 'ads', label: 'آگهی‌ها', color: C.sky, icon: Boxes };

  const drillUsers = (row: { id: number; name: string }) => {
    if ((row as { childrenCount?: number }).childrenCount && (row as { childrenCount?: number }).childrenCount! > 0) {
      setNode({ id: row.id, name: row.name });
    } else {
      openUsers(`cat-user-${row.id}`, `کاربران گروه «${row.name}»`, 'فروشندگان دارای آگهی در همین زیردرخت');
    }
  };
  const drillAds = (row: { id: number; name: string }) => {
    if ((row as { childrenCount?: number }).childrenCount && (row as { childrenCount?: number }).childrenCount! > 0) {
      setNode({ id: row.id, name: row.name });
    } else {
      openAds(`cat-tree-${row.id}`, `آگهی‌های گروه «${row.name}»`, 'کل زیردرخت این گروه');
    }
  };

  const crumbs = (data?.path ?? []).map((p, i, arr) => ({
    id: p.id,
    name: p.name,
    onClick: i < arr.length - 1 ? () => setNode({ id: p.id, name: p.name }) : undefined,
  }));
  const header = node && data ? (
    <DrillHeader
      crumbs={[{ id: null, name: 'همهٔ گروه‌ها', onClick: () => setNode(null) }, ...crumbs]}
      onBack={() => {
        const parent = data.path[data.path.length - 2];
        if (parent) setNode({ id: parent.id, name: parent.name });
        else setNode(null);
      }}
    />
  ) : null;

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <ChartCard
        title={`پراکندگی کاربران در ${node ? `زیرگروه‌های «${node.name}»` : 'گروه‌های اصلی کالا'}`}
        subtitle={`فروشندهٔ یکتای دارای آگهی در زیردرخت — کلیک روی میله ${node ? 'ادامهٔ دریل یا لیست' : 'زیرگروه‌های همان گروه'}؛ آیکون = لیست کاربران`}
        icon={Boxes}
        badge={data ? `${toFa(data.totals.users)} فروشنده` : undefined}
      >
        {header}
        {isLoading ? (
          <SectionSpinner />
        ) : data ? (
          <DispersionRows
            rows={
              [...data.rows].sort((a, b) => b.users - a.users) as {
                id: number;
                name: string;
                users: number;
                userPercent: number;
                ads: number;
                adPercent: number;
                childrenCount?: number;
              }[]
            }
            metric={usersMetric}
            onRow={drillUsers}
            onList={(r) => openUsers(`cat-user-${r.id}`, `کاربران گروه «${r.name}»`, 'فروشندگان دارای آگهی در همین زیردرخت')}
            rowHint={(r) =>
              (r.childrenCount ?? 0) > 0 ? `زیرگروه‌های «${r.name}»` : `کاربران گروه «${r.name}»`
            }
            listHint="لیست کاربران گروه"
          />
        ) : null}
        {data && data.unknown > 0 ? (
          <p className="mt-1 border-t pt-1 text-[10px] text-muted-foreground">
            آگهی بدون دسته/خارج از درخت: {toFa(data.unknown)}
          </p>
        ) : null}
      </ChartCard>

      <ChartCard
        title={`پراکندگی آگهی‌ها در ${node ? `زیرگروه‌های «${node.name}»` : 'گروه‌های اصلی کالا'}`}
        subtitle={`از بیشترین به کمترین — کلیک روی میله ${node ? 'ادامهٔ دریل یا لیست' : 'زیرگروه‌های همان گروه'}؛ آیکون = لیست آگهی‌های زیردرخت`}
        icon={TrendingUp}
        badge={data ? `${toFa(data.totals.ads)} آگهی` : undefined}
      >
        {header}
        {isLoading ? (
          <SectionSpinner />
        ) : data ? (
          <DispersionRows
            rows={
              [...data.rows].sort((a, b) => b.ads - a.ads) as {
                id: number;
                name: string;
                users: number;
                userPercent: number;
                ads: number;
                adPercent: number;
                childrenCount?: number;
              }[]
            }
            metric={adsMetric}
            onRow={drillAds}
            onList={(r) => openAds(`cat-tree-${r.id}`, `آگهی‌های گروه «${r.name}»`, 'کل زیردرخت این گروه')}
            rowHint={(r) => ((r.childrenCount ?? 0) > 0 ? `زیرگروه‌های «${r.name}»` : `آگهی‌های «${r.name}»`)}
            listHint="لیست آگهی‌های گروه"
          />
        ) : null}
      </ChartCard>
    </div>
  );
}

/* ─── بخش آپدیت قیمت‌ها: ۱۲ میله (۱..۱۲ ماه اخیر) + دریل کاربران مرتب از جدیدترین ─── */
function PriceUpdateSection({
  openUsers,
}: {
  openUsers: (segment: string, title: string, hint?: string) => void;
}) {
  const { data, isLoading } = useQuery<PriceUpdatesReport, Error>({
    queryKey: ['importer-reports', 'price-updates'],
    queryFn: reportsApi.priceUpdates,
    staleTime: 60_000,
  });

  const chartData =
    data?.buckets.map((b) => ({
      name: `${toFa(b.months)} ماه`,
      count: b.count,
      months: b.months,
      percent: b.percent,
    })) ?? [];
  const first = data?.buckets[0];
  const last = data?.buckets[data.buckets.length - 1];

  return (
    <ChartCard
      title="آپدیت قیمت‌ها در ماه‌های اخیر"
      subtitle="پنجره‌های تجمعی (۱ ماه اخیر…۱۲ ماه اخیر) — کلیک روی میله = کاربرانی که در آن پنجره قیمت به‌روزشده‌اند، از جدیدترین مهر قیمت به قدیمی‌ترین"
      icon={CircleDollarSign}
      badge={data ? `${toFa(data.totalProducts)} آگهی` : undefined}
    >
      {isLoading ? (
        <SectionSpinner />
      ) : data && first && last ? (
        <>
          <div className="mb-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border bg-muted/40 px-2 py-1.5">
              <p className="text-[10px] text-muted-foreground">۱ ماه اخیر</p>
              <p className="text-[13px] font-extrabold tabular-nums">
                {toFa(first.count)} <span className="text-[9.5px] font-normal text-muted-foreground">{toFa(first.percent)}٪</span>
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 px-2 py-1.5">
              <p className="text-[10px] text-muted-foreground">۱۲ ماه اخیر</p>
              <p className="text-[13px] font-extrabold tabular-nums">
                {toFa(last.count)} <span className="text-[9.5px] font-normal text-muted-foreground">{toFa(last.percent)}٪</span>
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 px-2 py-1.5">
              <p className="text-[10px] text-muted-foreground">بدون تغییر در ۱۲ ماه</p>
              <p className="text-[13px] font-extrabold tabular-nums">
                {toFa(Math.max(0, data.totalProducts - last.count))}
                <span className="text-[9.5px] font-normal text-muted-foreground">
                  {toFa(Math.round((100 - last.percent) * 10) / 10)}٪
                </span>
              </p>
            </div>
          </div>
          <ChartContainer
            config={{ count: { label: 'آگهی', color: C.amber } }}
            className="aspect-auto h-[220px] w-full [&_.recharts-bar-rectangle]:cursor-pointer"
          >
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#e9ebef" />
              <XAxis dataKey="name" reversed tick={{ fontSize: 9.5 }} tickLine={false} axisLine={false} interval={0} />
              <YAxis
                orientation="right"
                tick={{ fontSize: 10 }}
                tickLine={false}
                axisLine={false}
                width={45}
                tickFormatter={(v: number) => toFa(v)}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar
                dataKey="count"
                fill={C.amber}
                radius={[4, 4, 0, 0]}
                minPointSize={3}
                onClick={(entry: unknown) => {
                  const d = entry as { payload?: { months?: number; name?: string; count?: number } };
                  const m = d?.payload?.months;
                  if (m) {
                    openUsers(
                      `price-update-${m}`,
                      `کاربرانی که قیمت را در ${toFa(m)} ماه اخیر به‌روزشده‌اند`,
                      `مرتب از جدیدترین مهر قیمت به قدیمی‌ترین — ${toFa(d?.payload?.count ?? 0)} آگهی در این پنجره`,
                    );
                  }
                }}
              />
            </BarChart>
          </ChartContainer>
        </>
      ) : null}
    </ChartCard>
  );
}

/* ═════════════════ صفحهٔ اصلی ═════════════════ */

export default function ReportsDashboardPage() {
  const [drill, setDrill] = useState<Drill | null>(null);
  const { data: ov, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['importer-reports', 'overview'],
    queryFn: reportsApi.overview,
    staleTime: 60_000,
  });

  if (isLoading) {
    return (
      <div className="mx-auto grid max-w-6xl place-items-center py-24">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="size-8 animate-spin" />
          <p className="text-[13px]">در حال محاسبهٔ آمار دیتابیس…</p>
          <p className="text-[11px]">اولین محاسبه روی کلاستر چند ثانیه طول می‌کشد؛ بعدش ۲ دقیقه کش می‌شود</p>
        </div>
      </div>
    );
  }

  if (isError || !ov) {
    return (
      <div className="mx-auto max-w-6xl space-y-3 py-16 text-center">
        <ShieldAlert className="mx-auto size-8 text-destructive" />
        <p className="text-[13px] font-bold">گزارش‌ها دریافت نشد</p>
        <Button size="sm" variant="outline" onClick={() => void refetch()}>
          <RefreshCw size={14} /> تلاش دوباره
        </Button>
      </div>
    );
  }

  const s = ov as ReportsOverview;
  const k = s.kpis;
  const totalProducts = k.products;

  const openUsers = (segment: string, title: string, hint?: string) =>
    setDrill({ kind: 'users', segment, title, hint });
  const openAds = (segment: string, title: string, hint?: string) =>
    setDrill({ kind: 'ads', segment, title, hint });

  /* دادهٔ نمودارها */
  const histData = s.adsPerUser.map((b) => ({ name: b.label, users: b.users, key: b.key }));
  const pkgData = s.users.premiumPackages.map((p) => ({ name: p.title, count: p.count, type: p.packageType }));
  const statusData = s.products.byStatus.map((x) => ({ name: x.label, value: x.count, key: x.key, color: STATUS_COLORS[x.key] ?? C.primary }));
  const sourceData = s.users.bySource.map((x) => ({ name: x.label, value: x.count, key: x.key }));
  const catsData = s.topCategories.map((c) => ({ name: c.name, count: c.count, id: c.id }));
  const stale = s.products.priceStaleness;
  const staleData = [
    { name: 'تازه (۶ ماه)', value: stale.fresh6m, color: C.success },
    { name: '۶ تا ۱۲ ماه', value: stale.mid6to12m, color: C.amber },
    { name: 'قدیمی‌تر از ۱ سال', value: stale.older1y, color: C.rose, drill: 'price-stale-1y' },
    { name: 'بدون مهر قیمت', value: stale.noStamp, color: C.slate },
  ];
  const withPhotos = Math.max(0, totalProducts - s.products.withoutPhotos);
  const photoData = [
    { name: 'با عکس', value: withPhotos, color: C.success, drill: 'has-photos' },
    { name: 'بدون عکس', value: s.products.withoutPhotos, color: C.rose, drill: 'no-photos' },
  ];
  const timelineData = s.timeline.map((t) => ({ month: t.month, products: t.products, users: t.users }));

  return (
    <div className="mx-auto max-w-6xl space-y-4 pb-8">
      {/* سربرگ */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-md bg-primary/10 text-primary">
            <ChartColumnBig size={18} />
          </span>
          <div>
            <h1 className="text-base font-extrabold">داشبورد گزارش آگهی‌ها</h1>
            <p className="text-[11px] text-muted-foreground">
              همهٔ اعداد مستقیم از دیتابیس زنده — {dateFa(s.generatedAt)}
              {isFetching ? ' (در حال به‌روزرسانی…)' : ''}
            </p>
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="h-9 gap-1.5 rounded-[10px] px-3 text-[11.5px]"
          onClick={() => void refetch()}
        >
          <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} /> به‌روزرسانی
        </Button>
      </div>

      {/* KPIها */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
        <KpiCard label="کل کاربران" value={toFa(k.users)} hint={`${toFa(s.users.bySource.find((x) => x.key === 'pascal')?.count ?? 0)} از باسکول`} icon={Users} color={C.primary} onClick={() => openUsers('pascal', 'کاربران ایمپورت‌شده از باسکول', 'همهٔ کاربران دارای bUserName')} />
        <KpiCard label="کل آگهی‌ها" value={toFa(k.products)} hint={`${toFa(k.avgPhotosPerAd)} عکس به‌ازای آگهی`} icon={Boxes} color={C.deep} onClick={() => openAds('status-confirmed', 'آگهی‌های تأییدشده', `${pct(s.products.byStatus.find((x) => x.key === 'confirmed')?.count ?? 0, k.products)} از کل`)} />
        <KpiCard label="آگهی به‌ازای کاربر" value={toFa(k.adsPerUser)} hint={`${toFa(k.avgProductsPerActiveSeller)} به‌ازای فروشندهٔ فعال`} icon={Activity} color={C.sky} />
        <KpiCard label="فروشندهٔ دارای آگهی" value={toFa(k.sellersWithAds)} hint={pct(k.sellersWithAds, k.users) + ' از کاربران'} icon={PackageCheck} color={C.success} onClick={() => openUsers('with-ads', 'فروشندگان دارای آگهی', 'حداقل ۱ آگهی')} />
        <KpiCard label="بدون هیچ آگهی" value={toFa(k.sellersWithoutAds)} hint={pct(k.sellersWithoutAds, k.users) + ' از کاربران'} icon={PackageX} color={C.rose} onClick={() => openUsers('no-ads', 'کاربران بدون آگهی', '۰ آگهی در آیمچ')} />
        <KpiCard label="بستهٔ فعال پاسکال" value={toFa(s.users.premiumPascal)} hint="در آیمچ رایگان‌اند" icon={Crown} color={C.amber} onClick={() => openUsers('premium-active', 'کاربران دارای بستهٔ فعال (پاسکال)', 'همهٔ ویژه‌های پاسکال')} />
        <KpiCard label="هرگز وارد نشده" value={toFa(s.users.neverLoggedIn)} hint={pct(s.users.neverLoggedIn, k.users) + ' از کاربران'} icon={LogIn} color={C.slate} onClick={() => openUsers('never-login', 'کاربرانی که هرگز وارد نشده‌اند', 'کاندیدای پاک‌سازی سالانه')} />
        <KpiCard label="عکس‌های آگهی‌ها" value={toFa(k.photos)} hint="گالری آگهی‌ها" icon={Camera} color={C.teal} />
      </div>

      {/* ردیف نمودار ۱ */}
      <div className="grid gap-3 lg:grid-cols-2">
        <ChartCard
          title="توزیع آگهی به‌ازای فروشنده"
          subtitle={`سرنخ ممیزی: ${toFa(k.adsPerUser)} آگهی به‌ازای کاربر — کلیک روی ستون، کاربران همان سطل`}
          icon={Activity}
          badge={`${toFa(k.users)} کاربر`}
        >
          <ChartContainer
            config={{ users: { label: 'کاربران', color: C.primary } }}
            className="aspect-auto h-[240px] w-full [&_.recharts-bar-rectangle]:cursor-pointer"
          >
            <BarChart data={histData} margin={{ top: 8, right: 10, left: 10, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#e9ebef" />
              <XAxis dataKey="name" reversed tick={{ fontSize: 9.5 }} tickLine={false} axisLine={false} interval={0} />
              <YAxis orientation="right" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={45} tickFormatter={(v: number) => toFa(v)} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="users" fill={C.primary} radius={[4, 4, 0, 0]} minPointSize={2}
                onClick={(entry: unknown) => {
                  const d = entry as { payload?: { key?: string; name?: string } };
                  const seg = d?.payload?.key;
                  if (seg) openUsers(seg, `کاربران با ${d?.payload?.name ?? seg} آگهی`);
                }}
              />
            </BarChart>
          </ChartContainer>
        </ChartCard>

        <ChartCard
          title="بسته‌های فعال پاسکال"
          subtitle="تفکیک نوع بستهٔ خریداری‌شده در باسکول — مبنای برآورد درآمد"
          icon={Crown}
          badge={`${toFa(s.users.premiumPascal)} ویژه`}
        >
          <ChartContainer
            config={{ count: { label: 'کاربران', color: C.amber } }}
            className="aspect-auto h-[240px] w-full [&_.recharts-bar-rectangle]:cursor-pointer"
          >
            <BarChart data={pkgData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#e9ebef" />
              <XAxis dataKey="name" reversed tick={{ fontSize: 11 }} tickLine={false} axisLine={false} interval={0} />
              <YAxis orientation="right" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={45} tickFormatter={(v: number) => toFa(v)} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="count" fill={C.amber} radius={[4, 4, 0, 0]}
                onClick={(entry: unknown) => {
                  const d = entry as { payload?: { type?: number; name?: string } };
                  if (d?.payload?.type) openUsers(`package-${d.payload.type}`, `بستهٔ ${d.payload.name ?? ''} پاسکال`);
                }}
              />
            </BarChart>
          </ChartContainer>
        </ChartCard>
      </div>

      {/* ردیف نمودار ۲ */}
      <div className="grid gap-3 lg:grid-cols-3">
        <ChartCard title="وضعیت آگهی‌ها" subtitle="کلیک = لیست آگهی‌های همان وضعیت" icon={BadgeCheck}>
          <PieStatus data={statusData} onPick={(key, name) => openAds(`status-${key}`, `آگهی‌های ${name}`)} />
        </ChartCard>
        <ChartCard title="منبع کاربران" subtitle="کلیک = لیست کاربران همان منبع" icon={Users}>
          <PieSource data={sourceData} onPick={(key, name) => openUsers(key, `کاربران ${name}`)} />
        </ChartCard>
        <ChartCard title="پوشش تصویر آگهی‌ها" subtitle="کلیک = آگهی‌های بدون/با عکس" icon={ImageOff}>
          <PieStatus data={photoData} onPick={(seg, name) => openAds(seg, `آگهی‌های ${name}`)} />
        </ChartCard>
      </div>

      {/* ردیف ۳: دسته‌های برتر + رشد */}
      <div className="grid gap-3 lg:grid-cols-2">
        <ChartCard
          title="۱۰ دستهٔ پرآگهی"
          subtitle="دستهٔ برگ با بیشترین آگهی — کلیک = آگهی‌های دسته"
          icon={Boxes}
          badge={`${toFa(s.topCategories.reduce((a, c) => a + c.count, 0))} آگهی این ۱۰ دسته`}
        >
          <ChartContainer
            config={{ count: { label: 'آگهی', color: C.deep } }}
            className="aspect-auto h-[300px] w-full [&_.recharts-bar-rectangle]:cursor-pointer"
          >
            <BarChart data={catsData} layout="vertical" margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="#e9ebef" />
              <XAxis type="number" reversed tick={{ fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => toFa(v)} />
              <YAxis type="category" dataKey="name" orientation="right" width={110} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="count" fill={C.deep} radius={[0, 4, 4, 0]}
                onClick={(entry: unknown) => {
                  const d = entry as { payload?: { id?: number; name?: string } };
                  if (d?.payload?.id) openAds(`cat-${d.payload.id}`, `آگهی‌های دستهٔ ${d.payload.name ?? ''}`);
                }}
              />
            </BarChart>
          </ChartContainer>
        </ChartCard>

        <ChartCard
          title="رشد ماهانه"
          subtitle="ثبت آگهی و کاربر در هر ماه (created_at واقعی) — محور زمان چپ→راست"
          icon={CalendarClock}
        >
          <div className="mb-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <span className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
              <span className="size-2.5 rounded-full" style={{ background: C.deep }} /> آگهی ثبت‌شده
            </span>
            <span className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
              <span className="size-2.5 rounded-full" style={{ background: C.success }} /> کاربر ثبت‌نام‌شده
            </span>
          </div>
          <ChartContainer
            config={{
              products: { label: 'آگهی', color: C.deep },
              users: { label: 'کاربر', color: C.success },
            }}
            className="aspect-auto h-[300px] w-full"
          >
            <AreaChart data={timelineData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="tlProducts" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={C.deep} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={C.deep} stopOpacity={0.03} />
                </linearGradient>
                <linearGradient id="tlUsers" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={C.success} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={C.success} stopOpacity={0.03} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#e9ebef" />
              <XAxis dataKey="month" tick={{ fontSize: 9 }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis orientation="right" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={45} tickFormatter={(v: number) => toFa(v)} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Area dataKey="products" type="monotone" stroke={C.deep} strokeWidth={1.8} fill="url(#tlProducts)" />
              <Area dataKey="users" type="monotone" stroke={C.success} strokeWidth={1.8} fill="url(#tlUsers)" />
            </AreaChart>
          </ChartContainer>
        </ChartCard>
      </div>

      {/* ردیف ۴: کهنگی قیمت + کیفیت داده */}
      <div className="grid gap-3 lg:grid-cols-2">
        <ChartCard
          title="کهنگی قیمت آگهی‌ها"
          subtitle={`فاصله از آخرین تغییر واقعی قیمت — ${toFa(stale.older1y)} آگهی قدیمی‌تر از ۱ سال`}
          icon={CircleDollarSign}
          badge={`${toFa(stale.older1y)} کهنهٔ یک‌ساله`}
        >
          <div className="space-y-2 pt-1">
            {staleData.map((row) => (
              <button
                key={row.name}
                type="button"
                disabled={!row.drill}
                onClick={() => row.drill && openAds(row.drill, row.name, `${toFa(row.value)} آگهی`)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-right transition-colors',
                  row.drill ? 'cursor-pointer hover:border-primary/40 hover:bg-primary/5' : 'cursor-default',
                )}
              >
                <span className="w-36 shrink-0 text-[11.5px] font-medium leading-4">{row.name}</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full"
                    style={{ width: `${pct(row.value, totalProducts) === '۰٪' ? 0 : Math.max(2, (row.value / (totalProducts || 1)) * 100)}%`, background: row.color }}
                  />
                </span>
                <span className="shrink-0 text-[11.5px] font-bold tabular-nums">
                  {toFa(row.value)}
                  <span className="mr-1 text-[9px] font-normal text-muted-foreground">{pct(row.value, totalProducts)}</span>
                </span>
              </button>
            ))}
          </div>
        </ChartCard>

        <ChartCard
          title="کیفیت داده و رفتار"
          subtitle="هر ردیف کلیک‌پذیر است — لیست همان تکه باز می‌شود"
          icon={ShieldAlert}
        >
          <div className="grid grid-cols-2 gap-2 pt-1">
            {[
              { label: 'آگهی بدون عکس', v: toFa(s.products.withoutPhotos), seg: 'no-photos', kind: 'ads' as const, color: C.rose, icon: ImageOff },
              { label: 'ویرایش‌شده توسط کاربر', v: toFa(s.products.editedByUser), seg: 'edited', kind: 'ads' as const, color: C.sky, icon: PencilLine },
              { label: 'مالکِ واردشده', v: toFa(s.products.ownerLoggedIn), seg: 'owner-logged-in', kind: 'ads' as const, color: C.success, icon: LogIn },
              { label: 'آگهی دست‌دوم (is_old)', v: toFa(s.products.isOld), seg: 'is-old', kind: 'ads' as const, color: C.amber, icon: BadgeCheck },
              { label: 'آگهی با ویدیو', v: toFa(s.products.hasVideo), seg: 'has-video', kind: 'ads' as const, color: C.sky, icon: Video },
              { label: 'نردبان/ویژه', v: `${toFa(s.products.isLadder)} / ${toFa(s.products.isElevated)}`, seg: 'ladder', kind: 'ads' as const, color: C.primary, icon: TrendingUp },
              { label: 'ایمپورت خودی (کاربر واقعی)', v: toFa(s.users.selfImported), seg: 'self-imported', kind: 'users' as const, color: C.success, icon: PackageCheck },
              { label: 'شکست ایمپورت', v: toFa(s.users.failed), seg: 'failed', kind: 'users' as const, color: C.rose, icon: ShieldAlert },
              { label: 'تماس‌گرفته‌شده‌ها (CRM)', v: toFa(s.users.contacted), seg: 'contacted', kind: 'users' as const, color: C.primary, icon: Users },
              { label: 'آمدن بعد از تماس', v: toFa(s.users.cameAfterContact), seg: 'came-after-contact', kind: 'users' as const, color: C.success, icon: LogIn },
            ].map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={() =>
                  row.kind === 'users'
                    ? openUsers(row.seg, row.label)
                    : openAds(row.seg, row.label)
                }
                className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-right transition-colors hover:border-primary/40 hover:bg-primary/5"
              >
                <span className="flex items-center gap-1.5 text-[11.5px] leading-4">
                  <row.icon size={13} style={{ color: row.color }} />
                  {row.label}
                </span>
                <span className="text-[12px] font-extrabold tabular-nums" style={{ color: row.color }}>
                  {row.v}
                </span>
              </button>
            ))}
          </div>
        </ChartCard>
      </div>

      {/* ردیف ۵: پراکندگی جغرافیایی — استان → شهر (۳۰-۱۱) */}
      <GeoSection openUsers={openUsers} openAds={openAds} />

      {/* ردیف ۶: پراکندگی دسته‌ای — گروه اصلی → زیرگروه (۳۰-۱۱) */}
      <CategorySection openUsers={openUsers} openAds={openAds} />

      {/* ردیف ۷: آپدیت قیمت‌ها — ۱..۱۲ ماه اخیر (۳۰-۱۱) */}
      <PriceUpdateSection openUsers={openUsers} />

      <p className="text-center text-[10px] leading-5 text-muted-foreground">
        آمار از کالکشن‌های زندهٔ مونگو ساخته می‌شود و ۲ دقیقه در بک‌اند کش می‌شود — عدد «آگهی به‌ازای کاربر» همان
        سرنخ ممیزی ۵۵٬۷۷۸ فروشنده / ۶۲٬۸۱۱ آگهی است.
      </p>

      {/* دریل‌داون — Sheet کنار صفحه */}
      <Sheet open={!!drill} onOpenChange={(o) => !o && setDrill(null)}>
        {drill ? <DrillTable drill={drill} onClose={() => setDrill(null)} /> : null}
      </Sheet>
    </div>
  );
}

/* ─── دونات مشترک — کلیک از سطح Chart (activePayload = سکتور زیر نشانگر؛
   کلیک DOM روی path سکتور به سوراخ دونات می‌افتد و رخداد نمی‌گیرد) ─── */
function pickFromState(state: unknown): { seg?: string; name?: string } | null {
  const st = state as unknown as { activePayload?: Array<{ payload?: Record<string, unknown> }> };
  const d = st?.activePayload?.[0]?.payload as { key?: string; drill?: string; name?: string } | undefined;
  if (!d || (!d.key && !d.drill)) return null;
  return { seg: String(d.drill ?? d.key), name: d.name };
}

/** لجند فشردهٔ دونات — چیپ رنگی + نام + تعداد؛ خودش هم کلیک‌پذیر */
function DonutLegend({
  items,
  onPick,
}: {
  items: { name: string; value: number; color: string; seg?: string }[];
  onPick: (seg: string, name: string) => void;
}) {
  const total = items.reduce((a, x) => a + x.value, 0) || 1;
  return (
    <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
      {items.map((it) => (
        <button
          key={it.name}
          type="button"
          onClick={() => it.seg && onPick(it.seg, it.name)}
          className="flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[10.5px] transition-colors hover:bg-primary/5"
        >
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: it.color }} />
          <span className="text-muted-foreground">{it.name}</span>
          <span className="font-bold tabular-nums">{toFa(it.value)}</span>
          <span className="text-[9px] text-muted-foreground">{pct(it.value, total)}</span>
        </button>
      ))}
    </div>
  );
}

function PieStatus({
  data,
  onPick,
}: {
  data: { name: string; value: number; color: string; key?: string; drill?: string }[];
  onPick: (seg: string, name: string) => void;
}) {
  const legendItems = data.map((d) => ({ name: d.name, value: d.value, color: d.color, seg: d.drill ?? d.key }));
  return (
    <div>
      <ChartContainer config={{ value: { label: 'تعداد' } }} className="mx-auto aspect-auto h-[190px] w-full">
        <PieChart
          margin={{ top: 4, bottom: 4 }}
          onClick={(state) => {
            const p = pickFromState(state);
            if (p?.seg) onPick(p.seg, p.name ?? p.seg);
          }}
        >
          <ChartTooltip content={<ChartTooltipContent nameKey="name" />} />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            innerRadius={44}
            outerRadius={72}
            paddingAngle={2}
            stroke="#fff"
            strokeWidth={2}
            cursor="pointer"
          >
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
      <DonutLegend items={legendItems} onPick={onPick} />
    </div>
  );
}

function PieSource({
  data,
  onPick,
}: {
  data: { name: string; value: number; key: string }[];
  onPick: (key: string, name: string) => void;
}) {
  const colors = [C.primary, C.success, C.amber, C.sky];
  const withColor = data.map((d, i) => ({ ...d, color: colors[i % colors.length] }));
  return (
    <div>
      <ChartContainer config={{ value: { label: 'کاربران' } }} className="mx-auto aspect-auto h-[190px] w-full">
        <PieChart
          margin={{ top: 4, bottom: 4 }}
          onClick={(state) => {
            const p = pickFromState(state);
            if (p?.seg) onPick(p.seg, p.name ?? p.seg);
          }}
        >
          <ChartTooltip content={<ChartTooltipContent nameKey="name" />} />
          <Pie
            data={withColor}
            dataKey="value"
            nameKey="name"
            innerRadius={44}
            outerRadius={72}
            paddingAngle={2}
            stroke="#fff"
            strokeWidth={2}
            cursor="pointer"
          >
            {withColor.map((d) => (
              <Cell key={d.key} fill={d.color} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
      <DonutLegend
        items={withColor.map((d) => ({ name: d.name, value: d.value, color: d.color, seg: d.key }))}
        onPick={onPick}
      />
    </div>
  );
}
