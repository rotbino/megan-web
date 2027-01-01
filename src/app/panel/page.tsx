'use client';

/**
 * آیمچ من — خلوت عین «پاسکال من» (خواسته مالک ۲-۱۱ دور ۱۴ تا ۱۶):
 * فقط باکس لینک پروفایل + باکس اشتراک، و بلافاصله بعدش سوییچر و آیتم‌های منو.
 *  • باکس اشتراک (دور ۱۵): تنها یک کادر بسته داریم — با بستهٔ فعال، نمودار
 *    دایره‌ای روزهای باقی‌مانده (کوچکتر از قبل) + عنوان؛ بی‌بسته، همان کادر
 *    تبدیل به کال‌تو‌اکشن خرید بسته می‌شود. بدون جملهٔ اضافه و بدون دکمهٔ تمدید.
 *  • سوییچر «پنل فروش/پنل خرید» (دور ۱۶): بالاتر از همهٔ لینک‌هاست (خواستهٔ
 *    صریح مالک)؛ جملهٔ «نوع حساب شما … است» حذف شد و برچسب «منوی خریدار/
 *    فروشنده» هم رفت — دکمهٔ فعال سوییچر خودش می‌گوید کجاییم.
 *  • موبایل خریدار (دور ۱۵): سه‌تای مهم (پیگیری‌ها، دفتر خرید، درخواستهای
 *    خرید) افقی بالای منوی عمودی — الگوی top-menu پاسکال.
 *  • منوی عمودی موبایل (دور ۱۶): فاصلهٔ بیشتر بین آیتم‌ها + فونت کمی
 *    بزرگتر — واضح‌تر و راحت‌تر برای لمس.
 */

import Link from 'next/link';
import { imgSrc } from '@/lib/image-host';
import {
  Bookmark,
  BookMarked,
  BookOpenText,
  ChevronLeft,
  Crown,
  FileQuestion,
  FileText,
  Handshake,
  LifeBuoy,
  Medal,
  MessageSquare,
  Package,
  ShieldCheck,
  UserRoundSearch,
  Users,
  Wallet,
} from 'lucide-react';
import { useMyPackage, usePanelProfile } from '@/lib/mock/hooks';
import { useAuth } from '@/lib/mock/auth';
import { PanelCard } from '@/components/panel/panel-parts';
import { VipDonut } from '@/components/panel/vip-donut';
import { AccountLinks } from '@/components/panel/account-links';
import { RoleSwitcher } from '@/components/panel/role-switcher';
import { PartnerStatusCard } from '@/components/panel/partner/partner-status-card';
import { toFa } from '@/lib/format';

/** ردیف منوی درون‌صفحه — الگوی list-item پاسکال: آیکون + متن + پیکان، جداشده با
 *  خط ظریف. دور ۱۶: فاصلهٔ عمودی بیشتر (py-3.5) + فونت بزرگتر (15px) — خواستهٔ
 *  مالک: «فاصله آیتمها رو بیشتر کن بزار واضحتر باشه و کمی هم فونتشون رو بزرگتر کن» */
function MenuRow({
  href,
  label,
  icon: Icon,
}: {
  href: string;
  label: string;
  icon: React.ElementType;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 py-3.5 text-[15px] text-muted-foreground transition-colors hover:text-foreground"
    >
      <Icon size={19} className="shrink-0 text-muted-foreground/70" />
      <span className="flex-1">{label}</span>
      <ChevronLeft size={16} className="shrink-0 text-muted-foreground/40" />
    </Link>
  );
}

