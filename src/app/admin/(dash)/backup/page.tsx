'use client';

/**
 * ─── بک‌آپ و همگام‌سازی (۲۸-۱۲ عصر — خواستهٔ مالک) ─────────────────────────────
 *
 * «با زدن دکمه، دیتابیس لوکال کاملاً معادل دیتابیس آنلاین بشه — بدون اینکه
 * هر بار از کل دیتابیس بک‌آپ بگیرم؛ فقط تغییرات (ثبت‌نام‌های جدید، آگهی‌ها،
 * تصاویر) منتقل بشه.»
 *
 * معماری صفحه:
 *  • دکمهٔ «تهیه بک‌آپ» روی سرور باندلِ افزایشی می‌سازد (اسناد تغییر یافته از
 *    چک‌پوینت آخر + فهرست کامل idها + ایندکس‌ها) و مرورگر آن را دانلود
 *    می‌کند — باندل‌های بعدی فقط دلتا هستند (حجم کوچک).
 *  • اعمال روی سیستم مالک با یک دستور: `npm run backup:restore -- <باندل>`
 *    یا یک‌فرمانی `npm run backup:pull` (توکن همین صفحه) — upsert دلتا +
 *    حذف اسنادِ حذف‌شده + دانلود تصاویر جدید از CDN ⇒ مونگوی لوکال و
 *    پوشهٔ uploads دقیقاً معادل سرور.
 *  • «انتقال کامل Atlas→لوکال» قدیمی (تسک ۳۳) برای کپی کامل یک‌جای روی
 *    همان ماشینِ بک‌اند سر جایش است؛ کاربرد روزمره این صفحه است.
 */

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  Copy,
  Database,
  DatabaseBackup,
  Download,
  FileImage,
  HardDriveDownload,
  KeyRound,
  Loader2,
  Package,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import {
  downloadAdminBackupBundle,
  fetchAdminBackupBundles,
  fetchAdminBackupInfo,
  fetchAdminBackupJob,
  fetchAdminBackupToken,
  prepareAdminBackup,
  rotateAdminBackupToken,
  type AdminBackupPrepareJob,
} from '@/lib/admin/api';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { toFa, timeAgoFa } from '@/lib/format';

/** بایت → خوانا */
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

type Phase = 'idle' | 'preparing' | 'downloading' | 'done' | 'error';

