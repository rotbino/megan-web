'use client';

/**
 * ارسال به مخاطبین (خواسته مالک ۴-۱۱؛ بازطراحی ۳۰-۱۲) — کامپوننت مشترک:
 *  • دکمهٔ «ارسال به مخاطبین» — فقط موبایل (دسکتاپ مخفی).
 *  • بات‌شیت مخاطبین: مخاطبینِ ذخیره‌شده + همگام‌سازی از دفترچهٔ گوشی.
 *
 * (۳۰-۱۲ خواستهٔ مالک — سه اشکال، سه تغییر):
 *  ۱) «فقط ۸ مخاطب نشان می‌دهد»: مرورگر وب اجازهٔ خواندن دفترچهٔ کامل گوشی
 *     را ندارد — کاربر خودش در پیکر رسمی گوشی مخاطب را انتخاب می‌کند و
 *     هر بار «افزودن از مخاطبین گوشی» می‌تواند تعداد بیشتری اضافه کند؛
 *     دکمهٔ همگام‌سازی حالا همیشه در دسترس/در دید است و تعداد مخاطبین
 *     همیشه گوشزد می‌شود.
 *  ۲) «فقط عنوان می‌رود نه لینک»: متن پیام همیشه «عنوان + لینک کامل صفحه»
 *     است (shareMessage) — لینک ارزش اشتراک‌گذاری است.
 *  ۳) «انتخاب مخاطب بعد پیام‌رسان بعد دوباره پیدا کردن مخاطب»: دیگر هیچ
 *     پیام‌رسانی وسط نیست — انتخاب مخاطب = باز شدن برنامهٔ پیامک گوشی با
 *     «شمارهٔ همان مخاطب در گیرنده» و «عنوان + لینک در متن»؛ کاربر فقط
 *     دکمهٔ ارسال را می‌زند.
 */

import { useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw, Search, Send, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BottomSheet } from '@/components/shared/bottom-sheet';
import { useAuth } from '@/lib/mock/auth';
import { useImportPhoneContacts, useMyPhoneContacts } from '@/lib/mock/hooks';
import { imgSrc } from '@/lib/image-host';
import type { PhoneContact } from '@/lib/mock/api';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

/** props دکمهٔ «ارسال به مخاطبین» — لینک/متن قابل‌گذاشتنی */
export interface SendToContactsProps {
  /** لینک قابل‌اشتراک (مثل /c/{id} یا آدرس آگهی) — خالی = صفحهٔ اول (دعوت) */
  shareUrl?: string;
  /** متن پیام — عنوان/کپشن همان صفحه؛ لینک کامل خودکار کنارش می‌نشیند */
  shareText?: string;
  className?: string;
}

/** مطلق‌سازی لینک — نسبی‌ها با دامنهٔ جاری کامل می‌شوند */
function absoluteUrl(url: string): string {
  if (url.startsWith('http')) return url;
  if (typeof window !== 'undefined') return `${window.location.origin}${url}`;
  return `https://imach.ir${url}`;
}

/** متن پیام (۳۰-۱۲): «عنوان + لینک» — لینک همیشه می‌رود؛ اگر متنِ رسیده
 *  خودش از قبل لینک را دارد (مثل «کاتالوگ من»)، دیگر دوباره اضافه نمی‌شود.
 *  بدون عنوان، دعوت عمومی با لینک. لینکِ بدون متن هم متنِ معرفی آیمچ می‌گیرد. */
function shareMessage(shareUrl?: string, shareText?: string): string {
  const link = shareUrl ? absoluteUrl(shareUrl) : 'https://imach.ir';
  if (shareText) {
    if (shareText.includes(link) || (shareUrl && shareText.includes(shareUrl))) return shareText;
    return `${shareText}\n${link}`;
  }
  if (shareUrl) {
    return `سلام، این را در آیمچ ببین — بازار خرید و فروش عمده: ${link}`;
  }
  return `سلام، شما را به آیمچ دعوت می‌کنم — بازار خرید و فروش عمده. عضو شوید: ${link}`;
}

/** شکل خروجی Contact Picker مرورگر */
interface PickedContact {
  name?: string[];
  tel?: string[];
}

/** پشتیبانی Contact Picker (Android Chrome) — بقیه فقط لیست ذخیره‌شده را می‌بینند */
function pickerSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof (navigator as { contacts?: { select?: unknown } }).contacts?.select === 'function';
}

