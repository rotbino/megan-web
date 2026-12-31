'use client';

import Link from 'next/link';
import { BookOpen, Phone } from 'lucide-react';
import { ChatDialog } from '@/components/products/chat-dialog';
import { PhoneReveal } from '@/components/shared/phone-reveal';

/**
 * فوتر تماس صفحهٔ جزئیات آگهی — دسکتاپ (۳۱-۱۲ خواستهٔ مالک)
 *
 * «در صفحهٔ جزئیات آگهی فوتر آیمچ را بردار تا فوتر تماس و گفتگو و کاتالوگ
 * به جایش قرار بگیرد» — فوتر آیمچ از ۳۰-۱۲ حذف شده بود و انتهای دسکتاپ
 * خالی مانده بود؛ این نوار در جریانِ صفحه (نه فیکس) همان‌جا می‌نشیند که
 * فوتر آیمچ بود. در موبایل مخفی است — نوار فیکس mobile-contact-bar همان
 * زبان بصری را دارد و همیشه پایین صفحه است.
 *
 * «کمی متفاوت از نوار تماس کاتالوگ» (همان خواسته): قرص‌های خنثی با آیکون
 * رنگی + rounded-full + ترتیب «تماس، گفتگو، کاتالوگ» — در برابر قرص‌های
 * تینت‌شده و سایهٔ قویِ کاتالوگ. کاربر از آگهی به کاتالوگ که برود، فوترِ
 * دیگری می‌بیند و می‌فهمد صفحه عوض شده است.
 */
export function ProductContactFooter({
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
  // پایهٔ قرص «نسخهٔ آگهی» — همان خانوادهٔ نوار موبایل، یک اندازه بزرگ‌تر
  const SEG_BTN =
    'flex h-12 min-w-[150px] items-center justify-center gap-2 rounded-full bg-muted px-8 text-sm font-bold text-foreground ring-1 ring-border transition-colors hover:bg-accent hover:text-accent-foreground';

  return (
    <div
      className="hidden border-t border-border bg-card nav-desktop:block"
      role="toolbar"
      aria-label="ارتباط با فروشنده"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 px-4 py-3 lg:px-6">
        {/* تماس — آیکون سبز */}
        <PhoneReveal sellerName={sellerName} productId={productId}>
          <button type="button" className={SEG_BTN}>
            <Phone size={18} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
            تماس
          </button>
        </PhoneReveal>
        {/* گفتگو — آیکون آبی */}
        <ChatDialog
          productId={productId}
          sellerUserName={sellerUserName}
          sellerId={sellerId}
          sellerName={sellerName}
          productName={productName}
          buttonLabel="گفتگو"
          className={SEG_BTN}
          iconClassName="text-blue-600 dark:text-blue-400"
        />
        {/* کاتالوگ — آیکون کهربایی؛ سند فروشنده در آیمچ */}
        {sellerUserName && (
          <Link
            href={`/c/${sellerUserName}`}
            aria-label={`کاتالوگ محصولات ${sellerName}`}
            title={`کاتالوگ محصولات ${sellerName}`}
            className={SEG_BTN}
          >
            <BookOpen size={18} className="shrink-0 text-amber-600 dark:text-amber-400" />
            کاتالوگ
          </Link>
        )}
      </div>
    </div>
  );
}
