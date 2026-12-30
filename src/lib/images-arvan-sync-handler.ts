import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { serverImageSourceMode } from './image-host';

/**
 * ── همگام‌سازی پس‌زمینهٔ «آپلودهای تازه» به آروان — هندلر مشترک (۲۹-۱۲) ────────
 * (خواستهٔ مالک: «آپلود به پارس‌پک هم در پشت صحنه به آروان برود و کاربر متوجه
 * نشود»).
 *
 * فرانت بعد از هر uploadImage موفق (فقط وقتی مود arvan فعال است) این روت را
 * fire-and-forget صدا می‌زند؛ روت فرزندِ موتور را detached اجرا می‌کند و فوراً
 * 202 برمی‌گرداند — کاربر هیچ انتظاری ندارد. موتور همان فایل را به باکت imach
 * می‌فرستد و ارجاع‌های مطلق DB آن را به مسیر نسبی بازنویسی می‌کند.
 *
 * دو مسیر آن را اجرا می‌کنند:
 *  • /images-arvan-sync — مسیر فعال پروداکشن (بیرونِ /api — انجین‌اکسِ پروداکشن
 *    /api/* را مستقیم به بک‌اند NestJS پراکسی می‌کند؛ الگوی همان مشکل
 *    /revalidate در ۲۳-۱۲).
 *  • /api/images-arvan-sync — مسیر قدیمی (در dev کار می‌کند) برای سازگاری.
 *
 * امنیت: مسیر باید /uploads/<حروف‌امن>.(webp|jpg|png) باشد و فایل واقعاً روی
 * دیسک موجود — یعنی فقط «هم‌نسخهٔ عمومیِ یک فایل موجود» به ابر می‌رود؛ کلیدهای
 * آروان هرگز افشا نمی‌شوند. اجرا فقط روی سرور اصلی (megan-back کنار فرانت).
 */

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

const PATH_RE = /^\/uploads\/[\w\-./]+\.(webp|jpe?g|png)$/i;

export async function imagesArvanSyncHandler(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { path?: string };
  const p = String(body.path || '');

  // مود فعال نیست یا کلیدها نیستند → بی‌صدا بی‌اثر (لوکال‌دیو/ورسل).
  // (۳۰-۱۲) پیش‌فرض مود arvan شد (serverImageSourceMode) — پس از «انتقال
  // کامل»، فقط مقدار صریح IMAGE_SOURCE=local این مسیر را خاموش می‌کند.
  if (serverImageSourceMode() !== 'arvan' || !process.env.ARVAN_ACCESS_KEY || !process.env.ARVAN_SECRET_KEY) {
    return new NextResponse(null, { status: 204, headers: NO_STORE });
  }
  if (!PATH_RE.test(p) || p.includes('..')) {
    return NextResponse.json({ ok: false, message: 'مسیر نامعتبر است.' }, { status: 400, headers: NO_STORE });
  }

  const webDir = process.cwd();
  const script = path.join(webDir, 'scripts', 'migrate-images.mjs');
  const backDir = process.env.MIGRATE_BACK_DIR || path.resolve(webDir, '..', 'megan-back');
  if (!existsSync(script) || !existsSync(path.join(backDir, 'package.json'))) {
    return new NextResponse(null, { status: 204, headers: NO_STORE }); // روی این میزبان فعال نیست
  }
  const abs = path.join(backDir, p.replace(/^\/+/, ''));
  if (!existsSync(abs)) {
    return NextResponse.json({ ok: false, message: 'فایل هنوز روی دیسک نیست.' }, { status: 404, headers: NO_STORE });
  }

  // فرزندِ جدا (detached) — پاسخ منتظر پایان کار نمی‌ماند
  const child = spawn(
    process.execPath,
    [script, 'sync', '--path', p],
    {
      cwd: backDir,
      env: {
        ...process.env,
        MIGRATE_WEB_DIR: webDir,
        MIGRATE_BACK_DIR: backDir,
        MIGRATE_STATE: process.env.MIGRATE_STATE || path.join(webDir, '.imach-image-migrate-state.json'),
        MIGRATE_UPLOADS_DIR: process.env.MIGRATE_UPLOADS_DIR || path.join(backDir, 'uploads'),
      },
      stdio: 'ignore',
      detached: true,
    },
  );
  child.unref();
  return NextResponse.json({ ok: true, queued: true }, { status: 202, headers: NO_STORE });
}
