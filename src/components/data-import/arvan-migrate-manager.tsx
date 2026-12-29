'use client';

/**
 * ─── «مهاجرت تصاویر آروان» — دیتا ایمپورت (۲۹-۱۲ دور ۴ — سند-محور) ────────────
 *
 * معماری «دیمن + واتچ‌داگ» (پاسخ به خواستهٔ مالک):
 *   • مهاجرت «روی سرور» و بی‌وابسته به این صفحه اجرا می‌شود — بستن تب، قطعی
 *     اینترنت کاربر و حتی ری‌استارت سرور فرایند را از بین نمی‌برد؛ روت status
 *     (واتچ‌داگ) هر بار چک می‌کند و اگر ناقص مانده و توقفِ کاربر نبوده، دیمن را
 *     خودکار دوباره بالا می‌آورد — تا «انتقال کامل». اینجا فقط «نمایش» است.
 *   • پیشرفت زنده سند-محور: دیمن کاربر/آگهی‌به‌آگهی از دیتابیس پیش می‌رود و
 *     آخرین سندِ هر کالکشن را checkpoint می‌کند (بدون هیچ فهرست‌برداری) —
 *     نوار «X از Y سند» + شمار تصاویر منتقل‌شده + سند جاری + لاگ زنده.
 *   • توقف فقط با دکمهٔ «توقف» (خواست خود کاربر) معنا دارد؛ خطا/قطعی/کرش →
 *     خودِ سیستم ادامه می‌دهد و پنل وضعیت بازآیی را نشان می‌دهد.
 *   • قطعی اینترنتِ همین مرورگر: پنل با backoff تلاش می‌کند و به محض وصل شدن
 *     دوباره زنده می‌شود — بدون دست کاربر.
 *
 * کیفیت (دور ۴ — رفع پرش اسلایدر): اسلایدرها «منبع حقیقت» کاربرند و poll
 * دیگر آن‌ها را بازنویسی نمی‌کند (فقط بار اول از state مقدار اولیه می‌گیرند).
 * «اجرای تست» دقیقاً با همین کیفیت‌ها تبدیل می‌کند (بدون ذخیره) و «شروع
 * مهاجرت» همین کیفیت‌ها را ذخیره می‌کند تا ملاک «همهٔ» تصاویرِ این اجرا باشد.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  FlaskConical,
  Gauge,
  ImageDown,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
import { useToast } from '@/hooks/use-toast';
import { getAdminToken } from '@/lib/admin/api';
import { imageSourceMode } from '@/lib/image-host';

// (۲۹-۱۲ دور ۲) بیرونِ /api — انجین‌اکسِ پروداکشن /api/* را مستقیم به بک‌اند
// NestJS می‌برد و روت فرانت اجرا نمی‌شد؛ الگوی /revalidate (۲۳-۱۲).
const API = '/images-migrate';

type RecentItem = { rel: string; before: number; after: number; at: number };

type StatusResult = {
  ok: boolean;
  message?: string;
  params?: { mainQ: number; thumbQ: number };
  counts?: { files?: number; remote?: number; docs?: number; bytesBefore?: number; bytesAfter?: number; dbRewrites?: number; errors?: string[] };
  failedCount?: number;
  finishedAt?: number | null;
  userStopped?: boolean;
  phase?: 'idle' | 'starting' | 'running' | 'stopped' | 'finished' | 'crashed' | string;
  running?: boolean;
  watchdogRestarted?: boolean;
  hungKilled?: boolean;
  daemonError?: string;
  run?: {
    pid?: number;
    phase?: string;
    stage?: 'users' | 'sweep' | string;
    startedAt?: number;
    lastAt?: number;
    current?: string | null;
    activeColl?: string | null;
    sweeps?: number;
    scanned?: number;
    totalDocs?: number;
    images?: number;
    recent?: RecentItem[];
    colls?: Record<string, { scanned?: number; total?: number }>;
    lastError?: string;
  } | null;
};

type TestResult = {
  ok: boolean;
  product?: { id: string; title: string };
  quality?: { mainQ: number; thumbQ: number };
  main?: TestImage | null;
  thumb?: TestImage | null;
  message?: string;
};

type TestImage = {
  origUrl: string;
  origBytes: number;
  webpUrl: string;
  webpBytes: number;
  reductionPct: number;
  quality: number;
};

// ── ابزارهای نمایش ───────────────────────────────────────────────────────────
const fa = (n: number) => (Number.isFinite(n) ? Math.round(n).toLocaleString('fa-IR') : '۰');

function kb(bytes: number): string {
  if (!Number.isFinite(bytes)) return '—';
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024).toLocaleString('fa-IR')} KB`;
  return `${fa(bytes)} بایت`;
}

/** «۴ دقیقه پیش» / «همین حالا» — بدون وابستگی */
function ago(ts?: number | null): string {
  if (!ts) return '—';
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 5) return 'همین حالا';
  if (s < 60) return `${fa(s)} ثانیه پیش`;
  if (s < 3600) return `${fa(Math.floor(s / 60))} دقیقه پیش`;
  if (s < 86400) return `${fa(Math.floor(s / 3600))} ساعت پیش`;
  return `${fa(Math.floor(s / 86400))} روز پیش`;
}

