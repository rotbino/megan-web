'use client';

/**
 * پوسته پنل ادمین — کاملاً جدا از پوسته کاربران (components/panel):
 *  • تم سفیدِ فلت: سایدبار سفید + فقط یک خط ظریف بین منو و محتوا (border-e)؛
 *    رنگ اصلی (آبی) فقط در دکمه‌ها و لهجه‌های کوچک، نه پس‌زمینه
 *  • سایدبار آکاردئونی (خواستهٔ مالک ۱-۱۱): هر گروه به‌صورت پیش‌فرض بسته؛
 *    فقط گروه اول باز است و با باز کردن هر گره، بقیهٔ گره‌ها بسته می‌شوند
 *    تا پنل شلوغ و ترسناک نباشد. گروهِ صفحهٔ فعال خودکار باز می‌ماند.
 *  • نشان قرمز صف‌های در انتظار (آگهی/درخواست/احراز/شارژ/فیش بسته) روی
 *    آیتم مربوطه — ادمین فیش خرید بستهٔ خودش را هم مثل بقیه کاربران همین‌جا
 *    می‌بیند و تأیید می‌کند (خواستهٔ مالک ۱-۱۱).
 *  • دسکتاپ: سایدبار ثابت سمت راست + محتوای سفید — موبایل: تاپ‌بار + دراور
 *  • گارد نشست: توکن ادمین → me؛ ناموفق → /admin/login
 *  • تغییر رمز خودم از تاپ‌بار (API زنده — admin/auth/changePassword)
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  BadgeCheck,
  Boxes,
  ChevronDown,
  ClipboardList,
  CloudOff,
  Coins,
  Crown,
  DatabaseBackup,
  DatabaseZap,
  Headset,
  Handshake,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  MessageSquareText,
  MessagesSquare,
  Network,
  PhoneCall,
  ScrollText,
  Settings,
  Sparkles,
  Star,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { adminChangePassword, adminLogout, fetchAdminMe, fetchAdminQueues, type AdminProfile } from '@/lib/admin/api';
import { cn } from '@/lib/utils';

/** منوی پنل — آکاردئونی (خواستهٔ مالک ۱-۱۱): هر گروه پیش‌فرض بسته؛
 *  باز کردن هر گره بقیه را می‌بندد؛ گروهِ صفحهٔ فعال خودکار باز است.
 *  سلسله‌مراتب (خواستهٔ مالک ۸-۱۱): تیتر گروه = برچسب ریز کم‌رنگِ جداکننده‌دار؛
 *  زیرگروه‌ها با خط راهنمای درخت (border-s) جلوتر می‌آیند تا گروه (مثل
 *  «اطلاعات پایه») از زیرگروهش (مثل «دسته‌بندی‌ها») کاملاً متمایز باشد؛
 *  آیکون جهت RTL-native است (بسته = چپ‌گرد).
 *  «ادمین‌ها» فقط برای مدیر ارشد. badge: کلید صف در انتظار (نشان قرمز). */
