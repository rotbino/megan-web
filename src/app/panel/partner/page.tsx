'use client';

/**
 * داشبورد همکاری (/panel/partner) — «خلاصه» برای همکار (خواستهٔ ۰۲-۰۱:
 * لینک منوی «داشبورد همکاری»).
 * بدون پروفایل → ویزارد ثبت‌نام (component/partner-onboarding).
 * با پروفایل → کارت وضعیت + کاشی‌های دسترسی سریع + یادآوری قاعدهٔ پورسانت
 * (توافق مستقیم با فروشنده — آیمچ دخالت نمی‌کند).
 * لحظهٔ پس از ثبت‌نام → همان داشبورد با بنر سبز «ثبت شد» + دعوت به ساخت شبکه.
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { BadgeCheck, BookOpen, FileText, Handshake, Info, UserRoundSearch, Users } from 'lucide-react';
import { PanelCard } from '@/components/panel/panel-parts';
import { PartnerStatusCard } from '@/components/panel/partner/partner-status-card';
import { PartnerOnboarding } from '@/components/panel/partner/partner-onboarding';
import { useMyPartnerProfile } from '@/lib/sales-partner-hooks';
import { useAuth } from '@/lib/mock/auth';
import { Skeleton } from '@/components/ui/skeleton';

const QUICK_TILES = [
  { href: '/panel/partner/network', label: 'شبکه خریداران من', desc: 'مشتریان، لینک دعوت و پیشرفت فعال‌سازی', icon: Users },
  { href: '/panel/partner/offers', label: 'پیشنهادهای همکاری', desc: 'درخواست‌های فروشندگان برای همکاری با شما', icon: Handshake },
  { href: '/panel/partner/sellers', label: 'فروشندگان صنف من', desc: 'فروشندگان مرتبط با صنف شما برای پیشنهاد همکاری', icon: UserRoundSearch },
  { href: '/panel/partner/profile', label: 'پروفایل همکاری', desc: 'ویرایش معرفی، سابقه و اشتراک‌گذاری پروفایل', icon: FileText },
  { href: '/panel/partner/guide', label: 'راهنمای همکاری', desc: 'چطور شبکه بسازیم و درآمد کنیم', icon: BookOpen },
];

/** بنر لحظهٔ پس از ثبت‌نام — بالای داشبورد؛ کاربر مستقیم روی خلاصهٔ همکاری می‌افتد */
function JustCreatedBanner({ onGoNetwork }: { onGoNetwork: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-md bg-emerald-100 text-emerald-600">
        <BadgeCheck size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-extrabold text-emerald-800">ثبت‌نام همکاری انجام شد</p>
        <p className="mt-0.5 text-xs leading-5 text-emerald-800/80">
          پروفایل همکاری شما ساخته شد. لینک دعوت‌تان را برای مشتریان بفرستید تا
          شبکهٔ خریداران‌تان شکل بگیرد.
        </p>
      </div>
      <button
        type="button"
        onClick={onGoNetwork}
        className="shrink-0 rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
      >
        شروع ساخت شبکه
      </button>
    </div>
  );
}

export default function PartnerHomePage() {
  const { user } = useAuth();
  const router = useRouter();
  const profileQ = useMyPartnerProfile(user?.phone);
  /** لحظهٔ پس از ثبت‌نام — داشبورد با بنر سبز نشان داده می‌شود */
  const [justCreated, setJustCreated] = useState(false);

  if (profileQ.isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <Skeleton className="h-28 rounded-lg" />
        <Skeleton className="h-28 rounded-lg" />
      </div>
    );
  }

  // هنوز همکار نشده → ویزارد ثبت‌نام
  if (!profileQ.data) {
    return <PartnerOnboarding onCreated={() => setJustCreated(true)} />;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      {justCreated && (
        <JustCreatedBanner onGoNetwork={() => router.push('/panel/partner/network')} />
      )}

      <PartnerStatusCard />

      {/* کاشی‌های دسترسی سریع */}
      <div className="grid gap-3 sm:grid-cols-2">
        {QUICK_TILES.map(({ href, label, desc, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="group rounded-lg border bg-card p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] transition-shadow hover:shadow-md"
          >
            <span className="grid size-10 place-items-center rounded-md bg-primary/10 text-primary transition-transform group-hover:scale-105">
              <Icon size={18} />
            </span>
            <p className="mt-2.5 text-sm font-extrabold">{label}</p>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{desc}</p>
          </Link>
        ))}
      </div>

      {/* یادآوری قاعدهٔ پورسانت — شفاف‌سازی خواستهٔ مالک */}
      <PanelCard className="flex items-start gap-2.5 border-primary/20 bg-primary/[0.03] p-4">
        <Info size={16} className="mt-0.5 shrink-0 text-primary" />
        <p className="text-[11px] leading-6 text-foreground/80">
          میزان پورسانت و شرایط همکاری روی هر کالا، مستقیماً بین شما و فروشنده توافق می‌شود و آیمچ در تعیین آن
          دخالتی ندارد. آیمچ فقط شما را به فروشندگان معرفی می‌کند و ابزار ساخت شبکه می‌دهد.
        </p>
      </PanelCard>
    </div>
  );
}
