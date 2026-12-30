'use client';

/**
 * (۳۰-۱۲ خواستهٔ مالک) استقلال کاتالوگ فروشنده از آیمچ + بازنگری‌های همان روز:
 *
 *  ۱) CatalogContactFooter — نوار فیکس موبایل کاتالوگ: «گفتگو» + «تماس» +
 *     «بازار». سومی که قبلاً «پروفایل آیمچ» بود عملاً همان کاتالوگ بود و
 *     تکراری؛ حالا «بازار» است = صفحهٔ اول آیمچ (بازار عمده) — پل کاتالوگ
 *     به خود آیمچ. نوار آیمچ و فوترش در این صفحه نیستند.
 *
 *  ۲) (بازنگری سوم مالک — عصر ۳۰-۱۲) «هم‌رنگ خنثی» هم «بی‌روح» شد؛ خواسته:
 *     «حداقل به کل فوتر سایه بده یا رنگ کمی غیرخنثی‌تر تا بیان توی چشم» —
 *     هر دو اعمال شد:
 *      • سایهٔ فوتر به‌مراتب قوی‌تر (رو-به-بالا، ۳ لایه) + خط باریک رنگی
 *      • هر دکمه ته‌رنگ ملایمِ خودش را می‌گیرد (۱۰٪) + متن/آیکون هم‌رنگِ
 *        هماهنگ + رینگ ظریف — «کمی غیرخنثی»، نه رنگارنگِ پراتنباضِ قبل:
 *        گفتگو=آبی، تماس=سبز، بازار=کهربایی. نوار صفحهٔ آگهی (mobile-contact-bar)
 *        دقیقاً همین زبان را دارد تا کل سایت یکدست بماند.
 *
 *  ۳) آیکون شناور چت حذف شد (بازنگری دوم) — با دکمهٔ «گفتگو» در نوار،
 *     شناورِ اضافی بود.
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

/** ته‌رنگ ملایم دکمه — پایهٔ مشترک؛ رنگِ هر دکمه فقط در bg/text/ring */
const TINT_BTN = 'flex h-12 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-1 text-[13px] font-bold ring-1 transition-colors';

/**
 * نوار فیکس موبایل کاتالوگ — گفتگو + تماس + بازار.
 */
export function CatalogContactFooter({ userName, userId, name, avatarUrl, callEnabled }: CatalogContactProps) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 m-0 hidden h-[72px] items-center gap-2 border-t border-border bg-card px-3 shadow-[0_-10px_30px_rgba(0,0,0,0.16),0_-2px_8px_rgba(0,0,0,0.08)] nav-mobile:flex"
      role="toolbar"
      aria-label="ارتباط با فروشنده"
    >
      {/* گفتگو — آبی ملایم */}
      <ChatDialog
        sellerUserName={userName}
        sellerId={userId}
        sellerName={name}
        sellerAvatarUrl={avatarUrl}
        buttonLabel="گفتگو"
        className={`${TINT_BTN} bg-blue-600/10 text-blue-700 ring-blue-600/20 hover:bg-blue-600/20 dark:bg-blue-400/10 dark:text-blue-300 dark:ring-blue-400/25`}
      />
      {/* تماس — سبز ملایم */}
      {callEnabled && (
        <PhoneReveal sellerName={name} userName={userName}>
          <button
            type="button"
            className={`${TINT_BTN} bg-emerald-600/10 text-emerald-700 ring-emerald-600/20 hover:bg-emerald-600/20 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/25`}
          >
            <Phone size={16} />
            تماس
          </button>
        </PhoneReveal>
      )}
      {/* بازار — کهربایی ملایم؛ صفحهٔ اول آیمچ (بازار عمده) */}
      <Link
        href="/"
        aria-label="بازار عمده آیمچ — صفحهٔ اول"
        title="بازار عمده آیمچ"
        className={`${TINT_BTN} bg-amber-500/10 text-amber-700 ring-amber-500/25 hover:bg-amber-500/20 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/25`}
      >
        <Store size={16} className="shrink-0" />
        بازار
      </Link>
    </div>
  );
}
