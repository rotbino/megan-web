'use client';

/**
 * (۳۰-۱۲ خواستهٔ مالک) استقلال کاتالوگ فروشنده از آیمچ — دو قطعه:
 *
 *  ۱) CatalogContactFooter — نوار فیکس موبایل کاتالوگ (عین صفحهٔ جزئیات
 *     محصول): «تماس» + «گفتگو» + «پروفایل آیمچ». نوار ناوبری پایینِ آیمچ
 *     و فوتر آیمچ در این صفحه نیستند؛ تنها پلِ کاتالوگ به آیمچ دکمهٔ
 *     «پروفایل آیمچ» است = پروفایل تجاری فروشنده در آیمچ (/profile/{userName}).
 *
 *  ۲) CatalogFloatingChat — آیکون شناور گوشهٔ پایین (جای ویجت پشتیبانی):
 *     به‌جای پشتیبانی آیمچ، همان دکمهٔ «چت با فروشنده» است — مودال چت اپ‌گونه.
 */

import Link from 'next/link';
import { ExternalLink, Phone } from 'lucide-react';
import { ChatDialog } from '@/components/products/chat-dialog';
import { PhoneReveal } from '@/components/shared/phone-reveal';

export interface CatalogContactProps {
  /** userName فروشندهٔ صاحب کاتالوگ — کلید تماس/چت/پروفایل */
  userName: string;
  /** ObjectId فروشنده — برای چت */
  userId: string;
  /** نام کامل نمایشی فروشنده */
  name: string;
  avatarUrl?: string | null;
  /** سوییچ‌های تماس کاتالوگ/پروفایل خاموش باشند = دکمهٔ تماس حذف می‌شود */
  callEnabled: boolean;
}

/** نوار فیکس موبایل کاتالوگ — تماس + گفتگو + پروفایل آیمچ (۳۰-۱۲) */
export function CatalogContactFooter({ userName, userId, name, avatarUrl, callEnabled }: CatalogContactProps) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 m-0 hidden h-[72px] items-center gap-2 border-t border-border bg-card px-3 shadow-[0_-1px_8px_rgba(0,0,0,0.1)] nav-mobile:flex"
      role="toolbar"
      aria-label="ارتباط با فروشنده"
    >
      <ChatDialog
        sellerUserName={userName}
        sellerId={userId}
        sellerName={name}
        sellerAvatarUrl={avatarUrl}
        buttonLabel="گفتگو"
        className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md border border-(--catalog-accent) bg-card px-1 text-[13px] font-bold text-(--catalog-accent) transition-colors hover:bg-(--catalog-accent)/5"
      />
      {callEnabled && (
        <PhoneReveal sellerName={name} userName={userName}>
          <button
            type="button"
            className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md bg-(--catalog-accent) px-1 text-[13px] font-bold text-white shadow-sm transition-[filter] hover:brightness-95"
          >
            <Phone size={16} />
            تماس
          </button>
        </PhoneReveal>
      )}
      {/* پل کاتالوگ به آیمچ — پروفایل تجاری فروشنده (۳۰-۱۲ خواستهٔ مالک) */}
      <Link
        href={`/profile/${userName}`}
        aria-label={`پروفایل آیمچ ${name}`}
        title={`پروفایل آیمچ ${name}`}
        className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md border border-border bg-card px-1 text-[12.5px] font-bold text-foreground/80 transition-colors hover:border-(--catalog-accent)/40 hover:text-(--catalog-accent)"
      >
        <ExternalLink size={15} className="shrink-0" />
        پروفایل آیمچ
      </Link>
    </div>
  );
}

/** آیکون شناور چت فروشنده در صفحهٔ کاتالوگ — جای ویجت پشتیبانی (۳۰-۱۲):
 *  «آیکونش در صفحهٔ کاتالوگ بمونه ولی به جای پشتیبانی آیمچ، همون دکمهٔ
 *  چت با فروشنده باشه». موبایل: بالای نوار فیکس کاتالوگ؛ دسکتاپ: پایین صفحه. */
export function CatalogFloatingChat({ userName, userId, name, avatarUrl }: CatalogContactProps) {
  return (
    <ChatDialog
      sellerUserName={userName}
      sellerId={userId}
      sellerName={name}
      sellerAvatarUrl={avatarUrl}
      buttonLabel="گفتگو با فروشنده"
      directSubtitle="گفتگوی مستقیم با فروشنده"
      className="fixed bottom-[88px] right-4 z-40 grid size-13 place-items-center rounded-full bg-(--catalog-accent) text-white shadow-lg transition-transform hover:scale-105 active:scale-95 nav-desktop:bottom-6 nav-desktop:size-14"
    />
  );
}
