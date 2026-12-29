'use client';

/**
 * (۳۰-۱۲ خواستهٔ مالک) فاعلان گزارش کاتالوگ — «چه کسی؟» پشت شمارنده‌ها.
 * کارت‌های آمار «نمای کلی» کاتالوگ من کلیک‌پذیر شدند: بازدید‌ها → لیست
 * بازدیدکنندگان (عضو با نام + مهمان با برچسب «مهمان»، با تاریخ/ساعت)،
 * ذخیره‌کنندگان → لیست ذخیره‌کنندگان. هر ردیفِ عضو: دکمهٔ تماس + چت +
 * لینک کاتالوگ او. گیت بسته: دارندهٔ بستهٔ فعال لیست را می‌بیند؛ بقیه
 * پیام «فقط برای کاربران ویژه» + دکمهٔ رفتن به بسته‌ها.
 */

import Link from 'next/link';
import { BookmarkCheck, Crown, Eye, BookOpen, Loader2, Phone, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { PhoneReveal } from '@/components/shared/phone-reveal';
import { ChatDialog } from '@/components/products/chat-dialog';
import { useMyCatalogActors } from '@/lib/mock/hooks';
import type { CatalogSaverRow, CatalogViewerRow } from '@/lib/mock/api';
import { imgSrc } from '@/lib/image-host';
import { cn } from '@/lib/utils';

/** تاریخ/ساعت خوانا — «۱۴۰۳/۱۰/۰۹، ۱۴:۳۰» */
function faDateTime(server: string): string {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(server.replace(' ', 'T') + 'Z'));
  } catch {
    return server;
  }
}

/** اقدامات یک عضو — تماس + چت + کاتالوگ (۳۰-۱۲) */
function MemberActions({
  id,
  userName,
  name,
  avatarUrl,
}: {
  id: string;
  userName: string;
  name: string;
  avatarUrl?: string | null;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <PhoneReveal sellerName={name} userName={userName}>
        <Button
          variant="outline"
          size="icon"
          aria-label={`تماس با ${name}`}
          title={`تماس با ${name}`}
          className="size-9 rounded-lg"
        >
          <Phone size={15} />
        </Button>
      </PhoneReveal>
      <ChatDialog
        sellerUserName={userName}
        sellerId={id}
        sellerName={name}
        sellerAvatarUrl={avatarUrl}
        buttonLabel={`چت با ${name}`}
        buttonVariant="outline"
        buttonSize="icon"
        directSubtitle="گفتگوی مستقیم"
        className="size-9 rounded-lg"
      />
      <Button asChild variant="ghost" size="icon" className="size-9 rounded-lg" aria-label={`کاتالوگ ${name}`} title={`کاتالوگ ${name}`}>
        <Link href={`/c/${userName}`}>
          <BookOpen size={15} />
        </Link>
      </Button>
    </div>
  );
}

