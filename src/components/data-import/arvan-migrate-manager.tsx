'use client';

/**
 * ─── «مهاجرت تصاویر آروان» — دیتا ایمپورت (۲۹-۱۲ — خواستهٔ مالک) ─────────────
 *
 * سه کار با دکمه — همه از موتور scripts/migrate-images.mjs (روت
 * /api/admin/images-migrate):
 *
 *   ۱) «تست با آخرین آگهی» — تصویر اصلی + تامبنیل آخرین آگهیِ دیتابیس تبدیل
 *      WebP می‌شود و «قبل/بعد» کنار هم دیده می‌شود: حجم‌ها، درصد کاهش و عدد
 *      کیفیت (که با اسلایدر قابل تغییر است — خواستهٔ مالک: «عدد فشرده‌سازی را
 *      بگذار تا خودم درصدی تغییرش بدهم»). هیچ تغییری در DB نمی‌افتد.
 *   ۲) «شروع / ادامهٔ مهاجرت» — حلقهٔ گام‌به‌گام (هر گام N فایل) تا پایان؛
 *      resumeپذیر: اگر سرور خوابید یا اینترنت قطع شد، دوباره زدنِ دکمه از
 *      همان‌جا ادامه می‌دهد (خواستهٔ مالک ۲۹-۱۲). نسخه‌های اصلی روی پارس‌پک
 *      پاک نمی‌شوند — فایل‌های .webp کنارشان نوشته می‌شود (ذخیرهٔ دوگانه).
 *   ۳) «همگام‌سازی تصاویر جدید» — همان موتور؛ فقط فایل‌های نرسیده (مثلاً
 *      عکس‌های تازهٔ ایمپورت باسکول) را می‌گیرد — دکمهٔ مهاجرت همان کار را
 *      می‌کند، این دکمه فقط شفاف‌تر است.
 *
 * بعد از پایان مهاجرت، سوییچ IMAGE_SOURCE=arvan (اسکریپت step12b سرور) لینک‌ها
 * را به باکت imach س3.ir-central1 می‌برد — URLهای قدیمی مطلق می‌مانند و رزالور
 * (src/lib/image-host.ts) هر دو را می‌فهمد.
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

type StepResult = {
  ok: boolean;
  processed?: { rel: string; before: number; after: number; reduction: number }[];
  processedCount?: number;
  doneCount?: number;
  total?: number;
  failedCount?: number;
  remaining?: number;
  finished?: boolean;
  errors?: string[];
  counts?: { files: number; remote: number; bytesBefore: number; bytesAfter: number; dbRewrites: number };
};

type StatusResult = {
  ok: boolean;
  message?: string;
  params?: { mainQ: number; thumbQ: number };
  totalFiles?: number;
  doneFiles?: number;
  totalRemote?: number;
  doneRemote?: number;
  collections?: string[];
  finishedAt?: number | null;
};

type TestResult = {
  ok: boolean;
  product?: { id: string; title: string };
  params?: { mainQ: number; thumbQ: number };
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

function kb(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024).toLocaleString('fa-IR')} KB`;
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

export function ArvanMigrateManager() {
  const { toast } = useToast();
  const [status, setStatus] = useState<StatusResult | null>(null);
  const [statusErr, setStatusErr] = useState<string | null>(null);
  const [test, setTest] = useState<TestResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [mainQ, setMainQ] = useState(78);
  const [thumbQ, setThumbQ] = useState(62);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; finished: boolean; failed: number } | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const runIdRef = useRef(0);

  const mode = imageSourceMode();

  const loadStatus = useCallback(async () => {
    setStatusErr(null);
    try {
      const r = await callApi('status');
      const j = (await r.json().catch(() => null)) as StatusResult | null;
      if (!r.ok || !j?.ok) {
        setStatusErr(j?.message || `پاسخ سرور: HTTP ${r.status}`);
        setStatus(null);
        return;
      }
      setStatus(j);
      if (j.params) {
        setMainQ(j.params.mainQ);
        setThumbQ(j.params.thumbQ);
      }
      if (j.totalFiles != null && j.doneFiles != null) {
        setProgress({
          done: j.doneFiles + (j.doneRemote ?? 0),
          total: (j.totalFiles ?? 0) + (j.totalRemote ?? 0),
          finished: !!j.finishedAt,
          failed: 0,
        });
      }
    } catch {
      setStatusErr('ارتباط با سرور برقرار نشد.');
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const runTest = useCallback(async () => {
    setTesting(true);
    try {
      // پارامترها ذخیره شوند تا تست با همین کیفیت‌ها اجرا شود
      await callApi('params', { mainQ, thumbQ });
      const r = await callApi('test');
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

  const runLoop = useCallback(async () => {
    const myRun = ++runIdRef.current;
    setRunning(true);
    setPaused(false);
    setLog((l) => [...l.slice(-40), '── شروع/ادامه ──']);
    try {
      for (;;) {
        if (myRun !== runIdRef.current) return; // توقف/پاز
        const r = await callApi('step', { limit: 6 });
        const j = (await r.json().catch(() => null)) as StepResult | null;
        if (!r.ok || !j?.ok) {
          toast({ title: 'گام ناموفق', description: (j as { message?: string } | null)?.message || `HTTP ${r.status}`, variant: 'destructive' });
          break;
        }
        setProgress({ done: j.doneCount ?? 0, total: j.total ?? 0, finished: !!j.finished, failed: j.failedCount ?? 0 });
        for (const p of j.processed ?? []) {
          setLog((l) => [...l.slice(-40), `${p.rel} — ${kb(p.before)} ← ${kb(p.after)} (−${p.reduction}٪)`]);
        }
        for (const e of j.errors ?? []) setLog((l) => [...l.slice(-40), `خطا: ${e}`]);
        if (j.finished) {
          toast({ title: 'مهاجرت کامل شد', description: 'همهٔ تصاویر به آروان رفتند و DB نسبی شد.' });
          break;
        }
        if ((j.remaining ?? 0) === 0 && (j.processedCount ?? 0) === 0) break;
        if (myRun !== runIdRef.current) return; // پاز بین گام‌ها
      }
    } finally {
      if (myRun === runIdRef.current) setRunning(false);
      void loadStatus();
    }
  }, [toast, loadStatus]);

  const pause = () => {
    runIdRef.current++; // حلقهٔ در جریان بعد از گامِ فعلی می‌ایستد
    setPaused(true);
    setRunning(false);
  };

  const totalImgs = (progress?.total ?? 0) + (status?.totalRemote ?? 0);
  const doneImgs = progress?.done ?? 0;
  const pct = totalImgs > 0 ? Math.round((doneImgs / totalImgs) * 100) : 0;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      {/* ── وضعیت ── */}
      <section className="rounded-xl border bg-card p-4">
        <div className="mb-3 flex items-center gap-2">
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
        </div>
        {statusErr ? (
          <p className="text-xs leading-6 text-destructive">{statusErr}</p>
        ) : !status ? (
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" /> در حال خواندن وضعیت…
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            <div className="rounded-lg bg-muted p-2.5">
              <p className="text-[10px] text-muted-foreground">فایل‌های دیسک</p>
              <p className="font-bold">{(status.totalFiles ?? 0).toLocaleString('fa-IR')}</p>
            </div>
            <div className="rounded-lg bg-muted p-2.5">
              <p className="text-[10px] text-muted-foreground">تامبنیل باکت قدیمی</p>
              <p className="font-bold">{(status.totalRemote ?? 0).toLocaleString('fa-IR')}</p>
            </div>
            <div className="rounded-lg bg-muted p-2.5">
              <p className="text-[10px] text-muted-foreground">فیلدهای پایش‌شده</p>
              <p className="font-bold" dir="ltr">{(status.collections ?? []).length}</p>
            </div>
            <div className="rounded-lg bg-muted p-2.5">
              <p className="text-[10px] text-muted-foreground">وضعیت</p>
              <p className="font-bold">{status.finishedAt ? 'کامل شده' : 'در انتظار/ناقص'}</p>
            </div>
          </div>
        )}
        <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
          فایل‌های اصلی روی سرور پارس‌پک <b>حذف نمی‌شوند</b> — نسخهٔ WebP کنارشان نوشته و به
          باکت آروان آپلود می‌شود (ذخیرهٔ دوگانه = بک‌آپ). URLها در DB به مسیر نسبی
          <span dir="ltr" className="mx-1 font-mono">/uploads/…webp</span>
          بازنویسی می‌شوند و سوییچ arvan/local از .env فرانت انجام می‌شود.
        </p>
      </section>

      {/* ── تست کیفیت با آخرین آگهی ── */}
      <section className="rounded-xl border bg-card p-4">
        <div className="mb-3 flex items-center gap-2">
          <FlaskConical className="text-primary" size={18} />
          <h2 className="text-sm font-extrabold">تست کیفیت — آخرین آگهی دیتابیس (بدون تغییر DB)</h2>
          <Button size="sm" variant="outline" className="ms-auto h-8 gap-1.5 rounded-md" disabled={testing} onClick={() => void runTest()}>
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
          بعد از جابه‌جا کردن اسلایدرها، «اجرای تست» را دوباره بزنید — عدد ذخیره و ملاک مهاجرت می‌شود.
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
            <p className="text-[11px] text-muted-foreground">
              تصویرِ «بعد» مستقیم از باکت آروان می‌آید — کیفیت چشمی را همین‌جا مقایسه کنید؛ اگر افت
              محسوس بود کیفیت را بالا ببرید و دوباره تست کنید.
            </p>
          </div>
        )}
      </section>

      {/* ── مهاجرت ── */}
      <section className="rounded-xl border bg-card p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <CloudUpload className="text-primary" size={18} />
          <h2 className="text-sm font-extrabold">مهاجرت/همگام‌سازی تصاویر</h2>
          {running ? (
            <Button size="sm" variant="outline" className="ms-auto h-8 gap-1.5 rounded-md" onClick={pause}>
              <Pause className="size-3.5" /> توقف
            </Button>
          ) : (
            <Button size="sm" className="ms-auto h-8 gap-1.5 rounded-md" onClick={() => void runLoop()}>
              <Play className="size-3.5" />
              {progress && progress.done > 0 ? 'ادامهٔ مهاجرت' : 'شروع مهاجرت'}
            </Button>
          )}
        </div>

        {progress && totalImgs > 0 && (
          <div className="mb-3">
            <div className="mb-1 flex justify-between text-[11px] font-bold">
              <span>
                {doneImgs.toLocaleString('fa-IR')} از {totalImgs.toLocaleString('fa-IR')}
                {progress.failed > 0 && <span className="ms-2 text-destructive">({progress.failed.toLocaleString('fa-IR')} خطا)</span>}
              </span>
              <span>{pct.toLocaleString('fa-IR')}٪</span>
            </div>
            <Progress value={pct} className="h-2" />
          </div>
        )}

        {progress?.finished && (
          <p className="mb-3 flex items-center gap-2 rounded-lg bg-emerald-50 p-2.5 text-xs font-bold text-emerald-700">
            <CheckCircle2 size={15} /> مهاجرت کامل شده — از این پس فقط فایل‌های جدید (آپلودها/ایمپورت باسکول) با همین دکمه همگام می‌شوند.
          </p>
        )}

        <ul className="max-h-52 overflow-auto rounded-lg bg-muted/60 p-2 font-mono text-[10.5px] leading-5" dir="ltr">
          {log.length === 0 && <li className="text-center text-muted-foreground" dir="rtl">هنوز چیزی پردازش نشده — «شروع مهاجرت» را بزن.</li>}
          {log.map((l, i) => (
            <li key={i} className={l.startsWith('خطا') ? 'text-destructive' : undefined}>{l}</li>
          ))}
        </ul>

        <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-5 text-muted-foreground">
          <AlertTriangle size={13} className="mt-0.5 shrink-0 text-amber-500" />
          اگر وسط کار سرور ری‌استارت یا اینترنت قطع شد، هیچ چیزی از بین نمی‌رود — دکمه را دوباره
          بزنید؛ از همان فایلی که مانده ادامه می‌گیرد (فایل‌های تمام‌شده رد می‌شوند). بعد از هر
          ایمپورت باسکول هم همین دکمه کافی است — فقط تصاویر نرسیده پردازش می‌شوند.
        </p>
      </section>
    </div>
  );
}
