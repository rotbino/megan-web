import { redirect } from 'next/navigation';

/**
 * مسیر قدیمی /panel/sales-partner (نسخهٔ سادهٔ ۳۱-۱۲) — با طرح جامع
 * همکاری در فروش (خواستهٔ مالک ۲۷-۱۲: سوییچر سه‌تایی + منوی همکاری)
 * به خانهٔ پنل همکاری ریدایرکت می‌شود.
 */
export default function LegacySalesPartnerRedirect() {
  redirect('/panel/partner');
}
