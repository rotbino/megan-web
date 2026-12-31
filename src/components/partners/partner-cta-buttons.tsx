'use client';

/**
 * دکمه‌های اقدام صفحهٔ پروفایل همکار فروش (۳۱-۱۲):
 * «ارسال پیشنهاد همکاری» (اصلی — برجسته‌ترین عنصر صفحه) + «مشاهدهٔ کاتالوگ».
 * مهمان → مودال ورود؛ سپس دوباره همین دکمه پیشنهاد را باز می‌کند.
 */

import { useState } from 'react';
import Link from 'next/link';
import { BookOpenText, Handshake } from 'lucide-react';
import { useAuth } from '@/lib/mock/auth';
import { PartnerProposalDialog } from '@/components/partners/proposal-dialog';

export function PartnerCtaButtons({
  partnerUserName,
  partnerName,
  catalogHref,
}: {
  partnerUserName: string;
  partnerName: string;
  catalogHref: string;
}) {
  const { user, requireAuth } = useAuth();
  const [open, setOpen] = useState(false);

  const openProposal = () => {
    if (!user) {
      requireAuth('login');
      return;
    }
    setOpen(true);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={openProposal}
          className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-6 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:bg-primary-deep"
        >
          <Handshake size={17} aria-hidden />
          ارسال پیشنهاد همکاری
        </button>
        <Link
          href={catalogHref}
          className="inline-flex h-11 items-center gap-2 rounded-md border bg-card px-5 text-sm font-bold text-foreground transition-colors hover:bg-secondary"
        >
          <BookOpenText size={16} className="text-primary" aria-hidden />
          مشاهده کاتالوگ
        </Link>
      </div>
      <PartnerProposalDialog
        open={open}
        onOpenChange={setOpen}
        partnerUserName={partnerUserName}
        partnerName={partnerName}
      />
    </>
  );
}
