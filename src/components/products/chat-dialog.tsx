'use client';

import { useState } from 'react';
import { MessageSquareText, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { PresenceDot } from '@/components/shared/presence-dot';
import { ChatWidget } from '@/components/products/chat-widget';
import { findPresence, usePresenceStatus } from '@/lib/api/presence';
import { imgSrc } from '@/lib/image-host';
import { cn } from '@/lib/utils';

/**
 * دکمه «چت با فروشنده» + مودال چت اپ‌گونه:
 *  • موبایل: تمام‌صفحه (۱۰۰dvh) — عین صفحه چت؛ هدر (آواتار+نام+آنلاین+بستن)،
 *    لیست پیام‌ها و کیبورد پایین‌چسب.
 *  • دسکتاپ: شیت بزرگ چسبیده به پایین صفحه (۸۵vh، حداکثر ۶۷۲px، گوشه‌های
 *    بالا گرد) که از پایین بالا می‌آید — الگوی مدال‌های چت وب‌سایت‌ها؛
 *    تاریخچه بلند دیده می‌شود، نه یک جعبه معلق کوچک.
 * دو مسیر: روی آگهی (productId — کنار شماره تماس در کارت فروشنده، مثل پاسکال)
 * و از پروفایل فروشنده (sellerUserName — دکمه «ارسال پیام»، مثل پاسکال).
 * مهمان: فرم چت خودش مودال ورود را باز می‌کند.
 */
export function ChatDialog({
  productId,
  sellerUserName,
  sellerId,
  sellerName,
  sellerAvatarUrl,
  productName,
  className,
  /** رنگ اختیاری آیکونِ دکمه — جدا از رنگ متن (فوتر تماس آگهی ۳۱-۱۲) */
  iconClassName,
  buttonLabel = 'گفتگو با فروشنده',
  buttonVariant = 'outline',
  buttonSize = 'default',
  threadId,
  directSubtitle = 'گفتگوی مستقیم با فروشنده',
  beforeOpen,
}: {
  productId?: number;
  sellerUserName?: string;
  sellerId?: string;
  sellerName: string;
  /** آواتار طرف مقابل — در سربرگ مودال چت (اگر ست شده باشد) */
  sellerAvatarUrl?: string | null;
  productName?: string;
  className?: string;
  iconClassName?: string;
  buttonLabel?: string;
  buttonVariant?: 'outline' | 'default';
  /** اندازه دکمه — icon برای دکمه‌های ریز آمار آگهی (۲-۱۱ دور ۱۸) */
  buttonSize?: 'default' | 'sm' | 'icon';
  /** مکالمهٔ موجود — باز کردن مستقیم همان مکالمه (آمار آگهی) */
  threadId?: string;
  /** زیرعنوان حالت بدون آگهی — مثلاً «گفتگوی مستقیم با خریدار» در CRM */
  directSubtitle?: string;
  /** دروازهٔ باز شدن (خواسته مالک ۷-۱۱) — پیش از باز شدن مودال صدا زده
   *  می‌شود؛ اگر false برگرداند (مثلاً گیت ثبت کالا)، مودال باز نمی‌شود و
   *  صفحه خودش مودال راهنما را باز کرده است */
  beforeOpen?: () => boolean;
}) {
  const { data: presenceItems } = usePresenceStatus({
    ...(sellerId ? { ids: [sellerId] } : {}),
    ...(sellerUserName ? { userNames: [sellerUserName] } : {}),
  });
  const presence = findPresence(presenceItems, {
    ...(sellerId ? { id: sellerId } : {}),
    ...(sellerUserName ? { userName: sellerUserName } : {}),
  });
  const initial = sellerName.trim().charAt(0) || '؟';

  // باز شدن گیت‌دار — beforeOpen (مثل گیت ثبت کالا) می‌تواند مانع شود
  const [open, setOpen] = useState(false);
  const guardOpen = (o: boolean) => {
    if (o && beforeOpen && !beforeOpen()) return;
    setOpen(o);
  };

  return (
    <Dialog open={open} onOpenChange={guardOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={buttonVariant}
          size={buttonSize}
          className={className}
          title={buttonLabel}
        >
          <MessageSquareText size={buttonSize === 'icon' ? 18 : 17} className={iconClassName} />
          {buttonSize !== 'icon' && buttonLabel}
        </Button>
      </DialogTrigger>
      <DialogContent
        dir="rtl"
        showCloseButton={false}
        className={cn(
          // موبایل: تمام‌صفحه — مثل صفحه چت (۱۰۰dvh زیر نوار آدرس مرورگر)
          'top-0 left-0 flex h-[100dvh] w-full translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0',
          'max-w-none sm:max-w-none',
          // دسکتاپ — عین پاسکال (chat-modal-wrapper): پنل ۴۵۰×۵۵۰ چسبیده به پایین،
          // گوشه پایین صفحه (در RTL: start=راست، پس پنل سمت چپ/بیرون می‌افتد)،
          // radius 12px و سایه نرم؛ از پایین بالا می‌آید (bottom-sheet)
          'nav-desktop:bottom-4 nav-desktop:start-4 nav-desktop:top-auto nav-desktop:h-[550px] nav-desktop:w-[450px] nav-desktop:max-w-none nav-desktop:translate-x-0 nav-desktop:translate-y-0 nav-desktop:rounded-[12px] nav-desktop:sm:rounded-[12px] nav-desktop:border nav-desktop:shadow-[0_0_22px_rgba(0,0,0,0.18)]',
          // انیمیشن شیت — بالا آمدن از پایین (نه zoom معلق)
          'duration-300 data-[state=closed]:slide-out-to-bottom data-[state=closed]:zoom-out-100 data-[state=open]:slide-in-from-bottom data-[state=open]:zoom-in-100',
        )}
      >
        {/* سربرگ چت — عین صفحه پیام‌ها: آواتار + نام + آنلاین + زمینه گفتگو */}
        <div className="flex shrink-0 items-center gap-3 border-b bg-card px-3 py-2.5 nav-desktop:px-4">
          <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 text-sm font-extrabold text-primary">
            {sellerAvatarUrl ? (
              <img src={imgSrc(sellerAvatarUrl)} alt={sellerName} className="size-full object-cover" />
            ) : (
              initial
            )}
            <PresenceDot
              online={presence?.online}
              showLabel={false}
              size="sm"
              className="absolute -bottom-0.5 -start-0.5"
            />
          </span>
          <div className="min-w-0 flex-1">
            <DialogTitle className="flex min-w-0 items-center gap-2 text-start text-sm font-extrabold">
              <span className="truncate">چت با {sellerName}</span>
              <PresenceDot
                online={presence?.online}
                lastSeenAt={presence?.lastSeenAt ?? undefined}
                className="shrink-0"
              />
            </DialogTitle>
            <DialogDescription className="truncate text-start text-[11px] leading-5">
              {productId != null && productName
                ? <>درباره «{productName}»</>
                : <>{directSubtitle}</>}
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <button
              type="button"
              aria-label="بستن چت"
              title="بستن چت"
              className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X size={20} />
            </button>
          </DialogClose>
        </div>

        {/* بدنه چت — کل ارتفاع باقی‌مانده را می‌گیرد (لیست + کیبورد پایین‌چسب) */}
        <div className="flex min-h-0 flex-1 flex-col">
          <ChatWidget
            productId={productId}
            sellerUserName={sellerUserName}
            sellerId={sellerId}
            sellerName={sellerName}
            productName={productName}
            threadId={threadId}
            bare
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
