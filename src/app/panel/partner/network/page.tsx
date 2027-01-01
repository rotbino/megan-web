'use client';

/**
 * شبکهٔ خریداران من (/panel/partner/network) — قلب پنل همکاری (مالک ۲۷-۱۲).
 * تعریف ساده و شفاف: «مشتری من = کسی که پروفایل همکاری‌ام را ذخیره کرده
 * یا با لینک دعوت من ثبت‌نام کرده». هر دو طرف می‌توانند قطع کنند
 * (مشتری: حذف ذخیره؛ من: حذف از این لیست).
 *  • پیشرفت تا ۱۰ مشتری (فعال‌سازی خودکار پروفایل در لیست عمومی)
 *  • ابزار رشد: لینک دعوت + کپی + اشتراک‌گذاری (ثبت‌نام مشتری = عضویت خودکار)
 *  • «از مشتریان بخواهید پروفایل شما را ذخیره کنند» — دکمهٔ ذخیره روی
 *    پروفایل عمومی هم همین کار را می‌کند
 *  • دکمهٔ دمو: افزودن مشتریان نمونه (برچسب «نمونه (دمو)») برای پیش‌نمایش مالک
 */

import { useState } from 'react';
import {
  BadgeCheck,
  Bookmark,
  CircleAlert,
  Copy,
  Link2,
  Loader2,
  Phone,
  Send,
  Store,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { PanelCard, PanelEmptyState } from '@/components/panel/panel-parts';
import { ShareBox } from '@/components/shared/share-box';
import {
  useClearDemoCustomers,
  useMyPartnerCustomers,
  useMyPartnerProfile,
  useRemovePartnerCustomer,
  useSeedDemoCustomers,
} from '@/lib/sales-partner-hooks';
import { PARTNER_ACTIVATION_THRESHOLD, PARTNER_SOURCES_FA } from '@/lib/sales-partner';
import { useAuth } from '@/lib/mock/auth';
import { useOrigin } from '@/lib/use-origin';
import { useToast } from '@/hooks/use-toast';
import { dateFa, toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function PartnerNetworkPage() {
  const { user } = useAuth();
  const origin = useOrigin();
  const { toast } = useToast();
  const profileQ = useMyPartnerProfile(user?.phone);
  const customersQ = useMyPartnerCustomers(user?.phone);
  const seedQ = useSeedDemoCustomers(user?.phone);
  const clearQ = useClearDemoCustomers(user?.phone);
  const removeQ = useRemovePartnerCustomer(user?.phone);
  const [copied, setCopied] = useState(false);

  const profile = profileQ.data;
  const customers = customersQ.data ?? [];
  const count = customers.length;
  const activated = (profile?.status ?? 'building') === 'active';
  const remaining = Math.max(0, PARTNER_ACTIVATION_THRESHOLD - count);
  const progress = Math.min(100, Math.round((count / PARTNER_ACTIVATION_THRESHOLD) * 100));
  const invitePath = profile ? `/?ref=${profile.code}` : '';
  const inviteUrl = invitePath ? `${origin}${invitePath}` : '';
  const publicUrl = profile ? `${origin}/sales-partners/${profile.code}` : '';
  const hasDemo = customers.some((c) => c.source === 'demo');

  if (profileQ.isLoading || !profile) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <Skeleton className="h-32 rounded-lg" />
        <Skeleton className="h-32 rounded-lg" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      {/* ─── هدر: پیشرفت شبکه ─── */}
      <PanelCard className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <h1 className="text-base font-extrabold sm:text-lg">شبکهٔ خریداران من</h1>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              مشتری شما کسی است که پروفایل همکاری‌تان را ذخیره کرده یا با لینک دعوت شما ثبت‌نام کرده است.
            </p>
          </div>
          <span
            className={cn(
              'rounded-full px-3 py-1 text-[11px] font-bold',
              activated ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700',
            )}
          >
            {activated ? 'پروفایل فعال است' : `${toFa(remaining)} مشتری تا فعال‌سازی`}
          </span>
        </div>
        <div className="border-t border-border/70 px-4 py-3">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1"><Users size={12} className="text-primary/70" /> مشتریان شبکه</span>
            <span className="font-bold text-foreground">{toFa(count)} / {toFa(PARTNER_ACTIVATION_THRESHOLD)}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className={cn('h-full rounded-full transition-all', activated ? 'bg-emerald-500' : 'bg-primary')} style={{ width: `${progress}%` }} />
          </div>
        </div>
      </PanelCard>

      {/* ─── ابزار رشد شبکه ─── */}
      <PanelCard>
        <h2 className="mb-1 flex items-center gap-1.5 text-sm font-bold">
          <Link2 size={14} className="text-primary" />
          لینک دعوت شما
        </h2>
        <p className="mb-3 text-[11px] leading-5 text-muted-foreground">
          هر کس با این لینک ثبت‌نام کند، به‌طور خودکار مشتری شما می‌شود و پروفایل شما برایش ذخیره می‌شود.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            readOnly
            dir="ltr"
            value={inviteUrl}
            onFocus={(e) => e.target.select()}
            className="min-w-0 flex-1 rounded-md bg-secondary/40 font-mono text-xs"
            aria-label="لینک دعوت"
          />
          <Button
            type="button"
            variant="outline"
            className="shrink-0 gap-1.5 rounded-md text-xs"
            onClick={() => {
              navigator.clipboard?.writeText(inviteUrl).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
                toast({ description: 'لینک دعوت کپی شد.' });
              });
            }}
          >
            {copied ? <BadgeCheck size={14} className="text-emerald-600" /> : <Copy size={14} />}
            {copied ? 'کپی شد' : 'کپی'}
          </Button>
          <span className="rounded-md border bg-secondary/40 px-2.5 py-1.5 text-[11px] text-muted-foreground">
            کد شما: <b dir="ltr" className="font-mono text-foreground">{toFa(profile.code)}</b>
          </span>
        </div>

        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold">
            <Send size={13} className="text-primary" />
            ارسال برای مشتریان
          </p>
          <ShareBox
            path={invitePath}
            hint="لینک دعوت را در واتساپ / تلگرام / پیامک برای مشتریان‌تان بفرستید؛ ثبت‌نام آنها = عضویت خودکار در شبکهٔ شما."
          />
        </div>

        <div className="mt-4 rounded-md border border-dashed bg-secondary/30 p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-bold">
            <Bookmark size={13} className="text-primary" />
            مشتریان فعلی‌تان را هم بیاورید
          </p>
          <p className="mt-1 text-[11px] leading-6 text-muted-foreground">
            از مشتریان‌تان بخواهید پروفایل همکاری شما را ذخیره کنند — آدرس:{' '}
            <b dir="ltr" className="font-mono text-foreground">{publicUrl}</b>
            {' '}ذخیرهٔ پروفایل = عضویت در شبکهٔ شما؛ هر دو طرف هر وقت بخواهید می‌توانید قطع کنید.
          </p>
        </div>
      </PanelCard>

      {/* ─── لیست مشتریان ─── */}
      {customersQ.isLoading ? (
        <PanelCard className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-md" />)}
        </PanelCard>
      ) : customers.length === 0 ? (
        <PanelEmptyState
          icon={UserPlus}
          title="هنوز مشتری‌ای در شبکهٔ شما نیست."
          hint="لینک دعوت را برای مشتریان‌تان بفرستید یا از آنها بخواهید پروفایل شما را ذخیره کنند. با ۱۰ مشتری، پروفایل شما در لیست همکاران فروش فعال می‌شود."
        />
      ) : (
        <PanelCard className="p-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 p-4 pb-3">
            <p className="text-sm font-bold">مشتریان شما ({toFa(count)} نفر)</p>
            {hasDemo && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 rounded-md text-[11px] text-muted-foreground"
                disabled={clearQ.isPending}
                onClick={() =>
                  clearQ.mutate(undefined, { onSuccess: () => toast({ description: 'مشتریان نمونه پاک شدند.' }) })
                }
              >
                {clearQ.isPending ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                حذف مشتریان نمونه
              </Button>
            )}
          </div>
          <ul className="divide-y divide-border/70">
            {customers.map((c) => (
              <li key={c.id} className="flex items-center gap-3 p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-extrabold text-primary">
                  {c.name.trim().charAt(0) || '؟'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
                    {c.name}
                    {c.source === 'demo' ? (
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-normal text-muted-foreground">
                        {PARTNER_SOURCES_FA[c.source]}
                      </span>
                    ) : (
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                        از طریق {PARTNER_SOURCES_FA[c.source]}
                      </span>
                    )}
                    <span
                      className={cn(
                        'flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold',
                        c.active ? 'bg-emerald-50 text-emerald-600' : 'bg-secondary text-muted-foreground',
                      )}
                      title={c.active ? 'فعال در ۳۰ روز اخیر' : 'غیرفعال در ۳۰ روز اخیر'}
                    >
                      <span className={cn('size-1.5 rounded-full', c.active ? 'bg-emerald-500' : 'bg-muted-foreground/40')} />
                      {c.active ? 'فعال' : 'خوابیده'}
                    </span>
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                    {c.businessName && (
                      <span className="flex items-center gap-1"><Store size={11} className="text-primary/70" />{c.businessName}</span>
                    )}
                    {c.cityName && <span>{c.cityName}</span>}
                    <span>عضویت {dateFa(c.joinedAt)}</span>
                    {c.phone && (
                      <a href={`tel:${c.phone}`} dir="ltr" className="flex items-center gap-1 font-mono text-primary hover:underline">
                        <Phone size={11} />
                        {toFa(c.phone)}
                      </a>
                    )}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-9 shrink-0 rounded-md text-muted-foreground hover:text-destructive"
                  aria-label={`حذف ${c.name} از شبکه`}
                  title="حذف از شبکهٔ مشتریان"
                  disabled={removeQ.isPending}
                  onClick={() =>
                    removeQ.mutate(c.id, {
                      onSuccess: () => toast({ description: `${c.name} از شبکهٔ شما حذف شد.` }),
                    })
                  }
                >
                  {removeQ.isPending ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                </Button>
              </li>
            ))}
          </ul>
        </PanelCard>
      )}

      {/* ─── دکمهٔ دمو — فقط برای پیش‌نمایش مالک ─── */}
      <PanelCard className="flex flex-wrap items-center justify-between gap-3 border-dashed p-4">
        <p className="flex items-center gap-1.5 text-[11px] leading-5 text-muted-foreground">
          <CircleAlert size={13} className="shrink-0 text-amber-500" />
          پیش‌نمایش (فاز ماک): با این دکمه ۱۰ مشتری نمونه به شبکه اضافه می‌شود تا سناریوی فعال‌سازی را ببینید.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="shrink-0 rounded-md text-xs"
          disabled={seedQ.isPending}
          onClick={() =>
            seedQ.mutate(undefined, {
              onSuccess: () => toast({ description: 'مشتریان نمونه اضافه شدند — پروفایل شما فعال شد!' }),
            })
          }
        >
          {seedQ.isPending ? <Loader2 size={13} className="animate-spin" /> : <UserPlus size={13} />}
          افزودن ۱۰ مشتری نمونه
        </Button>
      </PanelCard>
    </div>
  );
}