/** انتخاب مخاطبین توسط خود کاربر — null یعنی لغو/خطا */
async function pickPhoneContacts(): Promise<{ name?: string; phone: string }[] | null> {
  try {
    const contacts = (navigator as unknown as {
      contacts: { select: (p: string[], o: { multiple: boolean }) => Promise<PickedContact[]> };
    }).contacts;
    const selected = await contacts.select(['name', 'tel'], { multiple: true });
    return selected
      .map((c) => ({ name: c.name?.[0]?.trim() || undefined, phone: (c.tel?.[0] ?? '').trim() }))
      .filter((c) => c.phone);
  } catch {
    return null; // کاربر بست/رد کرد
  }
}

/** لینک پیامک — iOS جداکنندهٔ & می‌خواهد، بقیهٔ موبایل‌ها ? */
function smsInviteHref(phone: string, msg: string): string {
  const isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);
  const body = encodeURIComponent(msg);
  return isIOS ? `sms:${phone}&body=${body}` : `sms:${phone}?body=${body}`;
}

/** نمایش یک مخاطب (۳۰-۱۲) — یک اقدام واحد: «ارسال پیامک» = برنامهٔ پیامک
 *  گوشی با شمارهٔ مخاطب در گیرنده و «عنوان + لینک» در متن؛ کاربر فقط دکمهٔ
 *  ارسال را می‌زند. عضو بودن فقط برچسب است. */
