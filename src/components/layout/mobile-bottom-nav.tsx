'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Store } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/mock/auth';
import { CarryFilters } from '@/components/shared/carry-filters';
import { useUnreadMessagesCount } from '@/lib/mock/hooks';
import { UnreadBadge } from '@/components/shared/unread-badge';
import {
  AddProductIcon,
  BuyersIcon,
  MessagesIcon,
  MyAccountIcon,
  SellersIcon,
} from '@/components/shared/pascal-icons';

/**
 * نوار ناوبری پایین موبایل (فوتر اپ‌گونه) — نقش‌محور (خواسته مالک):
 * ارتفاع ۵۹px، پس‌زمینه سفید، خط بالا #cbcbcb، سایه رو به بالا،
 * پنج آیتم هم‌عرض (آیکون ۲۴px + برچسب ۱۲px). آیتم فعال: سرمه‌ای + بولد.
 *
 * ترتیب از راست به چپ (مثل دیجی‌کالا — بازار لبه راست، آیمچ من لبه چپ):
 *   فروشنده: بازار، خریداران (پیشنهادی با امتیاز تطابق)، ثبت محصول، پیام‌ها، آیمچ من
 *   خریدار:  بازار، فروشندگان (فید مطابق درخواست‌های خرید — ۱۸-۱۱)، ثبت درخواست، پیام‌ها، آیمچ من
 *   لاگین‌نشده: بازار، خریداران، درخواست‌ها، ثبت محصول، آیمچ من — بدون پیام‌ها
 *
 * «بازار» = لیست محصولات (نام قبلی: فروشندگان) — خواناتر (خواسته مالک).
 */

type IconType = React.ComponentType<{ size?: number; className?: string }>;

interface NavItem {
  href: string;
  label: string;
  Icon: IconType;
  match: (p: string) => boolean;
}

const isMarket = (p: string) => p === '/product-list' || p.startsWith('/product-list');
const isMessages = (p: string) => p === '/panel/messages' || p.startsWith('/panel/messages/');
const isSuggestedBuyers = (p: string) => p.startsWith('/panel/suggested-buyers');
const isSellersFeed = (p: string) => p === '/sellers' || p.startsWith('/sellers/');

/** آیمچ من = /panel + صفحات پنلی که آیتم اختصاصی ندارند (fallback) */
const isMyAimach = (p: string) =>
  p === '/panel' ||
  (p.startsWith('/panel/') &&
    !isSuggestedBuyers(p) &&
    !isSellersFeed(p) &&
    !p.startsWith('/panel/products/new') &&
    !p.startsWith('/panel/buy-requests/new') &&
    !isMessages(p));

/** منوی فروشنده */
const sellerItems: NavItem[] = [
  { href: '/product-list', label: 'بازار', Icon: Store, match: isMarket },
  // خریداران — برای فروشندهٔ واردشده نسخهٔ پنل (سورت امتیاز تطابق — خواسته
  // مالک ۴-۱۱)؛ برای بقیه همان صفحهٔ عمومی. خریداران پیشنهادی هم همین‌جا روشن می‌ماند (ریدایرکت)
  {
    href: '/buyers',
    label: 'خریداران',
    Icon: BuyersIcon,
    match: (p) => isSuggestedBuyers(p) || p === '/buyers' || p.startsWith('/buyers/') || p.startsWith('/panel/buyers') || p === '/buyAd-requests' || p.startsWith('/buyAd-requests/'),
  },
  { href: '/panel/products/new', label: 'ثبت محصول', Icon: AddProductIcon, match: (p) => p === '/panel/products/new' },
  { href: '/panel/messages', label: 'پیام ها', Icon: MessagesIcon, match: isMessages },
  { href: '/panel', label: 'آیمچ من', Icon: MyAccountIcon, match: isMyAimach },
];

/** منوی خریدار — جایگزین‌های نقش‌محور (خواستهٔ مالک ۱۸-۱۱): «فروشندگان»
 *  فید آگهی‌های مطابق درخواست‌های خرید او (دوره‌ای + فوری) است؛ درخواست‌ها
 *  از «آیمچ من» و کاشی‌های پنل در دسترس می‌مانند */
