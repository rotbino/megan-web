'use client';

/**
 * نمای عمومی پروفایل همکار (/sales-partners/[code]) — «کاتالوگ شخصی» همکار
 * (خواستهٔ مالک ۲۷-۱۲ + الگوی مرجع ارسالی مالک):
 *  • هویت + نشان «همکار فروش آیمچ» + احراز + شهر/صنف
 *  • آمار: شبکهٔ مشتریان، فعال ۳۰ روز، همکاری موفق، امتیاز
 *  • درباره + تخصص‌ها + سابقه
 *  • «شبکهٔ مشتریان» — تفکیک بر اساس نوع کسب‌وکار (میله‌ای)
 *  • CTA فروشنده: ارسال پیشنهاد همکاری (دیالوگ) + تماس/چت (اگر همکار
 *    کاربر واقعی است) — پورسانت با توافق مستقیم
 *  • CTA خریدار: «عضویت در شبکهٔ مشتریان» = ذخیرهٔ پروفایل (toggle)
 *  • اگر بازدیدکننده خودِ همکار است: نوار «این پروفایل شماست» + ویرایش
 *  • پس از عضویت، اگر نام کسب‌وکار ندارد → پرامپت (خواستهٔ مالک)
 */

import { useState } from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  Bookmark,
  BookmarkCheck,
  CalendarDays,
  CircleAlert,
  Handshake,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Send,
  Share2,
  Store,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { RatingStars } from '@/components/shared/rating-stars';
