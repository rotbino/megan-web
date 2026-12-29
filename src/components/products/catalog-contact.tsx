'use client';

/**
 * (۳۰-۱۲ خواستهٔ مالک) استقلال کاتالوگ فروشنده از آیمچ + (بازنگری همان روز):
 *
 *  ۱) CatalogContactFooter — نوار فیکس موبایل کاتالوگ: «گفتگو» + «تماس» +
 *     «بازار». سومی که قبلاً «پروفایل آیمچ» بود عملاً همان کاتالوگ بود و
 *     تکراری؛ حالا «بازار» است = صفحهٔ اول آیمچ (بازار عمده) — پل کاتالوگ
 *     به خود آیمچ. (بازنگری مالک) هر دکمه رنگ خودش را دارد: گفتگو نارنجی،
 *     تماس سبز، بازار رنگ برند آیمچ — خوانا و خوش‌ساخت؛ نوار آیمچ و فوترش
 *     در این صفحه نیستند.
 *
 *  ۲) (حذف شد) آیکون شناور چت — با دکمهٔ «گفتگو» در نوار فیکس، شناورِ
 *     بالای نار اضافی بود (خواستهٔ مالک ۳۰-۱۲ عصر: «دیگه به نظرم اون آیکون
 *     شناور چت اضافیه و بهتره حذفش کنی»).
 */

import Link from 'next/link';
import { MessageCircle, Phone, Store } from 'lucide-react';
import { ChatDialog } from '@/components/products/chat-dialog';
import { PhoneReveal } from '@/components/shared/phone-reveal';

export interface CatalogContactProps {
  /** userName فروشندهٔ صاحب کاتالوگ — کلید تماس/چت */
  userName: string;
  /** ObjectId فروشنده — برای چت */
  userId: string;
  /** نام کامل نمایشی فروشنده */
  name: string;
  avatarUrl?: string | null;
  /** سوییچ‌های تماس کاتالوگ/پروفایل خاموش باشند = دکمهٔ تماس حذف می‌شود */
  callEnabled: boolean;
}

/**
 * نوار فیکس موبایل کاتالوگ — گفتگو (نارنجی) + تماس (سبز) + بازار (رنگ برند
 * آیمچ). رنگ‌ها مستقل از لهجهٔ کاتالوگ‌اند (به رنگ برند آیمچ گره خورده‌اند
 * چون مقصدِ دکمهٔ «بازار» خود آیمچ است) و در تم تاریک هم کنتراست دارند.
 */
export function CatalogContactFooter({ userName, userId, name, avatarUrl, callEnabled }: CatalogContactProps) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 m-0 hidden h-[72px] items-center gap-2 border-t border-border bg-card px-3 shadow-[0_-1px_8px_rgba(0,0,0,0.1)] nav-mobile:flex"
      role="toolbar"
      aria-label="ارتباط با فروشنده"
    >
      {/* گفتگو — نارنجی گرم (رنگ مکالمه) */}
      <ChatDialog
        sellerUserName={userName}
        sellerId={userId}
        sellerName={name}
        sellerAvatarUrl={avatarUrl}
        buttonLabel="گفتگو"
        className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md bg-orange-500 px-1 text-[13px] font-bold text-white shadow-sm transition-[filter] hover:bg-orange-600"
      />
      {/* تماس — سبز (رنگ موفقیت/تماس) */}
      {callEnabled && (
        <PhoneReveal sellerName={name} userName={userName}>
          <button
            type="button"
            className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md bg-success px-1 text-[13px] font-bold text-white shadow-sm transition-[filter] hover:bg-success-deep"
          >
            <Phone size={16} />
            تماس
          </button>
        </PhoneReveal>
      )}
      {/* بازار — رنگ برند آیمچ؛ صفحهٔ اول آیمچ (بازار عمده) */}
      <Link
        href="/"
        aria-label="بازار عمده آیمچ — صفحهٔ اول"
        title="بازار عمده آیمچ"
        className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md bg-primary px-1 text-[13px] font-bold text-primary-foreground shadow-sm transition-[filter] hover:brightness-95"
      >
        <Store size={16} className="shrink-0" />
        بازار
      </Link>
    </div>
  );
}