export default function AdminBackupPage() {
  const { toast } = useToast();
  const infoQuery = useQuery({ queryKey: ['admin-backup-info'], queryFn: fetchAdminBackupInfo });
  const bundlesQuery = useQuery({ queryKey: ['admin-backup-bundles'], queryFn: fetchAdminBackupBundles });
  const tokenQuery = useQuery({ queryKey: ['admin-backup-token'], queryFn: fetchAdminBackupToken });

  const [phase, setPhase] = useState<Phase>('idle');
  const [job, setJob] = useState<AdminBackupPrepareJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (pollRef.current) clearInterval(pollRef.current);
    },
    [],
  );

  const info = infoQuery.data;
  const bundles = bundlesQuery.data?.items ?? [];

  const startBackup = async (full: boolean) => {
    if (phase === 'preparing' || phase === 'downloading') return;
    setPhase('preparing');
    setError(null);
    setJob(null);
    try {
      const since = full ? null : (info?.checkpoint?.at ?? null);
      const { jobId } = await prepareAdminBackup(since);
      pollRef.current = setInterval(async () => {
        try {
          const j = await fetchAdminBackupJob(jobId);
          setJob(j);
          if (j.status === 'error') {
            if (pollRef.current) clearInterval(pollRef.current);
            setError(j.error ?? 'ساخت باندل شکست خورد.');
            setPhase('error');
          } else if (j.status === 'done' && j.bundleId) {
            if (pollRef.current) clearInterval(pollRef.current);
            setPhase('downloading');
            try {
              await downloadAdminBackupBundle(j.bundleId, `imch-backup-${j.bundleId}.tar.gz`);
              setPhase('done');
              await Promise.all([infoQuery.refetch(), bundlesQuery.refetch()]);
              toast({
                description: `باندل آماده و دانلود شد — ${toFa(j.docsFound)} سند تغییر یافته.`,
              });
            } catch (e) {
              setError(e instanceof Error ? e.message : 'دانلود ناموفق بود — از فهرست پایین دوباره بگیرید.');
              setPhase('error');
              await bundlesQuery.refetch();
            }
          }
        } catch (e) {
          if (pollRef.current) clearInterval(pollRef.current);
          setError(e instanceof Error ? e.message : 'خطای نظرسنجی پیشرفت.');
          setPhase('error');
        }
      }, 2000);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'شروع بک‌آپ ناموفق بود.');
      setPhase('error');
    }
  };

  const busy = phase === 'preparing' || phase === 'downloading';
  const hasCheckpoint = !!info?.checkpoint?.at;
  const collCount = info?.collections.filter((c) => c.type === 'collection').length ?? 0;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-base font-extrabold">بک‌آپ و همگام‌سازی</h1>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          تهیهٔ بک‌آپ (کامل یا فقط تغییرات) از همین صفحه — ری‌استور روی سیستم لوکال در صفحهٔ{' '}
          <Link href="/admin/backup-restore" className="font-bold text-primary hover:underline">
            بک‌آپ و ری‌استور
          </Link>{' '}
          با یکی دو دکمه انجام می‌شود.
        </p>
      </div>

      {/* کارت‌های وضعیت */}
      {infoQuery.isLoading || !info ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border bg-card p-4">
            <Database size={17} className="text-muted-foreground" />
            <p className="mt-2 font-num text-xl font-black leading-7">{toFa(info.source.objects)}</p>
            <p className="mt-0.5 text-[11px] font-bold leading-4">سند در {toFa(collCount)} کالکشن</p>
            <p className="mt-1 truncate text-[10.5px] leading-4 text-muted-foreground" title={info.source.database}>
              {info.source.ok ? info.source.database : info.source.error ?? 'بدون اتصال'} — {bytesFa(info.source.dataBytes)}
            </p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <FileImage size={17} className="text-muted-foreground" />
            <p className="mt-2 font-num text-xl font-black leading-7">{toFa(info.files.count)}</p>
            <p className="mt-0.5 text-[11px] font-bold leading-4">فایل/تصویر ثبت‌شده</p>
            <p className="mt-1 text-[10.5px] leading-4 text-muted-foreground">{bytesFa(info.files.totalBytes)}</p>
          </div>
          <div className="rounded-xl border bg-card p-4">
            <Package size={17} className="text-muted-foreground" />
            <p className="mt-2 text-base font-black leading-7">
              {info.checkpoint ? timeAgoFa(info.checkpoint.at) : 'هنوز بک‌آپی نیست'}
            </p>
            <p className="mt-0.5 text-[11px] font-bold leading-4">آخرین بک‌آپ آماده</p>
            <p className="mt-1 text-[10.5px] leading-4 text-muted-foreground">
              {info.checkpoint
                ? `${faDate(info.checkpoint.at)} — ${toFa(info.checkpoint.docs)} سند دلتا`
                : 'اولین باندل کامل است'}
            </p>
          </div>
        </div>
      )}

      {/* دکمهٔ تهیه بک‌آپ + پیشرفت */}
      <div className="rounded-xl border bg-card p-4">
        <p className="flex items-center gap-1.5 text-sm font-extrabold">
          <DatabaseBackup size={16} className="text-primary" />
          تهیه بک‌آپ
        </p>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          باندل از لحظهٔ آخرین بک‌آپ ساخته می‌شود: اسناد جدید/تغییریافته، فهرست کامل شناسه‌ها (برای حذف مواردِ
          حذف‌شده) و ایندکس‌ها. فایل‌ها داخل باندل نیستند — هنگام اعمال، فقط تصاویرِ جدید از سایت دانلود می‌شوند.
        </p>

        {!hasCheckpoint && (
          <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            هنوز بک‌آپی تهیه نشده — اولین باندل «کامل» است و همهٔ اسناد را دارد؛ ساخت و دانلودش بیشتر طول
            می‌کشد. باندل‌های بعدی فقط تغییرات خواهند بود.
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            onClick={() => void startBackup(false)}
            disabled={busy || !hasCheckpoint}
            className="h-10 rounded-md px-6 font-bold"
            title={!hasCheckpoint ? 'هنوز چک‌پوینتی نیست — اول بک‌آپ کامل بگیرید' : undefined}
          >
            {busy ? <Loader2 size={16} className="animate-spin" /> : <DatabaseBackup size={16} />}
            {busy ? (phase === 'downloading' ? 'در حال دانلود…' : 'در حال ساخت باندل…') : 'تهیه بک‌آپ افزایشی'}
          </Button>
          <Button
            variant="outline"
            onClick={() => void startBackup(true)}
            disabled={busy}
            className="h-10 rounded-md font-bold"
          >
            <Database size={15} />
            تهیه بک‌آپ کامل
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-10 rounded-md"
            onClick={() => {
              void infoQuery.refetch();
              void bundlesQuery.refetch();
            }}
          >
            <RefreshCw size={14} />
            به‌روزرسانی وضعیت
          </Button>
        </div>
        {!hasCheckpoint && !busy && (
          <p className="mt-2 text-[10.5px] leading-5 text-muted-foreground">
            هنوز بک‌آپی تهیه نشده — «بک‌آپ کامل» را بزنید؛ از بک‌آپ بعدی، دکمهٔ افزایشی فعال می‌شود.
          </p>
        )}

        {/* پیشرفت */}
        {job && busy && (
          <div className="mt-3 rounded-lg border bg-secondary/40 px-3 py-2.5 text-[11px] leading-6">
            <p className="flex items-center gap-2 font-bold">
              <Loader2 size={13} className="animate-spin" />
              {job.phase === 'packaging'
                ? 'بسته‌بندی باندل…'
                : job.currentCollection
                  ? `جمع‌آوری «${job.currentCollection}» (${toFa(job.collectionsDone)} از ${toFa(job.collectionsTotal)})`
                  : 'اتصال به دیتابیس…'}
            </p>
            {job.docsFound > 0 && (
              <p className="mt-1 text-muted-foreground">{toFa(job.docsFound)} سند تغییر یافته تاکنون</p>
            )}
          </div>
        )}
        {phase === 'done' && job && (
          <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-[11px] font-bold leading-5 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300">
            <Check size={14} className="mt-0.5 shrink-0" />
            <span>
              باندل دانلود شد — {toFa(job.docsFound)} سند تغییر یافته{job.bundleBytes ? `، ${bytesFa(job.bundleBytes)}` : ''}.
              برای اعمال، فایل را روی سیستم‌تان نگه دارید و در پنل لوکال آپلود/اعمال کنید:
              <Link
                href="/admin/backup-restore"
                className="ms-1 font-extrabold text-primary hover:underline"
              >
                localhost/admin/backup-restore
              </Link>
            </span>
          </p>
        )}
        {phase === 'error' && error && (
          <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-[11px] leading-5 text-destructive">
            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}
      </div>

      {/* باندل‌های آماده */}
      <div className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-extrabold">باندل‌های آمادهٔ اخیر</p>
          <p className="text-[10px] leading-4 text-muted-foreground">
            روی سرور فقط ۲ باندل آخر نگه داشته می‌شود — با هر بک‌آپ جدید، قبلی‌ها پاک می‌شوند تا دیسک پر نشود.
          </p>
        </div>
        {bundles.length === 0 ? (
          <p className="mt-3 text-xs leading-6 text-muted-foreground">هنوز باندلی ساخته نشده است.</p>
        ) : (
          <ul className="mt-3 divide-y">
            {bundles.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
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
                  onClick={() =>
                    void downloadAdminBackupBundle(b.id, b.file).catch((e: unknown) =>
                      toast({
                        description: e instanceof Error ? e.message : 'دانلود ناموفق بود.',
                        variant: 'destructive',
                      }),
                    )
                  }
                >
                  <Download size={13} />
                  دانلود
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* راهنمای ری‌استور روی سیستم مالک — دکمه‌ای */}
      <div className="rounded-xl border bg-card p-4">
        <p className="flex items-center gap-1.5 text-sm font-extrabold">
          <HardDriveDownload size={16} className="text-primary" />
          اعمال روی سیستم شما — با دکمه، بدون ترمینال
        </p>
        <ol className="mt-3 space-y-3 text-[11px] leading-6">
          <li>
            <b>۱)</b> بک‌آپ را با دکمهٔ بالا بگیرید — فایل <span dir="ltr" className="font-mono">imch-backup-….tar.gz</span>{' '}
            همان‌جا دانلود می‌شود.
          </li>
          <li>
            <b>۲)</b> روی سیستم خودتان بک‌اند و فرانت را از گیت بالا بیاورید (مونگوی لوکال روشن). در{' '}
            <span dir="ltr" className="font-mono">.env</span> بک‌اند:
            <pre dir="ltr" className="mt-1.5 overflow-x-auto rounded-lg border bg-secondary/50 p-2.5 text-left font-mono text-[10.5px] leading-5">
{`APP_PROFILE=local
IMCH_RESTORE_ENABLED=1
IMCH_API_URL=https://imach.ir/api
IMCH_BACKUP_TOKEN=<توکن کارت پایین>`}
            </pre>
          </li>
          <li>
            <b>۳)</b> صفحهٔ{' '}
            <Link href="/admin/backup-restore" className="font-bold text-primary hover:underline">
              localhost/admin/backup-restore
            </Link>{' '}
            را باز کنید: فایل را آپلود و «اعمال روی دیتابیس لوکال» را بزنید. روزهای بعد فقط دکمهٔ «همگام‌سازی
            یک‌کلیکی با سرور» همان‌جاست — بدون آپلود فایل.
          </li>
        </ol>
        <p className="mt-3 text-[10.5px] leading-5 text-muted-foreground">
          اعمال، ایدمپوتنت است: چند بار اجرا کردن ضرری ندارد. اسنادِ حذف‌شده روی سرور از لوکال هم پاک می‌شوند
          و در پایان شمار اسناد هر کالکشن با سرور راستی‌آزمایی می‌شود.
        </p>
        <details className="mt-3">
          <summary className="cursor-pointer text-[10.5px] font-bold text-muted-foreground">
            <Terminal size={12} className="me-1 inline" />
            روش پیشرفتهٔ ترمینالی (اختیاری — همان کار را می‌کند)
          </summary>
          <div className="mt-2 space-y-2">
            <p className="text-[10.5px] leading-5">
              توکن بک‌آپ (کارت پایین) را در <span dir="ltr" className="font-mono">.env</span> ریپوی بک‌اند
              سیستم‌تان بگذارید، بعد از ریشهٔ ریپو:
            </p>
            <pre dir="ltr" className="overflow-x-auto rounded-lg border bg-secondary/50 p-2.5 text-left font-mono text-[10.5px] leading-5">
{`npm run backup:pull -- --full   # بار اول: باندل کامل + اعمال + تصاویر
npm run backup:pull             # روزهای بعد: فقط تغییرات
npm run backup:restore -- <باندل.tar.gz>   # اعمال فایلِ دانلودشده`}
            </pre>
          </div>
        </details>
      </div>

      {/* توکن بک‌آپ */}
      <BackupTokenCard
        token={tokenQuery.data?.token ?? null}
        loading={tokenQuery.isLoading}
        onRotate={async () => {
          try {
            await rotateAdminBackupToken();
            await tokenQuery.refetch();
            toast({ description: 'توکن جدید ساخته شد — توکن قبلی دیگر کار نمی‌کند.' });
          } catch (e) {
            toast({
              description: e instanceof Error ? e.message : 'چرخش توکن ناموفق بود.',
              variant: 'destructive',
            });
          }
        }}
      />
    </div>
  );
}

