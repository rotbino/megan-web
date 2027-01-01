'use client';

/**
 * کارت وضعیت همکاری در فروش — در دو جا استفاده می‌شود:
 *  • «آیمچ من» در حالت پنل همکاری (compact) — جای باکس اشتراک فروشنده
 *  • داشبورد همکاری (/panel/partner) — نسخهٔ کامل با پیشرفت و اقدام
 * منطق اصلی: آستانهٔ فعال‌سازی/درج در لیست از تنظیمات ادمین می‌آید
 * (profile.minToList — ۰۲-۰۱؛ پیش‌فرض ۰ یعنی همکارِ تازه‌ثبت‌نام هم فعال است)
 * شبکه < آستانه → «در حال ساخت»؛ ≥ آستانه → «فعال» و پروفایل در لیست عمومی.
 */

import Link from 'next/link';
import { BadgeCheck, ChevronLeft, Handshake, Rocket, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PanelCard } from '@/components/panel/panel-parts';
import { useMyPartnerCustomers, useMyPartnerProfile } from '@/lib/sales-partner-hooks';
import { PARTNER_STATUS_FA } from '@/lib/sales-partner';
import { useAuth } from '@/lib/mock/auth';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

export function PartnerStatusCard({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { user } = useAuth();
  const profileQ = useMyPartnerProfile(user?.phone);
  const customersQ = useMyPartnerCustomers(user?.phone);

  if (profileQ.isLoading) {
    return (
      <PanelCard className={cn(!compact && 'p-5', className)}>
        <Skeleton className="h-16 rounded-md" />
      </PanelCard>
    );
  }

  const profile = profileQ.data ?? null;

  // هنوز ثبت‌نام همکاری نکرده — کارت دعوت «شروع همکاری در فروش»
  if (!profile) {
    if (compact) {
      return (
      <PanelCard className={cn('p-0', className)}>
          <Link
            href="/panel/partner"
            className="flex items-center gap-3 p-4 transition-colors hover:bg-secondary/50"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
              <Handshake size={20} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold">همکاری در فروش</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                شبکهٔ مشتریان دارید؟ با معرفی کالای فروشندگان درآمد بسازید.
              </span>
            </span>
            <ChevronLeft size={18} className="shrink-0 text-muted-foreground/50" />
          </Link>
        </PanelCard>
      );
    }
    return null;
  }

  const count = customersQ.data?.length ?? 0;
  const activated = profile.status === 'active';
  const minToList = profile.minToList ?? 0;
  const remaining = Math.max(0, minToList - count);
  const progress =
    minToList > 0 ? Math.min(100, Math.round((count / minToList) * 100)) : 100;

  // ─── نسخهٔ فشرده (آیمچ من) ───
  if (compact) {
    return (
      <PanelCard className={cn('p-0', className)}>
        <Link
          href="/panel/partner"
          className="flex items-center gap-3 p-4 transition-colors hover:bg-secondary/50"
          aria-label="وضعیت همکاری در فروش"
        >
          <span
            className={cn(
              'grid size-11 shrink-0 place-items-center rounded-md',
              activated ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600',
            )}
          >
            {activated ? <BadgeCheck size={20} /> : <Rocket size={20} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
              همکاری در فروش
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-bold',
                  activated ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700',
                )}
              >
                {PARTNER_STATUS_FA[profile.status]}
              </span>
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {activated
                ? `شبکهٔ مشتریان: ${toFa(count)} نفر — ${profile.categoryName}، ${profile.cityName}`
                : minToList > 0
                  ? `${toFa(remaining)} مشتری تا فعال‌سازی پروفایل در لیست همکاران`
                  : `شبکهٔ مشتریان: ${toFa(count)} نفر — ${profile.categoryName}، ${profile.cityName}`}
            </span>
          </span>
          <ChevronLeft size={18} className="shrink-0 text-muted-foreground/50" />
        </Link>
      </PanelCard>
    );
  }

  // ─── نسخهٔ کامل (داشبورد همکاری) ───
  return (
    <PanelCard className={cn('p-0', className)}>
      <div className="flex items-center gap-3 p-4">
        <span
          className={cn(
            'grid size-12 shrink-0 place-items-center rounded-md',
            activated ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600',
          )}
        >
          {activated ? <BadgeCheck size={22} /> : <Rocket size={22} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold sm:text-base">
            وضعیت همکاری
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-[10px] font-bold',
                activated ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700',
              )}
            >
              {PARTNER_STATUS_FA[profile.status]}
            </span>
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {activated
              ? `پروفایل شما در لیست همکاران فروش فعال است — ${profile.categoryName}، ${profile.cityName}.`
              : `شبکهٔ شما به ${toFa(minToList)} مشتری که برسد، پروفایل شما به‌طور خودکار در لیست همکاران فروش فعال می‌شود.`}
          </p>
        </div>
      </div>

      {/* نوار پیشرفت تا فعال‌سازی — فقط وقتی آستانه از صفر بزرگ‌تر است */}
      {minToList > 0 && (
        <div className="border-t border-border/70 px-4 py-3">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Users size={12} className="text-primary/70" />
              مشتریان شبکهٔ شما
            </span>
            <span className="font-bold text-foreground">
              {toFa(count)} / {toFa(minToList)}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div
              className={cn('h-full rounded-full transition-all', activated ? 'bg-emerald-500' : 'bg-primary')}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-border/70 px-4 py-3">
        <Button asChild size="sm" className="rounded-md text-xs">
          <Link href="/panel/partner/network">
            <Users size={14} />
            {count === 0 ? 'شروع ساخت شبکه' : 'مدیریت شبکهٔ مشتریان'}
          </Link>
        </Button>
        {activated && (
          <Button asChild size="sm" variant="outline" className="rounded-md text-xs">
            <a href={`/sales-partners/${profile.code}`} target="_blank" rel="noreferrer">
              مشاهدهٔ پروفایل عمومی
            </a>
          </Button>
        )}
      </div>
    </PanelCard>
  );
}
