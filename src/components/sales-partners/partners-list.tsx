
'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  Handshake,
  MapPin,
  Package,
  Search,
  Store,
  Users,
  Truck,
} from 'lucide-react';

import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { RatingStars } from '@/components/shared/rating-stars';
import { useCategoryTree } from '@/lib/mock/hooks';
import { useAuth } from '@/lib/mock/auth';
import { usePublicPartners } from '@/lib/sales-partner-hooks';
import { toFa } from '@/lib/format';
import type { PartnerPublicCard } from '@/lib/sales-partner';

function IntroCard() {
  return (
      <section className="mx-auto max-w-5xl px-4 pt-6 lg:px-6">
        <div className="rounded-lg border bg-card p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] sm:p-6">
          <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
            <Handshake size={21} />
          </span>

            <div>
              <h1 className="text-lg font-extrabold sm:text-xl">
                همکار فروش چه کمکی به شما می‌کند؟
              </h1>
              <p className="mt-1 text-xs text-muted-foreground">
                مشتری‌های بیشتری پیدا کنید و بازار فروشتان را گسترش دهید.
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3 text-[13px] leading-7 text-foreground/90 sm:text-sm">
            <p>
              شاید در شهر خود یا شهرهای دیگر مشتری زیادی نداشته باشید یا فرصت نکنید
              محصولاتتان را به همه خریداران معرفی کنید. اینجاست که همکار فروش
              می‌تواند به شما کمک کند.
            </p>

            <p>
              همکار فروش کسی است که در یک شهر یا صنف، خریداران زیادی می‌شناسد.
              شما اطلاعات کالاها، قیمت روز و شرایط فروشتان را در اختیار او
              می‌گذارید تا محصولاتتان را در کاتالوگ خودش معرفی کند و از طریق
              مشتریانش برایتان سفارش بگیرد.
            </p>

            <p>
              برای این همکاری لازم نیست کالا را در اختیار همکار فروش بگذارید
              یا در شهرهای دیگر انبار داشته باشید. او مشتری پیدا می‌کند و
              شما طبق توافق، سفارش‌ها را تأمین و ارسال می‌کنید.
            </p>

            <p>
              به این ترتیب، بدون اینکه خودتان در همه شهرها دنبال مشتری باشید،
              می‌توانید بازار فروشتان را گسترش دهید و مشتری‌های جدید پیدا کنید.
            </p>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-md border bg-secondary/20 p-3.5">
              <Users size={19} className="text-primary" />
              <p className="mt-2 text-xs font-extrabold">
                دسترسی به مشتریان جدید
              </p>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                محصولاتتان را به خریداران شهرها و صنف‌های دیگر معرفی کنید.
              </p>
            </div>

            <div className="rounded-md border bg-secondary/20 p-3.5">
              <Package size={19} className="text-primary" />
              <p className="mt-2 text-xs font-extrabold">
                بدون نیاز به انبار جدید
              </p>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                همکار فروش مشتری پیدا می‌کند؛ تأمین کالا با شماست.
              </p>
            </div>

            <div className="rounded-md border bg-secondary/20 p-3.5">
              <Truck size={19} className="text-primary" />
              <p className="mt-2 text-xs font-extrabold">
                همکاری با شرایط توافقی
              </p>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                درباره پورسانت، پرداخت و ارسال با همکار فروش توافق می‌کنید.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-md border border-primary/20 bg-primary/[0.04] px-3.5 py-3 text-xs leading-6">
            <span className="font-extrabold">نحوه همکاری:</span>{' '}
            میزان پورسانت و شرایط همکاری را خودتان مستقیماً با همکار فروش
            مشخص می‌کنید. ایمچ در تعیین این شرایط دخالتی ندارد و تلاش می کند ایده هایی را
            برای پیدا کردن همکاران و پیگیری سفارش‌ها و اطمینان در پرداخت را برای خریداران ، فروشندگان و همکاران  توسعه دهد.
          </div>
        </div>
      </section>
  );
}

function PartnerCard({ p }: { p: PartnerPublicCard }) {
  return (
      <Link
          href={`/sales-partners/${p.code}`}
          className="group flex flex-col rounded-lg border bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-shadow hover:shadow-md"
          aria-label={`مشاهده پروفایل ${p.name}`}
      >
        <div className="flex items-center gap-3">
          {p.avatarUrl ? (
              <img
                  src={p.avatarUrl}
                  alt={p.name}
                  className="size-12 shrink-0 rounded-xl object-cover"
                  loading="lazy"
              />
          ) : (
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-lg font-black text-primary">
            {p.name.trim().charAt(0) || '؟'}
          </span>
          )}

          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate text-sm font-extrabold">
              {p.name}

              {p.isVerifiedIdentity && (
                  <BadgeCheck
                      size={15}
                      className="shrink-0 text-verified"
                      aria-label="هویت احراز شده"
                  />
              )}

              {p.isCurrentUser && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                شما
              </span>
              )}
            </p>

            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {p.businessName}
            </p>
          </div>
        </div>

        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <MapPin size={11} className="text-primary/70" />
          {p.cityName}، {p.provinceName}
        </span>

          <span className="flex items-center gap-1">
          <Store size={11} className="text-primary/70" />
            {p.categoryName}
        </span>
        </p>

        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border/70 pt-3 text-center">
          <div>
            <p className="text-sm font-extrabold font-num">
              {toFa(p.networkCount)}
            </p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              شبکه خریداران
            </p>
          </div>

          <div>
            <p className="text-sm font-extrabold font-num text-emerald-600">
              {toFa(p.activeMembers)}
            </p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              فعال (۳۰ روز)
            </p>
          </div>

          <div className="flex flex-col items-center justify-center">
            {p.ratingAvg != null && p.ratingAvg > 0 ? (
                <>
                  <RatingStars value={p.ratingAvg} size={12} />
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {toFa(p.ratingCount)} نظر
                  </p>
                </>
            ) : p.experienceYears > 0 ? (
                <>
                  <p className="text-sm font-extrabold font-num">
                    {toFa(p.experienceYears)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    سال سابقه
                  </p>
                </>
            ) : (
                <>
                  <p className="text-sm font-extrabold">—</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    سابقه ثبت نشده
                  </p>
                </>
            )}
          </div>
        </div>

        <div className="mt-3 border-t border-border/70 pt-3">
        <span className="text-xs font-bold text-primary transition-colors group-hover:text-primary/80">
          مشاهده پروفایل و شروع همکاری
        </span>
        </div>
      </Link>
  );
}