interface NavItem {
  href: string;
  label: string;
  Icon: typeof LayoutDashboard;
  superOnly: boolean;
  /** کلید نشان قرمز — شمار ردیف‌های در انتظار بررسی همان صفحه */
  badge?: keyof import('@/lib/admin/api').AdminQueues;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'کاربران و ارتباطات',
    items: [
      { href: '/admin/users', label: 'کاربران', Icon: Users, superOnly: false },
      { href: '/admin/activities', label: 'فعالیت کاربران', Icon: Activity, superOnly: false },
      { href: '/admin/chats', label: 'چت‌های کاربران', Icon: MessagesSquare, superOnly: false },
      { href: '/admin/calls', label: 'گزارش تماس‌ها', Icon: PhoneCall, superOnly: false },
      // همکاران فروش (خواستهٔ مالک ۲۷-۱۲) — مدیریت، شبکهٔ مشتریان و اعطای صنف
      { href: '/admin/sales-partners', label: 'همکاران فروش', Icon: Handshake, superOnly: false },
    ],
  },
  {
    // پشتیبانی کاربران (خواستهٔ مالک ۸-۱۱ دور ۲۱) — چت پشتیبانی + نظرسنجی‌ها؛
    // بعداً تیکت و بقیه هم به همین گروه اضافه می‌شوند
    title: 'پشتیبانی',
    items: [
      { href: '/admin/support', label: 'تیکت کاربران', Icon: Headset, superOnly: false, badge: 'unreadSupportMessages' },
      // پیام مستقیم به کاربران (خواستهٔ مالک ۸-۱۱ دور ۲۴) — ارسال تکی/گروهی؛
      // سمت کاربر در مکالمهٔ «پشتیبانی آیمچ» می‌نشیند + بج لحظه‌ای (WS)
      { href: '/admin/user-messages', label: 'پیام به کاربران', Icon: Megaphone, superOnly: false },
      { href: '/admin/surveys', label: 'بازخوردهای نظرسنجی', Icon: MessageSquareText, superOnly: false },
    ],
  },
  {
    title: 'بازار و محتوا',
    items: [
      { href: '/admin/products', label: 'آگهی‌ها', Icon: Boxes, superOnly: false, badge: 'pendingProducts' },
      // گزارش آگهی‌ها روی تاکسونومی v2 (۱۶-۱۱) — به‌فرمای مالک به مسیر عمومی
      // /product-filter منتقل شد تا صفحهٔ نهایی واقعی طراحی شود؛ پس از تکمیل
      // جای /product-list را می‌گیرد. ادمین همچنان با همان API کار می‌کند.
      { href: '/admin/buy-requests', label: 'درخواست‌های خرید', Icon: ClipboardList, superOnly: false, badge: 'pendingBuyRequests' },
      // ثبت‌نام سرویس‌های تخصصی — میدان‌یار/خرید از کارخانه/پخشیار/همخرید از /services (۱۷-۱۱)
      { href: '/admin/service-signups', label: 'ثبت‌نام سرویس‌ها', Icon: Sparkles, superOnly: false },
      { href: '/admin/reviews', label: 'نظرات فروشندگان', Icon: Star, superOnly: false, badge: 'pendingReviews' },
      { href: '/admin/verifications', label: 'احراز هویت', Icon: BadgeCheck, superOnly: false, badge: 'pendingVerifications' },
    ],
  },
  {
    title: 'مالی و فروش',
    items: [
      { href: '/admin/charges', label: 'شارژها', Icon: Coins, superOnly: false, badge: 'pendingCharges' },
      { href: '/admin/packages', label: 'بسته‌ها و کمپین‌ها', Icon: Crown, superOnly: false, badge: 'pendingPackages' },
      { href: '/admin/billing', label: 'تنظیمات شارژ و مصرف', Icon: Settings, superOnly: false },
    ],
  },
  {
    title: 'اطلاعات پایه',
    items: [
      { href: '/admin/categories', label: 'دسته‌بندی‌ها', Icon: Network, superOnly: false },
      { href: '/admin/locations', label: 'مکان‌ها', Icon: MapPin, superOnly: false },
    ],
  },
  {
    title: 'سیستم',
    items: [
      { href: '/admin/logs', label: 'لاگ عملیات', Icon: ScrollText, superOnly: false },
      // (۲۸-۱۲ عصر) بک‌آپ افزایشی — دکمهٔ پنل باندل می‌سازد؛ اعمال روی سیستم
      // مالک با backup:pull/restore. superOnly چون توکن بک‌آپ هم دارد
      { href: '/admin/backup', label: 'بک‌آپ و همگام‌سازی', Icon: DatabaseBackup, superOnly: true },
      { href: '/admin/admins', label: 'ادمین‌ها', Icon: UserCog, superOnly: true },
      { href: '/admin/settings', label: 'تنظیمات', Icon: Settings, superOnly: false },
      // ایمپورتر پاسکال و مدیریت کاربران ایمپورت‌شده به بخش جدای «دیتا ایمپورت»
      // منتقل شدند (خواستهٔ مالک ۱۳-۱۱) — کاملاً جدا از سایر بخش‌های ادمین:
      // /data-import (ریدایرکت از /admin/importer هم هست)
    ],
  },
];

/** نشان قرمز شمار صف — فقط وقتی ردیفی در انتظار است */
function QueueBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      className="ms-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold leading-none text-white"
      aria-label={`${count} مورد در انتظار بررسی`}
    >
      {count > 99 ? '۹۹+' : new Intl.NumberFormat('fa-IR').format(count)}
    </span>
  );
}