function ContactRow({ c, msg }: { c: PhoneContact; msg: string }) {
  const title = c.name?.trim() || c.phone;
  return (
    <li className="flex items-center gap-2.5 px-3 py-2.5">
      <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-secondary text-sm font-extrabold text-primary">
        {c.memberAvatarUrl ? (
          <img src={imgSrc(c.memberAvatarUrl)} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          title.trim().charAt(0)
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[13px] font-bold">{title}</span>
          {c.isMember && (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-600">
              <CheckCircle2 size={11} />
              عضو
            </span>
          )}
        </span>
        <span dir="ltr" className="block truncate text-[11px] text-muted-foreground">
          {c.phone}
        </span>
      </span>
      <a
        href={smsInviteHref(c.phone, msg)}
        title={`ارسال پیامک با لینک به ${title}`}
        className="flex shrink-0 items-center gap-1 rounded-md bg-primary px-2.5 py-1.5 text-[11px] font-bold text-primary-foreground transition-colors hover:bg-primary-deep"
      >
        <Send size={12} />
        ارسال پیامک
      </a>
    </li>
  );
}

/** بات‌شیت مخاطبین — لیست + جستجو + همگام‌سازی مجدد از گوشی */
function ContactsSheet({ open, onClose, msg }: { open: boolean; onClose: () => void; msg: string }) {
  const { toast } = useToast();
  const { data, isLoading } = useMyPhoneContacts();
  const importContacts = useImportPhoneContacts();
  const [q, setQ] = useState('');

  const items = data?.items ?? [];
  const visible = useMemo(() => {
    const t = q.trim();
    if (!t) return items;
    return items.filter((c) => (c.name ?? '').includes(t) || c.phone.includes(t));
  }, [items, q]);

  /** همگام‌سازی از گوشی — خود کاربر مخاطبین را در پیکر رسمی گوشی انتخاب
   *  می‌کند؛ هر بار تعداد دلخواه. مرورگر وب دفترچهٔ کامل را نمی‌دهد — این
   *  محدودیتِ پلتفرم است؛ دکمه همیشه در دسترس است تا لیست رشد کند. */
  const syncFromPhone = async () => {
    const picked = await pickPhoneContacts();
    if (!picked || picked.length === 0) return;
    try {
      const r = await importContacts.mutateAsync(picked);
      toast({
        description:
          r.imported > 0
            ? `${r.imported.toLocaleString('fa-IR')} مخاطب جدید اضافه شد.`
            : 'مخاطبین شما به‌روز است.',
      });
    } catch (err) {
      toast({ description: err instanceof Error ? err.message : 'درون‌ریزی مخاطبین ناموفق بود.', variant: 'destructive' });
    }
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="ارسال به مخاطبین">
      {/* جستجو + همگام‌سازی — دکمهٔ همگام‌سازی با متن، همیشه در دید (۳۰-۱۲) */}
      <div className="flex shrink-0 items-center gap-2 border-b border-border/70 px-3 py-2.5">
        <div className="relative min-w-0 flex-1">
          <Search size={14} className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="جستجوی مخاطب…"
            className="h-9 rounded-md pe-8 text-xs"
          />
        </div>
        {pickerSupported() && (
          <Button
            size="sm"
            variant="outline"
            className="h-9 shrink-0 rounded-md gap-1 px-2.5 text-[11px] font-bold"
            disabled={importContacts.isPending}
            onClick={() => void syncFromPhone()}
            aria-label="افزودن مخاطب از دفترچهٔ گوشی"
            title="مخاطبین بیشتر از دفترچهٔ گوشی انتخاب و اضافه کنید"
          >
            <RefreshCw size={13} className={cn(importContacts.isPending && 'animate-spin')} />
            افزودن از گوشی
          </Button>
        )}
      </div>

      {/* لیست */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-md bg-secondary/60" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-6 text-center">
            <Users size={28} className="mx-auto text-muted-foreground/50" />
            {pickerSupported() ? (
              <>
                <p className="mt-2 text-xs leading-6 text-muted-foreground">
                  مخاطبین گوشی‌تان را یک‌بار در آیمچ لود کنید — در پیکر رسمی گوشی هر تعداد که بخواهید انتخاب کنید.
                </p>
                <Button size="sm" className="mt-3 rounded-md" disabled={importContacts.isPending} onClick={() => void syncFromPhone()}>
                  {importContacts.isPending ? <RefreshCw size={14} className="animate-spin" /> : <Users size={14} />}
                  افزودن از مخاطبین گوشی
                </Button>
              </>
            ) : (
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                این مرورگر از خواندن مخاطبین گوشی پشتیبانی نمی‌کند — با کروم اندروید باز کنید.
              </p>
            )}
          </div>
        ) : visible.length === 0 ? (
          <p className="p-6 text-center text-xs text-muted-foreground">مخاطبی با این نام پیدا نشد.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {visible.map((c) => (
              <ContactRow key={c.id} c={c} msg={msg} />
            ))}
          </ul>
        )}
      </div>

      {/* پانویس — تعداد + نکتهٔ پلتفرم */}
      {items.length > 0 && (
        <div className="shrink-0 border-t border-border/70 px-3 py-2">
          <p className="text-center text-[11px] text-muted-foreground">
            {visible.length.toLocaleString('fa-IR')} مخاطب
            {pickerSupported() && (
              <>
                {' — '}
                برای مخاطب بیشتر، «افزودن از گوشی» را بزنید.
              </>
            )}
          </p>
        </div>
      )}
    </BottomSheet>
  );
}

/**
 * دکمهٔ «ارسال به مخاطبین» — فقط موبایل؛ اولین دکمهٔ جعبهٔ اشتراک.
 * کلیک: لیست خالی است → مستقیم پیکر مخاطبین گوشی باز می‌شود (لود یک‌باره)؛
 * در غیر این صورت بات‌شیت مخاطبین باز می‌شود.
 */
export function SendToContactsButton({ className, shareUrl, shareText }: SendToContactsProps) {
  const { user } = useAuth();
  const { data } = useMyPhoneContacts();
  const [open, setOpen] = useState(false);
  const hasContacts = (data?.items?.length ?? 0) > 0;
  const msg = shareMessage(shareUrl, shareText);

  const onClick = async () => {
    if (!user) return; // فقط کاربر واردشده — رندر هم گیت شده
    if (hasContacts || !pickerSupported()) {
      setOpen(true);
      return;
    }
    // لود یک‌باره: اول پیکر مخاطبین، بعد بات‌شیت
    const picked = await pickPhoneContacts();
    if (picked && picked.length > 0) {
      const { importPhoneContacts } = await import('@/lib/mock/api');
      try {
        await importPhoneContacts(picked);
      } catch {
        /* خطا را در بات‌شیت/توست بعدی نشان می‌دهیم — لیست به‌هرحال باز می‌شود */
      }
    }
    setOpen(true);
  };

  if (!user) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => void onClick()}
        className={cn(
          'hidden h-8 w-full items-center justify-center gap-1.5 rounded-md border border-input bg-card px-3 text-[11px] font-bold text-foreground/80 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary nav-mobile:flex',
          className,
        )}
      >
        <Users size={14} />
        ارسال به مخاطبین
      </button>
      {open && <ContactsSheet open={open} onClose={() => setOpen(false)} msg={msg} />}
    </>
  );
}

/** صادرات داخل‌ماژول برای استفادهٔ آینده در جاهای دیگر (بدون رندر مجدد) */
export { ContactsSheet, ContactRow };
