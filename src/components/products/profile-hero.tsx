'use client';

/**
 * کارت هویت فروشنده — سرصفحه کاتالوگ (بازطراحی دور ۱۷، عین پاسکال cp-header):
 *  • بنر عریض ۱۳۶px موبایل / ۲۸۰px دسکتاپ با تصویر ۱۹۲۰×۴۴۱ و گوشه‌های
 *    پایین گرد ۱۶px (cp-header-banner-container) — ریشهٔ «نصفه افتادن» بنر
 *    قدیمی، تصویر ۲:۱ در کادرِ کوتاه بود؛ حالا تصویر و نسبت پاسکال است.
 *  • دکمه‌های بازگشت (دایره) و اشتراک‌گذاری (قرص) فقط دسکتاپ روی بنر —
 *    پاسکال در موبایل این دو را مخفی می‌کند (cp-banner-buttons-container).
 *  • آواتار ۸۵/۱۳۰px با رینگ ضخیم کارت؛ فروشنده ویژه: رینگ طلایی +
 *    بج «فروشنده ویژه» آویزان زیر آواتار (قانون طلایی: amber-400 + متن
 *    سفید + رینگ amber-500/50) — همان چیپ تاج‌دار، حالا در جای پاسکالی.
 *  • متا: امتیاز + «N نظر» (لینک به نظرات) + مدت عضویت «X سال Y ماه در
 *    آیمچ» + شهر. دکمه‌ها موبایل گرید دوستونه وسط‌چین، دسکتاپ انتهای ردیف.
 * رنگ‌ها همه توکنی‌اند (bg-card/text-card-foreground برای دکمه‌های روی بنر)
 * تا تم تاریک سالم بماند — قبلاً bg-white + text-foreground در تاریک
 * «سفید روی سفید» می‌شد.
 */

import { BadgeCheck, Crown, ExternalLink, MapPin, Phone } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { PhoneReveal } from '@/components/shared/phone-reveal';
import { ChatDialog } from '@/components/products/chat-dialog';
import { CatalogSaveButton } from '@/components/products/catalog-save-button';
import { PresenceDot } from '@/components/shared/presence-dot';
import { RatingStars } from '@/components/shared/rating-stars';
import { ArrowRightIcon } from '@/components/shared/pascal-icons';
import { findPresence, usePresenceStatus } from '@/lib/api/presence';
import { imgSrc } from '@/lib/image-host';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';

export interface ProfileHeroUser {
  id: string;
  userName: string;
  firstName: string;
  lastName: string;
  isVerified: boolean;
  activePakageType: number;
  avatarUrl: string | null;
  daysInImach?: number;
  createdAt: string;
  online?: boolean;
  lastSeenAt?: string | null;
  provinceName?: string | null;
  cityName?: string | null;
  reviewSummary?: { avg: number; count: number } | null;
}

/** مدت عضویت به سبک پاسکال — «۵ سال ۳ ماه در پاسکال»؛ در کاتالوگ کاربر
 *  بدون ذکر آیمچ: «۵ سال ۳ ماه فعالیت» (بازنگری خواستهٔ ۱۰-۱۱) */
function membershipLabel(days: number): string {
  const years = Math.floor(days / 365);
  const months = Math.floor((days % 365) / 30);
  if (years > 0 && months > 0) return `${toFa(years)} سال ${toFa(months)} ماه فعالیت`;
  if (years > 0) return `${toFa(years)} سال فعالیت`;
  if (months > 0) return `${toFa(months)} ماه فعالیت`;
  return `${toFa(Math.max(days, 1))} روز فعالیت`;
}

