'use client';

/**
 * فروشندگان صنف من (/panel/partner/sellers) — مسیر پیشنهاد همکاری از سمت
 * خود همکار (خواستهٔ مالک ۲۷-۱۲: «خودش هم می‌تواند به آنها پیشنهاد
 * همکاری بدهد — تلفنی یا چتی»). داده واقعی: بازار همان صنف
 * (/product-list?node=کلید صنف) — از آن‌جا کاتالوگ هر فروشنده، تماس و چت.
 */

import Link from 'next/link';
import { ArrowLeft, Handshake, Info, MessageSquare, Package, Phone, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PanelCard } from '@/components/panel/panel-parts';
import { TaxonomyIcon } from '@/lib/category-icons';
import { useMyPartnerProfile } from '@/lib/sales-partner-hooks';
import { useAuth } from '@/lib/mock/auth';
import { toFa } from '@/lib/format';

export default function PartnerSellersPage() {
  const { user } = useAuth();
  const profileQ = useMyPartnerProfile(user?.phone);
  const profile = profileQ.data;

  if (profileQ.isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <Skeleton className="h-24 rounded-lg" />
        <Skeleton className="h-32 rounded-lg" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl">
        <PanelCard className="grid place-items-center p-8 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-secondary text-muted-foreground">
            <Handshake size={26} />
          </span>
          <p className="mt-4 text-sm font-bold">ابتدا ثبت‌نام همکاری را کامل کنید</p>
          <Button asChild className="mt-4 rounded-md" size="sm">
            <Link href="/panel/partner">شروع ثبت‌نام همکاری</Link>
          </Button>
        </PanelCard>
      </div>
    );
  }

  const marketHref = `/product-list?node=${encodeURIComponent(profile.categoryKey || profile.categoryName)}`;

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      {/* ورودی بزرگ به بازار صنف */}
      <PanelCard className="overflow-hidden p-0">
        <div className="flex items-center gap-3 bg-gradient-to-l from-primary/[0.06] to-transparent p-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
            <TaxonomyIcon icon={profile.categoryIcon} size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold">بازار {profile.categoryName}</p>
            <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
              همهٔ فروشندگان و آگهی‌های صنف تخصصی شما در یک صفحه
            </p>
          </div>
        </div>
        <div className="border-t border-border/70 p-4">
          <p className="text-xs leading-6 text-muted-foreground">
            فروشنده‌هایی که کالایشان را می‌توانید به شبکهٔ مشتریان‌تان بفروشید، همین‌جا هستند. کاتالوگ هر
            فروشنده را باز کنید و با <b>تماس</b> یا <b>چت</b> پیشنهاد همکاری بدهید — پورسانت را مستقیماً با او
            توافق کنید.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild size="sm" className="rounded-md text-xs">
              <Link href={marketHref}>
                <Store size={14} />
                رفتن به بازار {profile.categoryName}
                <ArrowLeft size={13} />
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="rounded-md text-xs">
              <Link href="/panel/partner/guide">
                <Info size={13} />
                پیشنهاد همکاری را چطور بدهم؟
              </Link>
            </Button>
          </div>
        </div>
      </PanelCard>

      {/* چک‌لیست گفتگو با فروشنده */}
      <PanelCard>
        <p className="mb-3 text-sm font-bold">در اولین تماس با فروشنده چه بگویید؟</p>
        <ul className="space-y-2.5 text-xs leading-6 text-foreground/90">
          {[
            <>خودتان را معرفی کنید: «همکار فروش آیمچ در {profile.cityName}، صنف {profile.categoryName}».</>,
            <>قدرت شبکه‌تان را بگویید: تعداد مشتریان فعال و نوعشان (مغازه‌دار، سوپرمارکت، خریدار عمده…).</>,
            <>درخواست مشخص: کاتالوگ و لیست قیمت بخواهید و بگویید کدام کالاها را می‌توانید بفروشید.</>,
            <>پورسانت پیشنهادی بدهید و شفاف بگویید توافق نهایی بین شما دو طرف است — آیمچ دخالتی ندارد.</>,
            <>برای اعتمادسازی، لینک پروفایل همکاری‌تان را بفرستید تا شبکه و سابقه‌تان را ببیند.</>,
          ].map((t, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-[10px] font-extrabold text-primary">
                {toFa(i + 1)}
              </span>
              <span>{t}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {[
            { icon: Phone, t: 'تماس با فروشنده', d: 'از کاتالوگ او' },
            { icon: MessageSquare, t: 'چت با فروشنده', d: 'از کاتالوگ او' },
            { icon: Package, t: 'پورسانت توافقی', d: 'مستقیم با فروشنده' },
          ].map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-md border bg-secondary/30 p-3 text-center">
              <Icon size={16} className="mx-auto text-primary" />
              <p className="mt-1.5 text-[11px] font-bold">{t}</p>
              <p className="mt-0.5 text-[10px] text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </PanelCard>

      <PanelCard className="flex items-start gap-2.5 border-primary/20 bg-primary/[0.03] p-4">
        <Info size={15} className="mt-0.5 shrink-0 text-primary" />
        <p className="text-[11px] leading-6 text-foreground/80">
          پیشنهاد همکاری از سمت شما تلفنی یا چتی انجام می‌شود؛ فروشندگان هم می‌توانند از پروفایل عمومی شما
          پیشنهاد ساختاریافته بفرستند که در «پیشنهادهای همکاری» می‌بینید.
        </p>
      </PanelCard>
    </div>
  );
}
