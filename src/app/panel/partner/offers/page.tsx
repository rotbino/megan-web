'use client';

/**
 * پیشنهادهای همکاری (/panel/partner/offers) — صندوق ورودی همکار (مالک ۲۷-۱۲).
 * فروشندگان از لیست/پروفایل عمومی، پیشنهاد همکاری می‌فرستند؛ همکار
 * می‌پذیرد یا رد می‌کند. ادامهٔ کار (توافق پورسانت، سفارش) مستقیم و
 * تلفنی/چتی بین دو طرف است — آیمچ دخالت نمی‌کند.
 */

import { useState } from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  CircleAlert,
  Handshake,
  Loader2,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PanelCard, PanelEmptyState } from '@/components/panel/panel-parts';
import { useMyPartnerOffers, useRespondPartnerOffer } from '@/lib/sales-partner-hooks';
import { useAuth } from '@/lib/mock/auth';
import { useToast } from '@/hooks/use-toast';
import { dateFa } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { PartnerOffer } from '@/lib/sales-partner';

function OfferCard({
  offer,
  onRespond,
  pending,
}: {
  offer: PartnerOffer;
  onRespond: (accept: boolean) => void;
  pending: boolean;
}) {
  return (
    <PanelCard className="p-0">
      <div className="flex items-center gap-3 p-4 pb-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-extrabold text-primary">
          {offer.sellerName.trim().charAt(0) || '؟'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
            {offer.sellerName}
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-bold',
                offer.status === 'accepted'
                  ? 'bg-emerald-100 text-emerald-700'
                  : offer.status === 'declined'
                    ? 'bg-secondary text-muted-foreground'
                    : 'bg-amber-100 text-amber-700',
              )}
            >
              {offer.status === 'accepted' ? 'پذیرفته شد' : offer.status === 'declined' ? 'رد شد' : 'جدید'}
            </span>
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
            {offer.sellerCityName && (
              <span className="flex items-center gap-1"><MapPin size={11} className="text-primary/70" />{offer.sellerCityName}</span>
            )}
            <span className="flex items-center gap-1"><Package size={11} className="text-primary/70" />{offer.categoryName}</span>
            <span>{dateFa(offer.createdAt)}</span>
          </p>
        </div>
      </div>

      <div className="border-t border-border/70 px-4 py-3">
        <p className="text-xs leading-6 text-foreground/90">{offer.message}</p>
        {offer.commissionNote && (
          <p className="mt-2 rounded-md border border-dashed bg-secondary/40 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
            {offer.commissionNote}
          </p>
        )}
      </div>

      {/* اقدام‌ها */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border/70 px-4 py-3">
        {offer.status === 'new' ? (
          <>
            <Button size="sm" className="rounded-md text-xs" disabled={pending} onClick={() => onRespond(true)}>
              {pending ? <Loader2 size={13} className="animate-spin" /> : <BadgeCheck size={13} />}
              می‌پذیرم
            </Button>
            <Button size="sm" variant="outline" className="rounded-md text-xs" disabled={pending} onClick={() => onRespond(false)}>
              <X size={13} />
              رد می‌کنم
            </Button>
          </>
        ) : offer.status === 'accepted' ? (
          <>
            <span className="flex items-center gap-1.5 text-[11px] text-emerald-700">
              <Phone size={12} />
              برای توافق پورسانت و شروع همکاری، با فروشنده تماس بگیرید یا چت را شروع کنید.
            </span>
            {offer.sellerUserName && (
              <Button asChild size="sm" variant="outline" className="ms-auto rounded-md text-xs">
                <Link href={`/c/${offer.sellerUserName}`} target="_blank" rel="noreferrer">
                  <MessageSquare size={13} />
                  کاتالوگ فروشنده
                </Link>
              </Button>
            )}
          </>
        ) : (
          <span className="text-[11px] text-muted-foreground">این پیشنهاد رد شد.</span>
        )}
      </div>
    </PanelCard>
  );
}

export default function PartnerOffersPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const offersQ = useMyPartnerOffers(user?.phone);
  const respondQ = useRespondPartnerOffer(user?.phone);
  const [confirmDecline, setConfirmDecline] = useState<string | null>(null);

  const offers = offersQ.data ?? [];
  const fresh = offers.filter((o) => o.status === 'new');
  const rest = offers.filter((o) => o.status !== 'new');

  const respond = (offer: PartnerOffer, accept: boolean) => {
    respondQ.mutate(
      { offerId: offer.id, accept },
      {
        onSuccess: () =>
          toast({
            description: accept
              ? `پیشنهاد «${offer.sellerName}» پذیرفته شد — برای توافق پورسانت با او تماس بگیرید.`
              : 'پیشنهاد رد شد.',
          }),
      },
    );
    setConfirmDecline(null);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <PanelCard className="flex items-start gap-2.5 border-primary/20 bg-primary/[0.03] p-4">
        <CircleAlert size={15} className="mt-0.5 shrink-0 text-primary" />
        <p className="text-[11px] leading-6 text-foreground/80">
          میزان پورسانت و شرایط همکاری مستقیماً بین شما و فروشنده توافق می‌شود؛ مبلغ پیشنهادی فروشنده فقط یک
          نقطهٔ شروع برای گفتگوست و آیمچ در آن دخالتی ندارد.
        </p>
      </PanelCard>

      {offersQ.isLoading ? (
        <PanelCard className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-lg" />)}
        </PanelCard>
      ) : offers.length === 0 ? (
        <PanelEmptyState
          icon={Handshake}
          title="هنوز پیشنهاد همکاری دریافت نکرده‌اید."
          hint="پروفایل همکاری شما در لیست همکاران فروش برای فروشندگان صنف شما قابل مشاهده است؛ با ساخت شبکهٔ مشتریان و کامل‌کردن پروفایل، شانس دریافت پیشنهاد همکاری بیشتر می‌شود."
          actionLabel="ساخت شبکهٔ مشتریان"
          actionHref="/panel/partner/network"
        />
      ) : (
        <>
          {fresh.length > 0 && (
            <p className="flex items-center gap-1.5 ps-1 text-xs font-bold text-amber-600">
              <span className="size-2 animate-pulse rounded-full bg-amber-400" />
              {fresh.length === 1 ? 'یک پیشنهاد جدید' : `${fresh.length} پیشنهاد جدید`}
            </p>
          )}
          {[...fresh, ...rest].map((o) => (
            <OfferCard
              key={o.id}
              offer={o}
              pending={respondQ.isPending}
              onRespond={(accept) => {
                if (!accept) setConfirmDecline(o.id);
                else respond(o, true);
              }}
            />
          ))}
          {confirmDecline != null && (
            <PanelCard className="flex flex-wrap items-center justify-between gap-2 border-destructive/30 p-3.5">
              <p className="text-[11px] text-foreground/80">این پیشنهاد را رد می‌کنید؟</p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-md text-xs"
                  onClick={() => {
                    const o = offers.find((x) => x.id === confirmDecline);
                    if (o) respond(o, false);
                  }}
                  disabled={respondQ.isPending}
                >
                  بله، رد کن
                </Button>
                <Button size="sm" variant="ghost" className="h-8 rounded-md text-xs" onClick={() => setConfirmDecline(null)}>
                  انصراف
                </Button>
              </div>
            </PanelCard>
          )}
        </>
      )}
    </div>
  );
}
