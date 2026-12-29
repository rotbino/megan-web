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
  AlertTriangle,
  BellRing,
  BookmarkCheck,
  Copy,
  ExternalLink,
  Eye,
  FileQuestion,
  Instagram,
  Link2,
  PenLine,
  Settings,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CatalogSettingsDialog } from '@/components/panel/catalog/catalog-settings-dialog';
import { ReportActorsDialog, StatCardButton } from '@/components/panel/catalog/report-actors';
import { SendToContactsButton } from '@/components/shared/send-to-contacts';
import { SellerInquiriesTab } from '@/components/catalog/seller-inquiries-tab';
import { CustomersTab } from '@/components/catalog/customers-tab';
import { useAuth } from '@/lib/mock/auth';
import { useCatalogStats, useMyCatalogSettings, useSellerInquiries } from '@/lib/mock/hooks';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { toFa } from '@/lib/format';

type Tab = 'overview' | 'inquiries' | 'customers';

export default function MyCatalogPage() {
  const [tab, setTab] = useState<Tab>('overview');
  // (۲۸-۱۲ عصر) دیالوگ تنظیمات کنترل‌شونده است — هم آیکون سربرگ و هم هشدار
  // «آدرس تصادفی» نمای کلی همان یک دیالوگ را باز می‌کنند
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {/* سربرگ صفحه */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-black">کاتالوگ من</h1>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            سایت اختصاصی محصولات شما — به‌روز نگه دارید، به اشتراک بگذارید و به
            درخواست‌های پیش‌فاکتور رسیدگی کنید.
          </p>
        </div>
        {/* (خواستهٔ مالک ۲۸-۱۲ عصر) تنظیمات فقط آیکون شد — پنل حرفه‌ای‌تر */}
        <div className="flex items-center gap-2">
          <ViewCatalogLink />
          <Button
            size="icon"
            variant="outline"
            className="size-9 shrink-0 rounded-md"
            onClick={() => setSettingsOpen(true)}
            title="تنظیمات کاتالوگ — آدرس لینک، برند، لوگو و دکمهٔ تماس"
            aria-label="تنظیمات کاتالوگ"
          >
            <Settings size={16} />
          </Button>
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
      {tab === 'overview' && (
        <OverviewTab
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenInquiries={() => setTab('inquiries')}
        />
      )}
      {tab === 'inquiries' && <SellerInquiriesTab />}
      {tab === 'customers' && <CustomersTab />}

      {/* دیالوگ «تنظیمات کاتالوگ» — از آیکون سربرگ و هشدار «آدرس تصادفی» باز می‌شود */}
      <CatalogSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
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

/** لینک «مشاهده کاتالوگ» — آدرس سفارشی اگر تعیین شده، وگرنه userName.
 *  (۲۸-۱۲ عصر) عنوان از «مشاهده کاتالوگ من» به «مشاهده کاتالوگ» کوتاه شد. */
function ViewCatalogLink() {
  const { user } = useAuth();
  const { data: settings } = useMyCatalogSettings(!!user);
  if (!user) return null;
  const catalogId = settings?.catalogId || user.userName;
  return (
    <Button asChild variant="outline" size="sm" className="h-9 rounded-md">
      <Link href={`/c/${catalogId}`} className="inline-flex items-center gap-1.5">
        <ExternalLink size={14} />
        مشاهده کاتالوگ
      </Link>
    </Button>
  );
}

/** نمای کلی — لینک اشتراک + آمار (کلیک‌پذیر → فاعلان) + نمودار روزانه + پربازدیدها */
function OverviewTab({
  onOpenSettings,
  onOpenInquiries,
}: {
  onOpenSettings: () => void;
  onOpenInquiries: () => void;
}) {
  const { data, isLoading } = useCatalogStats();
  const { user } = useAuth();
  const { data: settings } = useMyCatalogSettings(!!user);
  const { toast } = useToast();
  // (۳۰-۱۲ خواستهٔ مالک) مودال فاعلان — بازدید/ذخیره روی کارت‌های آمار
  const [actorsKind, setActorsKind] = useState<null | 'viewers' | 'savers'>(null);

  // آدرس عمومی کاتالوگ — آدرس سفارشی (اگر کاربر تعیین کرده) وگرنه userName؛
  // اشتراک‌گذاری و «مشاهده کاتالوگ» همه از همین آدرس واحد می‌روند
  const catalogId = settings?.catalogId || user?.userName || '';
  const shareUrl = catalogId ? `https://imach.ir/c/${catalogId}` : 'https://imach.ir';
  const shareText = `کاتالوگ محصولات ما در آیمچ: ${shareUrl}`;

  // (خواستهٔ مالک ۲۸-۱۲ عصر) آدرس هنوز تصادفی است؟ userName‌های آیمچ همیشه
  // تصادفی‌اند؛ تا وقتی کاربر آدرس سفارشی انتخاب نکرده، با خط قرمز گوشزد
  // می‌شود (catalogIdIsAuto از بک‌آپ — فالبک: آدرس = userName)
  const isAutoAddress =
    !!user &&
    !!catalogId &&
    (settings ? (settings.catalogIdIsAuto ?? settings.catalogId === user.userName) : false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({ description: 'لینک کاتالوگ کپی شد.' });
    } catch {
      toast({ description: 'کپی نشد؛ لینک را دستی انتخاب و کپی کنید.', variant: 'destructive' });
    }
  };

  // (خواستهٔ مالک ۲۸-۱۲) روبیکا لینک وبِ اشتراک‌گذاری رسمی ندارد — در موبایل
  // شیت اشتراک سیستمی باز می‌شود (روبیکا هم جزو مقصدهاست) و در دسکتاپ متن
  // آماده کپی می‌شود تا کاربر در روبیکای وب پیست کند.
  const shareRubika = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'کاتالوگ ما در آیمچ', text: shareText });
        return;
      } catch {
        return; // کاربر شیت را بست
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      toast({ description: 'متن آماده کپی شد — در روبیکا پیست و ارسال کنید.' });
    } catch {
      toast({ description: 'کپی نشد؛ لینک را دستی کپی کنید.', variant: 'destructive' });
    }
  };

  // (خواستهٔ مالک ۲۸-۱۲) کپشن آماده برای اینستاگرام (بیو/کپشن پست/استوری)
  const copyInstagramCaption = async () => {
    const caption = `قیمت‌های به‌روز محصولات ما را همیشه این‌جا ببینید:\n${shareUrl}`;
    try {
      await navigator.clipboard.writeText(caption);
      toast({ description: 'کپشن آماده کپی شد — در بیو، استوری یا کپشن اینستاگرام پیست کنید.' });
    } catch {
      toast({ description: 'کپی نشد؛ لینک را دستی کپی کنید.', variant: 'destructive' });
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
          این لینک را در واتساپ، تلگرام، بله، روبیکا یا ایتا برای مشتریان‌تان بفرستید — قیمت‌های
          به‌روزِ کاتالوگ‌تان همان‌جا دیده می‌شود.
        </p>

        {/* (خواستهٔ مالک ۲۸-۱۲ عصر) آدرس تصادفی — خط قرمز همان‌جای «لینک
            کاتالوگ شما» + دکمهٔ اصلاح؛ کاربر باید پیش از اشتراک‌گذاری آدرس
            گویا (مثل ahmad) تعیین کند */}
        {isAutoAddress && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2.5">
            <p className="flex min-w-0 items-start gap-1.5 text-[11px] font-bold leading-5 text-destructive">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>
                آدرس کاتالوگ شما تصادفی است (‏
                <span dir="ltr" className="font-mono">{catalogId}</span>‏)؛ پیش از فرستادن لینک
                برای مشتریان، آدرس گویا و به‌یادماندنی انتخاب کنید — مثلاً{' '}
                <span dir="ltr" className="font-mono">imach.ir/c/ahmad</span>
              </span>
            </p>
            <Button
              size="sm"
              variant="outline"
              className="h-8 shrink-0 rounded-md border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={onOpenSettings}
            >
              <PenLine size={13} />
              انتخاب آدرس گویا
            </Button>
          </div>
        )}
        {/* (۳۰-۱۲ خواستهٔ مالک) بج استعلام جدید — در جعبهٔ لینک کاتالوگ، قرمز و
            جلب‌توجه‌کننده؛ با پاسخ/تعیین‌تکلیف برداشته می‌شود (newCount از سرور) */}
        {stats && stats.inquiries.newCount > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2.5">
            <p className="flex min-w-0 items-start gap-1.5 text-[11px] font-bold leading-5 text-primary">
              <BellRing size={14} className="mt-0.5 shrink-0" />
              <span>
                {toFa(stats.inquiries.newCount)} استعلام قیمت جدید برای کاتالوگ‌تان آمده و هنوز پاسخ
                نداده‌اید — خریدار منتظر است.
              </span>
            </p>
            <Button
              size="sm"
              className="h-8 shrink-0 rounded-md font-bold"
              onClick={onOpenInquiries}
            >
              <FileQuestion size={13} />
              رسیدگی به استعلام‌ها
            </Button>
          </div>
        )}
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
        {/* پیام‌رسان‌ها — واتساپ/تلگرام + بله/روبیکا/ایتا (خواستهٔ مالک ۲۸-۱۲).
            (۲۸-۱۲ عصر) موبایل: نوار افقی قابل‌اسکرول — نه ردیف‌های روی‌هم
            (خواستهٔ مالک: «زیر هم اصلا حرفه‌ای نیست»)؛ دسکتاپ: گرید ۳/۵ ستونه.
            «ارسال به مخاطبین» (خواستهٔ همان روز) اول نوار است — فقط موبایل. */}
        <div className="mt-3 flex gap-2 overflow-x-auto pb-0.5 sm:grid sm:grid-cols-3 sm:overflow-visible lg:grid-cols-5">
          <SendToContactsButton
            shareUrl={shareUrl}
            shareText={shareText}
            className="h-9 w-auto shrink-0 whitespace-nowrap rounded-lg"
          />
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#25D366]/90 px-4 text-xs font-bold text-white transition-filter hover:brightness-95 sm:px-3"
          >
            ارسال در واتساپ
          </a>
          <a
            href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent('کاتالوگ محصولات ما در آیمچ')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#229ED9]/90 px-4 text-xs font-bold text-white transition-filter hover:brightness-95 sm:px-3"
          >
            ارسال در تلگرام
          </a>
          <a
            href={`https://ble.ir/share?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent('کاتالوگ محصولات ما در آیمچ')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2962FF]/90 px-4 text-xs font-bold text-white transition-filter hover:brightness-95 sm:px-3"
          >
            ارسال در بله
          </a>
          <button
            type="button"
            onClick={shareRubika}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#5E46D5]/90 px-4 text-xs font-bold text-white transition-filter hover:brightness-95 sm:px-3"
          >
            ارسال در روبیکا
          </button>
          <a
            href={`https://eitaa.com/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent('کاتالوگ محصولات ما در آیمچ')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0EA5E9]/90 px-4 text-xs font-bold text-white transition-filter hover:brightness-95 sm:px-3"
          >
            ارسال در ایتا
          </a>
        </div>
        {/* اینستاگرام (خواستهٔ مالک ۲۸-۱۲) — تشویق: لینک کاتالوگ را در بیو یا
            استوری اینستاگرام بگذارید؛ کپشن آماده هم با یک کلیک کپی می‌شود */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary-line bg-primary-soft/60 px-3 py-2.5">
          <p className="flex min-w-0 items-center gap-1.5 text-[11px] leading-5 text-foreground">
            <Instagram size={14} className="shrink-0 text-primary" />
            <span>
              لینک کاتالوگ‌تان را در <b>بیو</b> یا <b>استوری اینستاگرام</b>‌تان هم بگذارید تا
              دنبال‌کنندگان‌تان همیشه قیمت‌های به‌روز شما را ببینند.
            </span>
          </p>
          <button
            type="button"
            onClick={copyInstagramCaption}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-primary-line bg-card px-3 text-[11px] font-bold text-primary transition-colors hover:bg-primary-soft"
          >
            <Copy size={13} />
            کپی کپشن آماده
          </button>
        </div>
      </div>

      {/* کارت‌های آمار — (۳۰-۱۲ خواستهٔ مالک) فقط تعداد کافی نیست؛ کارت‌ها
          کلیک‌پذیرند و فاعلان را با نام/تاریخ/تماس/چت لیست می‌کنند. بدون
          بستهٔ فعال، مودال آپ‌سل بسته‌ها را نشان می‌دهد. */}
      {isLoading || !stats ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCardButton
            icon={Eye}
            label="بازدید ۳۰ روز اخیر"
            value={toFa(stats.views.total30)}
            hint="مشاهدهٔ بازدیدکنندگان"
            onClick={() => setActorsKind('viewers')}
          />
          <StatCardButton
            icon={BookmarkCheck}
            label="ذخیره‌کنندگان کاتالوگ"
            value={toFa(stats.savers)}
            hint="مشاهدهٔ ذخیره‌کنندگان"
            onClick={() => setActorsKind('savers')}
          />
          <StatCardButton
            icon={FileQuestion}
            label="استعلام‌های دریافتی"
            value={toFa(stats.inquiries.total)}
            hint={
              stats.inquiries.newCount > 0
                ? `${toFa(stats.inquiries.newCount)} پاسخ‌داده‌نشده — رسیدگی`
                : 'همه پاسخ داده شده — مشاهده'
            }
            highlight={stats.inquiries.newCount > 0}
            onClick={onOpenInquiries}
          />
          <StatCard icon={TrendingUp} label="کالاهای فعال" value={toFa(stats.productCount)} hint="آگهی تأییدشده در کاتالوگ" />
        </div>
      )}

      {/* مودال فاعلان — بازدید/ذخیره (۳۰-۱۲) */}
      {actorsKind && (
        <ReportActorsDialog
          kind={actorsKind}
          open={actorsKind !== null}
          onOpenChange={(o) => !o && setActorsKind(null)}
        />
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