function SidebarNav({ onNavigate, superAdmin }: { onNavigate?: () => void; superAdmin?: boolean }) {
  const pathname = usePathname() ?? '/admin';
  const isActive = useCallback(
    (href: string) =>
      href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`),
    [pathname],
  );

  // گروهِ صفحهٔ فعال — همیشه باز باشد (حتی اگر کاربر گروه دیگری را باز کند،
  // با ناوبری به داخل گروه، همین‌جا باز می‌شود)
  const activeGroupIndex = useMemo(() => {
    const idx = NAV_GROUPS.findIndex((g) => g.items.some((it) => isActive(it.href)));
    return idx === -1 ? null : idx;
  }, [isActive]);

  // آکاردئون (خواستهٔ مالک): تک‌باز — باز کردن هر گره بقیه را می‌بندد.
  // ناوبری به داخل یک گروه، همان گروه را باز می‌کند؛ اما کلیک صریح
  // کاربر همیشه مؤثر است (رفع باگ ۸-۱۱: روی صفحهٔ داخل یک گروه، بقیهٔ
  // گره‌ها دیگر قفل نبودند و باز نمی‌شدند — گروه فعال openGroup را
  // override می‌کرد و هیچ کلیکی اثر نمی‌کرد)
  // الگوی override + snapshot — بدون setState-in-effect: انتخاب کاربر تا
  // وقتی گروهِ فعال همان لحظهٔ کلیک باشد معتبر است؛ با ناوبری به گروهی
  // دیگر، خودبه‌خود به گروه فعال برمی‌گردد (عین رفتار قبلی).
  const [groupChoice, setGroupChoice] = useState<{ nav: number | null; idx: number } | null>(null);
  const effectiveOpen =
    groupChoice && groupChoice.nav === activeGroupIndex
      ? groupChoice.idx
      : (activeGroupIndex ?? 0);
  const setOpenGroup = (idx: number) => setGroupChoice({ nav: activeGroupIndex, idx });

  // صف‌های در انتظار — نشان قرمز آیتم‌ها (۶۰ ثانیه یک‌بار تازه می‌شود)
  const { data: queues } = useQuery({
    queryKey: ['admin-queues'],
    queryFn: fetchAdminQueues,
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const renderItem = ({ href, label, Icon, superOnly, badge }: NavItem) => {
    if (superOnly && !superAdmin) return null; // فقط مدیر ارشد
    const active = isActive(href);
    const badgeCount = badge && queues ? queues[badge] : 0;
    return (
      <Link
        key={label}
        href={href}
        onClick={onNavigate}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'relative flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] transition-colors',
          active
            ? 'bg-primary/10 font-bold text-primary before:absolute before:inset-y-1.5 before:right-0 before:w-[3px] before:rounded-full before:bg-primary'
            : 'font-normal text-muted-foreground hover:bg-secondary/70 hover:text-foreground',
        )}
      >
        <Icon size={18} className={cn('shrink-0', active ? 'text-primary' : 'text-muted-foreground/70')} />
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {badge && <QueueBadge count={badgeCount} />}
      </Link>
    );
  };

  return (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-2" aria-label="منوی مدیریت">
      {/* داشبورد — تک‌آیتم بالا */}
      {renderItem({ href: '/admin', label: 'داشبورد', Icon: LayoutDashboard, superOnly: false })}
      {NAV_GROUPS.map((group, gi) => {
        const open = effectiveOpen === gi;
        return (
          <div key={group.title} className="mt-1.5 border-t border-border/60 pt-1.5 first:mt-1 first:border-t-0 first:pt-0">
            <button
              type="button"
              onClick={() => setOpenGroup(open ? -1 : gi)}
              aria-expanded={open}
              aria-label={`بخش ${group.title}`}
              className={cn(
                'flex w-full items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-extrabold tracking-wide transition-colors hover:bg-secondary/60',
                open ? 'text-foreground' : 'text-muted-foreground/80',
              )}
            >
              <ChevronDown
                size={13}
                className={cn('shrink-0 text-muted-foreground/60 transition-transform', !open && 'rotate-90')}
                aria-hidden
              />
              <span className="min-w-0 flex-1 truncate text-start">{group.title}</span>
              {/* جمع نشان‌های گروه — حتی بسته، صف در انتظار دیده شود */}
              {(() => {
                const sum = group.items.reduce(
                  (s, it) => s + (it.badge && queues ? queues[it.badge] : 0),
                  0,
                );
                return <QueueBadge count={sum} />;
              })()}
            </button>
            {open && (
              <div className="ms-[1.35rem] me-1 mt-0.5 flex flex-col gap-0.5 border-s border-border/70 pb-1 ps-1.5">
                {group.items.map(renderItem)}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function ChangePasswordDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  const reset = () => {
    setCurrent('');
    setNew('');
    setConfirm('');
    setError('');
    setDone(false);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('رمز جدید باید حداقل ۶ نویسه باشد.');
      return;
    }
    if (newPassword !== confirm) {
      setError('تکرار رمز با رمز جدید یکسان نیست.');
      return;
    }
    setPending(true);
    try {
      await adminChangePassword(currentPassword, newPassword);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تغییر رمز ناموفق بود — دوباره تلاش کنید.');
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          reset();
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-sm rounded-xl">
        <DialogHeader className="text-right">
          <DialogTitle>تغییر رمز عبور مدیریت</DialogTitle>
          <DialogDescription>رمز فعلی و رمز جدید خود را وارد کنید.</DialogDescription>
        </DialogHeader>
        {done ? (
          <div className="space-y-3 py-2 text-center">
            <p className="text-sm font-bold text-primary">رمز عبور با موفقیت تغییر کرد.</p>
            <Button variant="outline" className="w-full rounded-md" onClick={() => { reset(); onClose(); }}>
              بستن
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cp-current">رمز فعلی</Label>
              <Input id="cp-current" type="password" dir="ltr" value={currentPassword} onChange={(e) => setCurrent(e.target.value)} maxLength={72} className="rounded-md" autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-new">رمز جدید</Label>
              <Input id="cp-new" type="password" dir="ltr" value={newPassword} onChange={(e) => setNew(e.target.value)} placeholder="حداقل ۶ نویسه" maxLength={72} className="rounded-md" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cp-confirm">تکرار رمز جدید</Label>
              <Input id="cp-confirm" type="password" dir="ltr" value={confirm} onChange={(e) => setConfirm(e.target.value)} maxLength={72} className="rounded-md" />
            </div>
            {error && <p className="text-xs text-destructive">{error}</p>}
            <Button type="submit" size="lg" className="w-full rounded-md" disabled={pending}>
              {pending ? <Loader2 className="animate-spin" size={18} /> : <KeyRound size={17} />}
              {pending ? 'در حال ذخیره…' : 'تغییر رمز عبور'}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [state, setState] = useState<'checking' | 'ready' | 'denied' | 'error'>('checking');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cpOpen, setCpOpen] = useState(false);

  const deny = useCallback(() => {
    setState('denied');
    // ۲۵-۱۲: مسیر فعلی را به ورود بفرست تا بعد از لاگین به همین صفحه برگردد
    const next = window.location.pathname + window.location.search;
    router.replace(`/admin/login?next=${encodeURIComponent(next)}`);
  }, [router]);

  useEffect(() => {
    let alive = true;
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const run = () => {
      void fetchAdminMe()
        .then((me) => {
          if (!alive) return;
          if (me) {
            setAdmin(me);
            setState('ready');
          } else {
            deny();
          }
        })
        .catch(() => {
          if (!alive) return;
          // ۲۵-۱۲: خطای گذرا (ری‌استارت دیپلوی/لرزش شبکه) ≠ بیرون‌رفتن از حساب —
          // فقط 401/403 واقعی (null) به ورود می‌رود؛ باقی با فاصله دوباره تلاش می‌شود
          if (attempt < 3) {
            attempt += 1;
            timer = setTimeout(run, attempt * 1500);
          } else {
            setState('error');
          }
        });
    };
    run();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [deny]);

  // دراور باز = قفل اسکرول + Esc
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', esc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', esc);
    };
  }, [drawerOpen]);

  const logout = async () => {
    await adminLogout();
    router.replace('/admin/login');
  };

  if (state !== 'ready') {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          {state === 'error' ? (
            <>
              <CloudOff className="size-8" />
              <p className="text-xs">اتصال به سرور برقرار نشد</p>
              <Button size="sm" variant="outline" className="rounded-md" onClick={() => window.location.reload()}>
                تلاش دوباره
              </Button>
            </>
          ) : (
            <>
              <Loader2 className="size-8 animate-spin" />
              <p className="text-xs">{state === 'checking' ? 'در حال بررسی نشست مدیریت…' : 'در حال انتقال به ورود…'}</p>
            </>
          )}
        </div>
      </div>
    );
  }

  const sidebarInner = (
    <>
      {/* سر برند */}
      <div className="flex h-14 items-center gap-2.5 border-b border-border px-4">
        <span className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
          <ShieldCheck size={19} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold">مدیریت آیمچ</p>
          <p className="text-[10px] text-muted-foreground">پنل کنترل بازارگاه</p>
        </div>
      </div>
      <SidebarNav onNavigate={() => setDrawerOpen(false)} superAdmin={admin?.role === 'SUPER_ADMIN'} />
      {/* پایین: ادمین + خروج */}
      <div className="border-t border-border p-3">
        <div className="mb-2 flex items-center gap-2.5 rounded-md border border-border px-3 py-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
            <Users size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold">{admin?.name ?? 'مدیر'}</p>
            <p className="truncate text-[10px] text-muted-foreground" dir="ltr">
              {admin?.username}
            </p>
          </div>
          {admin?.role === 'SUPER_ADMIN' ? (
            <span className="rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-600">
              ارشد
            </span>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            className="h-8 flex-1 gap-1.5 rounded-md text-[11px] text-muted-foreground hover:bg-secondary hover:text-foreground"
            onClick={() => setCpOpen(true)}
          >
            <KeyRound size={13} />
            تغییر رمز
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 rounded-md text-[11px] text-muted-foreground hover:border-destructive/30 hover:bg-destructive/5 hover:text-destructive"
            onClick={() => void logout()}
          >
            <LogOut size={13} />
            خروج
          </Button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* سایدبار دسکتاپ — سفید؛ جداکننده: خط ظریف border-e */}
      <aside
        className="fixed inset-y-0 right-0 z-30 hidden w-60 flex-col border-e border-border bg-card lg:flex"
        aria-label="منوی مدیریت"
      >
        {sidebarInner}
      </aside>

      {/* تاپ‌بار + دراور موبایل */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-card px-3 lg:mr-60 lg:px-5">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="باز کردن منوی مدیریت"
          className="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary lg:hidden"
        >
          <Menu size={21} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">داشبورد مدیریت</p>
          <p className="hidden text-[11px] text-muted-foreground sm:block">نمای کلی بازارگاه آیمچ</p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="hidden gap-1.5 rounded-md text-[12px] text-muted-foreground hover:text-foreground sm:inline-flex"
          onClick={() => setCpOpen(true)}
        >
          <KeyRound size={14} />
          تغییر رمز
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="gap-1.5 rounded-md text-[12px] text-muted-foreground hover:text-destructive"
          onClick={() => void logout()}
        >
          <LogOut size={14} />
          <span className="hidden sm:inline">خروج</span>
        </Button>
      </header>

      {/* دراور موبایل */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="منوی مدیریت">
          <button
            type="button"
            aria-label="بستن منو"
            className="animate-sheet-fade absolute inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="animate-sheet-up absolute inset-y-0 right-0 flex w-64 max-w-[80vw] flex-col border-e border-border bg-card shadow-2xl">
            <button
              type="button"
              aria-label="بستن"
              onClick={() => setDrawerOpen(false)}
              className="absolute left-2 top-3 grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-secondary"
            >
              <X size={17} />
            </button>
            {sidebarInner}
          </div>
        </div>
      )}

      {/* محتوا */}
      <main className="min-h-screen min-w-0 p-3 sm:p-4 lg:mr-60 lg:p-6">{children}</main>

      <ChangePasswordDialog open={cpOpen} onClose={() => setCpOpen(false)} />
    </div>
  );
}
