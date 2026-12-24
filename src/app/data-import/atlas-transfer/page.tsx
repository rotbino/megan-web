'use client';

/**
 * انتقال تدریجی اطلس → مونگوی پارس‌پک (خواستهٔ مالک ۱۹-۱۲ — بحران حذف ۷ گیگ
 * تصاویر آروان): کاربر به کاربر؛ هر کاربر = همهٔ اسناد وابسته‌اش در مونگوی
 * پارس‌پک + تصاویرش از سرچشمهٔ باسکول با حذف واترمارک روی دیسک سرور.
 *
 *  • جاب با start/stop و پیشرفت لحظه‌ای (لاگ زنده)
 *  • پیشرفت هر کاربر در کالکشن __atlasTransfer «مقصد» ماندگار است — قطعی
 *    اینترنت/برق وسط کار: دوباره start → از همان کاربر ادامه می‌یابد
 *  • کاربران شکست‌خورده علامت می‌خورند و کار ادامه می‌یابد (عین ایمپورتر)
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Cloud,
  Database,
  HardDrive,
  Image as ImageIcon,
  Loader2,
  PackageSearch,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  fetchAtlasTransferInfo,
  fetchAtlasTransferJob,
  pauseAtlasTransfer,
  resumeAtlasTransfer,
  startAtlasTransfer,
  startDaymatTransfer,
  stopAtlasTransfer,
  type AtlasTransferInfo,
  type AtlasTransferJob,
} from '@/lib/admin/api';
import { cn } from '@/lib/utils';

const POLL_MS = 1500;

function faNum(n: number | null | undefined): string {
  if (n == null) return '—';
  return n.toLocaleString('fa-IR');
}

/** mm:ss از شروع جاب */
function elapsed(job: AtlasTransferJob): string {
  const end = job.finishedAt ? new Date(job.finishedAt).getTime() : Date.now();
  const s = Math.max(0, Math.round((end - new Date(job.startedAt).getTime()) / 1000));
  const m = Math.floor(s / 60);
  return `${m.toLocaleString('fa-IR')}:${String(s % 60).padStart(2, '0')}`;
}

