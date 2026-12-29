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
 * نمی‌زنند: «گفتگو» (قاب روشن برند) + «تماس» (پر برند) + «کاتالوگ»
 * (لینک کاتالوگ فروشنده). دکمه‌های بدنهٔ صفحه در موبایل حذف شده‌اند و
 * تنها اقدامات تماس همین‌جاست.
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
      <ChatDialog
        productId={productId}
        sellerUserName={sellerUserName}
        sellerId={sellerId}
        sellerName={sellerName}
        productName={productName}
        className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md border border-primary bg-card px-1 text-[13px] font-bold text-primary transition-colors hover:bg-primary/5"
        buttonLabel="گفتگو"
      />
      <PhoneReveal sellerName={sellerName} productId={productId}>
        <button
          type="button"
          className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md bg-primary px-1 text-[13px] font-bold text-primary-foreground shadow-[0_2px_6px_rgba(166,38,38,0.3)] transition-colors hover:bg-primary-deep"
        >
          <Phone size={16} />
          {/* موبایل: «تماس» — این نوار فقط موبایل است */}
          تماس
        </button>
      </PhoneReveal>
      {sellerUserName && (
        <Link
          href={`/c/${sellerUserName}`}
          aria-label={`کاتالوگ محصولات ${sellerName}`}
          title={`کاتالوگ محصولات ${sellerName}`}
          className="flex h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-md border border-border bg-card px-1 text-[13px] font-bold text-foreground/80 transition-colors hover:border-primary/40 hover:text-primary"
        >
          <BookOpen size={16} />
          کاتالوگ
        </Link>
      )}
    </div>
  );
}