export function ProfileHero({
  user,
  callEnabled = true,
  showBack = true,
  headingPrefix,
}: {
  user: ProfileHeroUser;
  /** دکمهٔ تماس (خواستهٔ مالک ۱۱-۱۱) — دو کلید کنار هم: سوییچ مخصوص
   *  کاتالوگ (تنظیمات کاتالوگ) و سوییچ سراسری «امکان تماس» پروفایل؛
   *  هر کدام خاموش باشد دکمهٔ شماره تماس حذف می‌شود و فقط چت می‌ماند */
  callEnabled?: boolean;
  /** (۲۸-۱۲ خواستهٔ مالک) دکمهٔ بازگشتِ گوشهٔ بالای بنر فقط برای پروفایلِ
   *  مستقیم معنا دارد؛ در کاتالوگ عمومی حذف می‌شود — هدر کاتالوگ خودش
   *  لوگوی آیمچ → خانه را دارد و دکمهٔ بازگشت مرورگر کافی است */
  showBack?: boolean;
  /** (۲۸-۱۲ خواستهٔ مالک) h1 زیر بنر به‌جای فقط نام، عنوان کامل بازارگونه:
   *  «کاتالوگ محصولات مجید جوکار» — نام خوانا و هم‌زمان سئو؛ نام خالی
   *  → همان نام کاربر می‌ماند (پروفایل مستقیم بدون پیشوند) */
  headingPrefix?: string;
}) {
  const name = `${user.firstName} ${user.lastName}`.trim() || 'فروشنده';
  const heading = headingPrefix ? `${headingPrefix} ${name}` : name;
  const location = [user.provinceName, user.cityName].filter(Boolean).join('، ');
  const special = user.activePakageType > 0;
  const router = useRouter();

  // وضعیت زنده — SSR مقدار اولیه دارد (online/lastSeenAt)؛ این polling تازه نگه می‌دارد
  const { data: presenceItems } = usePresenceStatus({ userNames: [user.userName] });
  const live = findPresence(presenceItems, { userName: user.userName });
  const online = live?.online ?? user.online ?? null;
  const lastSeenAt = live?.lastSeenAt ?? user.lastSeenAt ?? null;

  /** بازگشت — فلش راست‌گرد (قانون RTL)؛ ورود مستقیم → همه آگهی‌ها */
  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back();
    else router.push('/product-list');
  };

  return (
    <div>
      {/* ─── بنر — عریض عین پاسکال: ۱۳۶ موبایل / ۲۸۰ دسکتاپ، گوشه پایین گرد ─── */}
      <div className="relative h-[136px] overflow-hidden lg:h-[280px] lg:rounded-b-2xl">
        <img
          src="/images/company-profile-banner.webp"
          alt=""
          aria-hidden
          className="absolute inset-0 size-full object-cover"
        />

        {/* دکمه‌های گوشه بالای بنر — فقط دسکتاپ (موبایل پاسکال مخفی):
            بازگشت راست + اشتراک‌گذاری چپ؛ توکنی تا تم تاریک خوانا بماند */}
        <div className="absolute inset-x-0 top-0 hidden items-center justify-between px-6 py-5 lg:flex">
          {showBack ? (
            <button
              type="button"
              onClick={goBack}
              title="بازگشت"
              aria-label="بازگشت"
              className="grid size-10 place-items-center rounded-full bg-card text-card-foreground shadow-[0_2px_8px_rgba(0,0,0,0.14)] transition hover:brightness-95"
            >
              <ArrowRightIcon size={20} />
            </button>
          ) : (
            <span aria-hidden className="size-10" />
          )}
          {/* دکمهٔ بنر = ذخیرهٔ کاتالوگ (خواستهٔ مالک ۱۰-۱۱ دور ۵) —
              اشتراک‌گذاری به هدر کاتالوگ منتقل شد؛ خودِ فروشنده دکمه ندارد */}
          <CatalogSaveButton sellerUserName={user.userName} variant="banner" />
        </div>

        {/* ذخیرهٔ کاتالوگ موبایل (۳۰-۱۲ بازنگری دوم مالک) — از ردیفِ تنها و
            رهاشده کنار هویت، به گوشهٔ بالا-چپِ خودِ بنر منتقل شد («روی عکس هم
            در سمت چپ بالای عکس می‌تونی بزاریش»)؛ دقیقاً همان نقطهٔ قرص ذخیره
            در دسکتاپ. ردیف هویت/استان-شهر هم خلوت می‌ماند */}
        <div className="absolute left-3 top-3 lg:hidden">
          <CatalogSaveButton
            sellerUserName={user.userName}
            variant="banner"
            className="!h-9 !px-3.5 !text-xs"
          />
        </div>
      </div>

      {/* ─── ردیف هویت — آواتار روی بنر + نام + متا + دکمه‌ها (cp-header-container) ─── */}
      <div className="px-4 pb-5 pt-0 lg:px-8 lg:pb-6 lg:pt-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:gap-6">
          {/* آواتار — ۵۴٪ روی بنر افتاده مثل پاسکال (۸۵px/-46px و ۱۳۰px/-70px) */}
          <div className="relative -mt-[46px] size-[85px] shrink-0 lg:-mt-[80px] lg:size-[130px] lg:self-start">
            {user.avatarUrl ? (
              <img
                src={imgSrc(user.avatarUrl)}
                alt={`تصویر ${name}`}
                className={cn(
                  'size-full rounded-full border-2 object-cover shadow-[0_2px_10px_rgba(0,0,0,0.08)] lg:border-[5px]',
                  special ? 'border-amber-400' : 'border-card',
                )}
              />
            ) : (
              <span
                className={cn(
                  'grid size-full place-items-center rounded-full border-2 bg-(--catalog-accent)/10 text-2xl font-black text-(--catalog-accent) shadow-[0_2px_10px_rgba(0,0,0,0.08)] lg:border-[5px]',
                  special ? 'border-amber-400' : 'border-card',
                )}
              >
                {user.firstName?.[0] ?? '؟'}
              </span>
            )}

            {/* بج فروشنده ویژه — آویزان زیر آواتار (جایگاه پاسکال)؛
                طلایی همیشه: amber-400 + متن سفید + رینگ amber-500/50 */}
            {special && (
              <span className="absolute bottom-[-12px] start-0 inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-400 px-2 py-0.5 text-[10.5px] font-bold text-white ring-1 ring-amber-500/50 shadow-sm lg:bottom-[-14px] lg:left-1/2 lg:-translate-x-1/2 lg:px-2.5 lg:py-1 lg:text-[11.5px] lg:start-auto">
                <Crown size={11} strokeWidth={2.4} />
                فروشنده ویژه
              </span>
            )}
          </div>

          {/* نام + متا */}
          <div className="min-w-0 flex-1 space-y-1.5 pt-4 lg:pt-0 lg:pb-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-extrabold leading-8 lg:text-[32px] lg:leading-10">
                {heading}
              </h1>
              {/* نشان گواهی اعتماد آیمچ (خواستهٔ مالک ۱۰-۱۱ دور ۵) — تایید
                  هویت و مدارک در آیمچ؛ بهانهٔ برند شدن آیمچ به‌عنوان ثبت‌کنندهٔ
                  گواهی اعتماد و مزیت اعتماد برای خود فروشنده */}
              {user.isVerified && (
                <span
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-(--catalog-accent)/30 bg-(--catalog-accent)/10 px-2.5 py-1 text-[10.5px] font-extrabold text-(--catalog-accent)"
                  title="هویت و مدارک این فروشنده در آیمچ تایید شده است"
                >
                  <BadgeCheck size={13} strokeWidth={2.4} />
                  احراز هویت شده در آیمچ
                </span>
              )}
              <PresenceDot online={online} lastSeenAt={lastSeenAt} size="md" />
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground lg:gap-x-4 lg:text-sm">
              {user.reviewSummary && user.reviewSummary.count > 0 && (
                <>
                  <RatingStars value={user.reviewSummary.avg} size={14} showValue />
                  <a href="#reviews" className="font-medium text-(--catalog-accent) hover:underline">
                    {toFa(user.reviewSummary.count)} نظر
                  </a>
                </>
              )}
              <span className="hidden size-1 rounded-full bg-border sm:inline-block" aria-hidden />
              <span>{membershipLabel(user.daysInImach ?? 1)}</span>
              {location && (
                <>
                  <span className="hidden size-1 rounded-full bg-border sm:inline-block" aria-hidden />
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={13} className="text-(--catalog-accent)/70" />
                    {location}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* دکمه‌های اقدام (۳۰-۱۲ خواستهٔ مالک — استقلال کاتالوگ):
              موبایل: تماس/گفتگو/بازار در نوار فیکس پایین کاتالوگ‌اند و
              تکرارِ بدنه حذف شد؛ «ذخیرهٔ کاتالوگ» هم از این ردیف رفت و قرصِ
              بالا-چپِ بنر شد. دسکتاپ: تماس + گفتگو + «پروفایل آیمچ» (پل
              کاتالوگ به آیمچ — پروفایل تجاری فروشنده) در انتهای ردیف. */}
          <div className="hidden items-center gap-3 nav-desktop:flex">
            {callEnabled && (
              <PhoneReveal sellerName={name} userName={user.userName}>
                <Button className="h-10 rounded-lg px-5 text-sm font-bold">
                  <Phone size={17} />
                  تماس
                </Button>
              </PhoneReveal>
            )}
            <ChatDialog
              sellerUserName={user.userName}
              sellerId={user.id}
              sellerName={name}
              sellerAvatarUrl={user.avatarUrl}
              buttonLabel="گفتگو"
              buttonVariant="outline"
              className="h-10 rounded-lg px-5 text-sm font-bold"
            />
            {/* پل کاتالوگ به آیمچ (۳۰-۱۲) — تنها لینک ساختار کاتالوگ به آیمچ */}
            <Button asChild variant="outline" className="h-10 rounded-lg px-4 text-[13px] font-bold">
              <Link href={`/profile/${user.userName}`} title={`پروفایل آیمچ ${name}`}>
                <ExternalLink size={15} />
                پروفایل آیمچ
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
