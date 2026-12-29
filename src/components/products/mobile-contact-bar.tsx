'use client';

import Link from 'next/link';
import { BookOpen, Phone } from 'lucide-react';
import { ChatDialog } from '@/components/products/chat-dialog';
import { PhoneReveal } from '@/components/shared/phone-reveal';

/**
 * نوار فیکس چت/تماس موبایل — عین پاسکال (fix-send-message-wrapper):
 * fixed درست بالای نوار ناوبری پایین (bottom: 58px)، ارتفاع ۷۲px،
 * سفید با سایه رو به بالا؛ فقط در موبایل/تبلت (<۹۹۲px) دیده می‌شود.
 *
 * (۳۰-۱۲ خواستهٔ مالک) سه دکمهٔ هم‌اندازه و جمع‌وجور که از عرض صفحه بیرون
 * نمی‌زنند: «گفتگو» + «تماس» + «کاتالوگ» (لینک کاتالوگ فروشنده).
 * (۳۰-۱۲ بازنگری عصر — هم‌رنگ با نوار کاتالوگ) هر دکمه رنگ خودش:
 * گفتگو نارنجی، تماس سبز، کاتالوگ رنگ برند — خوانا و یکدست در کل سایت.
 * دکمه‌های بدنهٔ صفحه در موبایل حذف شده‌اند و تنها اقدامات تماس همین‌جاست.
 */
export function MobileContactBar({
  productId,
  sellerUserName,
  sellerId,
  sellerName,
  productName,
}: {
  productId?: number;
  sellerUserName?: string;
  sellerId?: string;
  sellerName: string;
  productName?: string;
}) {
  return (
    <div
      className="fixed inset-x-0 bottom-[58px] m-0 z-40 flex h-[72px] items-center gap-2 bg-card px-3 shadow-[0_-1px_8px_rgba(0,0,0,0.1)] nav-desktop:hidden"
      role="toolbar"
      aria-label="تماس با فروشنده"
    >
      {/* گفتگو — نارنجی (همان رنگ نوار کاتالوگ؛ هم‌رنگی سراسری اکشن‌های گفتگو) */}
      <ChatDialog
        productId={productId}
        sellerUserName={sellerUserName}
        sellerId={sellerId}
        sellerName={sellerName}
        productName={productName}
        className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md bg-orange-500 px-1 text-[13px] font-bold text-white shadow-sm transition-[filter] hover:bg-orange-600"
        buttonLabel="گفتگو"
      />
      {/* تماس — سبز (همان رنگ نوار کاتالوگ) */}
      <PhoneReveal sellerName={sellerName} productId={productId}>
        <button
          type="button"
          className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md bg-success px-1 text-[13px] font-bold text-white shadow-sm transition-[filter] hover:bg-success-deep"
        >
          <Phone size={16} />
          {/* موبایل: «تماس» — این نوار فقط موبایل است */}
          تماس
        </button>
      </PhoneReveal>
      {/* کاتالوگ — رنگ برند آیمچ؛ سند فروشنده در آیمچ */}
      {sellerUserName && (
        <Link
          href={`/c/${sellerUserName}`}
          aria-label={`کاتالوگ محصولات ${sellerName}`}
          title={`کاتالوگ محصولات ${sellerName}`}
          className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md bg-primary px-1 text-[13px] font-bold text-primary-foreground shadow-sm transition-[filter] hover:brightness-95"
        >
          <BookOpen size={16} />
          کاتالوگ
        </Link>
      )}
    </div>
  );
}
