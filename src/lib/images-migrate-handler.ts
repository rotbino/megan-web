import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'node:child_process';
import { existsSync, openSync, closeSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { resolveBackendUrl } from '@/lib/backend-url';

/**
 * ── ارکستراتور «مهاجرت تصاویر آروان» — هندلر مشترک (۲۹-۱۲ دور ۳) ─────────────
 *
 * معماری «دیمن + واتچ‌داگ» (حرفه‌ای‌شدن صفحهٔ مهاجرت — خواستهٔ مالک ۲۹-۱۲):
 *   • مهاجرت یک «دیمنِ» node جدا از HTTP اجرا می‌شود (scripts/migrate-images.mjs
 *     daemon) — بستن تب، قطعی اینترنت کاربر یا تایم‌اوتِ ریکوئست هیچ اثری روی
 *     فرایند ندارد؛ دیمن تا «انتقال کامل» خودش ادامه می‌دهد.
 *   • دیمن پیشرفت زنده را هر فایل در state (JSON اتمی) می‌نویسد (st.run) —
 *     status همین فایل را مستقیم می‌خواند: سریع، بدون spawn/mongo.
 *   • واتچ‌داگ: هر status چک می‌کند دیمن زنده است (pid + /proc cmdline)؛ اگر
 *     کرش کرده/سرور ری‌استارت شده و مهاجرت ناقص است → همان‌جا دیمن جدید spawn
 *     می‌شود (resume از همان فایل — idempotent). توقفِ «کاربر» (فلگ .stop)
 *     هرگز بازآیی نمی‌شود؛ فقط دکمهٔ «ادامه» آن را برمی‌گرداند.
 *   • دیمنِ قفل‌شده (heartbeat کهنه‌تر از ۱۰ دقیقه) → kill + بازآیی.
 *
 * actionها:
 *  • status — خواندن state + واتچ‌داگ (سبک؛ برای poll هر ۳ ثانیه)
 *  • start  — spawn دیمن (اگر زنده است → noop) + ذخیرهٔ کیفیت انتخابی
 *  • stop  — فلگ توقف + سیگنال TERM به دیمن → توقف فوری (حتی اگر دیمنِ
 *    قدیمی/گیرکرده در حالتی بدون چکِ توقف باشد)
 *  • test   — تبدیلِ آخرین آگهی با «کیفیت ارسالی کاربر» (بدون تغییر DB/state)
 *    — حین اجرای دیمن هم مجاز است (هیچ نوشتنی ندارد)
 *  • params — ذخیرهٔ کیفیت (٪) — فقط وقتی دیمن پایین است
 *  • step   — گام Nتایی (سازگاری قدیمی؛ UI جدید از آن استفاده نمی‌کند)
 *
 * دو مسیر آن را اجرا می‌کنند:
 *  • /images-migrate     — مسیر فعال پروداکشن؛ بیرونِ /api چون انجین‌اکسِ
 *    پروداکشن /api/* را مستقیم به بک‌اند NestJS پراکسی می‌کند و روت فرانت
 *    هرگز اجرا نمی‌شد (الگوی همان مشکل /revalidate در ۲۳-۱۲).
 *  • /api/admin/images-migrate — مسیر قدیمی (در dev کار می‌کند).
 *
 * کلیدهای آروان از .env فرانت (ARVAN_ACCESS_KEY/ARVAN_SECRET_KEY) به فرزند
 * منتقل می‌شوند — هرگز در argv (لیست پروسه‌ها) و هرگز در git.
 */

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

// مسیرهای کنار هم: state + فلگ توقف کاربر + heartbeat + لاگ دیمن + قفل spawn
function statePath(): string {
  return process.env.MIGRATE_STATE || path.join(process.cwd(), '.imach-image-migrate-state.json');
}
const stopPath = () => statePath() + '.stop';
const hbPath = () => statePath() + '.hb';
const daemonLogPath = () => statePath() + '.log';
const spawnLockPath = () => statePath() + '.spawn';

/** عمر قفل spawn (میلی‌ثانیه) — جلوگیری از دوبار بالا آمدن دیمن (دو تب/دو ریکوئست) */
function spawnLockAgeMs(): number {
  try {
    return Date.now() - statSync(spawnLockPath()).mtimeMs;
  } catch {
    return Infinity;
  }
}

/** آیا پروسهٔ pid هنوز همان دیمنِ ماست؟ (بررسی /proc — pid بازیافتی را رد می‌کند) */
function daemonAlive(pid?: number | null): boolean {
  if (!pid || !Number.isFinite(pid) || pid <= 1) return false;
  try {
    const cmdline = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
    return cmdline.includes('migrate-images.mjs'); // زنده و همانِ ما
  } catch {
    // یا مرده یا غیرلینوکس — سیگنال 0 نهایی‌ترین سنجش
    try {
      process.kill(pid, 0);
      return true; // زنده ولی cmdline ندیدیم (غیرلینوکس) — همان بماند
    } catch {
      return false;
    }
  }
}

/** عمر heartbeat دیمن (میلی‌ثانیه) — فایل hb نبود → fallback به lastAtِ state */
function hbAgeMs(run?: MigrateState['run']): number {
  try {
    return Date.now() - statSync(hbPath()).mtimeMs;
  } catch {
    return run?.lastAt ? Date.now() - run.lastAt : 0;
  }
}

type MigrateState = {
  version?: number;
  params?: { mainQ: number; thumbQ: number };
  counts?: { files?: number; remote?: number; docs?: number; bytesBefore?: number; bytesAfter?: number; dbRewrites?: number; errors?: string[] };
  failed?: Record<string, unknown>;
  finishedAt?: number | null;
  userStopped?: boolean;
  run?: {
    pid?: number;
    phase?: 'starting' | 'running' | 'stopped' | 'finished' | 'crashed' | string;
    startedAt?: number;
    lastAt?: number;
    current?: string | null;
    activeColl?: string | null;
    sweeps?: number;
    scanned?: number;
    totalDocs?: number;
    images?: number;
    workThisSweep?: number;
    recent?: { rel: string; before: number; after: number; at: number }[];
    colls?: Record<string, { scanned?: number; total?: number }>;
    lastError?: string;
  } | null;
  checkpoint?: Record<string, unknown>;
};

async function readState(): Promise<MigrateState | null> {
  try {
    return JSON.parse(readFileSync(statePath(), 'utf8')) as MigrateState;
  } catch {
    return null;
  }
}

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

/** پیش‌نیازهای spawn دیمن — برگرداندن دلیل نبودِ هر کدام */
function spawnPrereq(): { ok: boolean; message?: string } {
  const webDir = process.cwd();
  const script = path.join(webDir, 'scripts', 'migrate-images.mjs');
  if (!existsSync(script)) return { ok: false, message: 'اسکریپت موتور (scripts/migrate-images.mjs) در دیپلوی پیدا نشد.' };
  const backDir = process.env.MIGRATE_BACK_DIR || path.resolve(webDir, '..', 'megan-back');
  if (!existsSync(path.join(backDir, 'package.json'))) {
    return { ok: false, message: `پوشهٔ بک‌اند (${backDir}) پیدا نشد — این ابزار فقط روی سرور اصلی کار می‌کند.` };
  }
  if (!process.env.ARVAN_ACCESS_KEY || !process.env.ARVAN_SECRET_KEY) {
    return { ok: false, message: 'کلیدهای آروان در .env فرانت (ARVAN_ACCESS_KEY/ARVAN_SECRET_KEY) تنظیم نشده‌اند.' };
  }
  return { ok: true };
}

/** spawn دیمنِ جداشده (detached) — مستقل از این HTTP ریکوئست زنده می‌ماند */
function spawnDaemon(): { ok: boolean; message?: string } {
  const pre = spawnPrereq();
  if (!pre.ok) return pre;
  const webDir = process.cwd();
  const script = path.join(webDir, 'scripts', 'migrate-images.mjs');
  const backDir = process.env.MIGRATE_BACK_DIR || path.resolve(webDir, '..', 'megan-back');

  // فلگ توقفِ مانده (دیمن قبلی قبل از مصرفش مرده) را پاک کن — وگرنه دیمن تازه
  // همان لحظه می‌ایستد. «ادامه» یعنی خروج از توقفِ کاربر.
  try { rmSync(stopPath()); } catch { /* نبود */ }
  // قفل spawn — پنجرهٔ boot دیمن (~۳۰۰ms تا نوشتن state.run) دو spawn همزمان را نمی‌گذارد
  try { writeFileSync(spawnLockPath(), String(Date.now())); } catch { /* best-effort */ }

  // لاگ دیمن (append) — اگر بیش از حد بزرگ شد ریست شود (گردش ۲۰MB)
  let logFd: number;
  try {
    if (existsSync(daemonLogPath()) && statSync(daemonLogPath()).size > 20 * 1024 * 1024) {
      rmSync(daemonLogPath());
    }
  } catch { /* best-effort */ }
  try {
    logFd = openSync(daemonLogPath(), 'a');
  } catch {
    logFd = openSync('/dev/null', 'a'); // لاگ اجباری نیست — مهمِ مهمِ کار است
  }

  const child = spawn(
    process.execPath,
    [script, 'daemon'],
    {
      cwd: backDir,
      env: {
        ...process.env,
        MIGRATE_WEB_DIR: webDir,
        MIGRATE_BACK_DIR: backDir,
        MIGRATE_STATE: statePath(),
        MIGRATE_UPLOADS_DIR: process.env.MIGRATE_UPLOADS_DIR || path.join(backDir, 'uploads'),
      },
      detached: true,
      stdio: ['ignore', logFd, logFd],
    },
  );
  child.on('error', () => { /* spawn خود node عملاً نمی‌افتد — ولی هرگز بدون listener */ });
  child.unref();
  closeSync(logFd); // فرزند fd خودش را دارد
  return { ok: true };
}

/** اجرای موتور one-shot — خروجی JSON در آخرین خط stdout (تست/پارامز/گام قدیمی) */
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
          MIGRATE_STATE: statePath(),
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

  switch (action) {
    // ── وضعیت سبک + واتچ‌داگ (مصرف اصلی پنل، هر ۳ ثانیه) ──────────────────
    case 'status': {
      const st = await readState();
      const stopFlagged = existsSync(stopPath());

      // هیچ مهاجرتی تا حالا شروع نشده — دیمن را خودکار نیاور (کاربر اول کیفیت
      // را تست می‌کند و خودش «شروع» می‌زند)
      if (!st) {
        return NextResponse.json(
          {
            ok: true,
            phase: 'idle',
            params: { mainQ: 78, thumbQ: 62 },
            counts: { files: 0, remote: 0, docs: 0, bytesBefore: 0, bytesAfter: 0, dbRewrites: 0, errors: [] },
            failedCount: 0,
            finishedAt: null,
            userStopped: false,
            running: false,
            run: null,
          },
          { headers: NO_STORE },
        );
      }

      const run = st.run ?? null;
      const rawPhase = run?.phase ?? (st.finishedAt ? 'finished' : 'idle');
      let pidLive = daemonAlive(run?.pid);
      const phaseBusy = rawPhase === 'running' || rawPhase === 'starting' || rawPhase === 'inventory';

      // دیمن قفل‌شده؟ (heartbeat > ۱۰ دقیقه — fetch گیرکرده/بی‌پاسخ؛ فایل hb
      // نبود به lastAtِ state برمی‌گردد تا دیمنِ تازه‌بوت‌شده قربانی نشود)
      let hungKilled = false;
      if (pidLive && phaseBusy && hbAgeMs(run) > 10 * 60_000) {
        try { process.kill(run!.pid!, 'SIGKILL'); } catch { /* همین حالا مرده */ }
        hungKilled = true;
        pidLive = false;
      }

      // واتچ‌داگ: ناقص + توقفِ غیرکاربر + دیمن نیست → بازآیی خودکار
      const everStarted =
        !!run || st.finishedAt != null || ((st.counts?.files ?? 0) + (st.counts?.remote ?? 0)) > 0 || Object.keys(st.failed ?? {}).length > 0;
      const userStopped = !!st.userStopped || (stopFlagged && !pidLive);
      const restartNeeded = everStarted && st.finishedAt == null && !userStopped && !pidLive;
      let watchdogRestarted = false;
      let daemonError: string | undefined;
      // پنجرهٔ boot دیمن دیگری (تب دوم/آخرین start) — قفل تازه → spawn نکن
      const bootingElsewhere = spawnLockAgeMs() < 45_000;
      if (restartNeeded && !bootingElsewhere) {
        const sp = spawnDaemon();
        if (sp.ok) {
          watchdogRestarted = true;
        } else {
          daemonError = sp.message;
        }
      }

      // فاز مؤثر برای پنل — اگر همین الان بازآیاندیم، تا نوشتن state تازه «starting»
      let phase: string;
      if (watchdogRestarted || (restartNeeded && bootingElsewhere)) {
        phase = 'starting';
      } else if (userStopped) {
        phase = 'stopped'; // توقف کاربر بر همه‌چیز مقدم است (حتی اگر state کهنه running بگوید)
      } else if (rawPhase === 'running' || rawPhase === 'starting' || rawPhase === 'inventory') {
        phase = pidLive ? rawPhase : 'crashed';
      } else {
        phase = rawPhase;
      }

      return NextResponse.json(
        {
          ok: true,
          params: st.params ?? { mainQ: 78, thumbQ: 62 },
          counts: st.counts ?? {},
          failedCount: Object.keys(st.failed ?? {}).length,
          finishedAt: st.finishedAt ?? null,
          userStopped,
          phase,
          running: phase === 'running' || phase === 'starting' || phase === 'inventory',
          watchdogRestarted,
          hungKilled,
          daemonError,
          run: run ? { ...run, running: pidLive } : null,
        },
        { headers: NO_STORE },
      );
    }

    // ── شروع/ادامه — ذخیرهٔ کیفیت انتخابی + spawn دیمن ────────────────────
    case 'start': {
      const st = await readState();
      if (daemonAlive(st?.run?.pid)) {
        return NextResponse.json({ ok: true, alreadyRunning: true }, { headers: NO_STORE });
      }
      // پنجرهٔ bootِ spawnِ دیگری (تب دوم) — دوبار spawn نکن
      if (spawnLockAgeMs() < 10_000) {
        return NextResponse.json({ ok: true, starting: true }, { headers: NO_STORE });
      }
      // کیفیت انتخابی کاربر — ملاک «همهٔ» تصاویر این اجرا (دیمن پایین است)
      const qMain = Number(body.mainQ);
      const qThumb = Number(body.thumbQ);
      if (Number.isFinite(qMain) || Number.isFinite(qThumb)) {
        const args = ['params'];
        if (Number.isFinite(qMain)) args.push('--main-q', String(Math.round(qMain)));
        if (Number.isFinite(qThumb)) args.push('--thumb-q', String(Math.round(qThumb)));
        await runEngine(args);
      }
      const sp = spawnDaemon();
      if (!sp.ok) return deny(500, 'DAEMON_SPAWN_FAIL', sp.message || 'راه‌اندازی دیمن مهاجرت ناموفق بود.');
      return NextResponse.json({ ok: true, started: true }, { headers: NO_STORE });
    }

    // ── توقف کاربر — فلگ (توقف تمیز بین فایل) + سیگنال TERM (توقف فوری) ────
    // سیگنال برای دیمنِ گیرکرده/قدیمی ضروری است؛ دیمنِ تازه فلگ را بین دو
    // تصویر مصرف می‌کند (چند ثانیه) و TERM ممکن است قبلش برسد — هر دو تمیزند.
    case 'stop': {
      try {
        writeFileSync(stopPath(), String(Date.now()));
      } catch {
        return deny(500, 'STOP_FAIL', 'نوشتن فلگ توقف ممکن نشد.');
      }
      const st = await readState();
      const pid = st?.run?.pid;
      if (daemonAlive(pid)) {
        try { process.kill(pid!, 'SIGTERM'); } catch { /* همین حالا مرده */ }
      }
      return NextResponse.json({ ok: true, stopping: true }, { headers: NO_STORE });
    }

    // ── تست کیفیت با «کیفیت ارسالی» — بدون تغییر DB/state؛ حتی حین اجرا ────
    case 'test': {
      const args = ['test'];
      const qMain = Number(body.mainQ);
      const qThumb = Number(body.thumbQ);
      if (Number.isFinite(qMain)) args.push('--main-q', String(Math.round(qMain)));
      if (Number.isFinite(qThumb)) args.push('--thumb-q', String(Math.round(qThumb)));
      const r = await runEngine(args);
      if (!r.ok) return deny(500, 'ENGINE_FAIL', r.message || 'خطای موتور');
      return NextResponse.json(r.data, { headers: NO_STORE });
    }

    case 'params': {
      // هم‌زمانی با دیمن — پارامز فقط وقتی پایین است (دیمن همان لحظه از state می‌خواند)
      const st = await readState();
      if (daemonAlive(st?.run?.pid)) {
        return deny(409, 'DAEMON_RUNNING', 'ابتدا مهاجرت را متوقف کنید؛ تغییر کیفیت حین اجرا ممکن نیست.');
      }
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
