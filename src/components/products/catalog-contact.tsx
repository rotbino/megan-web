'use client';

/**
 * (۳۰-۱۲ خواستهٔ مالک) استقلال کاتالوگ فروشنده از آیمچ + (بازنگری همان
 * روز) + (بازنگری دوم — عصر همان روز):
 *
 *  ۱) CatalogContactFooter — نوار فیکس موبایل کاتالوگ: «گفتگو» + «تماس» +
 *     «بازار». سومی که قبلاً «پروفایل آیمچ» بود عملاً همان کاتالوگ بود و
 *     تکراری؛ حالا «بازار» است = صفحهٔ اول آیمچ (بازار عمده) — پل کاتالوگ
 *     به خود آیمچ. نوار آیمچ و فوترش در این صفحه نیستند.
 *
 *  ۲) (بازنگری دوم مالک) نسخهٔ سه‌رنگ (نارنجی/سبز/قرمز) «زیاد جالب نشد» —
 *     هر سه دکمه از این پس هم‌پوشه و خنثی‌اند: چپِ نرم bg-muted + متن
 *     foreground (بدون آیکون رنگی، بدون سایه) — مینیمال و خوش‌ساخت در روشن
 *     و تاریک؛ نوار گفتگوی موبایلِ صفحهٔ آگهی (mobile-contact-bar) هم
 *     دقیقاً همین پوشه را دارد تا کل سایت یکدست باشد.
 *
 *  ۳) (حذف شد) آیکون شناور چت — با دکمهٔ «گفتگو» در نوار فیکس، شناورِ
 *     بالای نار اضافی بود (خواستهٔ مالک ۳۰-۱۲ عصر).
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
 * نوار فیکس موبایل کاتالوگ — گفتگو + تماس + بازار. (بازنگری دوم ۳۰-۱۲)
 * هر سه هم‌پوشه و خنثی‌اند: bg-muted + text-foreground (توکنی — در تم روشن
 * چیپ خاکستری روشن، در تاریک چیپ دودی) تا «رنگارنگ» و پرتنباض نباشد.
 */
export function CatalogContactFooter({ userName, userId, name, avatarUrl, callEnabled }: CatalogContactProps) {
  // پوشهٔ واحدِ هر سه دکمه — یک متغیر تا فردا هم یکدست بماند
  const BTN =
    'flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md bg-muted px-1 text-[13px] font-bold text-foreground transition-colors hover:bg-accent';

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 m-0 hidden h-[72px] items-center gap-2 border-t border-border bg-card px-3 shadow-[0_-1px_8px_rgba(0,0,0,0.1)] nav-mobile:flex"
      role="toolbar"
      aria-label="ارتباط با فروشنده"
    >
      {/* گفتگو */}
      <ChatDialog
        sellerUserName={userName}
        sellerId={userId}
        sellerName={name}
        sellerAvatarUrl={avatarUrl}
        buttonLabel="گفتگو"
        className={BTN}
      />
      {/* تماس */}
      {callEnabled && (
        <PhoneReveal sellerName={name} userName={userName}>
          <button type="button" className={BTN}>
            <Phone size={16} />
            تماس
          </button>
        </PhoneReveal>
      )}
      {/* بازار — صفحهٔ اول آیمچ (بازار عمده) */}
      <Link
        href="/"
        aria-label="بازار عمده آیمچ — صفحهٔ اول"
        title="بازار عمده آیمچ"
        className={BTN}
      >
        <Store size={16} className="shrink-0" />
        بازار
      </Link>
    </div>
  );
}
