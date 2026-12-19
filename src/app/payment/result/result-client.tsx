'use client';

/**
 * نتیجهٔ پرداخت آنلاین زیبال — کلاینت صفحهٔ /payment/result:
 *  • paid: شارژ کیف / فعال‌سازی بسته بلافاصله اعمال شده؛ پروفایل، کیف پول و
 *    بسته‌ها invalidate می‌شوند تا در بازگشت به پنل عدد تازه دیده شود؛
 *  • failed/canceled: پیام دقیق درگاه (موجودی ناکافی، لغو توسط کاربر، …) +
 *    دکمهٔ تلاش دوباره + یادآوری روش جایگزین کارت‌به‌کارت؛
 *  • pending: وریفای لحظهٔ callback به خطا خورده — هر ۴ ثانیه خودکار دوباره
 *    پرسیده می‌شود تا اعمال تکمیل شود (خودترمیم سرور)؛
 *  • نبودنشست (401): دعوت به ورود — نتیجه فقط برای صاحب پرداخت است.
 */

import { Suspense, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  BadgeCheck,
  Clock,
  Loader2,
  LogIn,
  RefreshCw,
  ShieldAlert,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useZibalPayment } from '@/lib/mock/hooks';
import { ApiError } from '@/lib/api/client';
import { Button } from '@/components/ui/button';
import { dateFa, priceFa, toFa } from '@/lib/format';

/** قاب مرکزی صفحه — هم‌عرض و هم‌سبک کارت‌های پنل */
function ResultShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[65vh] px-4 py-8 sm:py-14">
      <div className="mx-auto w-full max-w-xl space-y-4">{children}</div>
    </div>
  );
}

/** ردیف جزئیات — برچسب + مقدار (متن/عدد) */
function DetailRow({ label, value, ltr = false }: { label: string; value: string; ltr?: boolean }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span dir={ltr ? 'ltr' : undefined} className="font-bold">
        {value}
      </span>
    </li>
  );
}

export function ZibalResultClient() {
  return (
    <Suspense
      fallback={
        <ResultShell>
          <div className="h-48 animate-pulse rounded-xl border bg-card" />
        </ResultShell>
      }
    >
      <ResultInner />
    </Suspense>
  );
}

