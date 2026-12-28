'use client';

/**
 * ─── کاتالوگ من (۲۸-۱۲ «کاتالوگ حرفه‌ای») — هاب پنل فروشنده ─────────────────
 * سه تب: نمای کلی (لینک اشتراک + آمار بازدید/ذخیره/استعلام + پربازدیدها) ·
 * استعلام‌ها (پاسخ با پیش‌فاکتور) · مشتریان (دفتر مشتریان).
 * همه برای همهٔ بسته‌ها (قاعدهٔ مالک ۲۸-۱۲: ثبت/درخواست/آمار نامحدود).
 */

import Link from 'next/link';
import { useState } from 'react';
import {
  BookmarkCheck,
  ExternalLink,
  Eye,
  FileQuestion,
  Link2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CatalogSettingsButton } from '@/components/panel/catalog/catalog-settings-button';
import { SellerInquiriesTab } from '@/components/catalog/seller-inquiries-tab';
import { CustomersTab } from '@/components/catalog/customers-tab';
import { useAuth } from '@/lib/mock/auth';
import { useCatalogStats, useSellerInquiries } from '@/lib/mock/hooks';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { toFa } from '@/lib/format';

type Tab = 'overview' | 'inquiries' | 'customers';

export default function MyCatalogPage() {
  const [tab, setTab] = useState<Tab>('overview');

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* سربرگ صفحه */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black">کاتالوگ من</h1>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            سایت اختصاصی محصولات شما — به‌روز نگه دارید، به اشتراک بگذارید و استعلام بگیرید.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ViewCatalogLink />
          <CatalogSettingsButton />
        </div>
      </div>

      {/* زبانه‌ها */}
      <div role="tablist" aria-label="بخش‌های کاتالوگ من" className="flex gap-1.5 rounded-xl bg-secondary/60 p-1.5">
        {(
          [
            ['overview', 'نمای کلی', TrendingUp],
            ['inquiries', 'استعلام‌ها', FileQuestion],
            ['customers', 'مشتریان', Users],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              'flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg text-[13px] font-bold transition-colors',
              tab === key ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon size={15} />
            {label}
            {key === 'inquiries' && <NewInquiriesBadge />}
          </button>
        ))}
      </div>

      {/* بدنهٔ تب */}
      {tab === 'overview' && <OverviewTab />}
      {tab === 'inquiries' && <SellerInquiriesTab />}
      {tab === 'customers' && <CustomersTab />}
    </div>
  );
}

/** بج استعلام جدید روی زبانه */
function NewInquiriesBadge() {
  const { data } = useSellerInquiries();
  const count = data?.newCount ?? 0;
  if (count === 0) return null;
  return (
    <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-black leading-5 text-white">
      {toFa(count)}
    </span>
  );
}

/** لینک «مشاهده کاتالوگ عمومی» — مسیر پایدار /c/{userName} */
function ViewCatalogLink() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <Button asChild variant="outline" size="sm" className="h-9 rounded-md">
      <Link href={`/c/${user.userName}`} className="inline-flex items-center gap-1.5">
        <ExternalLink size={14} />
        مشاهده کاتالوگ من
      </Link>
    </Button>
  );
}

