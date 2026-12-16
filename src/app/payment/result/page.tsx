import type { Metadata } from 'next';
import { ZibalResultClient } from './result-client';

export const metadata: Metadata = {
  title: 'نتیجه پرداخت',
  robots: { index: false, follow: false },
};

/**
 * صفحهٔ نتیجهٔ پرداخت آنلاین (زیبال) — مقصد ریدایرکت بک‌اند پس از callback:
 *  /payment/result?trackId=..&state=.. (state فقط راهنمای اولیه است؛ حقیقت از
 *  POST /payment/getZibalPayment می‌آید — سرور سند pending را همان‌جا وریفای
 *  و خواستهٔ کاربر را «بلافاصله» اعمال می‌کند).
 */
export default function PaymentResultPage() {
  return <ZibalResultClient />;
}