/** مدت مکص در انتظار شبکه — از netWaitSince تا حالا */
function netWaitElapsed(job: AtlasTransferJob): string {
  if (!job.netWaitSince) return '';
  const s = Math.max(0, Math.round((Date.now() - new Date(job.netWaitSince).getTime()) / 1000));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m.toLocaleString('fa-IR')} دقیقه` : `${s.toLocaleString('fa-IR')} ثانیه`;
}

export default function AtlasTransferPage() {
  const [info, setInfo] = useState<AtlasTransferInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [job, setJobState] = useState<AtlasTransferJob | null>(null);
  const [starting, setStarting] = useState(false);
  const [startingDaymat, setStartingDaymat] = useState(false);
  // (۲۴-۱۲ — خواستهٔ مالک) پیش‌فرض جاب = ۱۵۰۰۰ — کل باقی‌مانده در یک جاب
  const [limit, setLimit] = useState('15000');
  const [withImages, setWithImages] = useState(true);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const jobRef = useRef<AtlasTransferJob | null>(null);
  const adoptRef = useRef<(jobId: string) => void>(() => {});

  const setJob = useCallback((j: AtlasTransferJob | null) => {
    jobRef.current = j;
    setJobState(j);
  }, []);

  const stopPoll = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchAtlasTransferInfo();
      setInfo(data);
      if (data.currentJobId && !jobRef.current) adoptRef.current(data.currentJobId);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'خطا در دریافت اطلاعات');
    } finally {
      setLoading(false);
    }
  }, []);

  const pollJob = useCallback(
    (jobId: string) => {
      stopPoll();
      pollRef.current = setInterval(async () => {
        try {
          const j = await fetchAtlasTransferJob(jobId);
          setJob(j);
          if (j?.status !== 'running') {
            stopPoll();
            void load();
          }
        } catch {
          /* نظرسنجی ادامه می‌یابد — خطای گذرا */
        }
      }, POLL_MS);
    },
    [load, setJob, stopPoll],
  );

  const adoptJob = useCallback(
    async (jobId: string) => {
      try {
        const j = await fetchAtlasTransferJob(jobId);
        setJob(j);
        if (j?.status === 'running') pollJob(jobId);
      } catch {
        /* جاب ناشناخته — بی‌صدا */
      }
    },
    [pollJob, setJob],
  );
  adoptRef.current = adoptJob;

  useEffect(() => {
    void load();
    return stopPoll;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = async () => {
    const n = Math.max(1, Math.min(Number(limit) || 15000, 100000));
    try {
      setStarting(true);
      const { jobId } = await startAtlasTransfer({ limit: n, images: withImages });
      setJob(null);
      pollJob(jobId);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'شروع انتقال ناموفق بود');
    } finally {
      setStarting(false);
    }
  };

  // (۲۴-۱۲) مهاجرت دیمت — کاربران و آگهی‌هایشان بدون تصویر (سرچشمهٔ عکس مرده)
  const startDaymat = async () => {
    try {
      setStartingDaymat(true);
      const { jobId } = await startDaymatTransfer();
      setJob(null);
      pollJob(jobId);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'شروع مهاجرت دیمت ناموفق بود');
    } finally {
      setStartingDaymat(false);
    }
  };

  const stop = async () => {
    if (!job) return;
    try {
      await stopAtlasTransfer(job.id);
    } catch {
      /* دکمهٔ توقف ثبت شد — جاب در ایستگاه بعدی می‌ایستد */
    }
  };

  const pause = async () => {
    if (!job) return;
    try {
      await pauseAtlasTransfer(job.id);
    } catch {
      /* ثبت شد — در ایستگاه بعدی مکث می‌کند */
    }
  };

  const resume = async () => {
    if (!job) return;
    try {
      await resumeAtlasTransfer(job.id);
    } catch {
      /* ثبت شد */
    }
  };

  const jobRunning = job?.status === 'running';
  const waitingForNet = jobRunning && job.waitingForNet === true;
  const srcOk = info?.source.ok === true;
  const dstOk = info?.destination.ok === true;
  const bothOk = srcOk && dstOk;
  const processed = job ? job.usersDone + job.retriedUsers + job.usersFailed + job.usersSkipped : 0;
  const pct = job && job.limit > 0 ? Math.min(100, Math.round((processed / job.limit) * 100)) : 0;

  // تیک‌تاک مدت انتظار شبکه — بدون انتظار برای نظرسنجی بعدی (۲۱-۱۲)
  const [, forceTick] = useState(0);
  useEffect(() => {
    if (!waitingForNet) return;
    const t = setInterval(() => forceTick((n) => n + 1), 1_000);
    return () => clearInterval(t);
  }, [waitingForNet]);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      {/* سربرگ */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <ArrowRightLeft className="size-5 text-primary" />
            انتقال اطلس و تصاویر باسکول
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-6 text-muted-foreground">
            مهاجرت کاربر‌به‌کاربر دیتای ابری (Atlas) به مونگوی سرور پارس‌پک + بازسازی تصاویر همان کاربر از
            سرچشمهٔ باسکول با حذف واترمارک — همه‌چیز (دیتا و تصاویر) منظم روی سرور خودمان جمع می‌شود و
            ارتباط با اطلس روزی قطع می‌شود. قطعی اینترنت وسط کار: جاب همان‌جا مکث می‌کند و با وصل شدن
            خودکار از همان‌جا ادامه می‌یابد — نیازی به «شروع» دوباره نیست.
          </p>
        </div>
        <Button size="sm" variant="outline" className="gap-1.5 rounded-md" onClick={() => void load()} disabled={loading}>
          {loading ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
          به‌روزرسانی
        </Button>
      </div>

      {/* خطا */}
      {loadError && (
        <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs leading-6 text-red-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>{loadError}</span>
          <button type="button" className="mr-auto shrink-0 font-bold underline" onClick={() => setLoadError(null)}>
            بستن
          </button>
        </div>
      )}

      {/* وضعیت دو سرور */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border border-border bg-card px-3.5 py-3">
          <div className="flex items-center gap-2 text-[13px] font-bold">
            <Cloud className="size-4 text-primary" />
            مبدأ — Atlas ابری
            {srcOk ? (
              <span className="mr-auto flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                <CheckCircle2 className="size-3.5" /> متصل
              </span>
            ) : (
              <span className="mr-auto flex items-center gap-1 text-[11px] font-bold text-red-600">
                <XCircle className="size-3.5" /> قطع
              </span>
            )}
          </div>
          <p className="mt-1.5 truncate font-mono text-[11px] text-muted-foreground" dir="ltr">
            {info?.source.url ?? '…'}
          </p>
          {info?.source.error && <p className="mt-1 text-[11px] leading-5 text-red-600">{info.source.error}</p>}
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {faNum(info?.source.users)} کاربر در مبدأ
          </p>
        </div>
        <div className="rounded-md border border-border bg-card px-3.5 py-3">
          <div className="flex items-center gap-2 text-[13px] font-bold">
            <HardDrive className="size-4 text-primary" />
            مقصد — مونگوی پارس‌پک
            {dstOk ? (
              <span className="mr-auto flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                <CheckCircle2 className="size-3.5" /> متصل
              </span>
            ) : (
              <span className="mr-auto flex items-center gap-1 text-[11px] font-bold text-red-600">
                <XCircle className="size-3.5" /> در دسترس نیست
              </span>
            )}
          </div>
          <p className="mt-1.5 truncate font-mono text-[11px] text-muted-foreground" dir="ltr">
            {info?.destination.url ?? 'mongodb://127.0.0.1:27017'}
          </p>
          {info?.destination.error && (
            <p className="mt-1 text-[11px] leading-5 text-red-600">{info.destination.error}</p>
          )}
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {faNum(info?.progress.transferred)} کاربر منتقل‌شده
            {info?.progress.failed ? ` — ${faNum(info.progress.failed)} شکست` : ''}
            {info?.progress.partialImages ? ` — ${faNum(info.progress.partialImages)} ناقص (تصاویر)` : ''}
          </p>
        </div>
      </div>

      {/* پیشرفت کلی — جعبهٔ اول = مهم‌ترین عدد: کل آگهی‌های منتقل‌شده (۲۱-۱۲) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-md border border-primary/30 bg-primary/5 p-3">
          <p className="flex items-center gap-1 text-[11px] font-bold text-primary">
            <PackageSearch className="size-3.5" />
            آگهی منتقل‌شده
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-primary">{faNum(info?.progress.products)}</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">هم‌ارز آگهی‌های فعال سایت</p>
        </div>
        <div className="rounded-md border bg-card p-3">
          <p className="text-[11px] text-muted-foreground">کاربر منتقل‌شده</p>
          <p className="mt-1 text-lg font-extrabold tabular-nums">{faNum(info?.progress.transferred)}</p>
        </div>
        <div className="rounded-md border bg-card p-3">
          <p className="text-[11px] text-muted-foreground">باقی‌مانده</p>
          <p className="mt-1 text-lg font-extrabold tabular-nums">{faNum(info?.progress.remaining)}</p>
          {info?.progress.selfRegistered ? (
            <p className="mt-0.5 text-[10px] text-amber-700">
              شامل {faNum(info.progress.selfRegistered)} خودثبت‌نام آیمچ
            </p>
          ) : null}
        </div>
        <div className="rounded-md border bg-card p-3">
          <p className="text-[11px] text-muted-foreground">شکست</p>
          <p className="mt-1 text-lg font-extrabold tabular-nums text-red-600">{faNum(info?.progress.failed)}</p>
        </div>
        <div className="rounded-md border bg-card p-3">
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <ImageIcon className="size-3" />
            تصاویر بازسازی‌شده
          </p>
          <p className="mt-1 text-lg font-extrabold tabular-nums">{faNum(info?.progress.imagesDone)}</p>
        </div>
        <div className="rounded-md border bg-card p-3">
          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <ImageIcon className="size-3" />
            تصاویر مرده
          </p>
          <p className="mt-1 text-lg font-extrabold tabular-nums text-amber-600">{faNum(info?.progress.imagesDead)}</p>
        </div>
      </div>

      {/* فرم شروع/ادامه */}
      <div className="rounded-md border bg-card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-40">
            <Label htmlFor="limit" className="text-xs">
              تعداد کاربر این جاب
            </Label>
            <Input
              id="limit"
              type="number"
              min={1}
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              disabled={jobRunning}
              className="mt-1.5 h-9 rounded-md"
            />
          </div>
          <label className="flex items-center gap-2 pb-2 text-xs" dir="ltr">
            <input
              type="checkbox"
              checked={withImages}
              onChange={(e) => setWithImages(e.target.checked)}
              disabled={jobRunning}
              className="size-4 accent-primary"
            />
            <span>با دانلود تصاویر باسکول (حذف واترمارک)</span>
          </label>
          <div className="mr-auto flex items-center gap-2">
            {jobRunning ? (
              <>
                <Button size="sm" variant="outline" className="gap-1.5 rounded-md" onClick={() => void pause()}>
                  <Pause className="size-4" />
                  توقف موقت
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  className="gap-1.5 rounded-md"
                  onClick={() => void stop()}
                >
                  <Square className="size-4" />
                  توقف
                </Button>
              </>
            ) : job?.status === 'running' ? null : (
              <Button
                size="sm"
                className="gap-1.5 rounded-md"
                onClick={() => void start()}
                disabled={starting || !bothOk}
              >
                {starting ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
                شروع / ادامهٔ انتقال
              </Button>
            )}
          </div>
        </div>
        {/* ادامهٔ جاب متوقف‌شدهٔ همین پروسه */}
        {!jobRunning && job && job.status === 'stopped' && (
          <div className="mt-2.5 flex items-center gap-2 text-[11px] text-muted-foreground">
            <RotateCcw className="size-3.5" />
            جاب متوقف شد — برای ادامه «شروع» را بزنید؛ از همان کاربر (bookmark ذخیره‌شده) ادامه می‌یابد.
          </div>
        )}
        {!bothOk && (
          <p className="mt-2.5 text-[11px] leading-5 text-muted-foreground">
            {srcOk
              ? 'مقصد در دسترس نیست — مونگوی پارس‌پک هنوز نصب/روشن نیست ( mongod ). اسکریپت نصب را اجرا کنید.'
              : 'مبدأ (Atlas) در دسترس نیست — IP سرور باید در Network Access اطلس آزاد باشد.'}
          </p>
        )}
        <p className="mt-2.5 text-[11px] leading-5 text-muted-foreground">
          هر بار «شروع» = ادامه از کاربر بعدیِ bookmark ذخیره‌شده. قطعی اینترنت وسط کار: جاب خودکار مکث
          می‌کند و با وصل شدن، همان کاربر/تصویری که وسطش ماند ادامه می‌یابد. قطعی سرور/ری‌استارت وسط کار
          هم: جاب متوقف‌شدهٔ پروسهٔ قبلی بعد از بالا آمدن سرور <b>خودکار از همان‌جا ادامه می‌یابد</b> —
          پیشرفت جاب در مقصد ماندگار است. تعداد ورودی = فقط کاربران «جدید» — کاربران کامل‌شده رد می‌شوند و به
          سهمیه نمی‌خورند؛ بازتلاش ناقص‌ها هم جدا از سهمیهٔ اصلی انجام می‌شود. خودثبت‌نام‌های آیمچ
          (کاربرانی که مستقیم در سایت ثبت‌نام کردند) در انتهای فهرست مبدأند و با همین جاب‌ها می‌آیند. تصویری که ۳ بار از
          سرچشمه نیامده «مرده» اعلام می‌شود و آگهی‌اش در سایت بدون تصویر (کادر سادهٔ تمیز) نشان داده
          می‌شود. خطاهای گذرا (محدودیت نرخ/خطای سرور سرچشمه) به سهمیهٔ «مرگ» نمی‌خورند و با فاصلهٔ
          نمایی تلاش می‌شوند. اصلِ بدون واترمارکِ هر تصویر آگهی هم در پوشهٔ uploads-originals کنار uploads
          برای روز ریبرند ذخیره می‌شود؛ سایت همان نسخهٔ واترمارک‌دار آیمچ را سرو می‌کند. تصاویر (آگهی +
          آواتار + گالری + مدارک) در{' '}
          <span dir="ltr" className="font-mono">
            {info?.server.uploadPath ?? './uploads'}
          </span>{' '}
          ذخیره و URLهایشان به‌صورت خودکار به{' '}
          <span dir="ltr" className="font-mono">
            /uploads/…
          </span>{' '}
          همین سرور بازنویسی می‌شود.
        </p>
      </div>

      {/* مهاجرت دیمت (۲۴-۱۲ — خواستهٔ مالک): کاربران و آگهی‌هایشان «بدون تصویر»
          — سرچشمهٔ عکس دیمت/آروان برای همیشه مرده است؛ خودشان دوباره آپلود می‌کنند */}
      <div className="rounded-md border border-violet-200 bg-violet-50/40 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-[13px] font-bold text-violet-900">
              <Database className="size-4" />
              مهاجرت دیمت — کاربران و آگهی‌ها بدون تصویر
            </p>
            <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
              کاربران دیمت با آگهی‌هایشان عیناً به آیمچ می‌آیند — بدون تصویر، چون سرچشمهٔ عکس‌های دیمت
              برای همیشه از دست رفته؛ هر کاربر بعداً خودش تصاویرش را دوباره آپلود می‌کند. شمارهٔ تکراری =
              آگهی‌ها به همان حساب موجود می‌چسبند. اجرای دوباره امن است (idempotent).
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 rounded-md border-violet-300 bg-white text-violet-900"
            onClick={() => void startDaymat()}
            disabled={startingDaymat || jobRunning || !srcOk}
          >
            {startingDaymat ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
            شروع مهاجرت دیمت
          </Button>
        </div>
        {info?.daymat && info.daymat.ok && (
          <div className="mt-3 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
            <div className="rounded-md border border-violet-200 bg-white px-2 py-1.5">
              <p className="text-[10px] text-muted-foreground">کاربر دیمت قابل انتقال</p>
              <p className="text-sm font-extrabold tabular-nums">{faNum(info.daymat.users)}</p>
            </div>
            <div className="rounded-md border border-violet-200 bg-white px-2 py-1.5">
              <p className="text-[10px] text-muted-foreground">آگهی فعال دیمت</p>
              <p className="text-sm font-extrabold tabular-nums">{faNum(info.daymat.ads)}</p>
            </div>
            <div className="rounded-md border border-violet-200 bg-white px-2 py-1.5">
              <p className="text-[10px] text-muted-foreground">کارجان دیمیتیِ منتقل‌شده</p>
              <p className="text-sm font-extrabold tabular-nums">{faNum(info.daymat.migratedUsers)}</p>
            </div>
            <div className="rounded-md border border-violet-200 bg-white px-2 py-1.5">
              <p className="text-[10px] text-muted-foreground">آگهی دیمیتیِ منتقل‌شده</p>
              <p className="text-sm font-extrabold tabular-nums">{faNum(info.daymat.migratedProducts)}</p>
            </div>
          </div>
        )}
        {info?.daymat && !info.daymat.ok && (
          <p className="mt-2 text-[11px] text-amber-700">
            دیتابیس دیمت روی کلاستر مبدأ در دسترس نیست{info.daymat.error ? ` — ${info.daymat.error}` : ''}
          </p>
        )}
      </div>

      {/* جاب جاری */}
      {job && (
        <div className="rounded-md border bg-card p-4">
          {/* مکص در انتظار شبکه — پررنگ و با مدت‌سنج (خواستهٔ مالک ۲۱-۱۲:
              «وقتی اینترنت قطع میشه فرایند پالز بشه» باید دیده شود) */}
          {waitingForNet && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2.5 text-amber-800">
              <WifiOff className="size-4 shrink-0" />
              <span className="text-xs font-bold">
                قطع‌شدن اتصال — جاب همین‌جا مکث کرده؛ با وصل شدن خودکار از همان‌جا ادامه می‌یابد
                {netWaitElapsed(job) ? ` (${netWaitElapsed(job)} در انتظار)` : ''}
              </span>
              <span className="mr-auto shrink-0 animate-pulse text-[11px] font-bold">در انتظار شبکه…</span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold',
                waitingForNet
                  ? 'bg-amber-50 text-amber-700'
                  : job.status === 'running'
                    ? 'bg-primary/10 text-primary'
                    : job.status === 'done'
                      ? 'bg-emerald-50 text-emerald-700'
                      : job.status === 'stopped'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-red-50 text-red-700',
              )}
            >
              {waitingForNet && <WifiOff className="size-3" />}
              {job.status === 'running' && !waitingForNet && <Loader2 className="size-3 animate-spin" />}
              {waitingForNet
                ? 'در انتظار شبکه'
                : job.status === 'running'
                  ? 'در حال انتقال'
                  : job.status === 'done'
                    ? 'کامل شد'
                    : job.status === 'stopped'
                      ? 'متوقف شد'
                      : 'خطا'}
            </span>
            <span className="text-[11px] text-muted-foreground" dir="ltr">
              {elapsed(job)}
            </span>
            <span className="text-[11px] text-muted-foreground">
              {faNum(processed)} از {faNum(job.limit)} کاربر این جاب
            </span>
          </div>

          {/* نوار پیشرفت */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                {faNum(processed)} از {faNum(job.limit)} کاربر
              </span>
              <span className="tabular-nums">{faNum(pct)}٪</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>

          {/* شمارنده‌ها */}
          <div className="mt-3 grid grid-cols-3 gap-2 text-center sm:grid-cols-9">
            {[
              ['انجام', job.usersDone],
              ['بازتلاش', job.retriedUsers],
              ['شکست', job.usersFailed],
              ['رد', job.usersSkipped],
              ['اسناد', job.docsCopied],
              ['آگهی', job.productsDone],
              ['تصاویر', job.imagesDone],
              ['ناکام', job.imagesFailed],
              ['مرده', job.imagesDead],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-md border bg-background px-2 py-1.5">
                <p className="text-[10px] text-muted-foreground">{label}</p>
                <p className="text-sm font-extrabold tabular-nums">{faNum(Number(val))}</p>
              </div>
            ))}
          </div>

          {job.error && (
            <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-5 text-red-700">
              {job.error}
            </p>
          )}

          {/* لاگ زنده — سقف ۱۲۰ خط سمت سرور (۲۱-۱۲): جاب ۱۰۰۰کاربره سبک می‌ماند */}
          <div className="mt-3 rounded-md bg-background" dir="rtl">
            <p className="px-2.5 pt-2 text-[10px] text-muted-foreground">
              فقط آخرین خطوط نگه داشته می‌شود — گزارش جاب‌های بزرگ صفحه را قفل نمی‌کند
            </p>
            <div className="max-h-64 overflow-y-auto p-2.5">
              {job.log.slice(-120).map((line, i) => (
                <p
                  key={i}
                  className={cn(
                    'whitespace-pre-wrap py-0.5 font-mono text-[11px] leading-5',
                    line.level === 'success'
                      ? 'text-emerald-700'
                      : line.level === 'error'
                        ? 'text-red-700'
                        : line.level === 'warn'
                          ? 'text-amber-700'
                          : 'text-muted-foreground',
                  )}
                >
                  {line.msg}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* کاربران شکست‌خورده — با start بعدی دوباره تلاش می‌شوند */}
      {!!info?.failedList?.length && (
        <div className="rounded-md border border-amber-200 bg-amber-50/60 px-3.5 py-3">
          <p className="flex items-center gap-1.5 text-[12px] font-bold text-amber-800">
            <AlertTriangle className="size-3.5" />
            {faNum(info.failedList.length)} کاربر شکست‌خوردهٔ اخیر — با «شروع» بعدی خودکار تلاش مجدد می‌شوند
          </p>
          <div className="mt-2 max-h-40 space-y-1 overflow-y-auto" dir="rtl">
            {info.failedList.map((f) => (
              <p key={f.userId} className="font-mono text-[11px] leading-5 text-amber-900/80">
                <span className="font-bold">{f.userName || f.userId}</span> — {f.error}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* راهنمای بعد از اتمام */}
      <div className="rounded-md border border-border bg-card px-3.5 py-3 text-[11px] leading-6 text-muted-foreground">
        <p className="font-bold text-foreground">بعد از اتمام انتقال همهٔ کاربران:</p>
        <p className="mt-1">
          ۱) روی سرور پارس‌پک، در <span className="font-mono" dir="ltr">.env</span> بک‌اند:{' '}
          <span className="font-mono" dir="ltr">DATABASE_URL=mongodb://127.0.0.1:27017/&lt;نام-دیتابیس&gt;</span> و{' '}
          <span className="font-mono" dir="ltr">STORAGE_DRIVER=local</span> و{' '}
          <span className="font-mono" dir="ltr">PUBLIC_BASE_URL=https://imach.ir</span> — سپس ری‌استارت بک‌اند؛
          سایت از این به بعد فقط دیتای منتقل‌شده را می‌بیند.
        </p>
        <p className="mt-1">
          ۲) بازنویسی URLهای آروانِ مرده (switch-restored-to-local) دیگر لازم نیست — URLها در لحظهٔ انتقال
          خودکار به <span className="font-mono" dir="ltr">PUBLIC_BASE_URL/uploads/…</span> بازنویسی می‌شوند.
        </p>
        <p className="mt-1">
          ۳) مهاجرت که به پایان رسید و همه‌چیز تأیید شد، بخش بزرگی از دادهٔ اطلس دیگر لازم نیست — فکر بک‌آپ
          سرد کردن و بعد خداحافظی با کلاستر ابری.
        </p>
      </div>
    </div>
  );
}