function ResultInner() {
  const params = useSearchParams();
  const trackId = params.get('trackId');
  const qc = useQueryClient();
  const query = useZibalPayment(trackId);
  const data = query.data ?? null;
  const invalidatedRef = useRef(false);

  // موفق — دیتای پنل (موجودی/بسته/تراکنش‌ها) فوراً تازه شود
  useEffect(() => {
    if (data?.state === 'paid' && !invalidatedRef.current) {
      invalidatedRef.current = true;
      void qc.invalidateQueries({ queryKey: ['panel-profile'] });
      void qc.invalidateQueries({ queryKey: ['panel-wallet-transactions'] });
      void qc.invalidateQueries({ queryKey: ['panel-wallet-charges'] });
      void qc.invalidateQueries({ queryKey: ['panel-my-package'] });
      void qc.invalidateQueries({ queryKey: ['panel-package-orders'] });
      void qc.invalidateQueries({ queryKey: ['membership-plans'] });
    }
  }, [data?.state, qc]);

  if (!trackId) {
    return (
      <ResultShell>
        <StateCard
          icon={<ShieldAlert size={30} />}
          tone="muted"
          title="پرداختی یافت نشد"
          desc="این صفحه مقصد بازگشت از درگاه پرداخت است. اگر تازه پرداخت کرده‌اید، از همان صفحه پرداخت دوباره تلاش کنید."
        >
          <Button asChild size="sm" variant="outline" className="rounded-md">
            <Link href="/panel">بازگشت به پنل</Link>
          </Button>
        </StateCard>
      </ResultShell>
    );
  }

  // نشست نداریم (توکن منقضی/حذف‌شده) — نتیجه فقط برای صاحب پرداخت
  const err = query.error as ApiError | null;
  if (err && (err.code === 'AUTH_REQUIRED' || err.code === 'AUTH_EXPIRED')) {
    return (
      <ResultShell>
        <StateCard
          icon={<LogIn size={30} />}
          tone="muted"
          title="برای دیدن نتیجهٔ پرداخت وارد شوید"
          desc="با همان حسابی که پرداخت را شروع کرده بودید وارد شوید تا نتیجه نمایش داده شود. اگر پرداخت موفق بوده، شارژ/بستهٔ شما به‌صورت خودکار اعمال شده است."
        >
          <Button asChild size="sm" className="rounded-md">
            <Link href="/panel">ورود و مشاهدهٔ نتیجه</Link>
          </Button>
        </StateCard>
      </ResultShell>
    );
  }

  if (query.isPending && !data) {
    return (
      <ResultShell>
        <StateCard
          icon={<Loader2 size={30} className="animate-spin" />}
          tone="muted"
          title="در حال بررسی پرداخت…"
          desc="چند لحظه؛ نتیجهٔ پرداخت آنلاین از درگاه استعلام می‌شود."
        />
      </ResultShell>
    );
  }

  if (err && !data) {
    return (
      <ResultShell>
        <StateCard
          icon={<ShieldAlert size={30} />}
          tone="muted"
          title="نتیجهٔ پرداخت فعلاً در دسترس نیست"
          desc={`${err.message} — چند لحظه بعد با دکمهٔ زیر دوباره تلاش کنید؛ اگر پرداخت موفق بوده، مبلغ/بستهٔ شما به‌صورت خودکار اعمال می‌شود.`}
        >
          <Button size="sm" variant="outline" className="rounded-md" onClick={() => void query.refetch()}>
            <RefreshCw size={14} /> تلاش دوباره
          </Button>
        </StateCard>
      </ResultShell>
    );
  }

  if (!data) return null;

  const isWallet = data.purpose === 'wallet';
  const retryHref = isWallet ? '/panel/wallet' : '/panel/pricing';
  const retryLabel = isWallet ? 'شارژ مجدد کیف پول' : 'خرید مجدد بسته';

  // ── موفق ──
  if (data.state === 'paid') {
    return (
      <ResultShell>
        <StateCard
          icon={<BadgeCheck size={34} />}
          tone="success"
          title={isWallet ? 'پرداخت موفق — کیف پول شارژ شد' : 'پرداخت موفق — بستهٔ شما فعال شد'}
          desc={
            isWallet
              ? 'شارژ کیف پول شما بلافاصله اعمال شد و از همین الان قابل استفاده است.'
              : 'بستهٔ اشتراک شما بلافاصله فعال شد و امکانات آن همین حالا در دسترس است.'
          }
        >
          <ul className="divide-y divide-border/70 rounded-lg border bg-secondary/40 px-3 py-1 text-start">
            {isWallet ? (
              <>
                <DetailRow label="مبلغ پرداخت" value={priceFa(data.amount)} />
                <DetailRow
                  label="شارژ افزوده‌شده"
                  value={`${priceFa(data.charge ?? data.amount)}${
                    (data.bonusPercent ?? 0) > 0 ? ` (با ${toFa(data.bonusPercent ?? 0)}٪ شارژ اضافه)` : ''
                  }`}
                />
              </>
            ) : (
              <>
                <DetailRow label="بسته" value={`اشتراک ${data.planTitle ?? 'ویژه'} — ${toFa(data.months ?? 0)} ماهه`} />
                <DetailRow label="مبلغ پرداخت" value={priceFa(data.amount)} />
                {data.expiresAt && <DetailRow label="اعتبار تا" value={dateFa(data.expiresAt)} />}
              </>
            )}
            {data.refNumber && <DetailRow label="شماره پیگیری بانکی" value={toFa(data.refNumber)} ltr />}
            {data.cardNumber && <DetailRow label="کارت پرداخت‌کننده" value={data.cardNumber} ltr />}
            {data.paidAt && <DetailRow label="زمان پرداخت" value={dateFa(data.paidAt)} />}
          </ul>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button asChild size="sm" className="rounded-md">
              <Link href={isWallet ? '/panel/wallet' : '/panel/pricing'}>
                <Wallet size={15} /> {isWallet ? 'مشاهدهٔ کیف پول' : 'مشاهدهٔ بستهٔ من'}
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="rounded-md">
              <Link href="/panel">بازگشت به پنل</Link>
            </Button>
          </div>
        </StateCard>
      </ResultShell>
    );
  }

  // ── لغو توسط کاربر ──
  if (data.state === 'canceled') {
    return (
      <ResultShell>
        <StateCard
          icon={<Ban size={34} />}
          tone="warn"
          title="پرداخت لغو شد"
          desc={`${data.message ?? 'پرداخت توسط شما در درگاه لغو شد.'} — هیچ مبلغی از شما کسر نمی‌شود.`}
        >
          <Button asChild size="sm" className="rounded-md">
            <Link href={retryHref}>{retryLabel}</Link>
          </Button>
        </StateCard>
      </ResultShell>
    );
  }

  // ── ناموفق ──
  if (data.state === 'failed') {
    return (
      <ResultShell>
        <StateCard
          icon={<XCircle size={34} />}
          tone="danger"
          title="پرداخت ناموفق بود"
          desc={`${data.message ?? 'پرداخت از سمت درگاه تکمیل نشد.'} — اگر مبلغی از حسابتان کسر شده، تا ۷۲ ساعت آینده به‌صورت خودکار بازمی‌گردد.`}
        >
          <Button asChild size="sm" className="rounded-md">
            <Link href={retryHref}>
              <RefreshCw size={14} /> {retryLabel}
            </Link>
          </Button>
          <p className="text-[11px] leading-5 text-muted-foreground">
            می‌توانید از روش جایگزین{' '}
            <Link href="/panel/wallet" className="font-bold text-primary">
              کارت‌به‌کارت
            </Link>{' '}
            هم استفاده کنید.
          </p>
        </StateCard>
      </ResultShell>
    );
  }

  // ── در انتظار (خودترمیم) ──
  if (data.state === 'pending') {
    return (
      <ResultShell>
        <StateCard
          icon={<Clock size={34} />}
          tone="muted"
          title="در حال بررسی پرداخت…"
          desc="ارتباط با درگاه لحظهٔ بازگشت برقرار نشد؛ چند لحظه بعد دوباره بررسی می‌شود. اگر پرداخت موفق باشد، شارژ/بستهٔ شما خودکار اعمال می‌شود و این صفحه به‌روز می‌شود."
        >
          <Button size="sm" variant="outline" className="rounded-md" onClick={() => void query.refetch()}>
            <RefreshCw size={14} /> بررسی دوباره
          </Button>
        </StateCard>
      </ResultShell>
    );
  }

  // ── خطا/نامعلوم ──
  return (
    <ResultShell>
      <StateCard
        icon={<ShieldAlert size={34} />}
        tone="danger"
        title="پرداخت قابل تأیید نشد"
        desc={
          data.message ??
          'وضعیت این پرداخت مشخص نیست؛ اگر مبلغی پرداخت کرده‌اید، پشتیبانی با شمارهٔ پیگیری آن را پیگیری می‌کند.'
        }
      >
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button asChild size="sm" variant="outline" className="rounded-md">
            <Link href={retryHref}>{retryLabel}</Link>
          </Button>
          <Button asChild size="sm" variant="outline" className="rounded-md">
            <Link href="/panel/support">تماس با پشتیبانی</Link>
          </Button>
        </div>
        {data.refNumber && (
          <p className="text-[11px] text-muted-foreground">
            شمارهٔ پیگیری: <span dir="ltr" className="font-num font-bold">{toFa(data.refNumber)}</span>
          </p>
        )}
      </StateCard>
    </ResultShell>
  );
}

/** کارت وضعیت — آیکون دایره‌ای + عنوان + توضیح + دکمه‌های پایین */
function StateCard({
  icon,
  tone,
  title,
  desc,
  children,
}: {
  icon: React.ReactNode;
  tone: 'success' | 'danger' | 'warn' | 'muted';
  title: string;
  desc: string;
  children?: React.ReactNode;
}) {
  const tones = {
    success: 'bg-emerald-50 text-emerald-600',
    danger: 'bg-red-50 text-red-500',
    warn: 'bg-amber-50 text-amber-600',
    muted: 'bg-secondary text-muted-foreground',
  } as const;
  return (
    <section className="space-y-4 rounded-xl border bg-card p-6 text-center shadow-sm sm:p-8">
      <span className={`mx-auto grid size-16 place-items-center rounded-full ${tones[tone]}`}>{icon}</span>
      <div>
        <h1 className="text-base font-extrabold sm:text-lg">{title}</h1>
        <p className="mx-auto mt-2 max-w-md text-xs leading-6 text-muted-foreground">{desc}</p>
      </div>
      {children}
    </section>
  );
}
