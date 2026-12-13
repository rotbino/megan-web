import { redirect } from 'next/navigation';

/**
 * «بازاریابی/زیرمجموعه» از پنل کاربران عادی حذف و منتقل شد به پنل بازاریابی
 * کارشناسان فروش (خواستهٔ مالک ۱-۱۲): /marketing/team + /marketing/wallet.
 * هدایت اصلی در next.config.ts (سطح سرور) است؛ این هم fallback است.
 */
export default function AffiliatePage() {
  redirect('/panel');
}