/** یک بازدید — عضو یا مهمان */
function ViewerRow({ v }: { v: CatalogViewerRow }) {
  if (v.guest || !v.user) {
    return (
      <li className="flex items-center gap-3 rounded-lg border bg-card p-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold text-muted-foreground">
          <UserRound size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold">مهمان</p>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {faDateTime(v.at)} — بدون ورود به حساب
          </p>
        </div>
      </li>
    );
  }
  const name = `${v.user.firstName} ${v.user.lastName}`.trim() || 'کاربر آیمچ';
  return (
    <li className="flex items-center gap-3 rounded-lg border bg-card p-3">
      {v.user.avatarUrl ? (
        <img src={imgSrc(v.user.avatarUrl)} alt={name} className="size-10 shrink-0 rounded-full object-cover" loading="lazy" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">
          {v.user.firstName?.[0] ?? '؟'}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-bold">{name}</p>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {v.user.cityName ? `${v.user.cityName} — ` : ''}
          {faDateTime(v.at)}
        </p>
      </div>
      <MemberActions id={v.user.id} userName={v.user.userName} name={name} avatarUrl={v.user.avatarUrl} />
    </li>
  );
}

/** یک ذخیره‌کننده */
function SaverRow({ s }: { s: CatalogSaverRow }) {
  const name = `${s.firstName} ${s.lastName}`.trim() || 'کاربر آیمچ';
  return (
    <li className="flex items-center gap-3 rounded-lg border bg-card p-3">
      {s.avatarUrl ? (
        <img src={imgSrc(s.avatarUrl)} alt={name} className="size-10 shrink-0 rounded-full object-cover" loading="lazy" />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">
          {s.firstName?.[0] ?? '؟'}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-bold">{name}</p>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {s.cityName ? `${s.cityName} — ` : ''}
          {faDateTime(s.savedAt)}
        </p>
      </div>
      <MemberActions id={s.id} userName={s.userName} name={name} avatarUrl={s.avatarUrl} />
    </li>
  );
}

/** آپ‌سل بسته — کاربر بدون بستهٔ فعال (۳۰-۱۲ خواستهٔ مالک) */
function LockedBox({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-3 p-2 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-amber-400/15 text-amber-500">
        <Crown size={26} />
      </span>
      <p className="text-sm font-extrabold leading-6">این بخش فقط برای کاربران ویژه قابل نمایش است</p>
      <p className="mx-auto max-w-xs text-xs leading-6 text-muted-foreground">
        با تهیهٔ یکی از بسته‌های اشتراک آیمچ، علاوه بر امکانات فروشندهٔ ویژه،
        نام و مشخصات بازدیدکنندگان و ذخیره‌کنندگان کاتالوگ‌تان را هم می‌بینید و
        می‌توانید مستقیم با آن‌ها تماس بگیرید یا گفتگو را شروع کنید.
      </p>
      <Button asChild onClick={onClose} className="rounded-md font-bold">
        <Link href="/panel/pricing">مشاهده بسته‌ها</Link>
      </Button>
    </div>
  );
}

/** مودال فاعلان — kind: viewers | savers */
export function ReportActorsDialog({
  kind,
  open,
  onOpenChange,
}: {
  kind: 'viewers' | 'savers';
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { data, isLoading } = useMyCatalogActors(open);

  const isViewers = kind === 'viewers';
  const Icon = isViewers ? Eye : BookmarkCheck;
  const title = isViewers ? 'بازدیدکنندگان کاتالوگ' : 'ذخیره‌کنندگان کاتالوگ';
  const rows = isViewers ? data?.viewers : data?.savers;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-h-[85dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader className="text-start">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Icon size={17} className="text-primary" />
            {title}
          </DialogTitle>
          <DialogDescription className="text-start">
            {isViewers
              ? 'بازدیدهای اخیر (۳۰ روز) — کاربران واردشده با نام و مهمان‌ها جدا.'
              : 'کاربرانی که کاتالوگ شما را برای خودشان ذخیره کرده‌اند.'}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 rounded-lg" />
            ))}
          </div>
        ) : data?.locked ? (
          <LockedBox onClose={() => onOpenChange(false)} />
        ) : rows && rows.length > 0 ? (
          <ul className="space-y-2">
            {isViewers
              ? (rows as CatalogViewerRow[]).map((v, i) => <ViewerRow key={`${v.at}-${i}`} v={v} />)
              : (rows as CatalogSaverRow[]).map((s) => <SaverRow key={s.id} s={s} />)}
          </ul>
        ) : (
          <p className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
            {isViewers ? 'هنوز بازدیدی ثبت نشده است.' : 'هنوز کسی کاتالوگ شما را ذخیره نکرده است.'}
          </p>
        )}

        {isLoading && (
          <p className="sr-only" role="status">
            <Loader2 size={14} className="animate-spin" /> در حال دریافت…
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** کارت آمار کلیک‌پذیر (۳۰-۱۲) — باز کردن مودال فاعلان همان شاخص */
export function StatCardButton({
  icon: Icon,
  label,
  value,
  hint,
  highlight = false,
  onClick,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  value: string;
  hint: string;
  highlight?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${label} — مشاهدهٔ جزئیات`}
      className={cn(
        'group rounded-xl border bg-card p-4 text-start transition-colors hover:border-primary/40',
        highlight && 'border-primary/40 bg-primary/5',
      )}
    >
      <Icon size={17} className={highlight ? 'text-primary' : 'text-muted-foreground'} />
      <p className="mt-2 font-num text-xl font-black leading-7">{value}</p>
      <p className="mt-0.5 text-[11px] font-bold leading-4">{label}</p>
      <p className="mt-1 text-[10.5px] leading-4 text-muted-foreground group-hover:text-primary/80">
        {hint}
      </p>
    </button>
  );
}
