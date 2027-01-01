import { permanentRedirect } from 'next/navigation';

/**
 * مسیر قدیمی /partners/{userName} — پروفایل همکار حالا با «کد» عمومی
 * روی /sales-partners/{code} است (نگاشت userName→code در سمت کاربر ممکن نیست).
 */
export default function LegacyPartnerProfileRedirect() {
  permanentRedirect('/sales-partners');
}