export function PartnersList() {
  const { user } = useAuth();

  const [search, setSearch] = useState('');
  const [provinceName, setProvinceName] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [sort, setSort] = useState<'network' | 'rating' | 'newest'>(
      'network',
  );

  const { data: tree } = useCategoryTree();

  const q = useMemo(
      () => ({
        search: search.trim(),
        provinceName,
        categoryName,
        sort,
        viewerPhone: user?.phone,
      }),
      [search, provinceName, categoryName, sort, user?.phone],
  );

  const partnersQ = usePublicPartners(q);
  const partners = partnersQ.data ?? [];

  const provinces = useMemo(
      () =>
          Array.from(new Set(partners.map((p) => p.provinceName))).sort(),
      [partners],
  );

  return (
      <>
        <IntroCard />

        <section
            className="mx-auto max-w-5xl px-4 pt-5 lg:px-6"
            aria-label="جستجو و فیلتر همکاران فروش"
        >
          <div className="mb-3">
            <h2 className="text-base font-extrabold">
              همکار فروش مناسب خود را پیدا کنید
            </h2>
            <p className="mt-1 text-xs leading-6 text-muted-foreground">
              همکاران فروش را بر اساس شهر و حوزه فعالیت جستجو کنید و برای
              همکاری با آن‌ها آشنا شوید.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
            <div className="relative min-w-0 flex-1 sm:min-w-52">
              <Search
                  size={15}
                  className="absolute inset-y-0 end-3 my-auto text-muted-foreground/60"
                  aria-hidden
              />

              <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="نام همکار، کسب‌وکار یا شهر..."
                  className="h-10 rounded-md pe-9 text-xs"
                  aria-label="جستجوی همکار فروش"
              />
            </div>

            <select
                value={provinceName}
                onChange={(e) => setProvinceName(e.target.value)}
                className="h-10 rounded-md border border-border bg-card px-2.5 text-xs"
                aria-label="فیلتر استان"
            >
              <option value="">همه استان‌ها</option>
              {provinces.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
              ))}
            </select>

            <select
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="h-10 rounded-md border border-border bg-card px-2.5 text-xs"
                aria-label="فیلتر صنف"
            >
              <option value="">همه اصناف</option>
              {(tree ?? []).map((c) => (
                  <option key={c.id} value={c.categoryName}>
                    {c.categoryName}
                  </option>
              ))}
            </select>

            <select
                value={sort}
                onChange={(e) =>
                    setSort(e.target.value as 'network' | 'rating' | 'newest')
                }
                className="h-10 rounded-md border border-border bg-card px-2.5 text-xs"
                aria-label="مرتب‌سازی"
            >
              <option value="network">بیشترین شبکه خریداران</option>
              <option value="rating">بهترین امتیاز</option>
              <option value="newest">جدیدترین</option>
            </select>
          </div>
        </section>

        <section
            className="mx-auto max-w-5xl px-4 py-5 lg:px-6"
            aria-label="فهرست همکاران فروش"
        >
          {partnersQ.isLoading ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="h-44 rounded-lg" />
                ))}
              </div>
          ) : partners.length === 0 ? (
              <div className="grid place-items-center rounded-lg border border-dashed bg-card/60 px-6 py-14 text-center">
            <span className="grid size-16 place-items-center rounded-full bg-secondary text-muted-foreground">
              <Users size={30} />
            </span>

                <p className="mt-4 text-sm font-bold">
                  همکار فروشی با این مشخصات پیدا نشد.
                </p>

                <p className="mt-2 max-w-sm text-xs leading-6 text-muted-foreground">
                  می‌توانید فیلتر شهر یا صنف را تغییر دهید و دوباره جستجو کنید.
                </p>
              </div>
          ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {partners.map((p) => (
                    <PartnerCard key={p.code} p={p} />
                ))}
              </div>
          )}

          <div className="mt-6 rounded-lg border bg-card p-4 sm:p-5">
            <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
              <Handshake size={19} />
            </span>

              <div>
                <p className="text-sm font-extrabold">
                  بازار فروشتان را گسترش دهید
                </p>
                <p className="mt-1 text-xs leading-6 text-muted-foreground">
                  با همکاران فروش در شهرها و صنف‌های مختلف همکاری کنید تا
                  محصولاتتان به دست خریداران بیشتری برسد.
                </p>
              </div>
            </div>
          </div>
        </section>
      </>
  );
}
