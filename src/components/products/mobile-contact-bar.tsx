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
 * (۳۰-۱۲ بازنگری سوم — عصر) «هم‌رنگ خنثی» بی‌روح شد؛ هر دکمه ته‌رنگ ملایم
 * خودش را می‌گیرد (گفتگو=آبی، تماس=سبز، کاتالوگ=کهربایی) + سایهٔ نوار
 * قوی‌تر — همان زبان نوار کاتالوگ (catalog-contact) تا کل سایت یکدست باشد.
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
  // پوشهٔ پایهٔ ته‌رنگ — هم‌نفسِ نوار کاتالوگ (CatalogContactFooter)
  const TINT_BTN =
    'flex h-12 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-1 text-[13px] font-bold ring-1 transition-colors';

  return (
    <div
      className="fixed inset-x-0 bottom-[58px] m-0 z-40 flex h-[72px] items-center gap-2 bg-card px-3 shadow-[0_-10px_30px_rgba(0,0,0,0.14),0_-2px_8px_rgba(0,0,0,0.07)] nav-desktop:hidden"
      role="toolbar"
      aria-label="تماس با فروشنده"
    >
      {/* گفتگو — آبی ملایم */}
      <ChatDialog
        productId={productId}
        sellerUserName={sellerUserName}
        sellerId={sellerId}
        sellerName={sellerName}
        productName={productName}
        className={`${TINT_BTN} bg-blue-600/10 text-blue-700 ring-blue-600/20 hover:bg-blue-600/20 dark:bg-blue-400/10 dark:text-blue-300 dark:ring-blue-400/25`}
        buttonLabel="گفتگو"
      />
      {/* تماس — سبز ملایم */}
      <PhoneReveal sellerName={sellerName} productId={productId}>
        <button
          type="button"
          className={`${TINT_BTN} bg-emerald-600/10 text-emerald-700 ring-emerald-600/20 hover:bg-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/25`}
        >
          <Phone size={16} />
          {/* موبایل: «تماس» — این نوار فقط موبایل است */}
          تماس
        </button>
      </PhoneReveal>
      {/* کاتالوگ — کهربایی ملایم؛ سند فروشنده در آیمچ */}
      {sellerUserName && (
        <Link
          href={`/c/${sellerUserName}`}
          aria-label={`کاتالوگ محصولات ${sellerName}`}
          title={`کاتالوگ محصولات ${sellerName}`}
          className={`${TINT_BTN} bg-amber-500/10 text-amber-700 ring-amber-500/25 hover:bg-amber-500/20 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/25`}
        >
          <BookOpen size={16} />
          کاتالوگ
        </Link>
      )}
    </div>
  );
}