export default function PanelDashboard() {
  const { data: profile } = usePanelProfile();
  const { data: myPackage } = useMyPackage();
  const { user, panelMode } = useAuth();

  const isBuyer = user?.role === 'buyer';
  const isPartnerMode = panelMode === 'partner';

  if (!profile) {
    return (
      <div className="grid h-64 place-items-center text-sm text-muted-foreground">در حال بارگذاری…</div>
    );
  }

  const { userInfo: u } = profile;
  const fullName = `${u.firstName} ${u.lastName}`;
  // (۲۸-۱۲) نام سطح بسته — برنزی/نقره‌ای/طلایی؛ پیش‌فرض همه رایگان است
  const planTitle =
    myPackage?.planTitle ?? (myPackage?.pakageType === 1 ? 'برنزی' : myPackage?.pakageType === 2 ? 'نقره‌ای' : 'طلایی');
  const active = Boolean(myPackage?.isActive);
  // دایره فقط با دادهٔ کامل معنا دارد؛ فعالِ بی‌داده → تاج طلایی جای دایره می‌نشیند
  const daysLeft = myPackage?.daysLeft ?? null;
  const totalDays = myPackage?.totalDays ?? null;
  const hasDonut = active && daysLeft != null && daysLeft >= 0 && totalDays != null && totalDays > 0;

  /** سه‌تای مهم خریدار — افقی بالای منوی عمودی، فقط موبایل (خواسته مالک دور ۱۵).
   *  ۸-۱۱: «دفتر خرید» حذف شد — تب دومِ «درخواست‌های خرید من» شد؛ کاشیِ آن
   *  هم گویاتر شد و مستقیم همان صفحه را باز می‌کند. */
  /** سه‌تای مهم خریدار — درون منوی عمودی (خواستهٔ مالک ۱۳-۱۲: کاشی‌های
   *  افقی حذف شدند — جداگانه در منوی افقی نباشند؛ گویاتر و در چشم). */
  const buyerQuick = [
    { href: '/panel/my-requests', label: 'درخواست‌های خرید من', icon: FileText },
    { href: '/panel/saved', label: 'سرنخ‌های خرید', icon: Bookmark },
  ];

  /** منوی نقش داخل صفحه — فقط موبایل (دسکتاپ: همین آیتم‌ها در سایدبارند).
   *  سه‌تای افقی + «ثبت درخواست خرید» داخلش نیستند (دور ۱۵).
   *  «آیمچ من» هم حذف می‌شود — همین‌جاییم. ارتقای فروشنده فقط بی‌بسته.
   *  دور ۱۶: برچسب «منوی خریدار/فروشنده» بالای منو حذف شد (خواستهٔ مالک).
   *  ۱۱-۱۱ دور ۳: «فروشندگان پیشنهادی» حذف شد (دکمهٔ هر ردیف درخواست‌ها
   *  مستقیم به لیست همان دسته می‌رود) — جایش «کاتالوگ‌های ذخیره شده» نشست
   *  تا در موبایل هم (که سایدبار ندارد) قابل دسترسی بماند. */
  const roleMenu = isPartnerMode
    ? [
        { href: '/panel/partner/network', label: 'شبکه خریداران من', icon: Users },
        { href: '/panel/partner/offers', label: 'پیشنهادهای همکاری', icon: Handshake },
        { href: '/panel/partner/sellers', label: 'فروشندگان صنف من', icon: UserRoundSearch },
        { href: '/panel/partner/profile', label: 'پروفایل همکاری', icon: FileText },
        { href: '/panel/partner/guide', label: 'راهنمای همکاری', icon: LifeBuoy },
        { href: '/panel/messages', label: 'پیام ها', icon: MessageSquare },
      ]
    : isBuyer
    ? [
        { href: '/panel/messages', label: 'پیام ها', icon: MessageSquare },
        { href: '/panel/inquiries', label: 'استعلام‌های من', icon: FileQuestion },
        { href: '/panel/saved-catalogs', label: 'کاتالوگ های ذخیره شده', icon: BookMarked },
        { href: '/panel/verification', label: 'احراز هویت', icon: ShieldCheck },
      ]
    : [
        { href: '/panel/products', label: 'محصولات من', icon: Package },
        { href: '/panel/catalog', label: 'کاتالوگ من', icon: BookOpenText },
        { href: '/panel/messages', label: 'پیام ها', icon: MessageSquare },
        { href: '/panel/buyers', label: 'خریداران', icon: Users },
        // «پیشنهادات تامین» حذف شد (خواسته مالک ۶-۱۱) — تب سوم «پیشنهادات
        // ارسال شده» همان صفحهٔ خریداران است
        { href: '/panel/verification', label: 'احراز هویت', icon: ShieldCheck },
        ...(!active ? [{ href: '/panel/pricing', label: 'ارتقا عضویت', icon: Medal }] : []),
        { href: '/panel/sell-leads', label: 'سرنخ‌های فروش', icon: Bookmark },
      ];

  return (
    <div className="mx-auto max-w-2xl">
      {/* باکس لینک پروفایل — مینیمال عین سکشن profile پاسکال: تصویر + نام + نقش + پیکان */}
      <PanelCard className="p-0">
        <Link
          href="/panel/profile"
          className="flex items-center gap-3 p-4 transition-colors hover:bg-secondary/50"
          aria-label="مشاهده صفحه پروفایل"
        >
          {u.avatarUrl ? (
            <img src={imgSrc(u.avatarUrl)} alt="" className="size-12 shrink-0 rounded-full object-cover" />
          ) : (
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary/10 text-base font-extrabold text-primary">
              {u.firstName.charAt(0)}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-extrabold">{fullName}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              {isPartnerMode ? 'پنل همکاری' : isBuyer ? 'خریدار' : 'فروشنده'}
              {u.isVerified && <> — <span className="text-verified">هویت احراز شده</span></>}
            </span>
          </span>
          <ChevronLeft size={18} className="shrink-0 text-muted-foreground/50" />
        </Link>
      </PanelCard>

      {/* باکس اشتراک — تنها کادر بستهٔ ما (خواسته مالک دور ۱۵): فعال → دایرهٔ
          روزهای باقی‌مانده + عنوان (بدون جملهٔ «نشان فروشنده ویژه و مزایای
          اشتراک فعال است» — حذف شد)؛ بی‌بسته → کال‌تو‌اکشن خرید بسته. تکرار
          ممنوع: دکمهٔ تمدید/رزرو و لینک ارتقا جداگانه هم حذف شدند */}
      {/* پنل همکاری (خواستهٔ مالک ۲۷-۱۲): در حالت همکاری، باکس اشتراکِ مخصوص */}
      {/* فروشنده جایش را به کارت وضعیت همکاری می‌دهد — پیشرفت شبکه تا فعال‌سازی */}
      {isPartnerMode ? (
        <PartnerStatusCard className="mt-3" compact />
      ) : (
      <PanelCard className="mt-3 p-0">
        <Link
          href="/panel/pricing"
          className="flex items-center gap-4 p-4 transition-colors hover:bg-secondary/50"
          aria-label={active ? 'جزئیات اشتراک' : 'خرید بسته اشتراک'}
        >
          {active ? (
            hasDonut ? (
              <VipDonut daysLeft={daysLeft as number} totalDays={totalDays as number} />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-md bg-amber-400 text-white ring-1 ring-amber-500/50">
                <Crown size={20} />
              </span>
            )
          ) : (
            <span className="grid size-11 shrink-0 place-items-center rounded-md bg-amber-400 text-white ring-1 ring-amber-500/50">
              <Crown size={20} />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-2 text-sm font-extrabold">
              {active ? <>اشتراک ویژه {planTitle}</> : 'ارتقا به اشتراک ویژه'}
              {active && (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-white ring-1 ring-amber-500/50">
                  کاربر ویژه
                </span>
              )}
            </span>
            {!active && (
              <span className="mt-0.5 block text-xs text-muted-foreground">ثبت نامحدود محصول، دسترسی به همه خریداران</span>
            )}
          </span>
          <ChevronLeft size={18} className="shrink-0 text-muted-foreground/50" />
        </Link>
      </PanelCard>
      )}

      {/* سوییچر «پنل فروش / پنل خرید / پنل همکاری» — فقط موبایل (دسکتاپ: سایدبار)؛
          بالاتر از همهٔ لینک‌هاست (خواستهٔ مالک دور ۱۶) — جملهٔ «نوع حساب
          شما … است» حذف شد؛ دکمهٔ فعال خودش گویاست */}
      <PanelCard className="mt-3 p-3 lg:hidden">
        <RoleSwitcher />
      </PanelCard>

      {/* منوی نقش — فقط موبایل (دسکتاپ: سایدبار)؛ بدون برچسب (دور ۱۶).
       *  خریدار: دو مورد مهم (درخواست‌های خرید + سرنخ‌ها) همان‌جا در منوی
       *  عمودی می‌آیند — بالاتر از بقیه (خواستهٔ مالک ۱۳-۱۲). */}
      <PanelCard className="mt-3 p-0 lg:hidden">
        <nav className="divide-y divide-border/70 px-4 pb-2 pt-1" aria-label="منوی پنل">
          {isBuyer && buyerQuick.map(({ href, label, icon }) => (
            <MenuRow key={href} href={href} label={label} icon={icon} />
          ))}
          {roleMenu.map(({ href, label, icon }) => (
            <MenuRow key={href} href={href} label={label} icon={icon} />
          ))}
        </nav>
      </PanelCard>

      {/* کیف پول — فقط موبایل (دسکتاپ: سایدبار). دور ۱۶: هر دو نقش —
          آینهٔ سایدبار. کاشی ساده بی‌رنگ (دور ۱۵) */}
      <PanelCard className="mt-3 p-0 lg:hidden">
        <Link
          href="/panel/wallet"
          className="flex items-center gap-3 p-4 transition-colors hover:bg-secondary/50"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
            <Wallet size={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">موجودی کیف پول</span>
            <span className="block font-extrabold font-num">
              {toFa(u.walletBalance)} <span className="text-xs font-normal text-muted-foreground">تومان</span>
            </span>
          </span>
          <ChevronLeft size={18} className="shrink-0 text-muted-foreground/50" />
        </Link>
      </PanelCard>

      {/* منوی نقش — فقط موبایل (دسکتاپ: سایدبار)؛ بدون برچسب (دور ۱۶) */}
      <PanelCard className="mt-3 p-0 lg:hidden">
        <nav className="divide-y divide-border/70 px-4 pb-2 pt-1" aria-label="منوی پنل">
          {roleMenu.map(({ href, label, icon }) => (
            <MenuRow key={href} href={href} label={label} icon={icon} />
          ))}
        </nav>
      </PanelCard>

      {/* لینک‌های حساب کاربری — عین menu-list پاسکال (همهٔ بریک‌پوینت‌ها) */}
      <AccountLinks className="mt-3" />
    </div>
  );
}
