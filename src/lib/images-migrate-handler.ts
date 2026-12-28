import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { resolveBackendUrl } from '@/lib/backend-url';

/**
 * ── ارکستراتور «مهاجرت تصاویر آروان» — هندلر مشترک (۲۹-۱۲) ──────────────────
 * موتور واقعی scripts/migrate-images.mjs است که با nodeِ همین سرور اجرا می‌شود
 * (cwd = megan-back تا mongodb/sharp از node_modules بک‌اند قرض شوند)؛ این
 * هندلر فقط صحت نشست مدیر ارشد را می‌سنجد و خروجی JSON موتور را برمی‌گرداند.
 *
 * دو مسیر آن را اجرا می‌کنند:
 *  • /images-migrate     — مسیر فعال پروداکشن؛ بیرونِ /api چون انجین‌اکسِ
 *    پروداکشن /api/* را مستقیم به بک‌اند NestJS پراکسی می‌کند و روت فرانت
 *    هرگز اجرا نمی‌شد (الگوی همان مشکل /revalidate در ۲۳-۱۲).
 *  • /api/admin/images-migrate — مسیر قدیمی (در dev کار می‌کند؛ پروداکشن
 *    nginx آن را به بک‌اند می‌برد) برای سازگاری.
 *
 * actionها:
 *  • status — شمارش فایل‌ها/URLها + پارامترهای کیفیت + مود سوییچر
 *  • test   — تبدیلِ آخرین آگهی (بدون تغییر DB) برای قضاوت چشمیِ WebP
 *  • params — ذخیرهٔ کیفیت اصلی/تامبنیل (٪) که تست و مهاجرت استفاده می‌کنند
 *  • step   — پردازش بعدی N آیتم (تبدیل+آپلود+بازنویسی DB) — resumeپذیر
 *
 * کلیدهای آروان از .env فرانت (ARVAN_ACCESS_KEY/ARVAN_SECRET_KEY) به فرزند
 * منتقل می‌شوند — هرگز در argv (لیست پروسه‌ها) و هرگز در git.
 */

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

function deny(status: number, code: string, message: string) {
  return NextResponse.json({ ok: false, code, message }, { status, headers: NO_STORE });
}

async function requireSuperAdmin(req: NextRequest): Promise<boolean> {
  const header = req.headers.get('authorization') ?? '';
  if (!header.startsWith('Bearer ')) return false;
  try {
    const me = await fetch(`${resolveBackendUrl()}/api/v1/admin/auth/me`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: header },
      body: '{}',
      cache: 'no-store',
    });
    if (!me.ok) return false;
    const j = (await me.json().catch(() => null)) as
      | { status?: boolean; data?: { role?: string } }
      | null;
    return !!j && j.status === true && j.data?.role === 'SUPER_ADMIN';
  } catch {
    return false;
  }
}

/** اجرای موتور — خروجی JSON در آخرین خط stdout */
function runEngine(args: string[]): Promise<{ ok: boolean; data?: unknown; message?: string }> {
  return new Promise((resolve) => {
    const webDir = process.cwd();
    const script = path.join(webDir, 'scripts', 'migrate-images.mjs');
    if (!existsSync(script)) {
      resolve({ ok: false, message: 'اسکریپت موتور (scripts/migrate-images.mjs) در دیپلوی پیدا نشد.' });
      return;
    }
    const backDir = process.env.MIGRATE_BACK_DIR || path.resolve(webDir, '..', 'megan-back');
    if (!existsSync(path.join(backDir, 'package.json'))) {
      resolve({
        ok: false,
        message: `پوشهٔ بک‌اند (${backDir}) پیدا نشد — این ابزار فقط روی سرور اصلی کار می‌کند.`,
      });
      return;
    }
    const child = spawn(
      process.execPath,
      [script, ...args],
      {
        cwd: backDir,
        env: {
          ...process.env,
          MIGRATE_WEB_DIR: webDir,
          MIGRATE_BACK_DIR: backDir,
          MIGRATE_STATE: process.env.MIGRATE_STATE || path.join(webDir, '.imach-image-migrate-state.json'),
          MIGRATE_UPLOADS_DIR: process.env.MIGRATE_UPLOADS_DIR || path.join(backDir, 'uploads'),
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    let stdout = '';
    let tail = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
    }, 115_000);
    child.stdout.on('data', (b: Buffer) => { stdout += b.toString(); });
    child.stderr.on('data', (b: Buffer) => { tail += b.toString().slice(-4000); });
    child.on('error', (e: Error) => {
      clearTimeout(timer);
      resolve({ ok: false, message: `اجرای node ناموفق: ${e.message}` });
    });
    child.on('close', () => {
      clearTimeout(timer);
      const lines = stdout.trim().split('\n').filter(Boolean);
      const last = lines[lines.length - 1];
      if (last) {
        try {
          const j = JSON.parse(last);
          resolve({ ok: j.ok !== false, data: j, message: j.message || tail.split('\n').slice(-3).join(' ') });
          return;
        } catch { /* پایین می‌رویم */ }
      }
      resolve({ ok: false, message: (tail.split('\n').slice(-4).join(' ') || 'پاسخی از موتور نیامد.').slice(0, 500) });
    });
  });
}

export async function imagesMigrateHandler(req: NextRequest) {
  if (!(await requireSuperAdmin(req))) {
    return deny(401, 'ADMIN_AUTH_REQUIRED', 'برای مهاجرت تصاویر ابتدا به پنل مدیریت وارد شوید (فقط مدیر ارشد).');
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    limit?: number;
    mainQ?: number;
    thumbQ?: number;
  };
  const action = body.action || 'status';

  if (!process.env.ARVAN_ACCESS_KEY || !process.env.ARVAN_SECRET_KEY) {
    return deny(500, 'ARVAN_KEYS_MISSING', 'کلیدهای آروان در .env فرانت (ARVAN_ACCESS_KEY/ARVAN_SECRET_KEY) تنظیم نشده‌اند.');
  }

  switch (action) {
    case 'status':
    case 'test': {
      const r = await runEngine([action]);
      if (!r.ok) return deny(500, 'ENGINE_FAIL', r.message || 'خطای موتور');
      return NextResponse.json(r.data, { headers: NO_STORE });
    }
    case 'params': {
      const args = ['params'];
      if (Number.isFinite(body.mainQ)) args.push('--main-q', String(body.mainQ));
      if (Number.isFinite(body.thumbQ)) args.push('--thumb-q', String(body.thumbQ));
      const r = await runEngine(args);
      if (!r.ok) return deny(500, 'ENGINE_FAIL', r.message || 'خطای موتور');
      return NextResponse.json(r.data, { headers: NO_STORE });
    }
    case 'step': {
      const limit = Math.max(1, Math.min(24, Number(body.limit) || 6));
      const r = await runEngine(['batch', '--limit', String(limit)]);
      if (!r.ok) return deny(500, 'ENGINE_FAIL', r.message || 'خطای موتور');
      return NextResponse.json(r.data, { headers: NO_STORE });
    }
    default:
      return deny(400, 'BAD_ACTION', `action ناشناخته: ${action}`);
  }
}