import { ShareBox } from '@/components/shared/share-box';
import { TaxonomyIcon } from '@/lib/category-icons';
import { useAuth } from '@/lib/mock/auth';
import { usePanelProfile } from '@/lib/mock/hooks';
import { usePartnerSaved, usePublicPartner, useTogglePartnerSave } from '@/lib/sales-partner-hooks';
import { PARTNER_STATUS_FA } from '@/lib/sales-partner';
import { OfferDialog } from '@/components/sales-partners/offer-dialog';
import { BusinessNamePrompt, readMyBusinessName } from '@/components/sales-partners/business-name-prompt';
import { useToast } from '@/hooks/use-toast';
import { dateFa, toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

export function PartnerPublicView({ code }: { code: string }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const partnerQ = usePublicPartner(code, user?.phone);
  const savedQ = usePartnerSaved(code);
  const toggleSaveQ = useTogglePartnerSave(code);
  const { data: myProfile } = usePanelProfile();
  const [offerOpen, setOfferOpen] = useState(false);
  const [bizPrompt, setBizPrompt] = useState(false);

  const p = partnerQ.data;

  if (partnerQ.isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6 lg:px-6">
        <Skeleton className="h-44 rounded-lg" />
        <Skeleton className="h-24 rounded-lg" />
        <Skeleton className="h-48 rounded-lg" />
      </div>
    );
  }

  if (!p) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center lg:px-6">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-secondary text-muted-foreground">
          <Handshake size={30} />
        </span>
        <h1 className="mt-4 text-base font-extrabold">این همکار فروش پیدا نشد</h1>
        <p className="mt-2 text-xs leading-6 text-muted-foreground">
          ممکن است پروفایل حذف یا موقتاً غیرفعال شده باشد.
        </p>
        <Button asChild className="mt-5 rounded-md">
          <Link href="/sales-partners">لیست همکاران فروش</Link>
        </Button>
      </div>
    );
  }

  const isOwner = Boolean(user && p.isCurrentUser);
  const saved = savedQ.data === true;
  const maxBreakdown = Math.max(1, ...p.networkBreakdown.map((b) => b.count));
  const myBiz = readMyBusinessName();
  const isActive = p.status === 'active';

  const toggleSave = () => {
    if (!user) {
      toast({ description: 'برای عضویت در شبکهٔ مشتریان، وارد شوید یا ثبت‌نام کنید.' });
      return;
    }
    toggleSaveQ.mutate(undefined, {
      onSuccess: (nowSaved) => {
        toast({
          description: nowSaved
            ? `شما مشتری ${p?.name} شدید — او کالای متناسب با کسب‌وکار شما پیشنهاد می‌دهد.`
            : 'از شبکهٔ مشتریان خارج شدید.',
        });
        // پرامپت «نام کسب‌وکار» (خواستهٔ مالک ۲۷-۱۲): فقط لحظهٔ عضویت و فقط
        // اگر نامی نزده و قبلاً رد نکرده — رویدادمحور، نه effect
        if (nowSaved) {
          let dismissed = true;
          try {
            dismissed = window.localStorage.getItem('imach:sp-my-business-name:dismissed') === '1';
          } catch {
            /* noop */
          }
          const hasBiz = Boolean(readMyBusinessName()) || Boolean(myProfile?.profile?.companyName);
          if (!dismissed && !hasBiz) setBizPrompt(true);
        }
      },
    });
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 lg:px-6">
      {/* ─── هدر: کاور + هویت ─── */}
      <section className="overflow-hidden rounded-lg border bg-card shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        {/* کاور — گرادیان برند + آیکون صنف (بدون عکس‌های تصادفی) */}
        <div className="relative flex h-28 items-center justify-center bg-gradient-to-l from-primary/15 via-primary/[0.07] to-transparent sm:h-36">
          <span className="grid size-16 place-items-center rounded-2xl bg-card shadow-sm sm:size-20">
            <TaxonomyIcon icon={p.categoryIcon} size={34} className="text-primary" />
          </span>
        </div>

        <div className="p-4 sm:p-5">
          <div className="-mt-14 flex flex-wrap items-end justify-between gap-3 sm:-mt-16">
            <div className="flex items-end gap-3">
              {p.avatarUrl ? (
                <img
                  src={p.avatarUrl}
                  alt={p.name}
                  className="size-20 rounded-2xl border-4 border-card object-cover shadow-sm sm:size-24"
                />
              ) : (
                <span className="grid size-20 place-items-center rounded-2xl border-4 border-card bg-primary/10 text-3xl font-black text-primary shadow-sm sm:size-24">
                  {p.name.trim().charAt(0) || '؟'}
                </span>
              )}
            </div>
            {/* CTAها */}
            <div className="flex flex-wrap items-center gap-2">
              {isOwner ? (
                <>
                  <Button asChild size="sm" className="rounded-md text-xs">
                    <Link href="/panel/partner/profile">
                      <Pencil size={13} />
                      ویرایش پروفایل
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="rounded-md text-xs">
                    <Link href="/panel/partner/network">
                      <Users size={13} />
                      شبکهٔ من
                    </Link>
                  </Button>
                </>
              ) : (
                <>
                  {isActive && (
                    <Button size="sm" className="rounded-md text-xs" onClick={() => setOfferOpen(true)}>
                      <Send size={13} />
                      ارسال پیشنهاد همکاری
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={saved ? 'outline' : 'default'}
                    className={cn('rounded-md text-xs', saved && 'text-emerald-700')}
                    onClick={toggleSave}
                    disabled={toggleSaveQ.isPending}
                    aria-pressed={saved}
                  >
                    {saved ? <BookmarkCheck size={13} /> : <Bookmark size={13} />}
                    {saved ? 'مشتری او هستید' : 'عضویت در شبکهٔ مشتریان'}
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* هویت */}
          <div className="mt-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold sm:text-xl">{p.name}</h1>
              {p.isVerifiedIdentity && (
                <span className="flex items-center gap-1 rounded-full bg-verified/10 px-2 py-0.5 text-[10px] font-bold text-verified">
                  <BadgeCheck size={12} />
                  احراز شده
                </span>
              )}
              <span
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-[10px] font-bold',
                  isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-secondary text-muted-foreground',
                )}
              >
                {PARTNER_STATUS_FA[p.status]}
              </span>
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground sm:text-xs">
              <span className="flex items-center gap-1"><Handshake size={12} className="text-primary/70" />همکار فروش آیمچ</span>
              <span className="flex items-center gap-1"><MapPin size={12} className="text-primary/70" />{p.cityName}، {p.provinceName}</span>
              <span className="flex items-center gap-1"><Store size={12} className="text-primary/70" />{p.categoryName}</span>
              <span className="flex items-center gap-1"><CalendarDays size={12} className="text-primary/70" />همکار از {dateFa(p.createdAt)}</span>
            </p>
            {p.businessName && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-secondary/50 px-2.5 py-1 text-[11px] font-bold">
                <Store size={12} className="text-primary" />
                {p.businessName}
              </p>
            )}
          </div>

          {/* آمار */}
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border/70 pt-4 sm:grid-cols-4">
            {[
              { label: 'شبکهٔ مشتریان', value: toFa(p.networkCount), cls: '' },
              { label: 'فعال (۳۰ روز)', value: toFa(p.activeMembers), cls: 'text-emerald-600' },
              { label: 'همکاری موفق', value: toFa(p.successCount), cls: '' },
            ].map((s) => (
              <div key={s.label} className="rounded-md bg-secondary/40 px-3 py-2.5 text-center">
                <p className={cn('text-base font-extrabold font-num', s.cls)}>{s.value}</p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">{s.label}</p>
              </div>
            ))}
            <div className="flex flex-col items-center justify-center rounded-md bg-secondary/40 px-3 py-2.5">
              {p.ratingAvg != null && p.ratingAvg > 0 ? (
                <>
                  <RatingStars value={p.ratingAvg} size={13} showValue />
                  <p className="mt-0.5 text-[10px] text-muted-foreground">{toFa(p.ratingCount)} نظر فروشندگان</p>
                </>
              ) : p.experienceYears > 0 ? (
                <>
                  <p className="text-base font-extrabold font-num">{toFa(p.experienceYears)}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">سال سابقهٔ فروش</p>
                </>
              ) : (
                <>
                  <p className="text-base font-extrabold">—</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">سابقه ثبت نشده</p>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* نوار «این پروفایل شماست» — فقط مالک */}
      {isOwner && (
        <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-primary/20 bg-primary/[0.03] p-4">
          <Share2 size={15} className="mt-0.5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold">این پروفایل شماست — ویترین شما برای فروشندگان</p>
            <p className="mt-1 text-[11px] leading-6 text-muted-foreground">
              لینک را برای فروشندگان بفرستید تا شبکه و سابقه‌تان را ببینند و پیشنهاد همکاری بدهند.
            </p>
            <div className="mt-2.5">
              <ShareBox path={`/sales-partners/${p.code}`} hint="" />
            </div>
          </div>
        </div>
      )}

      {/* یادآوری نام کسب‌وکار من (خریدارِ عضو شبکه) */}
      {saved && myBiz && !isOwner && (
        <p className="mt-3 rounded-lg border bg-card px-4 py-2.5 text-[11px] text-muted-foreground">
          نام کسب‌وکار شما برای این همکار: <b className="text-foreground">{myBiz}</b>
        </p>
      )}

      {/* ─── درباره + تخصص‌ها ─── */}
      <section className="mt-3 rounded-lg border bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] sm:p-5">
        <h2 className="text-sm font-bold">دربارهٔ {p.name}</h2>
        <p className="mt-2.5 text-xs leading-7 text-foreground/90">{p.about}</p>
        {p.capabilities.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {p.capabilities.map((c) => (
              <span key={c} className="rounded-full border bg-secondary/40 px-3 py-1.5 text-[11px] font-bold text-foreground/80">
                {c}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* ─── شبکهٔ مشتریان — تفکیک ─── */}
      <section className="mt-3 rounded-lg border bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] sm:p-5">
        <h2 className="flex items-center gap-1.5 text-sm font-bold">
          <Users size={15} className="text-primary" />
          شبکهٔ مشتریان ({toFa(p.networkCount)} نفر)
        </h2>
        {p.networkBreakdown.length === 0 ? (
          <p className="mt-2.5 text-[11px] leading-6 text-muted-foreground">
            هنوز مشتری‌ای در شبکه نیست — با ذخیرهٔ این پروفایل اولین مشتری شوید.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5">
            {p.networkBreakdown.map((b) => (
              <li key={b.label} className="flex items-center gap-3">
                <span className="w-36 shrink-0 truncate text-[11px] text-muted-foreground sm:w-44">{b.label}</span>
                <span className="block h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden>
                  <span
                    className="block h-full rounded-full bg-primary/70"
                    style={{ width: `${Math.max(6, Math.round((b.count / maxBreakdown) * 100))}%` }}
                  />
                </span>
                <b className="shrink-0 text-[11px] font-num">{toFa(b.count)}</b>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ─── قواعد همکاری + تماس ─── */}
      <section className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-primary/20 bg-primary/[0.03] p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold">
            <CircleAlert size={14} className="text-primary" />
            پورسانت چطور تعیین می‌شود؟
          </p>
          <p className="mt-2 text-[11px] leading-6 text-foreground/80">
            میزان پورسانت و شرایط همکاری روی هر کالا، مستقیماً بین فروشنده و همکار فروش توافق می‌شود و آیمچ در
            تعیین آن دخالتی ندارد.
          </p>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <p className="text-xs font-bold">راه‌های شروع همکاری</p>
          <ul className="mt-2 space-y-1.5 text-[11px] leading-6 text-muted-foreground">
            <li className="flex items-center gap-1.5"><Send size={12} className="text-primary/70" />ارسال پیشنهاد همکاری از همین صفحه</li>
            {p.userName && (
              <>
                <li className="flex items-center gap-1.5"><Phone size={12} className="text-primary/70" />تماس تلفنی با همکار</li>
                <li className="flex items-center gap-1.5"><MessageSquare size={12} className="text-primary/70" />چت درون‌پلتفرمی</li>
              </>
            )}
            <li className="flex items-center gap-1.5"><Bookmark size={12} className="text-primary/70" />عضویت در شبکه (برای خریداران)</li>
          </ul>
        </div>
      </section>

      {/* دیالوگ پیشنهاد همکاری */}
      <OfferDialog
        open={offerOpen}
        onClose={() => setOfferOpen(false)}
        partner={{ code: p.code, name: p.name, categoryName: p.categoryName }}
      />
      {/* پرامپت نام کسب‌وکار — پس از عضویت */}
      {bizPrompt && <BusinessNamePrompt onDone={() => setBizPrompt(false)} />}
    </div>
  );
}
