'use client';

import Link from 'next/link';
import { BookOpen, Phone } from 'lucide-react';
import { ChatDialog } from '@/components/products/chat-dialog';
import { PhoneReveal } from '@/components/shared/phone-reveal';

/**
 * نوار فیکس چت/تماس موبایل صفحهٔ آگهی — عین پاسکال (fix-send-message-wrapper):
 * fixed در پایین صفحه، ارتفاع ۷۲px، فقط در موبایل/تبلت (<۹۹۲px).
 * (۳۱-۱۲) نوار ناوبری پایین آیمچ از این صفحه حذف شد (خواستهٔ مالک — «صفحهٔ
 * سند است، نه صفحهٔ اصلی») → این نوار از bottom-[58px] به bottom-0 چسبید.
 *
 * (۳۰-۱۲) سه دکمهٔ هم‌اندازه: «گفتگو» + «تماس» + «کاتالوگ».
 *
 * (۳۱-۱۲ خواستهٔ مالک) «این نوار کمی با نوار تماسِ کاتالوگ متفاوت باشد تا
 * وقتی کاربر از آگهی به کاتالوگ می‌رود فکر نکند همان صفحه است» → زبان بصری
 * «نسخهٔ آگهی»، خواهرِ متفاوتِ نوار کاتالوگ (catalog-contact):
 *  • قرص‌های خنثی با آیکونِ رنگی — بدنه bg-muted و متنِ هم‌رنگ سایت، فقط
 *    آیکون‌ها رنگی‌اند؛ در برابر قرص‌های تینت‌شدهٔ کاتالوگ (بدنه و متن رنگی).
 *    از دور هم قابل تفکیک‌اند، ولی خانوادهٔ یکسانند.
 *  • گوشه‌ها rounded-full (کاتالوگ: rounded-lg) + خط باریک بالای نوار و
 *    سایهٔ ملایم‌تر (کاتالوگ: سایهٔ سه‌لایهٔ قوی)؛
 *  • ترتیب: تماس، گفتگو، کاتالوگ (کاتالوگ: گفتگو، تماس، بازار).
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
  // پایهٔ قرص «نسخهٔ آگهی» — بدنهٔ خنثی؛ رنگ فقط روی آیکون
  const SEG_BTN =
    'flex h-12 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full bg-muted px-1.5 text-[13px] font-bold text-foreground ring-1 ring-border transition-colors hover:bg-accent hover:text-accent-foreground';

  return (
    <div
      className="fixed inset-x-0 bottom-0 m-0 z-40 flex h-[72px] items-center gap-2 border-t border-border bg-card px-3 shadow-[0_-6px_20px_rgba(0,0,0,0.10)] nav-desktop:hidden"
      role="toolbar"
      aria-label="تماس با فروشنده"
    >
      {/* تماس — آیکون سبز */}
      <PhoneReveal sellerName={sellerName} productId={productId}>
        <button type="button" className={SEG_BTN}>
          <Phone size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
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
          className={`${SEG_BTN} min-w-fit`}
        >
          <BookOpen size={16} className="shrink-0 text-amber-600 dark:text-amber-400" />
          کاتالوگ
        </Link>
      )}
    </div>
  );
}
