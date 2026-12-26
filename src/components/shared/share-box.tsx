'use client';

/**
 * جعبه «اشتراک گذاری» — عین کاتالوگ عمومی پاسکال:
 * «ارسال برای دوستان» با دکمه‌های تلگرام / واتس‌اپ / ایمیل + کپی لینک کاتالوگ.
 */

import { Copy, Mail, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { SendToContactsButton } from '@/components/shared/send-to-contacts';
import { useOrigin } from '@/lib/use-origin';

export function ShareBox({ path, url, hint, title }: { path?: string; url?: string; hint?: string; title?: string }) {
  const { toast } = useToast();
  // لینک کامل از location صفحهٔ فعلی ساخته می‌شود (خواستهٔ مالک ۱۰-۱۱ دور ۴)
  // — path نسبی مثل /c/{id}؛ url مطلق (سازگاری با مصرف‌کننده‌های قدیمی)
  const origin = useOrigin();
  const fullUrl = url ?? (path ? `${origin}${path}` : '');
  // عنوان اشتراک — شبکه‌های اجتماعی متن پیام را از همین می‌سازند (۲۸-۱۲)
  const shareTitle = title ?? 'کاتالوگ محصولات در آیمچ — بازار خرید و فروش عمده';

  const btn = 'h-8 flex-1 rounded-md text-[11px]';

  return (
    <div className="rounded-md border bg-card p-4">
      <p className="flex items-center gap-1.5 text-sm font-bold">
        <Share2 size={15} className="text-primary" />
        اشتراک گذاری
      </p>
      <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
        {hint ?? 'برای ارتباط با من روی دکمه ی ارسال پیام بزنید. خوشحال می شوم کاتالوگ من را با همکارانتان به اشتراک بگذارید.'}
      </p>
      {/* ارسال به مخاطبین (خواسته مالک ۴-۱۱) — اولین دکمه؛ فقط موبایل.
          (۲۸-۱۲) sharePath پاس می‌شود تا پیامِ مخاطبین لینکِ همین کاتالوگ را ببرد؛
          shareText عنوان بافت‌دار همان صفحه را هم می‌رساند (کاتالوگ/آگهیِ دقیق) */}
      <SendToContactsButton
        className="mt-3"
        shareUrl={path}
        shareText={path ? `${shareTitle}\n${fullUrl}` : undefined}
      />
      {/* (۲۸-۱۲) دکمه‌های واقعی به‌جای «به‌زودی» — اشتراک‌گذاری با وب‌ویو
          تلگرام/واتس‌اپ/ایمیل: بازکردن لینک استاندارد هر شبکه با متن+URL */}
      <div className="mt-2 flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          className={btn}
          asChild={!!fullUrl}
          onClick={fullUrl ? undefined : undefined}
        >
          {fullUrl ? (
            <a
              href={`https://t.me/share/url?url=${encodeURIComponent(fullUrl)}&text=${encodeURIComponent(shareTitle)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              تلگرام
            </a>
          ) : (
            <span>تلگرام</span>
          )}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className={btn}
          asChild={!!fullUrl}
        >
          {fullUrl ? (
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${shareTitle} ${fullUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              واتس آپ
            </a>
          ) : (
            <span>واتس آپ</span>
          )}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className={btn}
          asChild={!!fullUrl}
        >
          {fullUrl ? (
            <a
              href={`mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(fullUrl)}`}
            >
              <Mail size={13} /> ایمیل
            </a>
          ) : (
            <span>
              <Mail size={13} /> ایمیل
            </span>
          )}
        </Button>
      </div>
      <button
        type="button"
        onClick={() => {
          if (typeof navigator !== 'undefined' && navigator.clipboard) {
            navigator.clipboard.writeText(fullUrl).catch(() => {});
          }
          toast({ description: 'کپی شد.' });
        }}
        dir="ltr"
        className="mt-2.5 flex w-full items-center justify-center gap-1.5 overflow-hidden rounded-md border border-dashed py-2 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
      >
        <Copy size={12} className="shrink-0" />
        <span className="truncate">{fullUrl || '…'}</span>
      </button>
    </div>
  );
}
