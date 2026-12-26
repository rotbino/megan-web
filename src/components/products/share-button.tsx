'use client';

import { useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { SendToContactsButton } from '@/components/shared/send-to-contacts';
import { cn } from '@/lib/utils';

/**
 * اشتراک‌گذاری آگهی (خواستهٔ مالک ۲-۱۱ دور یازدهم — ۴۴px هدف لمسی).
 * موبایل: Web Share بومی (تلگرام/واتس‌اپ/… خود گوشی)؛ دسکتاپ: کپی لینک.
 * (۲۸-۱۲ خواستهٔ مالک) در کنار آن، دکمهٔ «ارسال به مخاطبین» فقط در موبایل —
 * بات‌شیت مخاطبین گوشی: عضو آیمچ = ارسال مستقیم لینک همین آگهی؛ غیرعضو =
 * پیامک دعوت. قلاب اصلی رشد آیمچ همان مخاطبین است.
 */
export function ShareButton({ url, title }: { url: string; title: string }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const full = url.startsWith('http') ? url : `${window.location.origin}${url}`;
    // وب‌شیر بومی اگر بود — تجربهٔ بهتر موبایل
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, url: full });
        return;
      } catch {
        /* کاربر خودش بست — کپی نمی‌کنیم */
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      toast({ description: 'لینک آگهی کپی شد.' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ description: 'کپی لینک ممکن نشد.', variant: 'destructive' });
    }
  };

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={share}
        aria-label="اشتراک‌گذاری آگهی"
        title="اشتراک‌گذاری آگهی"
        className={cn(
          'inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary',
          copied && 'border-primary/45 text-primary',
        )}
      >
        {copied ? <Check size={22} strokeWidth={2.2} /> : <Share2 size={22} strokeWidth={2.2} />}
      </button>
      {/* ارسال به مخاطبین (۲۸-۱۲) — فقط موبایل و فقط کاربر واردشده؛
          خودش رندر نمی‌شود اگر شرایط نباشد */}
      <SendToContactsButton shareUrl={url} shareText={`${title}`} className="!h-11 !w-auto !px-3 text-xs" />
    </span>
  );
}
