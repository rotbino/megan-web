'use client';

/**
 * ─── بک‌آپ و ری‌استور — سیستم لوکال (۲۹-۱۲ — خواستهٔ مالک) ────────────────────
 *
 * «بک‌آپ‌ها چه کلی و چه جزئی از پنل سایت (imach.ir/admin/backup) گرفته می‌شوند؛
 * ری‌استورها روی سیستم لوکال من (localhost/admin/backup-restore) — با یکی دو
 * دکمه، بدون کارهای پیچیدهٔ ترمینالی.»
 *
 * این صفحه عمداً بیرون از پوستهٔ داشبورد است (بدون گارد نشست): بار اول که
 * مونگوی لوکال خالی است هم باید باز شود — بک‌اند در حالت «بوت‌استرپ» اجازه
 * می‌دهد (IMCH_RESTORE_ENABLED=1 + هیچ کاربری در DB). بعد از اولین فول
 * ری‌استور، با همان اکانت ادمین سایت وارد می‌شوید یا توکن بک‌آپ را همین‌جا
 * می‌چسبانید.
 *
 * سه کار با سه دکمه:
 *  ۱) آپلود فایل بک‌آپ سایت + «اعمال روی دیتابیس لوکال» (باندل کامل ⇒ چک‌باکس
 *     «پاک‌سازی کامل» پیش‌فرض روشن — دیتای قبلی کاملاً جایگزین می‌شود؛
 *     افزایشی ⇒ فقط تغییرات + تصاویر جدید)
 *  ۲) «همگام‌سازی تصاویر» — بدون باندل؛ فقط فایل‌های غایب را از سایت می‌گیرد
 *  ۳) «همگام‌سازی یک‌کلیکی با سرور» — بدون آپلود؛ باندل افزایشیِ سرور را
 *     می‌گیرد و همان‌جا اعمال می‌کند (روزانه همین یکی کافی است)
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CloudDownload,
  Database,
  DatabaseBackup,
  FileImage,
  HardDriveDownload,
  Info,
  KeyRound,
  Loader2,
  Package,
  Server,
  Upload,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { toFa, timeAgoFa } from '@/lib/format';
import {
  clearLocalBackupToken,
  fetchAdminRestoreInfo,
  fetchAdminRestoreJob,
  fetchAdminRestoreStatus,
  getLocalBackupToken,
  setLocalBackupToken,
  startAdminRestore,
  startAdminRestoreFilesSync,
  startAdminRestorePull,
  uploadAdminRestoreBundle,
  type AdminBackupBundle,
  type AdminRestoreBundleSummary,
  type AdminRestoreInfo,
  type AdminRestoreJob,
  type AdminRestoreStatus,
} from '@/lib/admin/api';

/** بایت → خوانا (همان الگوی صفحهٔ بک‌آپ) */
const bytesFa = (b: number): string => {
  if (!b) return '۰';
  if (b >= 1024 ** 3) return `${toFa(+(b / 1024 ** 3).toFixed(1))} گیگابایت`;
  if (b >= 1024 ** 2) return `${toFa(+(b / 1024 ** 2).toFixed(1))} مگابایت`;
  if (b >= 1024) return `${toFa(+(b / 1024).toFixed(0))} کیلوبایت`;
  return `${toFa(b)} بایت`;
};

const faDate = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('fa-IR', { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return iso;
  }
};

/** برچسب فارسی فازهای جاب (restore/files/pull) */
const phaseFa = (job: AdminRestoreJob | null): string => {
  if (!job) return '';
  if (job.status === 'done') return 'تمام شد';
  if (job.status === 'error') return 'خطا';
  switch (job.phase) {
    case 'starting':
      return 'شروع…';
    case 'wipe':
      return 'پاک‌سازی کامل — دراپ کالکشن‌های قبلی…';
    case 'prune':
      return 'حذف اسنادِ حذف‌شده روی سرور…';
    case 'heal':
      return 'خودترمیمی — مقایسهٔ مهر زمانی با سرور…';
    case 'files':
      return 'همگام‌سازی تصاویر…';
    case 'report':
      return 'راستی‌آزمایی شمار اسناد…';
    case 'remote-info':
      return 'اتصال به سرور…';
    case 'remote-prepare':
      return 'ساخت باندل روی سرور…';
    case 'download':
      return 'دانلود باندل…';
    default:
      return 'در حال اعمال…';
  }
};

