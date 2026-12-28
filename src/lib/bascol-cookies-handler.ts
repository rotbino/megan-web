import { NextRequest, NextResponse } from 'next/server';
import { resolveBackendUrl } from '@/lib/backend-url';
import { BASCOL_COOKIES } from '@/lib/importer/bascol-cookies';

/**
 * ── لیست کوکی‌های هارد-کدِ باسکول — هندلر مشترک (۱-۲ / ۲۹-۱۲ دور ۲) ──────────
 *
 * فایل src/lib/importer/bascol-cookies.json فقط همین‌جا (سمتِ سرور) import
 * می‌شود تا مقدار کوکی‌ها هرگز وارد باندل/چانک‌های عمومی مرورگر نشود؛
 * صفحهٔ «دیتا ایمپورت → آپدیت» همین اندپوینت را صدا می‌زند.
 *
 * دو مسیر آن را اجرا می‌کنند:
 *  • /importer-bascol-cookies — مسیر فعال پروداکشن (بیرونِ /api — انجین‌اکسِ
 *    پروداکشن /api/* را مستقیم به بک‌اند NestJS پراکسی می‌کرد و روت فرانت
 *    هرگز اجرا نمی‌شد؛ الگوی /revalidate در ۲۳-۱۲).
 *  • /api/importer/bascol-cookies — مسیر قدیمی (در dev کار می‌کند) برای
 *    سازگاری.
 *
 * دسترسی: فقط نشست مدیر ارشد (SUPER_ADMIN) — توکن imach:admin-token اینجا
 * فوروارد و با POST /admin/auth/me بک‌اند سنجیده می‌شود (راز و امضای جدا؛
 * کارشناسان فروش با role=ADMIN هم رد می‌شوند). پاسخ هرگز کش نمی‌شود.
 */

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

function deny(status: number, code: string, message: string) {
  return NextResponse.json({ status: false, code, message }, { status, headers: NO_STORE });
}

export async function bascolCookiesHandler(req: NextRequest) {
  const header = req.headers.get('authorization') ?? '';
  if (!header.startsWith('Bearer ')) {
    return deny(401, 'ADMIN_AUTH_REQUIRED', 'برای گرفتن لیست کوکی‌ها ابتدا به پنل مدیریت وارد شوید.');
  }

  // صحت توکن + نقش — همان نشست پنل مدیریت، از بک‌اند
  let role = '';
  try {
    const me = await fetch(`${resolveBackendUrl()}/api/v1/admin/auth/me`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: header },
      body: '{}',
      cache: 'no-store',
    });
    if (!me.ok) {
      return deny(401, 'ADMIN_AUTH_EXPIRED', 'نشست مدیریت منقضی یا نامعتبر است؛ دوباره وارد شوید.');
    }
    const j = (await me.json().catch(() => null)) as
      | { status?: boolean; data?: { role?: string } }
      | null;
    if (!j || j.status !== true) {
      return deny(401, 'ADMIN_AUTH_EXPIRED', 'نشست مدیریت منقضی یا نامعتبر است؛ دوباره وارد شوید.');
    }
    role = j.data?.role ?? '';
  } catch {
    return deny(502, 'ADMIN_AUTH_UNREACHABLE', 'بک‌اند برای سنجش نشست در دسترس نیست — بعد از اتصال دوباره امتحان کنید.');
  }

  if (role !== 'SUPER_ADMIN') {
    return deny(403, 'ADMIN_AUTH_FORBIDDEN', 'لیست کوکی‌های باسکول فقط برای مدیر ارشد است.');
  }

  return NextResponse.json({ status: true, data: { cookies: BASCOL_COOKIES } }, { headers: NO_STORE });
}
