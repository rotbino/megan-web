'use client';

/**
 * ردیف دکمه‌های ارسال (خواستهٔ مالک ۱-۱۲ شب) — کنارِ هر متن/لینک آماده:
 *  · کپی متن (برای پیام‌رسان‌های دیگر)
 *  · پیامک — اپ پیامک موبایل کارشناس با شمارهٔ فروشنده و متنِ پیش‌پر باز می‌شود
 *  · واتس‌اپ / تلگرام / بله / ایتا — صفحهٔ اشتراک‌گذاری رسمی هر پیام‌رسان
 *  · روبیکا — لینک اشتراک عمومی ندارد → متن کپی می‌شود و وب‌اپ باز می‌شود
 * کارشناسان فروش با موبایل کار می‌کنند — دکمه‌ها پهن و لمس‌پذیر (h-9).
 */

import { Copy, ExternalLink, Link2, MessageCircle, MessageSquare, Send, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

/** ۰۹… → ۹۸۹… (فرمت بین‌المللی که wa.me می‌خواهد) */
export function toIntlPhone(phone: string): string {
  const digits = (phone ?? '').replace(/[^\d]/g, '');
  if (digits.startsWith('98')) return digits;
  if (digits.startsWith('0')) return `98${digits.slice(1)}`;
  return digits;
}

/** لینک اپ پیامک — `?&body=` ترفند سازگاری iOS/اندروید (هر دو متن را می‌گیرند) */
export function smsHref(phone: string | null | undefined, text: string): string {
  const body = encodeURIComponent(text);
  return phone ? `sms:${phone}?&body=${body}` : `sms:?&body=${body}`;
}

export function waHref(phone: string | null | undefined, text: string): string {
  const body = encodeURIComponent(text);
  return phone ? `https://wa.me/${toIntlPhone(phone)}?text=${body}` : `https://wa.me/?text=${body}`;
}

/** تلگرام — صفحهٔ اشتراک رسمی (کاربر گفتگو را انتخاب می‌کند؛ متن+لینک پیش‌پر) */
export function telegramHref(text: string, link?: string | null): string {
  const url = link ?? '';
  return `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
}

/** بله — قالب رسمی مستندات docs.bale.ai/links (url + text) */
export function baleHref(text: string, link?: string | null): string {
  const url = link ?? '';
  return `https://ble.ir/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
}

/** ایتا — قالب رسمی مستندات developer.eitaa.com (url + text) */
export function eitaaHref(text: string, link?: string | null): string {
  const url = link ?? '';
  return `https://eitaa.com/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
}

/**
 * ردیف دکمه‌های ارسال — برای متن آماده (پیامک/پیام‌رسان) + گیرندهٔ اختیاری.
 * همه با target=_blank تا در موبایل اپِ مربوطه باز شود (Web Share نمی‌گیریم —
 * کنترل کامل متن می‌خواهیم).
 */
export function ShareButtons({
  text,
  link,
  phone,
  compact = false,
  className,
}: {
  text: string;
  /** لینک اصلی داخل متن — برای اشتراک تلگرام/بله/ایتا که url و text جدا می‌گیرند */
  link?: string | null;
  /** شمارهٔ فروشنده — پیامک/واتس‌اپ مستقیم به او؛ نبود → گیرنده را خودش انتخاب می‌کند */
  phone?: string | null;
  compact?: boolean;
  className?: string;
}) {
  const { toast } = useToast();

  const copy = (what = 'متن') => {
    void navigator.clipboard.writeText(text).then(
      () => toast({ title: `${what} کپی شد`, description: 'برای ارسال در پیام‌رسان دلخواه بچسبانید.' }),
      () => toast({ title: 'کپی نشد — دستی انتخاب و کپی کنید', variant: 'destructive' }),
    );
  };

  /** کپی فقطِ لینک ورود مستقیم (خواستهٔ مالک ۱-۱۲): جداست از متن؛ برای
   *  پیام‌رسان‌هایی که متن بلند را نمی‌خواهند یا جا کم است */
  const copyLink = () => {
    if (!link) return;
    void navigator.clipboard.writeText(link).then(
      () => toast({ title: 'لینک ورود مستقیم کپی شد', description: 'فقط لینک — بدون متن؛ برای ارسال در پیام‌رسان دلخواه بچسبانید.' }),
      () => toast({ title: 'کپی نشد — دستی انتخاب و کپی کنید', variant: 'destructive' }),
    );
  };

  const btn = 'h-9 flex-1 min-w-[74px] gap-1 px-2.5 text-[11px]';

  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      <Button size="sm" className={cn(btn, 'bg-emerald-600 hover:bg-emerald-700')} onClick={() => copy()}>
        <Copy size={13} /> کپی متن
      </Button>
      {link && (
        <Button size="sm" variant="outline" className={cn(btn, 'border-emerald-200 bg-emerald-50/60 text-emerald-700 hover:bg-emerald-100')} onClick={copyLink}>
          <Link2 size={13} /> کپی لینک
        </Button>
      )}
      <Button size="sm" variant="outline" className={btn} asChild>
        <a href={smsHref(phone, text)} target="_blank" rel="noopener" aria-label="ارسال با پیامک">
          <MessageSquare size={13} /> پیامک
        </a>
      </Button>
      {!compact && (
        <>
          <Button size="sm" variant="outline" className={cn(btn, 'text-emerald-700')} asChild>
            <a href={waHref(phone, text)} target="_blank" rel="noopener" aria-label="ارسال با واتس‌اپ">
              <MessageCircle size={13} /> واتس‌اپ
            </a>
          </Button>
          <Button size="sm" variant="outline" className={cn(btn, 'text-sky-600')} asChild>
            <a href={telegramHref(text, link)} target="_blank" rel="noopener" aria-label="ارسال با تلگرام">
              <Send size={13} /> تلگرام
            </a>
          </Button>
          <Button size="sm" variant="outline" className={btn} asChild>
            <a href={baleHref(text, link)} target="_blank" rel="noopener" aria-label="ارسال با بله">
              <Share2 size={13} /> بله
            </a>
          </Button>
          <Button size="sm" variant="outline" className={btn} asChild>
            <a href={eitaaHref(text, link)} target="_blank" rel="noopener" aria-label="ارسال با ایتا">
              <Share2 size={13} /> ایتا
            </a>
          </Button>
          <Button
            size="sm"
            variant="outline"
            className={btn}
            onClick={() => {
              void navigator.clipboard.writeText(text).then(() =>
                toast({ title: 'متن کپی شد', description: 'وب‌اپ روبیکا باز می‌شود — همان‌جا بچسبانید و بفرستید.' }),
              );
              window.open('https://web.rubika.ir/', '_blank', 'noopener');
            }}
          >
            <ExternalLink size={13} /> روبیکا
          </Button>
        </>
      )}
    </div>
  );
}

/** لیست پیامرسان‌ها برای ثبت در نتیجهٔ تماس — «لینک را کجا بفرستم؟» (۱-۱۲ شب) */
export const MESSENGER_OPTIONS = [
  { v: 'واتس‌اپ', icon: MessageCircle },
  { v: 'تلگرام', icon: Send },
  { v: 'بله', icon: Share2 },
  { v: 'ایتا', icon: Share2 },
  { v: 'روبیکا', icon: ExternalLink },
] as const;
