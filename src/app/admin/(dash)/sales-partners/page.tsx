'use client';

/**
 * ادمین: همکاران فروش (/admin/sales-partners) — خواستهٔ مالک ۲۷-۱۲:
 * «در صفحه ادمین هم یک بخش به اسم همکاران فروش اضافه شود تا مدیر بتواند
 * آنها را مدیریت کند و شبکه‌شان را ببیند».
 *  • تنظیمات نمایش (۰۲-۰۱): حداقل تعداد مشتری برای درج در لیست عمومی —
 *    پیش‌فرض ۰ (همهٔ ثبت‌نام‌شده‌ها، حتی بدون شبکه)؛ عدد hardcode ۱۰ حذف شد
 *  • آمار کلی + جستجو
 *  • هر ردیف: هویت، موبایل، شهر، صنف، شبکه، وضعیت
 *  • اقدام‌ها: تعلیق/فعال‌سازی، مشاهدهٔ شبکهٔ مشتریان (بازشو)،
 *    اعطای صنف/شهر بیشتر (پاداش رشد — قاعدهٔ شروع متمرکز)
 */

import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  ChevronDown,
  Handshake,
  MapPin,
  Search,
  Settings2,
  Store,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { RelativeTime } from '@/components/shared/relative-time';
import {
  useAdminGrantPartner,
  useAdminPartners,
  useAdminSetPartnerSettings,
  useAdminSetPartnerStatus,
} from '@/lib/sales-partner-hooks';
import { PARTNER_STATUS_FA } from '@/lib/sales-partner';
import { useAuth } from '@/lib/mock/auth';
import { useCategoryTree } from '@/lib/mock/hooks';
import { useToast } from '@/hooks/use-toast';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { AdminPartnerRow } from '@/lib/sales-partner';

const STATUS_CLS: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  building: 'bg-amber-50 text-amber-700 border-amber-200',
  paused: 'bg-secondary text-muted-foreground border-border',
  suspended: 'bg-red-50 text-red-700 border-red-200',
};

function GrantDialog({ row, onClose }: { row: AdminPartnerRow; onClose: () => void }) {
  const { data: tree } = useCategoryTree();
  const grantQ = useAdminGrantPartner();
  const { toast } = useToast();
  const [categoryKeys, setCategoryKeys] = useState<string[]>(row.extraCategoryKeys);

  const submit = () => {
    const cats = (tree ?? []).filter((c) => categoryKeys.includes(c.key ?? ''));
    grantQ.mutate(
      { code: row.code, extraCategoryKeys: categoryKeys },
      {
        onSuccess: () => {
          toast({
            description: cats.length
              ? `اصناف «${cats.map((c) => c.categoryName).join('، ')}» به ${row.name} اعطا شد.`
              : 'تغییری ثبت نشد.',
          });
          onClose();
        },
      },
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`اعطای صنف بیشتر به ${row.name}`}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-lg border bg-card p-5 shadow-xl">
        <p className="text-sm font-extrabold">اعطای صنف بیشتر</p>
        <p className="mt-1 text-[11px] leading-6 text-muted-foreground">
          {row.name} فعلاً در «{row.categoryName}» فعالیت می‌کند. با موفقیت او، می‌توانید اصناف بیشتری اعطا کنید
          (قاعدهٔ شروع متمرکز).
        </p>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {(tree ?? []).map((c) => {
            const key = c.key ?? '';
            const active = categoryKeys.includes(key);
            const isOwn = c.categoryName === row.categoryName;
            return (
              <button
                key={c.id}
                type="button"
                disabled={isOwn}
                aria-pressed={active}
                onClick={() => setCategoryKeys((prev) => (active ? prev.filter((x) => x !== key) : [...prev, key]))}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-40',
                  active ? 'border-primary/50 bg-primary/5 text-primary' : 'border-border bg-card text-muted-foreground hover:text-foreground',
                )}
              >
                {c.categoryName}
              </button>
            );
          })}
        </div>
        <div className="mt-5 flex items-center gap-2">
          <Button className="flex-1 rounded-md" size="sm" disabled={grantQ.isPending} onClick={submit}>
            ثبت اعطا
          </Button>
          <Button variant="outline" size="sm" className="rounded-md" onClick={onClose}>
            انصراف
          </Button>
        </div>
      </div>
    </div>
  );
}