const buyerItems: NavItem[] = [
  { href: '/product-list', label: 'بازار', Icon: Store, match: isMarket },
  { href: '/sellers', label: 'فروشندگان', Icon: SellersIcon, match: isSellersFeed },
  { href: '/panel/buy-requests/new', label: 'ثبت درخواست', Icon: AddProductIcon, match: (p) => p === '/panel/buy-requests/new' },
  { href: '/panel/messages', label: 'پیام ها', Icon: MessagesIcon, match: isMessages },
  { href: '/panel', label: 'آیمچ من', Icon: MyAccountIcon, match: isMyAimach },
];

/** لاگین‌نشده — هر دو لینک خریداران و فروشندگان، بدون پیام‌ها (خواسته مالک) */
const loggedOutItems: NavItem[] = [
  { href: '/product-list', label: 'بازار', Icon: Store, match: isMarket },
  { href: '/buyers', label: 'خریداران', Icon: BuyersIcon, match: (p) => p === '/buyers' || p.startsWith('/buyers/') || p === '/buyAd-requests' || p.startsWith('/buyAd-requests/') },
  { href: '/sellers', label: 'فروشندگان', Icon: SellersIcon, match: isSellersFeed },
  { href: '/panel/products/new', label: 'ثبت محصول', Icon: AddProductIcon, match: () => false },
  { href: '/panel', label: 'آیمچ من', Icon: MyAccountIcon, match: () => false },
];

export function MobileBottomNav() {
  const pathname = usePathname() ?? '/';
  const { user } = useAuth();
  // بج پیام‌های خوانده‌نشده روی آیتم «پیام ها» — با push WS در همه صفحات زنده
  const { data: unread } = useUnreadMessagesCount(Boolean(user));
  const unreadCount = unread?.count ?? 0;

  // پنل ادمین پوسته و ناوبری خودش را دارد — نوار پایین اپ عمومی آنجا نیست.
  // (۳۰-۱۲ خواستهٔ مالک) صفحهٔ کاتالوگ فروشنده هم ناوبری آیمچ ندارد —
  // کاتالوگ باید حس سند مستقل فروشنده را بدهد؛ نوار فیکس مخصوص خودش
  // (تماس/گفتگو/پروفایل آیمچ) جای این نوار را می‌گیرد.
  // (۳۱-۱۲ خواستهٔ مالک) صفحهٔ جزئیات آگهی هم همین حکم را دارد: «این صفحه
  // جز صفحات اصلی نیست و دکمهٔ بازگشت دارد؛ اصلا لزومی ندارد فوتر داشته
  // باشد» — نوار تماس/گفتگو/کاتالوگ خودِ صفحه جای این نوار را می‌گیرد.
  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/c/') ||
    pathname.startsWith('/product-view')
  )
    return null;
  const items = !user ? loggedOutItems : user.role === 'buyer' ? buyerItems : sellerItems;
  // فروشندهٔ واردشده → خریدارانِ پنل (با سورت تطابق)؛ لاگین‌نشده → صفحهٔ عمومی
  const resolveHref = (href: string) => (user && user.role !== 'buyer' && href === '/buyers' ? '/panel/buyers' : href);
  return (
    <nav
      aria-label="ناوبری موبایل آیمچ"
      className="mobile-bottom-nav fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card"
    >
      {/* لینک «بازار» — کلیک با فیلترهای فعالِ URL همراه می‌شود (خواستهٔ مالک ۱۷-۱۱ دور ۲) */}
      <CarryFilters>
      <div className="flex h-[58px] pe-2">
        {items.map(({ href, label, Icon, match }) => {
          const active = match(pathname);
          const showUnread = label === 'پیام ها';
          return (
            <Link
              key={label}
              href={resolveHref(href)}
              aria-current={active ? 'page' : undefined}
              aria-label={showUnread && unreadCount > 0 ? `پیام‌ها — ${unreadCount} پیام خوانده‌نشده` : undefined}
              className={cn(
                'flex h-[58px] flex-1 flex-col items-center justify-center gap-0 px-0 pb-1 pt-[2px]',
                active ? 'font-bold text-primary' : 'font-normal text-muted-foreground',
              )}
            >
              <span className="relative">
                <Icon size={24} className="shrink-0" />
                {showUnread && <UnreadBadge count={unreadCount} className="-top-1 -end-2" />}
              </span>
              <span className={cn('mt-0.5 text-[12px] leading-none', active && 'font-bold')}>{label}</span>
            </Link>
          );
        })}
      </div>
      </CarryFilters>
    </nav>
  );
}