/** کارت توکن بک‌آپ — نمایش/کپی/چرخش */
function BackupTokenCard({
  token,
  loading,
  onRotate,
}: {
  token: string | null;
  loading: boolean;
  onRotate: () => Promise<void>;
}) {
  const { toast } = useToast();
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ description: 'کپی نشد؛ دستی انتخاب کنید.', variant: 'destructive' });
    }
  };

  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="flex items-center gap-1.5 text-sm font-extrabold">
        <KeyRound size={16} className="text-primary" />
        توکن بک‌آپ (پنل لوکال و <span dir="ltr" className="font-mono text-[11px]">npm run backup:pull</span>)
      </p>
      <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
        این توکن فقط به عملیات بک‌آپ دسترسی دارد — نه پنل ادمین. آن را در .env بک‌اندِ سیستم خودتان بگذارید
        (برای دکمهٔ «همگام‌سازی یک‌کلیکی» و خودترمیمی). لو رفت؟ همین‌جا بچرخانید.
      </p>
      {loading ? (
        <Skeleton className="mt-3 h-10 w-full rounded-md" />
      ) : !token ? (
        <p className="mt-3 text-xs leading-6 text-muted-foreground">
          هنوز توکنی ساخته نشده — بسازید:
          <Button size="sm" className="ms-2 h-8 rounded-md" onClick={() => void onRotate()}>
            ساخت توکن
          </Button>
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <code dir="ltr" className="min-w-0 flex-1 truncate rounded-md border bg-secondary/40 px-3 py-2 text-left font-mono text-xs">
            {show ? token : '•'.repeat(Math.min(token.length, 40))}
          </code>
          <Button size="sm" variant="outline" className="h-10 shrink-0 rounded-md" onClick={() => setShow((s) => !s)}>
            {show ? 'پنهان' : 'نمایش'}
          </Button>
          <Button size="sm" variant="outline" className="h-10 shrink-0 rounded-md" onClick={() => void copy()}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'کپی شد' : 'کپی'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-10 shrink-0 rounded-md text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => void onRotate()}
          >
            <RefreshCw size={14} />
            چرخش توکن
          </Button>
        </div>
      )}
    </div>
  );
}