/** نمای کلی — لینک اشتراک + آمار + نمودار روزانه + پربازدیدها */
function OverviewTab() {
  const { data, isLoading } = useCatalogStats();
  const { user } = useAuth();
  const { toast } = useToast();
  const shareUrl = user ? `https://imach.ir/c/${user.userName}` : 'https://imach.ir';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({ description: 'لینک کاتالوگ کپی شد.' });
    } catch {
      toast({ description: 'کپی نشد؛ لینک را دستی انتخاب و کپی کنید.', variant: 'destructive' });
    }
  };

  const stats = data;

  return (
    <div className="space-y-5">
      {/* جعبهٔ لینک اشتراک‌گذاری */}
      <div className="rounded-xl border bg-card p-4">
        <p className="flex items-center gap-1.5 text-sm font-extrabold">
          <Link2 size={16} className="text-primary" />
          لینک کاتالوگ شما
        </p>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          این لینک را در واتساپ/تلگرام برای مشتریان‌تان بفرستید — قیمت‌های به‌روزِ کاتالوگ‌تان
          همان‌جا دیده می‌شود.
        </p>
        <div className="mt-3 flex gap-2">
          <input
            readOnly
            dir="ltr"
            value={shareUrl}
            onFocus={(e) => e.target.select()}
            aria-label="لینک کاتالوگ"
            className="h-11 min-w-0 flex-1 rounded-md border border-input bg-secondary/40 px-3 text-center text-[13px] font-num text-foreground outline-none"
          />
          <Button onClick={copy} size="lg" className="h-11 shrink-0 rounded-md px-5 font-bold">
            کپی لینک
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`کاتالوگ محصولات ما در آیمچ: ${shareUrl}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#25D366]/90 px-4 text-xs font-bold text-white transition-filter hover:brightness-95"
          >
            ارسال در واتساپ
          </a>
          <a
            href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent('کاتالوگ محصولات ما در آیمچ')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#229ED9]/90 px-4 text-xs font-bold text-white transition-filter hover:brightness-95"
          >
            ارسال در تلگرام
          </a>
        </div>
      </div>

      {/* کارت‌های آمار */}
      {isLoading || !stats ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard icon={Eye} label="بازدید ۳۰ روز اخیر" value={toFa(stats.views.total30)} hint={`${toFa(stats.views.unique30)} بازدیدکنندهٔ یکتا`} />
          <StatCard icon={BookmarkCheck} label="ذخیره‌کنندگان کاتالوگ" value={toFa(stats.savers)} hint="کاتالوگ شما را ذخیره کرده‌اند" />
          <StatCard
            icon={FileQuestion}
            label="استعلام‌های دریافتی"
            value={toFa(stats.inquiries.total)}
            hint={stats.inquiries.newCount > 0 ? `${toFa(stats.inquiries.newCount)} پاسخ‌داده‌نشده` : 'همه پاسخ داده شده'}
            highlight={stats.inquiries.newCount > 0}
          />
          <StatCard icon={TrendingUp} label="کالاهای فعال" value={toFa(stats.productCount)} hint="آگهی تأییدشده در کاتالوگ" />
        </div>
      )}

      {/* نمودار بازدید روزانه + پربازدیدها */}
      {stats && (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="rounded-xl border bg-card p-4">
            <p className="text-sm font-extrabold">بازدید روزانهٔ کاتالوگ (۳۰ روز اخیر)</p>
            <DailyChart daily={stats.views.daily} />
          </div>
          <div className="rounded-xl border bg-card p-4">
            <p className="text-sm font-extrabold">پربازدیدترین کالاها</p>
            {stats.topProducts.length === 0 ? (
              <p className="mt-3 text-xs leading-6 text-muted-foreground">
                هنوز بازدیدی ثبت نشده است. لینک کاتالوگ را بفرستید تا دیده شود.
              </p>
            ) : (
              <ol className="mt-3 space-y-2">
                {stats.topProducts.map((p, i) => (
                  <li key={p.productId} className="flex items-center gap-2.5">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-black text-primary">
                      {toFa(i + 1)}
                    </span>
                    <Link
                      href={`/panel/products/stats/${p.productId}`}
                      className="min-w-0 flex-1 truncate text-xs font-bold hover:text-primary"
                      title={p.productName}
                    >
                      {p.productName}
                    </Link>
                    <span className="shrink-0 font-num text-[11px] text-muted-foreground">
                      {toFa(p.views)} بازدید
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** کارت آمار کوچک */
function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  highlight = false,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  value: string;
  hint: string;
  highlight?: boolean;
}) {
  return (
    <div className={cn('rounded-xl border bg-card p-4', highlight && 'border-primary/40 bg-primary/5')}>
      <Icon size={17} className={highlight ? 'text-primary' : 'text-muted-foreground'} />
      <p className="mt-2 font-num text-xl font-black leading-7">{value}</p>
      <p className="mt-0.5 text-[11px] font-bold leading-4">{label}</p>
      <p className="mt-1 text-[10.5px] leading-4 text-muted-foreground">{hint}</p>
    </div>
  );
}

/** نمودار میله‌ای CSS — بدون کتابخانه؛ سطل‌های روزانه با تولتیپ عنوان */
function DailyChart({ daily }: { daily: { day: string; count: number }[] }) {
  if (daily.length === 0) {
    return (
      <p className="mt-4 text-xs leading-6 text-muted-foreground">
        هنوز بازدیدی ثبت نشده است. با اشتراک‌گذاری لینک کاتالوگ شروع کنید.
      </p>
    );
  }
  const max = Math.max(...daily.map((d) => d.count), 1);
  // ۳۰ سطل همیشه — روزهای خالی صفر
  const byDay = new Map(daily.map((d) => [d.day, d.count]));
  const days: { day: string; count: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
    days.push({ day: d, count: byDay.get(d) ?? 0 });
  }
  return (
    <div className="mt-4 flex h-32 items-end gap-[3px]">
      {days.map((d) => (
        <div
          key={d.day}
          title={`${d.day} — ${toFa(d.count)} بازدید`}
          className="group min-w-0 flex-1 rounded-t-[3px] bg-primary/25 transition-colors hover:bg-primary"
          style={{ height: `${Math.max(6, (d.count / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}
