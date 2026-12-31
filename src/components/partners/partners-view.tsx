'use client';

/**
 * لیست همکاران فروش (۳۱-۱۲) — نقش سوم آیمچ: صاحبان شبکهٔ خریداران.
 * مینیمال و گویا برای فروشندگان: یک عنوان، یک جمله، یک کادر جستجوی
 * تک‌کادویی (صنف یا شهر — خواستهٔ مالک: فیلتر استان سخت نه)، کارت‌های
 * همکار با اندازهٔ شبکه، و اطلاعِ «بخش تازه راه‌اندازی شده» (خواستهٔ
 * مالک: به کاربران بگوییم تعداد همکاران فعلاً انگشت‌شمار است).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  Handshake,
  Loader2,
  MapPin,
  Search,
  Store,
  UserRound,
  Users,
  Zap,
} from 'lucide-react';
import { imgSrc } from '@/lib/image-host';
import { toFa } from '@/lib/format';
import { useAuth } from '@/lib/mock/auth';
import { useSalesPartners } from '@/lib/mock/hooks';
import type { SalesPartnerListItem, SalesPartnerListResult } from '@/lib/types';

const EMPTY: SalesPartnerListResult = { items: [], total: 0, page: 1, perPage: 16 };

/** کارت یک همکار فروش — اندازهٔ شبکه ارزش اصلی است؛ مینیمال */
function PartnerCard({ item }: { item: SalesPartnerListItem }) {
  return (
    <article className="flex flex-col rounded-lg border bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-shadow hover:shadow-md">
      <div className="flex items-center gap-3">
        {item.avatarUrl ? (
          <img
            src={imgSrc(item.avatarUrl)}
            alt={item.name}
            className="size-12 shrink-0 rounded-full object-cover"
            loading="lazy"
          />
        ) : (
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary/10 text-lg font-black text-primary">
            {item.name.trim().charAt(0) || '؟'}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 truncate text-sm font-extrabold">
            {item.name}
            {item.isVerified && <BadgeCheck size={15} className="shrink-0 text-verified" aria-label="هویت احراز شده" />}
          </p>
          {item.companyName && (
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{item.companyName}</p>
          )}
        </div>
      </div>

      {/* حوزه‌های تخصصی — چیپ‌های برند */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {item.specialties.slice(0, 4).map((s) => (
          <span
            key={s}
            className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary"
          >
            {s}
          </span>
        ))}
      </div>

      {/* شهرها یا سراسر کشور */}
      <p className="mt-2.5 flex min-h-5 flex-wrap items-center gap-x-2 text-[11px] text-muted-foreground">
        <MapPin size={12} className="shrink-0 text-primary/60" />
        {item.cities.length > 0 ? item.cities.slice(0, 3).join('، ') : 'فعالیت در سراسر کشور'}
      </p>

      {/* اندازهٔ شبکه — عدد درشت؛ دکمهٔ پروفایل — mt-auto تا ردیف پایین همهٔ
          کارت‌ها هم‌تراز بماند (اختلاف ارتفاع چیپ‌ها کارت‌ها را نابرابر می‌کند) */}
      <div className="mt-auto flex items-end gap-4 border-t pt-3">
        <div>
          <p className="text-lg font-black font-num leading-6">{toFa(item.followers)}</p>
          <p className="text-[10.5px] text-muted-foreground">عضو شبکهٔ خریداران</p>
        </div>
        <div>
          <p className="text-lg font-black font-num leading-6">{toFa(item.activeMembers)}</p>
          <p className="text-[10.5px] text-muted-foreground">عضو فعال</p>
        </div>
        <Link
          href={`/partners/${item.userName}`}
          className="ms-auto inline-flex h-9 shrink-0 items-center gap-1.5 self-end rounded-md bg-primary px-3.5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary-deep"
        >
          مشاهده پروفایل
        </Link>
      </div>
    </article>
  );
}

export function PartnersView({ initialData }: { initialData: SalesPartnerListResult | null }) {
  const { user } = useAuth();
  const [raw, setRaw] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // جستجوی زنده با تأخیر کوتاه (۳۵۰ms) — سبک نوار سرچ هدر
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setQ(raw.trim());
      setPage(1);
    }, 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [raw]);

  const isFirst = q === '' && page === 1;
  const { data, isPending, isFetching } = useSalesPartners(
    q,
    page,
    isFirst ? (initialData ?? undefined) : undefined,
  );
  const result = useMemo(() => data ?? EMPTY, [data]);
  const totalPages = Math.max(1, Math.ceil(result.total / (result.perPage || 16)));

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 lg:px-6 lg:py-8">
      {/* هدر صفحه — یک عنوان، یک جمله */}
      <div className="max-w-2xl">
        <h1 className="flex items-center gap-2.5 text-xl font-black lg:text-2xl">
          <Handshake size={24} className="text-primary" aria-hidden />
          همکاران فروش آیمچ
        </h1>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          دنبال فروش بیشتر هستید؟ همکاران فروش، بازاریابان صاحب شبکهٔ خریداران‌اند؛ کالای خود را
          با پیشنهاد پورسانت به شبکهٔ آن‌ها برسانید و به مشتریان جدید برسید.
        </p>
      </div>

      {/* اطلاع راه‌اندازی (خواستهٔ مالک) — کادر آرام کهربایی */}
      <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-ladder/30 bg-ladder-soft px-4 py-3 text-xs leading-6 text-foreground/80">
        <Zap size={15} className="mt-0.5 shrink-0 text-ladder-foreground" aria-hidden />
        <p>
          بخش «همکاران فروش» به‌تازگی در آیمچ راه‌اندازی شده است؛ تعداد همکاران فعلاً اندک است و
          با گذشت زمان بیشتر می‌شود.
        </p>
      </div>

      {/* جستجو — صنف/شهر/نام در همان کادر */}
      <div className="mt-5 max-w-xl">
        <div className="relative">
          <Search
            size={17}
            className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground/70"
            aria-hidden
          />
          <input
            type="search"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder="جستجوی صنف یا شهر… مثلاً: لوازم آرایشی، همدان"
            aria-label="جستجوی همکاران فروش"
            className="h-12 w-full rounded-lg border bg-card pe-11 ps-4 text-sm shadow-[0_1px_3px_rgba(0,0,0,0.04)] outline-none placeholder:text-muted-foreground/60 focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
          />
        </div>
      </div>

      {/* نتایج */}
      <div className="mt-5">
        {isPending ? (
          <div className="grid h-48 place-items-center text-sm text-muted-foreground">
            <Loader2 className="animate-spin" size={22} />
          </div>
        ) : result.items.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {result.items.map((item) => (
                <PartnerCard key={item.userName} item={item} />
              ))}
            </div>
            {totalPages > 1 && (
              <nav className="mt-6 flex items-center justify-center gap-3" aria-label="صفحه‌بندی">
                <button
                  type="button"
                  disabled={page <= 1 || isFetching}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-9 rounded-md border bg-card px-4 text-xs font-bold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
                >
                  صفحهٔ قبل
                </button>
                <span className="text-xs text-muted-foreground">
                  صفحهٔ {toFa(page)} از {toFa(totalPages)}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages || isFetching}
                  onClick={() => setPage((p) => p + 1)}
                  className="h-9 rounded-md border bg-card px-4 text-xs font-bold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-40"
                >
                  صفحهٔ بعد
                </button>
              </nav>
            )}
          </>
        ) : (
          /* حالت خالی — صادقانه + مسیر رشد (خواستهٔ مالک: رشد از خود کاربران) */
          <div className="rounded-lg border border-dashed bg-secondary/40 px-6 py-12 text-center">
            <Users size={30} className="mx-auto text-muted-foreground/50" aria-hidden />
            <p className="mt-3 text-sm font-extrabold">
              {q ? 'همکار فروشی با این مشخصات پیدا نشد.' : 'هنوز همکار فروشی در لیست ثبت نشده است.'}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-6 text-muted-foreground">
              شبکهٔ خریداران دارید؟ خودتان اولین همکاران فروش آیمچ باشید: خرده‌فروشان صنف دلخواه
              شهرتان را به آیمچ دعوت کنید و از فروش کالاهای تأمین‌کنندگان پورسانت بگیرید.
            </p>
            <Link
              href={user ? '/panel/sales-partner' : '/register'}
              className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-md bg-primary px-5 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary-deep"
            >
              <UserRound size={16} aria-hidden />
              همکار فروش شوید
            </Link>
          </div>
        )}
      </div>

      {/* مسیر پایانی — دو کارت: فروشنده / صاحب شبکه (مینیمال) */}
      <div className="mt-10 grid gap-3.5 sm:grid-cols-2">
        <div className="rounded-lg border bg-card p-5">
          <p className="flex items-center gap-2 text-sm font-extrabold">
            <Store size={17} className="text-primary" aria-hidden />
            فروشنده هستید؟
          </p>
          <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
            همکارانی را پیدا کنید که در صنف و شهر شما شبکهٔ خریداران دارند و به آن‌ها پیشنهاد
            همکاری بدهید — همین لیست بالاست.
          </p>
        </div>
        <Link
          href={user ? '/panel/sales-partner' : '/register'}
          className="group rounded-lg border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md"
        >
          <p className="flex items-center gap-2 text-sm font-extrabold">
            <Handshake size={17} className="text-primary" aria-hidden />
            شبکهٔ خریداران دارید؟
          </p>
          <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
            همکار فروش شوید؛ شبکهٔ خود را بسازید و از فروش کالاهای تأمین‌کنندگان درآمد کسب کنید.
          </p>
        </Link>
      </div>
    </section>
  );
}