/** مدت دو نقطهٔ زمانی به شکل خوانا */
function span(from?: number | null, to?: number | null): string {
  if (!from) return '—';
  const s = Math.max(0, Math.floor(((to ?? Date.now()) - from) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${fa(h)}س ${fa(m)}د`;
  if (m > 0) return `${fa(m)}د ${fa(sec)}ث`;
  return `${fa(sec)} ثانیه`;
}

function hhmm(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

/** مسیر بلنده را فقط با دنبالهٔ معنادارش نشان بده */
function tailPath(p: string, keep = 2): string {
  const parts = p.split('/').filter(Boolean);
  return parts.slice(-keep).join('/') || p;
}

async function callApi(action: string, body: Record<string, unknown> = {}): Promise<Response> {
  const token = getAdminToken();
  return fetch(API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ action, ...body }),
    cache: 'no-store',
  });
}

// ── کامپوننت ────────────────────────────────────────────────────────────────
export function ArvanMigrateManager() {
  const { toast } = useToast();
  const [snap, setSnap] = useState<StatusResult | null>(null);
  const [statusErr, setStatusErr] = useState<string | null>(null);
  const [net, setNet] = useState<'ok' | 'down'>('ok');
  const [busy, setBusy] = useState<'start' | 'stop' | null>(null);
  const [test, setTest] = useState<TestResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [mainQ, setMainQ] = useState(78);
  const [thumbQ, setThumbQ] = useState(62);
  const [now, setNow] = useState(Date.now()); // تیک برای «چند ثانیه پیش» زنده

  const mode = imageSourceMode();
  const phaseRef = useRef<string | null>(null);
  const watchdogToastRef = useRef(false);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backoffRef = useRef(0);
  const sliderInitRef = useRef(false); // اسلایدر فقط بار اول از server مقدار می‌گیرد — دیگر نمی‌پرد (باگ دور ۳)

  // ── poll تکی ─────────────────────────────────────────────────────────────
  const pollOnce = useCallback(async (): Promise<StatusResult | null> => {
    try {
      const r = await callApi('status');
      const j = (await r.json().catch(() => null)) as StatusResult | null;
      if (!r.ok || !j?.ok) {
        setStatusErr(j?.message || `پاسخ سرور: HTTP ${r.status}`);
        return null;
      }
      setStatusErr(null);
      setNet('ok');
      backoffRef.current = 0;
      setSnap(j);
      if (j.params && !sliderInitRef.current) {
        sliderInitRef.current = true;
        setMainQ(j.params.mainQ);
        setThumbQ(j.params.thumbQ);
      }

      // توست‌های گذار — فقط یک بار برای هر رویداد
      const prev = phaseRef.current;
      const cur = j.phase ?? 'idle';
      if (prev !== null && prev !== cur) {
        if (cur === 'finished' && (prev === 'running' || prev === 'starting' || prev === 'crashed')) {
          const imgs = (j.counts?.files ?? 0) + (j.counts?.remote ?? 0);
          toast({
            title: 'مهاجرت کامل شد',
            description: `${fa(imgs)} تصویر به آروان رفت و DB نسبی شد${j.failedCount ? ` — ${fa(j.failedCount)} خطای نهایی (گزارش پایین صفحه)` : ''}.`,
          });
        } else if (cur === 'running' && prev === 'starting') {
          toast({ title: 'دیمن مهاجرت آمد بالا', description: 'انتقال تصاویر در پس‌زمینهٔ سرور ادامه دارد.' });
        }
      }
      if (j.watchdogRestarted && !watchdogToastRef.current) {
        watchdogToastRef.current = true;
        toast({
          title: 'بازآیی خودکار مهاجرت',
          description: 'فرایند نیم‌کاره بود (کرش/ری‌استارت) — دیمن دوباره آمد بالا و از همان سند ادامه می‌دهد.',
        });
      }
      if (!j.watchdogRestarted) watchdogToastRef.current = false;
      phaseRef.current = cur;
      return j;
    } catch {
      setNet('down'); // قطع ارتباط — backoff و ادامهٔ تلاش (خودترمیمی)
      return null;
    }
  }, [toast]);

  // ── حلقهٔ poll همیشه‌زنده ───────────────────────────────────────────────
  useEffect(() => {
    let alive = true;
    const schedule = (ms: number) => {
      pollTimerRef.current = setTimeout(loop, ms);
    };
    const loop = async () => {
      if (!alive) return;
      const j = await pollOnce();
      if (!alive) return;
      if (j) {
        const busyNow = j.running || j.phase === 'running' || j.phase === 'starting';
        schedule(busyNow ? 2500 : 8000);
      } else {
        // خطا/قطعی — نمیداریم؛ با backoff تا برگشتن اینترنت ادامه بده
        backoffRef.current = Math.min(backoffRef.current ? backoffRef.current * 2 : 2000, 15000);
        schedule(backoffRef.current);
      }
    };
    void loop();
    const tick = setInterval(() => alive && setNow(Date.now()), 5000);
    return () => {
      alive = false;
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
      clearInterval(tick);
    };
  }, [pollOnce]);

  // ── دکمه‌ها ─────────────────────────────────────────────────────────────
  const startMigration = useCallback(async () => {
    setBusy('start');
    try {
      // کیفیتِ همین اسلایدرها ملاک «همهٔ» تصاویر این اجرا می‌شود
      const r = await callApi('start', { mainQ, thumbQ });
      if (!r.ok) {
        const j = (await r.json().catch(() => null)) as { message?: string } | null;
        toast({ title: 'شروع ناموفق', description: j?.message || `HTTP ${r.status}`, variant: 'destructive' });
        return;
      }
      phaseRef.current = 'starting'; // توستِ «آمد بالا» بعد از poll اول
      sliderInitRef.current = true; // کیفیت تازه روی سرور ذخیره شد — پرش نکن
      void pollOnce();
    } catch {
      toast({ title: 'شروع ناموفق', description: 'ارتباط با سرور برقرار نشد.', variant: 'destructive' });
    } finally {
      setBusy(null);
    }
  }, [mainQ, thumbQ, pollOnce, toast]);

  const stopMigration = useCallback(async () => {
    setBusy('stop');
    try {
      const r = await callApi('stop');
      if (!r.ok) {
        const j = (await r.json().catch(() => null)) as { message?: string } | null;
        toast({ title: 'توقف ناموفق', description: j?.message || `HTTP ${r.status}`, variant: 'destructive' });
        return;
      }
      toast({ title: 'توقف در راه', description: 'دیمن فوری و تمیز می‌ایستد؛ برای ادامه «شروع» را بزنید.' });
      setTimeout(() => void pollOnce(), 1500);
    } catch {
      toast({ title: 'توقف ناموفق', description: 'ارتباط با سرور برقرار نشد.', variant: 'destructive' });
    } finally {
      setBusy(null);
    }
  }, [pollOnce, toast]);

  // ── تست کیفیت — دقیقاً با کیفیتِ همین اسلایدرها (بدون ذخیره؛ حتی حین اجرا) ──
  const runTest = useCallback(async () => {
    setTesting(true);
    try {
      const r = await callApi('test', { mainQ, thumbQ });
      const j = (await r.json().catch(() => null)) as TestResult | null;
      if (!r.ok || !j?.ok) {
        toast({ title: 'تست ناموفق', description: j?.message || `HTTP ${r.status}`, variant: 'destructive' });
        return;
      }
      setTest(j);
    } catch {
      toast({ title: 'تست ناموفق', description: 'ارتباط با سرور برقرار نشد.', variant: 'destructive' });
    } finally {
      setTesting(false);
    }
  }, [mainQ, thumbQ, toast]);

  // ── مشتقات نمایش ────────────────────────────────────────────────────────
  const phase = snap?.phase ?? (statusErr ? 'err' : 'loading');
  const running = snap?.running || phase === 'running' || phase === 'starting';
  const imagesDone = (snap?.counts?.files ?? 0) + (snap?.counts?.remote ?? 0);
  const failed = snap?.failedCount ?? 0;

  // پیشرفت سند-محور: «X از Y سند» — قطعی و لحظه‌ای از خود دیتابیس
  const total = snap?.run?.totalDocs ?? 0;
  const scanned = snap?.run?.scanned ?? 0;
  const pct = total > 0 ? Math.min(100, Math.round((scanned / total) * 100)) : 0;
  const remaining = Math.max(0, total - scanned);

  // سرعت/ETA از نشست همین run (تقریبی — به ساعتِ سرور اعتماد نمی‌کنیم، فقط دلتا)
  const runStart = snap?.run?.startedAt ?? null;
  const runElapsedS = runStart ? Math.max(1, (now - runStart) / 1000) : 0;
  const perMin = runStart && scanned > 0 ? (scanned / runElapsedS) * 60 : 0;
  const etaMs = perMin > 0 && remaining > 0 ? (remaining / perMin) * 60_000 : null;

  const bytesBefore = snap?.counts?.bytesBefore ?? 0;
  const bytesAfter = snap?.counts?.bytesAfter ?? 0;
  const savedBytes = Math.max(0, bytesBefore - bytesAfter);
  const savedPct = bytesBefore > 0 ? Math.round((savedBytes / bytesBefore) * 100) : 0;
  const dbRewrites = snap?.counts?.dbRewrites ?? 0;

  const recent = [...(snap?.run?.recent ?? [])].reverse(); // تازه‌ترین اول
  const lastErrors = (snap?.counts?.errors ?? []).slice(-3).reverse();

  const startLabel =
    snap?.finishedAt
      ? 'همگام‌سازی تصاویر جدید'
      : imagesDone > 0
        ? 'ادامهٔ مهاجرت'
        : 'شروع مهاجرت';

  // ── رنگ/متن فاز ──────────────────────────────────────────────────────────
  const phaseMeta: Record<string, { label: string; cls: string; pulse?: boolean }> = {
    loading: { label: 'در حال خواندن…', cls: 'bg-muted text-muted-foreground' },
    err: { label: 'خطای خواندن', cls: 'bg-red-100 text-red-700' },
    idle: { label: 'آماده', cls: 'bg-slate-100 text-slate-600' },
    starting: { label: 'در حال بالا آمدن…', cls: 'bg-blue-100 text-blue-700', pulse: true },
    running: { label: 'در حال انتقال', cls: 'bg-emerald-100 text-emerald-700', pulse: true },
    stopped: { label: 'متوقف (دست شما)', cls: 'bg-amber-100 text-amber-700' },
    finished: { label: 'کامل شد', cls: 'bg-emerald-100 text-emerald-700' },
    crashed: { label: 'نیمه‌کاره — بازآیی خودکار…', cls: 'bg-red-100 text-red-700', pulse: true },
  };
  const pm = phaseMeta[phase] ?? phaseMeta.idle;

  const colls = snap?.run?.colls ?? {};
  const collEntries = Object.entries(colls) as [string, { scanned?: number; total?: number }][];
  // مرحلهٔ موتور (دور ۵): کاربربه‌کاربر — آواتار + آگهی‌های همان کاربر با هم
  const stage = snap?.run?.stage;
  const stageMeta = running
    ? stage === 'sweep'
      ? { label: 'جاروی تکمیلی — یتیم‌ها و باقی‌مانده‌ها', cls: 'bg-sky-100 text-sky-700' }
      : { label: 'کاربربه‌کاربر — آواتار + آگهی‌های همان کاربر', cls: 'bg-indigo-100 text-indigo-700' }
    : null;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      {/* ── هدر ── */}
      <section className="rounded-xl border bg-card p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <CloudUpload className="text-primary" size={18} />
          <h2 className="text-sm font-extrabold">مهاجرت تصاویر به آروان — با تبدیل WebP</h2>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              mode === 'arvan' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
            }`}
            title="سوییچ IMAGE_SOURCE در .env فرانت"
          >
            سرو از: {mode === 'arvan' ? 'آروان' : 'سرور محلی'}
          </span>
          <span className={`ms-auto flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${pm.cls}`}>
            {pm.pulse && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
            {pm.label}
          </span>
          {net === 'down' && (
            <span className="flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-bold text-red-700">
              <WifiOff size={11} /> ارتباط قطع — تلاش خودکار
            </span>
          )}
        </div>

        {/* ── نوار پیشرفت اصلی (سند-محور — بدون فهرست‌برداری) ── */}
        <div className="rounded-lg border bg-muted/40 p-3">
          {total > 0 || running || snap?.finishedAt ? (
            <>
              <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-1 text-[11px] font-bold">
                <span className="text-sm">
                  {fa(scanned)} <span className="font-normal text-muted-foreground">از</span> {fa(total)} سند —{' '}
                  <span className="font-normal text-muted-foreground">کاربر، آگهی و فایل</span>
                  {failed > 0 && <span className="ms-2 text-destructive">({fa(failed)} خطا — خودکار تلاش مجدد)</span>}
                </span>
                <span className="font-mono text-primary">{fa(pct)}٪</span>
              </div>
              <Progress value={pct} className="h-3" />
              <div className="mt-2 grid grid-cols-2 gap-2 text-[10.5px] text-muted-foreground sm:grid-cols-4">
                <span>
                  تصاویر منتقل‌شده: <b className="text-foreground">{fa(imagesDone)}</b>
                </span>
                <span>
                  سرعت: <b className="text-foreground">{perMin > 0 ? `${fa(Math.max(1, Math.round(perMin)))} سند/دقیقه` : '—'}</b>
                </span>
                <span>
                  تخمین پایان:{' '}
                  <b className="text-foreground">{etaMs ? span(Date.now(), Date.now() + etaMs) : scanned < total ? '—' : 'تمام'}</b>
                </span>
                <span>
                  صرفه‌جویی حجم: <b className="text-emerald-700">{kb(savedBytes)}{savedPct > 0 ? ` (−${fa(savedPct)}٪)` : ''}</b>
                </span>
              </div>
              {(running || snap?.run?.current) && (
                <p className="mt-2 truncate font-mono text-[10px] text-muted-foreground" dir="ltr" title={snap?.run?.current ?? ''}>
                  <RefreshCw size={10} className="me-1 inline animate-spin" />
                  {snap?.run?.current ?? '…'}
                </p>
              )}
              {stageMeta && (
                <p className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${stageMeta.cls}`}>
                  <span className="size-1.5 animate-pulse rounded-full bg-current" /> مرحلهٔ {stageMeta.label}
                </p>
              )}
              {snap?.run?.lastAt && (
                <p className="mt-1 text-[10px] text-muted-foreground">
                  آخرین فعالیت: {ago(snap.run.lastAt)} · بازنویسی‌های DB: <b>{fa(dbRewrites)}</b> · جارو: <b>{fa(snap.run.sweeps ?? 0)}</b>
                </p>
              )}
              {collEntries.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {collEntries.map(([name, c]) => (
                    <span key={name} className="rounded-full bg-muted px-2 py-0.5 font-mono text-[9.5px] text-muted-foreground" dir="ltr">
                      {name}: {fa(c.scanned ?? 0)}/{fa(c.total ?? 0)}
                    </span>
                  ))}
                </div>
              )}
            </>
          ) : phase === 'loading' ? (
            <p className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> در حال خواندن وضعیت…
            </p>
          ) : (
            <p className="py-1 text-xs text-muted-foreground">
              هنوز مهاجرتی شروع نشده — تعداد کل سندها چند لحظه بعد از «شروع» از خود دیتابیس می‌آید.
            </p>
          )}
        </div>

        {/* ── کنترل ── */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {running ? (
            <Button size="sm" variant="outline" className="h-8 gap-1.5 rounded-md" disabled={busy === 'stop'} onClick={() => void stopMigration()}>
              {busy === 'stop' ? <Loader2 className="size-3.5 animate-spin" /> : <Pause className="size-3.5" />} توقف
            </Button>
          ) : (
            <Button size="sm" className="h-8 gap-1.5 rounded-md" disabled={busy === 'start'} onClick={() => void startMigration()}>
              {busy === 'start' ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />} {startLabel}
            </Button>
          )}
          {phase === 'starting' && (
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <RotateCcw size={12} className="animate-spin" /> دیمن در حال بالا آمدن…
            </span>
          )}
          {statusErr && <span className="text-[11px] text-destructive">{statusErr}</span>}
          {snap?.daemonError && (
            <span className="text-[11px] text-destructive">بازآیی ناموفق: {snap.daemonError}</span>
          )}
        </div>

        {/* ── بنرهای وضعیت ── */}
        {phase === 'finished' && snap?.finishedAt && (
          <p className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-50 p-2.5 text-xs font-bold text-emerald-700">
            <CheckCircle2 size={15} /> مهاجرت کامل شد ({ago(snap.finishedAt)}) — تصاویر تازهٔ ایمپورت/آپلود را با «همگام‌سازی تصاویر جدید» ببرید.
          </p>
        )}
        {phase === 'stopped' && (
          <p className="mt-3 flex items-center gap-2 rounded-lg bg-amber-50 p-2.5 text-xs font-bold text-amber-700">
            <Pause size={15} /> مهاجرت به درخواست شما متوقف است — برای ادامه «{startLabel}» را بزنید.
          </p>
        )}
        {(phase === 'crashed' || snap?.hungKilled) && (
          <p className="mt-3 flex items-center gap-2 rounded-lg bg-red-50 p-2.5 text-xs font-bold text-red-700">
            <AlertTriangle size={15} /> فرایند نیمه‌کاره ماند{snap?.run?.lastError ? ` (${snap.run.lastError.slice(0, 120)})` : ''} —
            تا فرایند خودش دوباره بالا بیاید (واتچ‌داگ) یا بستهٔ تب، همه‌چیز از همان سند ادامه می‌یابد.
          </p>
        )}

        {/* ── کارت‌های آمار ── */}
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <div className="rounded-lg bg-muted p-2.5">
            <p className="text-[10px] text-muted-foreground">تصاویر منتقل‌شده</p>
            <p className="font-bold">{fa(imagesDone)}</p>
          </div>
          <div className="rounded-lg bg-muted p-2.5">
            <p className="text-[10px] text-muted-foreground">فایل‌های دیسک + ریموت</p>
            <p className="font-bold" dir="ltr">
              {fa(snap?.counts?.files ?? 0)} + {fa(snap?.counts?.remote ?? 0)}
            </p>
          </div>
          <div className="rounded-lg bg-muted p-2.5">
            <p className="text-[10px] text-muted-foreground">سندهای بازنویسی‌شده</p>
            <p className="font-bold">{fa(snap?.counts?.docs ?? 0)}</p>
          </div>
          <div className="rounded-lg bg-muted p-2.5">
            <p className="text-[10px] text-muted-foreground">حجم تبدیل‌شده</p>
            <p className="font-bold">{kb(bytesBefore)}</p>
          </div>
        </div>

        <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
          موتور «کاربربه‌کاربر» پیش می‌رود: برای هر کاربر، آواتار و تصاویر «همهٔ آگهی‌های خودش» با هم به آروان
          می‌روند (پوشهٔ هر کاربر در آروان avatar و products را با هم می‌گیرد) و شمارهٔ آخرین کاربر پردازش‌شده
          یادداشت می‌شود — بدون هیچ فهرست‌برداری؛ به همین دلیل شروعِ مجدد فقط کارِ مانده را می‌بیند. پس از همهٔ
          کاربران، «جاروی تکمیلی» فایل‌های بی‌مالک/باقی‌مانده را می‌گیرد تا هیچ تصویری جا نماند. فایل‌های اصلی روی
          سرور پارس‌پک <b>حذف نمی‌شوند</b> — نسخهٔ WebP کنارشان نوشته و به باکت آروان آپلود می‌شود (ذخیرهٔ دوگانه =
          بک‌آپ). URLها در DB به مسیر نسبی <span dir="ltr" className="mx-1 font-mono">/uploads/…webp</span> بازنویسی
          می‌شوند و سوییچ arvan/local از .env فرانت انجام می‌شود.
        </p>
      </section>

      {/* ── لاگ زندهٔ آخرین کارها ── */}
      <section className="rounded-xl border bg-card p-4">
        <div className="mb-2 flex items-center gap-2">
          <Wifi className={running ? 'text-emerald-600' : 'text-muted-foreground'} size={15} />
          <h3 className="text-xs font-extrabold">آخرین تصاویر منتقل‌شده (زنده)</h3>
          {running && <span className="text-[10px] text-muted-foreground">به‌روزرسانی خودکار هر ~۳ ثانیه</span>}
        </div>
        {recent.length > 0 ? (
          <ul className="max-h-44 overflow-auto rounded-lg bg-muted/60 p-2 font-mono text-[10.5px] leading-5" dir="ltr">
            {recent.map((r, i) => (
              <li key={`${r.at}-${i}`} className="flex items-center gap-2">
                <span className="shrink-0 text-muted-foreground">{hhmm(r.at)}</span>
                <span className="truncate">{tailPath(r.rel, 3)}</span>
                <span className="ms-auto shrink-0 text-muted-foreground">
                  {kb(r.before)} → <b className="text-emerald-700">{kb(r.after)}</b>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg bg-muted/40 p-2 text-[11px] text-muted-foreground">
            هنوز تصویری منتقل نشده — «{startLabel}» را بزن؛ همین‌جا خط‌به‌خط پر می‌شود.
          </p>
        )}
        {lastErrors.length > 0 && (
          <div className="mt-2 rounded-lg bg-red-50/60 p-2">
            <p className="mb-1 text-[10px] font-bold text-red-700">آخرین خطاها (خودکار دوباره تلاش می‌شوند):</p>
            <ul className="space-y-0.5 font-mono text-[10px] leading-4 text-red-700/80" dir="ltr">
              {lastErrors.map((e, i) => (
                <li key={i} className="truncate">{e}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-5 text-muted-foreground">
          <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-500" />
          انتقال روی «سرور» اجرا می‌شود — بستن این تب، قطعی اینترنتِ شما یا ری‌استارت سرور کار را
          از بین نمی‌برد؛ به محض باز شدن همین صفحه، نیم‌کاره‌ها خودکار ادامه می‌یابند تا انتقال
          کامل شود. تنها توقفِ معتبر، دکمهٔ «توقف» خود شماست. بعد از هر ایمپورت باسکول هم همین
          دکمه کافی است — فقط تصاویر نرسیده پردازش می‌شوند.
        </p>
      </section>

      {/* ── تست کیفیت با آخرین آگهی ── */}
      <section className="rounded-xl border bg-card p-4">
        <div className="mb-3 flex items-center gap-2">
          <FlaskConical className="text-primary" size={18} />
          <h2 className="text-sm font-extrabold">تست کیفیت — آخرین آگهی دیتابیس (بدون تغییر DB)</h2>
          <Button
            size="sm"
            variant="outline"
            className="ms-auto h-8 gap-1.5 rounded-md"
            disabled={testing}
            onClick={() => void runTest()}
          >
            {testing ? <Loader2 className="size-3.5 animate-spin" /> : <ImageDown className="size-3.5" />}
            اجرای تست
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 flex items-center justify-between text-[11px] font-bold">
              <span>کیفیت تصویر اصلی (٪)</span>
              <span className="font-mono text-primary">{mainQ}</span>
            </label>
            <Slider min={30} max={100} step={1} value={[mainQ]} onValueChange={([v]) => setMainQ(v)} />
          </div>
          <div>
            <label className="mb-1 flex items-center justify-between text-[11px] font-bold">
              <span>کیفیت تامبنیل‌ها (٪) — فشرده‌تر، برای لیست‌ها</span>
              <span className="font-mono text-primary">{thumbQ}</span>
            </label>
            <Slider min={30} max={100} step={1} value={[thumbQ]} onValueChange={([v]) => setThumbQ(v)} />
          </div>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          «اجرای تست» دقیقاً با همین اعداد تبدیل می‌کند و «{startLabel}» همین‌ها را برای «همهٔ» تصاویرِ اجرا
          ملاک قرار می‌دهد — تست حین اجرای مهاجرت هم مجاز است (چیزی ذخیره نمی‌کند).
        </p>

        {test && (
          <div className="mt-4 space-y-4">
            {test.product && (
              <p className="text-xs font-bold">
                آخرین آگهی: <span className="font-normal text-muted-foreground">{test.product.title || test.product.id}</span>
              </p>
            )}
            {(['main', 'thumb'] as const).map((k) => {
              const t = test[k];
              if (!t) return null;
              return (
                <div key={k} className="rounded-lg border p-3">
                  <p className="mb-2 flex items-center gap-2 text-[11px] font-extrabold">
                    <Gauge size={13} className="text-primary" />
                    {k === 'main' ? 'تصویر اصلی' : 'تامبنیل'} — کیفیت {t.quality}٪
                    <span className={`ms-auto rounded-full px-2 py-0.5 font-bold ${t.reductionPct >= 30 ? 'bg-emerald-100 text-emerald-700' : 'bg-muted'}`}>
                      −{t.reductionPct.toLocaleString('fa-IR')}٪ حجم
                    </span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <figure>
                      <img src={t.origUrl} alt="قبل" className="h-40 w-full rounded-md border object-contain" loading="lazy" />
                      <figcaption className="mt-1 text-center text-[10px] text-muted-foreground">
                        قبل — {kb(t.origBytes)}
                      </figcaption>
                    </figure>
                    <figure>
                      <img src={t.webpUrl} alt="بعد (WebP از آروان)" className="h-40 w-full rounded-md border object-contain" loading="lazy" />
                      <figcaption className="mt-1 text-center text-[10px] text-emerald-700">
                        بعد — {kb(t.webpBytes)} (روی آروان)
                      </figcaption>
                    </figure>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
