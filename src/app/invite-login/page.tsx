/**
 * /invite-login — مسیر قدیمیِ لینک دعوت (۳۰-۱۱ تا ۱-۱۲).
 *
 * خواستهٔ مالک ۱-۱۲: لینک دعوت تا حد امکان کوتاه شود (هزینهٔ پیامک؛ ترسِ
 * لینک طولانی) → لینک اصلی الان https://imach.ir/i/<توکن> است. این مسیر قدیمی
 * فقط برای لینک‌هایی که پیش از کوتاه‌سازی ارسال شده‌اند می‌ماند و سمت
 * سرور به مسیر کوتاه ۳۰۱ می‌شود. لینک‌های بدون توکن (?ref=کد) مثل قبل به
 * صفحهٔ اصلی سایت می‌روند تا کوکی دعوت (ReferralCapture) بنشیند.
 */

import { permanentRedirect } from 'next/navigation';

export const revalidate = 60; // (۲۸-۱۲) رنگ برند از ادمین — صفحهٔ ایستا هر ۶۰ث خودتازه شود تا رنگ جدید در همهٔ صفحات بنشیند

export default async function LegacyInviteLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string; ref?: string }>;
}) {
  const { t, ref } = await searchParams;
  // توکن دارد → مسیر کوتاه جدید (ورود مستقیم)
  if (t) permanentRedirect(`/i/${encodeURIComponent(t)}`);
  // لینک قدیمیِ بدون توکن → صفحهٔ اصلی (کد دعوت با ReferralCapture در کوکی می‌نشیند)
  permanentRedirect(ref && /^\d{3,8}$/.test(ref) ? `/?ref=${ref}` : '/');
}