function PartnerRow({ row, minToList }: { row: AdminPartnerRow; minToList: number }) {
  const [open, setOpen] = useState(false);
  const [grantOpen, setGrantOpen] = useState(false);
  const statusQ = useAdminSetPartnerStatus();
  const suspended = row.status === 'suspended';

  const setStatus = (status: 'active' | 'suspended') =>
    statusQ.mutate({ code: row.code, status }, { onSuccess: () => setOpen(false) });

  return (
    <li className="rounded-lg border bg-card shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <div className="flex flex-wrap items-center gap-3 p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-extrabold text-primary">
          {row.name.replace(' (شما)', '').trim().charAt(0) || '؟'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
            {row.name}
            <span className={cn('rounded-md border px-2 py-0.5 text-[10px] font-bold', STATUS_CLS[row.status])}>
              {PARTNER_STATUS_FA[row.status]}
            </span>
            {row.isVerifiedIdentity && <BadgeCheck size={14} className="text-verified" />}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
            <span dir="ltr" className="font-mono">{toFa(row.phone)}</span>
            <span className="flex items-center gap-1"><MapPin size={11} className="text-primary/70" />{row.cityName}</span>
            <span className="flex items-center gap-1"><Store size={11} className="text-primary/70" />{row.categoryName}</span>
            <span className="flex items-center gap-1"><Users size={11} className="text-primary/70" />{toFa(row.networkCount)} مشتری</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant={suspended ? 'default' : 'outline'}
            size="sm"
            className="h-8 rounded-md text-[11px]"
            disabled={statusQ.isPending}
            onClick={() => setStatus(suspended ? 'active' : 'suspended')}
          >
            {suspended ? 'رفع تعلیق' : 'تعلیق'}
          </Button>
          <Button variant="outline" size="sm" className="h-8 rounded-md text-[11px]" onClick={() => setGrantOpen(true)}>
            اعطای صنف
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 rounded-md"
            aria-expanded={open}
            aria-label="مشاهدهٔ شبکهٔ مشتریان"
            onClick={() => setOpen((v) => !v)}
          >
            <ChevronDown size={15} className={cn('transition-transform', open && 'rotate-180')} />
          </Button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border/70 bg-secondary/20 px-4 py-3">
          {row.customers.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">
              هنوز مشتری‌ای در شبکهٔ او نیست
              {row.status === 'building' &&
                ` — با رسیدن شبکه به ${toFa(minToList)} مشتری فعال می‌شود.`}
            </p>
          ) : (
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {row.customers.map((c) => (
                <li key={c.id} className="flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-[11px]">
                  <span className={cn('size-1.5 shrink-0 rounded-full', c.active ? 'bg-emerald-500' : 'bg-muted-foreground/40')} />
                  <span className="min-w-0 flex-1 truncate">
                    <b>{c.name}</b>
                    {c.businessName && <span className="text-muted-foreground"> — {c.businessName}</span>}
                  </span>
                  <RelativeTime date={c.joinedAt} className="shrink-0 text-muted-foreground" />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {grantOpen && <GrantDialog row={row} onClose={() => setGrantOpen(false)} />}
    </li>
  );
}

/** کارت تنظیمات نمایش (۰۲-۰۱) — حداقل مشتری برای درج در لیست عمومی.
 *  ۰ = همهٔ ثبت‌نام‌شده‌ها (حتی بدون شبکه) در صفحهٔ لیست می‌آیند؛ ادمین
 *  هر وقت بخواهد می‌تواند عدد را بالاتر ببرد تا فقط شبکه‌های بزرگ دیده شوند. */
function PartnerSettingsCard({ minToList }: { minToList: number }) {
  const { toast } = useToast();
  const settingsQ = useAdminSetPartnerSettings();
  const [value, setValue] = useState(String(minToList));

  const save = () => {
    const n = Math.max(0, Math.min(100_000, Math.round(Number(value) || 0)));
    settingsQ.mutate(
      { minToList: n },
      {
        onSuccess: () =>
          toast({
            description:
              n > 0
                ? `از این به بعد فقط همکاران با حداقل ${toFa(n)} مشتری در لیست عمومی نمایش داده می‌شوند.`
                : 'از این به بعد همهٔ همکاران ثبت‌نام‌شده در لیست عمومی نمایش داده می‌شوند.',
          }),
      },
    );
  };

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-card p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
        <Settings2 size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-extrabold">تنظیمات نمایش در لیست همکاران</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          حداقل تعداد مشتریِ شبکه برای نمایش همکار در صفحهٔ لیست عمومی. عدد فعلی:{' '}
          <b className="font-num text-foreground">{toFa(minToList)}</b>{' '}
          {minToList === 0 && '— یعنی همهٔ ثبت‌نام‌شده‌ها (حتی بدون شبکه) نمایش داده می‌شوند.'}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Input
          dir="ltr"
          inputMode="numeric"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
          className="h-9 w-24 rounded-md text-center font-num"
          aria-label="حداقل تعداد مشتری برای نمایش"
        />
        <Button size="sm" className="rounded-md text-xs" disabled={settingsQ.isPending} onClick={save}>
          {settingsQ.isPending ? 'در حال ذخیره…' : 'ذخیره'}
        </Button>
      </div>
    </div>
  );
}

export default function AdminSalesPartnersPage() {
  const { user } = useAuth();
  const partnersQ = useAdminPartners(user?.phone);
  const [search, setSearch] = useState('');

  const rows = partnersQ.data?.items ?? [];
  const minToList = partnersQ.data?.settings.minToList ?? 0;
  const filtered = useMemo(() => {
    const s = search.trim();
    if (!s) return rows;
    return rows.filter((r) =>
      [r.name, r.phone, r.cityName, r.provinceName, r.categoryName, r.businessName].some((f) => f?.includes(s)),
    );
  }, [rows, search]);

  const stats = {
    total: rows.length,
    active: rows.filter((r) => r.status === 'active').length,
    building: rows.filter((r) => r.status === 'building').length,
    network: rows.reduce((s, r) => s + r.networkCount, 0),
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Handshake size={19} className="text-primary" />
            همکاران فروش
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ویزیتورهای آنلاین آیمچ — مدیریت، مشاهدهٔ شبکهٔ مشتریان و اعطای صنف/شهر بیشتر
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <div className="rounded-md border bg-card px-3 py-2 text-center">
            <p className="text-base font-extrabold">{toFa(stats.total)}</p>
            <p className="text-muted-foreground">کل همکاران</p>
          </div>
          <div className="rounded-md border bg-card px-3 py-2 text-center">
            <p className="text-base font-extrabold text-emerald-600">{toFa(stats.active)}</p>
            <p className="text-muted-foreground">فعال</p>
          </div>
          <div className="rounded-md border bg-card px-3 py-2 text-center">
            <p className="text-base font-extrabold text-amber-600">{toFa(stats.building)}</p>
            <p className="text-muted-foreground">در حال ساخت شبکه</p>
          </div>
          <div className="rounded-md border bg-card px-3 py-2 text-center">
            <p className="text-base font-extrabold">{toFa(stats.network)}</p>
            <p className="text-muted-foreground">مشتریان مجموع</p>
          </div>
        </div>
      </div>

      {/* key = مقدار تازه پس از هر ذخیره/رفرش دوباره مقدار اولیه می‌گیرد */}
      <PartnerSettingsCard key={minToList} minToList={minToList} />

      <div className="relative max-w-sm">
        <Search size={15} className="absolute inset-y-0 end-3 my-auto text-muted-foreground/60" aria-hidden />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="نام، موبایل، شهر یا صنف…"
          className="h-10 rounded-md pe-9 text-xs"
          aria-label="جستجوی همکار"
        />
      </div>

      {partnersQ.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="grid place-items-center rounded-lg border border-dashed bg-card/60 px-6 py-14 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-secondary text-muted-foreground">
            <Handshake size={26} />
          </span>
          <p className="mt-3 text-sm font-bold">همکاری پیدا نشد.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((row) => (
            <PartnerRow key={row.code} row={row} minToList={minToList} />
          ))}
        </ul>
      )}
    </div>
  );
}