export default function AdminBackupRestorePage() {
  const { toast } = useToast();
  const [status, setStatus] = useState<AdminRestoreStatus | null>(null);
  const [info, setInfo] = useState<AdminRestoreInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [tokenDraft, setTokenDraft] = useState('');
  const [booting, setBooting] = useState(true);

  // آپلود
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploaded, setUploaded] = useState<{
    bundle: AdminBackupBundle;
    manifest: AdminRestoreBundleSummary;
  } | null>(null);

  // گزینه‌های اعمال
  const [wipe, setWipe] = useState(true);
  const [skipFiles, setSkipFiles] = useState(false);
  const [pruneFiles, setPruneFiles] = useState(false);
  const [fullPull, setFullPull] = useState(false);

  // جاب
  const [job, setJob] = useState<AdminRestoreJob | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const running = job?.status === 'running';

  useEffect(
    () => () => {
      if (pollRef.current) clearInterval(pollRef.current);
    },
    [],
  );

  /** وضعیت + اطلاعات (توکن لوکال را هم می‌فرستد؛ 401 یعنی توکن/لاگین لازم) */
  const refresh = useCallback(async () => {
    try {
      const st = await fetchAdminRestoreStatus();
      setStatus(st);
      if (st.enabled) {
        try {
          const inf = await fetchAdminRestoreInfo();
          setInfo(inf);
          setInfoError(null);
        } catch (e) {
          setInfo(null);
          setInfoError(e instanceof Error ? e.message : 'خواندن وضعیت ناموفق بود.');
        }
      }
    } catch {
      setStatus(null);
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  /** شروع جاب + نظرسنجی */
  const beginJob = async (start: () => Promise<{ jobId: string }>) => {
    if (running) return;
    setJob(null);
    try {
      const { jobId } = await start();
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = setInterval(async () => {
        try {
          const j = await fetchAdminRestoreJob(jobId);
          setJob(j);
          if (j.status !== 'running') {
            if (pollRef.current) clearInterval(pollRef.current);
            void refresh();
            if (j.status === 'error') {
              toast({ description: j.error ?? 'عملیات شکست خورد.', variant: 'destructive' });
            } else if (j.result && !j.result.ok) {
              toast({
                description: 'اعمال شد ولی برخی کالکشن‌ها هم‌شمار سرور نیستند — یک بار دیگر بزنید.',
                variant: 'destructive',
              });
            }
          }
        } catch (e) {
          if (pollRef.current) clearInterval(pollRef.current);
          setJob((prev) =>
            prev?.status === 'running'
              ? { ...prev, status: 'error', error: e instanceof Error ? e.message : 'خطای نظرسنجی' }
              : prev,
          );
        }
      }, 1500);
    } catch (e) {
      toast({ description: e instanceof Error ? e.message : 'شروع عملیات ناموفق بود.', variant: 'destructive' });
    }
  };

  const doUpload = async () => {
    if (!file || uploading) return;
    setUploading(true);
    setUploadPct(0);
    try {
      const up = await uploadAdminRestoreBundle(file, (f) => setUploadPct(Math.round(f * 100)));
      setUploaded(up);
      setWipe(up.manifest.full); // باندل کامل ⇒ پیش‌فرض پاک‌سازی کامل
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      toast({
        description: `باندل آپلود شد — ${toFa(up.manifest.docs)} سند، ${up.manifest.full ? 'کامل' : 'افزایشی'}.`,
      });
      void refresh();
    } catch (e) {
      toast({ description: e instanceof Error ? e.message : 'آپلود ناموفق بود.', variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const doApply = (id: string) => beginJob(() => startAdminRestore(id, { wipe, skipFiles, pruneFiles }));

  const disabled = running || uploading;

  // ─── رندر ───────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
        {/* سربرگ */}
        <div>
          <h1 className="flex items-center gap-2 text-base font-extrabold">
            <HardDriveDownload size={18} className="text-primary" />
            بک‌آپ و ری‌استور — سیستم لوکال
          </h1>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            فایل بک‌آپ را از پنل سایت (imach.ir/admin/backup) می‌گیرید و همین‌جا با یک دکمه روی دیتابیس
            لوکال اعمال می‌کنید — بدون هیچ دستور ترمینالی. این صفحه فقط روی سیستم خودتان فعال است.
          </p>
        </div>

        {booting ? (
          <div className="space-y-3">
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
          </div>
        ) : !status?.enabled ? (
          <DisabledCard message={status?.message ?? null} />
        ) : (
          <>
            {/* کارت‌های وضعیت لوکال */}
            {infoError && !info ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs leading-6 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300">
                <p className="flex items-center gap-1.5 font-bold">
                  <KeyRound size={14} /> دسترسی لازم است
                </p>
                <p className="mt-1">{infoError}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Input
                    dir="ltr"
                    placeholder="توکن بک‌آپ (از پنل سایت ← بک‌آپ و همگام‌سازی)"
                    className="h-10 w-full max-w-md rounded-md font-mono text-xs"
                    value={tokenDraft}
                    onChange={(e) => setTokenDraft(e.target.value)}
                  />
                  <Button
                    size="sm"
                    className="h-10 rounded-md"
                    disabled={!tokenDraft.trim()}
                    onClick={() => {
                      setLocalBackupToken(tokenDraft.trim());
                      setTokenDraft('');
                      void refresh();
                    }}
                  >
                    ذخیره و ادامه
                  </Button>
                  {getLocalBackupToken() && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-10 rounded-md"
                      onClick={() => {
                        clearLocalBackupToken();
                        void refresh();
                      }}
                    >
                      حذف توکن ذخیره‌شده
                    </Button>
                  )}
                </div>
                <p className="mt-2 text-[10.5px] text-muted-foreground">
                  بعد از اولین ری‌استور، می‌توانید به‌جای توکن با همان اکانت ادمین سایت وارد پنل لوکال شوید.
                </p>
              </div>
            ) : info ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border bg-card p-4">
                  <Database size={17} className="text-muted-foreground" />
                  <p className="mt-2 font-num text-xl font-black leading-7">{toFa(info.local.objects)}</p>
                  <p className="mt-0.5 text-[11px] font-bold leading-4">سند در دیتابیس لوکال</p>
                  <p className="mt-1 truncate text-[10.5px] leading-4 text-muted-foreground" title={info.local.database}>
                    {info.local.ok ? info.local.database : info.local.error ?? 'بدون اتصال'}
                  </p>
                </div>
                <div className="rounded-xl border bg-card p-4">
                  <FileImage size={17} className="text-muted-foreground" />
                  <p className="mt-2 font-num text-xl font-black leading-7">{toFa(info.local.files.count)}</p>
                  <p className="mt-0.5 text-[11px] font-bold leading-4">فایل/تصویر ثبت‌شده</p>
                  <p className="mt-1 text-[10.5px] leading-4 text-muted-foreground">
                    {bytesFa(info.local.files.totalBytes)} — پوشهٔ uploads لوکال
                  </p>
                </div>
                <div className="rounded-xl border bg-card p-4">
                  <Package size={17} className="text-muted-foreground" />
                  <p className="mt-2 text-base font-black leading-7">
                    {info.lastSync ? timeAgoFa(info.lastSync.snapshotAt) : 'هنوز ری‌استوری نیست'}
                  </p>
                  <p className="mt-0.5 text-[11px] font-bold leading-4">آخرین همگام‌سازی این سیستم</p>
                  <p className="mt-1 text-[10.5px] leading-4 text-muted-foreground">
                    {info.lastSync
                      ? `${faDate(info.lastSync.appliedAt)} — ${toFa(info.lastSync.upserted)} سند`
                      : 'اولین باندل، «کامل» اعمال می‌شود'}
                  </p>
                </div>
              </div>
            ) : null}

            {/* ۱ — آپلود و اعمال */}
            <div className="rounded-xl border bg-card p-4">
              <p className="flex items-center gap-1.5 text-sm font-extrabold">
                <Upload size={16} className="text-primary" />
                ۱ — آپلود فایل بک‌آپ سایت و اعمال
              </p>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                فایل <span dir="ltr" className="font-mono">imch-backup-….tar.gz</span> را که از پنل سایت دانلود
                کرده‌اید انتخاب کنید. باندلِ «کامل» همهٔ دیتا را دارد (پاک‌سازی کامل)؛ باندلِ «افزایشی» فقط
                تغییرات از آخرین بک‌آپ + تصاویر جدید را می‌آورد.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <label
                  className={`inline-flex h-10 cursor-pointer items-center rounded-md border px-4 text-xs font-bold leading-none ${
                    disabled ? 'pointer-events-none opacity-50' : 'hover:bg-secondary/60'
                  }`}
                  title="فایل بک‌آپ tar.gz از پنل سایت"
                >
                  <Upload size={14} className="me-1.5" />
                  {file ? file.name : 'انتخاب فایل بک‌آپ…'}
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".gz,.tgz,application/gzip"
                    className="hidden"
                    onChange={(e) => {
                      setFile(e.target.files?.[0] ?? null);
                      setUploaded(null);
                    }}
                    disabled={disabled}
                  />
                </label>
                <Button className="h-10 rounded-md" disabled={!file || disabled} onClick={() => void doUpload()}>
                  {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                  {uploading ? 'در حال آپلود…' : 'آپلود باندل'}
                </Button>
              </div>
              {uploading && (
                <div className="mt-2 max-w-sm">
                  <Progress value={uploadPct} className="h-2" />
                  <p className="mt-1 text-[10.5px] text-muted-foreground">{toFa(uploadPct)}٪ آپلود شد</p>
                </div>
              )}

              {/* خلاصهٔ باندل آپلودشده + اعمال */}
              {uploaded && (
                <div className="mt-3 rounded-lg border bg-secondary/30 p-3">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold leading-5">
                    <Check size={14} className="text-emerald-600" />
                    <span dir="ltr" className="font-mono">
                      {uploaded.bundle.file}
                    </span>
                    <span className="text-muted-foreground">— {bytesFa(uploaded.bundle.bytes)}</span>
                    <span
                      className={
                        uploaded.manifest.full
                          ? 'rounded bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary'
                          : 'rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground'
                      }
                    >
                      {uploaded.manifest.full ? 'کامل' : 'افزایشی'}
                    </span>
                    <span className="text-muted-foreground">
                      — {toFa(uploaded.manifest.docs)} سند — اسنپ‌شات {faDate(uploaded.manifest.snapshotAt)}
                    </span>
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px]">
                    <label className="flex items-center gap-1.5">
                      <Checkbox checked={wipe} onCheckedChange={(v) => setWipe(v === true)} />
                      پاک‌سازی کامل (دیتای قبلی حذف و جایگزین می‌شود)
                    </label>
                    <label className="flex items-center gap-1.5">
                      <Checkbox checked={pruneFiles} onCheckedChange={(v) => setPruneFiles(v === true)} />
                      حذف فایل‌های اضافی لوکال
                    </label>
                    <label className="flex items-center gap-1.5">
                      <Checkbox checked={skipFiles} onCheckedChange={(v) => setSkipFiles(v === true)} />
                      بدون همگام‌سازی تصاویر
                    </label>
                  </div>
                  <Button
                    className="mt-3 h-10 rounded-md px-6 font-bold"
                    disabled={disabled}
                    onClick={() => void doApply(uploaded.bundle.id)}
                  >
                    {running ? <Loader2 size={15} className="animate-spin" /> : <DatabaseBackup size={15} />}
                    اعمال روی دیتابیس لوکال
                  </Button>
                </div>
              )}

              {/* باندل‌های موجود روی همین سیستم */}
              {info && info.bundles.length > 0 && (
                <div className="mt-4">
                  <p className="text-[11px] font-extrabold">باندل‌های موجود روی این سیستم</p>
                  <ul className="mt-2 divide-y">
                    {info.bundles.map((b) => (
                      <li
                        key={`${b.id}-${b.createdAt}`}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                      >
                        <div className="min-w-0">
                          <p dir="ltr" className="truncate text-left font-mono text-[11px] font-bold">
                            {b.file}
                          </p>
                          <p className="mt-0.5 text-[10.5px] leading-4 text-muted-foreground">
                            {faDate(b.createdAt)} — {toFa(b.docs)} سند — {bytesFa(b.bytes)}
                            {b.since ? ' — افزایشی' : ' — کامل'}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 shrink-0 rounded-md text-[11px]"
                          disabled={disabled}
                          onClick={() => {
                            setWipe(b.since == null);
                            void doApply(b.id);
                          }}
                        >
                          <DatabaseBackup size={13} />
                          اعمال
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* ۲ — تصاویر */}
            <div className="rounded-xl border bg-card p-4">
              <p className="flex items-center gap-1.5 text-sm font-extrabold">
                <FileImage size={16} className="text-primary" />
                ۲ — همگام‌سازی تصاویر
              </p>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                بدون باندل — از جدول Fileِ موجود، فقط فایل‌هایی را که روی دیسک لوکال نیستند از سایت دانلود
                می‌کند (۸ دانلود موازی). بار اول همهٔ تصاویر را می‌گیرد؛ دفعات بعد فقط جدیدها.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                  className="h-10 rounded-md"
                  disabled={disabled}
                  onClick={() => void beginJob(() => startAdminRestoreFilesSync(pruneFiles))}
                >
                  {running ? <Loader2 size={15} className="animate-spin" /> : <FileImage size={15} />}
                  شروع همگام‌سازی تصاویر
                </Button>
                <label className="flex items-center gap-1.5 text-[11px]">
                  <Checkbox checked={pruneFiles} onCheckedChange={(v) => setPruneFiles(v === true)} />
                  حذف فایل‌های اضافی لوکال
                </label>
              </div>
            </div>

            {/* ۳ — یک‌کلیکی با سرور */}
            <div className="rounded-xl border bg-card p-4">
              <p className="flex items-center gap-1.5 text-sm font-extrabold">
                <CloudDownload size={16} className="text-primary" />
                ۳ — همگام‌سازی یک‌کلیکی با سرور (روزانه)
              </p>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                بدون آپلود فایل: سرور باندلِ افزایشی از آخرین همگام‌سازی همین سیستم می‌سازد، دانلود و اعمال
                می‌شود — تصاویر جدید هم خودکار می‌آیند. برای هر روز فقط همین دکمه کافی است.
              </p>
              {!info?.api.tokenConfigured && (
                <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  فعال نیست — در فایل .env بک‌اند لوکال این دو خط را بگذارید و بک‌اند را ری‌استارت کنید:
                  <span dir="ltr" className="font-mono">
                    IMCH_API_URL و IMCH_BACKUP_TOKEN
                  </span>{' '}
                  (توکن از پنل سایت ← بک‌آپ و همگام‌سازی).
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                  className="h-10 rounded-md"
                  disabled={disabled || !info?.api.tokenConfigured}
                  onClick={() => void beginJob(() => startAdminRestorePull(fullPull))}
                >
                  {running ? <Loader2 size={15} className="animate-spin" /> : <CloudDownload size={15} />}
                  همگام‌سازی با سرور
                </Button>
                <label className="flex items-center gap-1.5 text-[11px]">
                  <Checkbox checked={fullPull} onCheckedChange={(v) => setFullPull(v === true)} />
                  کامل (بار اول یا بازسازی از صفر)
                </label>
              </div>
            </div>

            {/* جاب در جریان / نتیجه */}
            {job && <JobPanel job={job} />}

            {/* راهنمای سه‌قدمی */}
            <div className="rounded-xl border bg-card p-4 text-[11px] leading-6">
              <p className="flex items-center gap-1.5 text-sm font-extrabold">
                <Info size={16} className="text-primary" />
                این صفحه چطور کار می‌کند؟
              </p>
              <ol className="mt-2 space-y-1.5">
                <li>
                  <b>۱)</b> از پنل سایت (imach.ir/admin/backup) «تهیه بک‌آپ» را بزنید — فایل بک‌آپ دانلود
                  می‌شود.
                </li>
                <li>
                  <b>۲)</b> همان فایل را بالای همین صفحه آپلود و «اعمال» کنید. بار اول باندل «کامل» است و
                  دیتابیس لوکال را دقیقاً معادل سرور می‌کند.
                </li>
                <li>
                  <b>۳)</b> روزهای بعد یا دوباره از سایت فایل بگیرید و افزایشی اعمال کنید، یا فقط دکمهٔ
                  «همگام‌سازی یک‌کلیکی» را همین‌جا بزنید.
                </li>
              </ol>
              <p className="mt-2 text-[10.5px] text-muted-foreground">
                اعمال ایدمپوتنت است — چند بار اجرا کردن ضرری ندارد. اسنادِ حذف‌شده روی سرور از لوکال هم پاک
                می‌شوند و در پایان شمار اسناد هر کالکشن راستی‌آزمایی می‌شود.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** حالت غیرفعال — روی سرور آنلاین یا قبل از ست‌کردن env لوکال */
function DisabledCard({ message }: { message: string | null }) {
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-500/40 dark:bg-amber-500/10">
      <p className="flex items-center gap-1.5 text-sm font-extrabold text-amber-800 dark:text-amber-300">
        <AlertTriangle size={16} />
        ری‌استور روی این سرور فعال نیست
      </p>
      <p className="mt-2 text-xs leading-6 text-amber-800 dark:text-amber-200">
        {message ??
          'این صفحه فقط روی «سیستم لوکال» کار می‌کند تا «پاک‌سازی کامل» هرگز روی دیتای زندهٔ سرور ممکن نباشد.'}
      </p>
      <p className="mt-3 text-xs leading-6">برای فعال‌سازی روی سیستم خودتان:</p>
      <ol className="mt-1 space-y-1 text-[11px] leading-6">
        <li>
          <b>۱)</b> ریپوی بک‌اند را روی سیستم‌تان داشته باشید (git pull) و مونگوی لوکال را روشن کنید.
        </li>
        <li>
          <b>۲)</b> در فایل <span dir="ltr" className="font-mono">.env</span> بک‌اند (پروفایل local):
          <pre dir="ltr" className="mt-1.5 overflow-x-auto rounded-lg border bg-secondary/50 p-2.5 text-left font-mono text-[10.5px] leading-5">
{`APP_PROFILE=local
IMCH_RESTORE_ENABLED=1
IMCH_API_URL=https://imach.ir/api
IMCH_BACKUP_TOKEN=<توکن از پنل سایت>`}
          </pre>
        </li>
        <li>
          <b>۳)</b> بک‌اند را بالا بیاورید (<span dir="ltr" className="font-mono">npm run dev</span> یا{' '}
          <span dir="ltr" className="font-mono">npm run build && npm start</span>)، فرانت را هم{' '}
          <span dir="ltr" className="font-mono">npm run dev</span> — بعد همین آدرس را روی{' '}
          <span dir="ltr" className="font-mono">localhost</span> باز کنید.
        </li>
      </ol>
      <p className="mt-3 text-[10.5px] leading-5 text-muted-foreground">
        گرفتن بک‌آپ همیشه از پنل سایت انجام می‌شود: imach.ir/admin/backup
      </p>
    </div>
  );
}

/** پنل پیشرفت/نتیجهٔ جاب — restore و files و pull */
function JobPanel({ job }: { job: AdminRestoreJob }) {
  const running = job.status === 'running';
  const { progress: p, result } = job;
  const collPct =
    p.collectionsTotal > 0 ? Math.round((p.collectionsDone / p.collectionsTotal) * 100) : null;
  const filePct = p.filesTotal > 0 ? Math.round((p.filesDone / p.filesTotal) * 100) : null;
  const remote = p.remote;

  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="flex items-center gap-1.5 text-sm font-extrabold">
        {running ? (
          <Loader2 size={16} className="animate-spin text-primary" />
        ) : (
          <Server size={16} className="text-primary" />
        )}
        {job.kind === 'restore' ? 'اعمال باندل' : job.kind === 'files' ? 'همگام‌سازی تصاویر' : 'همگام‌سازی با سرور'}
      </p>

      <p className="mt-1.5 text-[11px] font-bold leading-5">{phaseFa(job)}</p>

      {/* پیشرفت سرور (pull) */}
      {running && remote && job.kind === 'pull' && (
        <p className="mt-1 text-[10.5px] leading-5 text-muted-foreground">
          سرور:{' '}
          {remote.currentCollection
            ? `«${remote.currentCollection}» (${toFa(remote.collectionsDone)} از ${toFa(remote.collectionsTotal)})`
            : 'اتصال/بسته‌بندی'}
          {remote.docsFound > 0 ? ` — ${toFa(remote.docsFound)} سند دلتا` : ''}
        </p>
      )}

      {/* کالکشن‌ها */}
      {collPct !== null && (
        <div className="mt-2">
          <Progress value={collPct} className="h-2" />
          <p className="mt-1 text-[10.5px] text-muted-foreground">
            {toFa(p.collectionsDone)} از {toFa(p.collectionsTotal)} کالکشن
            {p.currentCollection ? ` — ${p.currentCollection}` : ''}
          </p>
        </div>
      )}

      {/* فایل‌ها */}
      {filePct !== null && (
        <div className="mt-2">
          <Progress value={filePct} className="h-2" />
          <p className="mt-1 text-[10.5px] text-muted-foreground">
            {toFa(p.filesDone)} از {toFa(p.filesTotal)} فایل
            {p.filesErrors ? ` — ${toFa(p.filesErrors)} خطا` : ''}
          </p>
        </div>
      )}

      {/* گزارش نهایی */}
      {result && p.report.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-[10.5px]">
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="px-2 py-1.5 text-start font-bold">کالکشن</th>
                <th className="px-2 py-1.5 text-start font-bold">لوکال</th>
                <th className="px-2 py-1.5 text-start font-bold">سرور</th>
                <th className="px-2 py-1.5 text-start font-bold">وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {p.report.map((r) => (
                <tr key={r.coll} className="border-b last:border-0">
                  <td className="px-2 py-1.5 text-start font-mono" dir="ltr">
                    {r.coll}
                  </td>
                  <td className="px-2 py-1.5 text-start font-num">{toFa(r.local)}</td>
                  <td className="px-2 py-1.5 text-start font-num">{toFa(r.server)}</td>
                  <td className="px-2 py-1.5 text-start">{r.local === r.server ? '✅' : '⚠️'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* نتیجه */}
      {job.status === 'done' && result && (
        <p
          className={`mt-3 flex flex-wrap items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-bold leading-5 ${
            result.ok
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300'
              : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300'
          }`}
        >
          {result.ok ? <Check size={14} className="shrink-0" /> : <AlertTriangle size={14} className="shrink-0" />}
          {/* جاب «files» سندی upsert نمی‌کند — جمع‌بندی آن باید فایل‌محور باشد
              نه «0 سند اعمال شد» که مالک را گمراه می‌کرد (گزارش ۲۹-۱۲). */}
          {job.kind === 'files'
            ? `تمام شد — ${toFa(result.filesDone)} فایل آماده شد${
                result.filesErr ? `، ${toFa(result.filesErr)} خطا` : ''
              }`
            : `تمام شد — ${toFa(result.upserted)} سند اعمال شد`}
          {result.healed ? `، ${toFa(result.healed)} التیام از سرور` : ''}
          {job.kind !== 'files' && result.filesDone ? `، ${toFa(result.filesDone)} فایل` : ''}
          {result.wiped ? ' — با پاک‌سازی کامل' : ''}
          {!result.ok && ' — برخی شمار‌ها فرق دارد؛ یک بار دیگر اعمال کنید.'}
        </p>
      )}
      {job.status === 'error' && (
        <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-[11px] leading-5 text-destructive">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          {job.error ?? 'خطای ناشناخته'}
        </p>
      )}

      {/* لاگ */}
      {job.log.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-[10.5px] font-bold text-muted-foreground">
            جزئیات اجرا ({toFa(job.log.length)} خط)
          </summary>
          <pre className="mt-1.5 max-h-52 overflow-auto rounded-lg border bg-secondary/40 p-2.5 text-[10px] leading-5" dir="rtl">
            {job.log.slice(-80).join('\n')}
          </pre>
        </details>
      )}
    </div>
  );
}
