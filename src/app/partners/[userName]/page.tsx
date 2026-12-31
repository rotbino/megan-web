import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BadgeCheck,
  Building2,
  CalendarDays,
  Handshake,
  MapPin,
  ShieldCheck,
  Store,
  UserCheck,
  Users,
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { PartnerCtaButtons } from '@/components/partners/partner-cta-buttons';
import { RatingStars } from '@/components/shared/rating-stars';
import { getSalesPartnerProfileSSR } from '@/lib/mock/api';
import { imgSrc } from '@/lib/image-host';
import { toFa } from '@/lib/format';
import type { SalesPartnerProfile } from '@/lib/types';

/**
 * پروفایل عمومی همکار فروش (۳۱-۱۲) — /partners/{userName}.
 * ویترین «ظرفیت شبکهٔ خریداران» است، نه ویترین کالا (کاتالوگ جدا در /c/{id}
 * است و عمداً هیچ تفاوتی با کاتالوگ بقیه ندارد — خواستهٔ مالک: خریدار نباید
 * بفهمد صاحب کالا نیست). طبق خواستهٔ مالک، اعضای شبکه با نام کسب‌وکار/صنف/
 * شهر نمایش داده می‌شوند (ایجاد اعتماد برای فروشنده) اما هیچ شماره تماس یا
 * مسیر چتی در کار نیست.
 */

interface Props {
  params: Promise<{ userName: string }>;
}

/** سابقه فعالیت — سال/ماه/روز به فارسی */
function seniorityFa(days: number): string {
  if (days >= 730) return `حدود ${toFa(Math.round(days / 365))} سال`;
  if (days >= 60) return `حدود ${toFa(Math.round(days / 30))} ماه`;
  return `${toFa(days)} روز`;
}

const fmtMemberSince = (iso: string): string => {
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { userName } = await params;
  const p = await getSalesPartnerProfileSSR(decodeURIComponent(userName));
  if (!p) return { title: 'همکار فروش یافت نشد' };
  const cat = p.specialties.slice(0, 2).join('، ');
  const city = p.cities.length > 0 ? p.cities.slice(0, 2).join('، ') : 'سراسر کشور';
  return {
    title: { absolute: `پروفایل همکار فروش ${p.name} در آیمچ` },
    description: `${p.name}${p.companyName ? ` (${p.companyName})` : ''} — همکار فروش آیمچ${cat ? ` در حوزهٔ ${cat}` : ''}؛ شبکهٔ ${toFa(p.network.followers)} خریدار${city !== 'سراسر کشور' ? ` در ${city}` : ' در سراسر کشور'}. برای عرضهٔ کالای خود به این شبکه پیشنهاد همکاری بدهید.`,
    alternates: { canonical: `/partners/${p.userName}` },
    openGraph: {
      title: `پروفایل همکار فروش ${p.name} در آیمچ`,
      description: `شبکهٔ ${toFa(p.network.followers)} خریدار — پیشنهاد همکاری با پورسانت بدهید و کالای خود را به این شبکه برسانید.`,
      type: 'profile',
      locale: 'fa_IR',
      siteName: 'آیمچ',
    },
  };
}

export default async function PartnerProfilePage({ params }: Props) {
  const { userName } = await params;
  const p = await getSalesPartnerProfileSSR(decodeURIComponent(userName));
  if (!p) notFound();

  return (
    <>
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-4xl px-4 py-6 lg:px-6 lg:py-8">
          {/* مسیر بازگشت به لیست */}
          <Link
            href="/partners"
            className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground transition-colors hover:text-foreground"
          >
            <Handshake size={13} aria-hidden />
            بازگشت به لیست همکاران فروش
          </Link>

          {/* ─── کارت هویت — مینیمال: آواتار، نام، نشان‌ها، شهرها، دکمه‌ها ─── */}
          <section className="mt-3 rounded-lg border bg-card p-5 shadow-[0_1px_8px_rgba(0,0,0,0.07)] lg:p-6">
            <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              {p.avatarUrl ? (
                <img
                  src={imgSrc(p.avatarUrl)}
                  alt={p.name}
                  className="size-20 shrink-0 rounded-full object-cover ring-2 ring-primary/15"
                />
              ) : (
                <span className="grid size-20 shrink-0 place-items-center rounded-full bg-primary/10 text-3xl font-black text-primary ring-2 ring-primary/15">
                  {p.name.trim().charAt(0) || '؟'}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h1 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-black lg:text-xl">
                  {p.name}
                  {p.isVerified && (
                    <BadgeCheck size={18} className="text-verified" aria-label="هویت احراز شده" />
                  )}
                  {/* نشان نقش — همیشه کنار نام؛ ارزش شبکه را خوانا می‌کند */}
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                    <Handshake size={12} aria-hidden />
                    همکار فروش
                  </span>
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                  {p.companyName && (
                    <span className="inline-flex items-center gap-1">
                      <Building2 size={13} className="text-primary/70" aria-hidden />
                      {p.companyName}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={13} className="text-primary/70" aria-hidden />
                    {p.cities.length > 0 ? p.cities.join('، ') : 'فعالیت در سراسر کشور'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays size={13} className="text-primary/70" aria-hidden />
                    {seniorityFa(p.memberSinceDays)} فعالیت در آیمچ
                  </span>
                </div>
                {p.review && (
                  <div className="mt-2">
                    <RatingStars value={p.review.avg} size={13} showValue count={p.review.count} />
                  </div>
                )}
              </div>
            </div>

            {/* حوزه‌های تخصصی */}
            {p.specialties.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t pt-4">
                <span className="text-[11px] font-bold text-muted-foreground">حوزه‌های تخصصی:</span>
                {p.specialties.map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary"
                  >
                    {s}
                  </span>
                ))}
              </div>
            )}

            {/* دکمه‌های اقدام — «ارسال پیشنهاد همکاری» برجسته‌ترین عنصر صفحه */}
            <div className="mt-5">
              <PartnerCtaButtons
                partnerUserName={p.userName}
                partnerName={p.name}
                catalogHref={`/c/${p.userName}`}
              />
            </div>
          </section>

          {/* ─── آمار شبکه — چهار جعبهٔ هم‌قواره ─── */}
          <section className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-md border bg-card p-3.5 text-center sm:p-4">
              <Users size={18} className="mx-auto text-primary" aria-hidden />
              <p className="mt-1.5 text-lg font-black font-num leading-7">{toFa(p.network.followers)}</p>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">عضو شبکهٔ خریداران</p>
            </div>
            <div className="rounded-md border bg-card p-3.5 text-center sm:p-4">
              <UserCheck size={18} className="mx-auto text-primary" aria-hidden />
              <p className="mt-1.5 text-lg font-black font-num leading-7">{toFa(p.network.activeMembers)}</p>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">عضو فعال (استعلام‌زننده)</p>
            </div>
            <div className="rounded-md border bg-card p-3.5 text-center sm:p-4">
              <Handshake size={18} className="mx-auto text-primary" aria-hidden />
              <p className="mt-1.5 text-lg font-black font-num leading-7">{toFa(p.acceptedProposals)}</p>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">همکاریِ پذیرفته‌شده</p>
            </div>
            <div className="rounded-md border bg-card p-3.5 text-center sm:p-4">
              <ShieldCheck size={18} className="mx-auto text-primary" aria-hidden />
              <p className="mt-1.5 text-base font-extrabold leading-7">
                {p.isVerified ? 'تایید شده' : 'در حال بررسی'}
              </p>
              <p className="mt-0.5 text-[10.5px] text-muted-foreground">احراز هویت</p>
            </div>
          </section>

          {/* هنوز در حال تکمیل شبکه — پیش از آستانهٔ ۱۰ عضو */}
          {!p.network.listed && (
            <p className="mt-4 rounded-lg border border-ladder/30 bg-ladder-soft px-4 py-3 text-xs leading-6 text-foreground/80">
              این همکار فروش هنوز شبکهٔ خود را تکمیل می‌کند ({toFa(p.network.followers)} از{' '}
              {toFa(p.network.minToList)} عضو) و در لیست عمومی قرار نگرفته است.
            </p>
          )}

          {/* ─── درباره همکار ─── */}
          {p.description && (
            <section className="mt-4 rounded-lg border bg-card p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Store size={15} className="text-primary" aria-hidden />
                درباره همکار فروش
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-7 text-muted-foreground">
                {p.description}
              </p>
            </section>
          )}

          {/* ─── شبکهٔ خریداران — لیست اعضا با نام کسب‌وکار (خواستهٔ مالک) ─── */}
          <section className="mt-4 rounded-lg border bg-card p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Users size={15} className="text-primary" aria-hidden />
              شبکهٔ خریداران ({toFa(p.network.followers)} عضو)
            </h2>

            {p.network.members.length > 0 ? (
              <>
                <ul className="mt-3 divide-y divide-border/70">
                  {p.network.members.map((m) => (
                    <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{m.displayName}</span>
                        {m.businessCategory && (
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {m.businessCategory}
                          </span>
                        )}
                      </span>
                      {m.cityName && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground">
                          <MapPin size={11} className="text-primary/60" aria-hidden />
                          {m.cityName}
                        </span>
                      )}
                      <span className="text-[10.5px] text-muted-foreground/70">
                        عضو شبکه از {fmtMemberSince(m.memberSince)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 border-t pt-3 text-[10.5px] leading-5 text-muted-foreground">
                  برای حفظ حریم خصوصی اعضا، شماره تماس و چت آن‌ها نمایش داده نمی‌شود؛ پیشنهاد
                  همکاری از طریق آیمچ ارسال و توسط خود همکار پاسخ داده می‌شود.
                </p>
              </>
            ) : (
              <p className="mt-3 text-xs leading-6 text-muted-foreground">
                این همکار فروش هنوز عضوی در شبکهٔ خود ندارد.
              </p>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
