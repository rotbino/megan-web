'use client';

/**
 * پوستهٔ «پنل بازاریابی» — پنل تیم فعال‌سازی کاربران باسکولی.
 * جدا از «دیتا ایمپورت» (ابزارهای فنی مهاجرت) و پنل ادمین عمومی.
 *
 * بازیگر: مدیر ارشد (دید کل + انتخاب «بازی به‌جای کارشناس فروش») یا کارشناس فروش
 * (AdminUser با role=SUPPORTER — دسته‌های سپرده‌شده و سرنخ‌های خودش).
 * زنگولهٔ اطلاع‌رسانی: رویدادهای خودکار کاربران دعوت‌شده (ورود/قیمت).
 * منوی کارشناس فروش مینیمال است (خواستهٔ مالک ۳۰-۱۱): کارتابل (با شمار قرمز)،
 * کاربران منتظر دعوت و گزارش‌ها — استخر کامل و سرنخ‌ها فقط برای مدیر.
 */

import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  CheckCheck,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  Menu,
  PanelRightClose,
  PanelRightOpen,
  Phone,
  PhoneForwarded,
  UserCog,
  Users,
  UsersRound,
  Wallet,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { fetchAdminMe, type AdminProfile } from '@/lib/admin/api';
import { marketingApi, setActingSupporterId, type MarketingMe } from '@/lib/marketing/client';
import { cn } from '@/lib/utils';
import { toFa } from '@/lib/format';

const LS_SIDEBAR_KEY = 'marketing:sidebar-collapsed';

/** ناوبری بر حسب نقش — کارشناس فروش: مینیمال؛ مدیر: کامل (خواستهٔ مالک ۳۰-۱۱)
 *  + زیرمجموعه من / کیف پول (خواستهٔ مالک ۱-۱۲ — درآمد از خرید بستهٔ زیرمجموعه‌ها) */
const SUPPORTER_NAV = [
  { href: '/marketing/tasks', label: 'کارتابل', Icon: ClipboardList },
  { href: '/marketing/waiting', label: 'کاربران و دعوت', Icon: PhoneForwarded },
  { href: '/marketing/team', label: 'زیرمجموعه من', Icon: UsersRound },
  { href: '/marketing/wallet', label: 'کیف پول', Icon: Wallet },
  { href: '/marketing/reports', label: 'گزارش‌ها', Icon: Phone },
];

const MANAGER_HEAD = [
  { href: '/marketing', label: 'نمای کلی', Icon: LayoutDashboard },
  { href: '/marketing/leads', label: 'سرنخ‌ها و استخر دعوت', Icon: Users },
];

const MANAGER_TAIL = [{ href: '/marketing/supporters', label: 'کارشناسان فروش', Icon: UserCog }];

/** اطلاع‌رسانی‌ها — دراپ‌داون زنگوله (نوبهٔ نیم‌دقیقه‌ای با react-query) */
function NotificationsBell({ actor }: { actor: MarketingMe }) {
  const [open, setOpen] = useState(false);
  const notif = useQuery({
    queryKey: ['crm', 'notifications'],
    queryFn: () => marketingApi.notifications(),
    refetchInterval: 60_000,
  });
  const unread = notif.data?.unread ?? 0;
  const rows = notif.data?.rows;

  const markAll = useMutation({
    mutationFn: () => marketingApi.notificationsRead(undefined, true),
    onSuccess: () => void notif.refetch(),
  });

  return (
    <div className="relative">
      <Button variant="ghost" size="icon" aria-label="اطلاع‌رسانی‌ها" className="relative h-9 w-9" onClick={() => setOpen((v) => !v)}>
        <Bell size={18} className="text-muted-foreground" />
        {unread > 0 && (
          <span className="absolute -left-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {toFa(unread > 99 ? '99+' : unread)}
          </span>
        )}
      </Button>
      {open && (
        <>
          <button className="fixed inset-0 z-40 cursor-default" aria-hidden onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-11 z-50 w-80 rounded-lg border bg-background p-2 shadow-lg sm:w-96">
            <div className="mb-1 flex items-center justify-between px-2 py-1">
              <span className="text-xs font-bold text-muted-foreground">
                اطلاع‌رسانی‌ها {actor.role === 'SUPPORTER' ? '— رویدادهای سرنخ‌های شما' : ''}
              </span>
              {unread > 0 && (
                <button className="flex items-center gap-1 text-[11px] text-primary hover:underline" onClick={() => markAll.mutate()}>
                  <CheckCheck size={12} /> خواندم
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto">
              {!rows ? (
                <div className="grid place-items-center py-8 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : rows.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                  هنوز رویدادی نیست — وقتی کاربرِ دعوت‌شده‌ای وارد شود یا قیمتی را آپدیت کند، همین‌جا خبر می‌آید.
                </p>
              ) : (
                rows.map((n) => (
                  <div key={n.id} className={cn('rounded-md px-2.5 py-2 text-xs', !n.readAt && 'bg-primary/5')}>
                    <p className={cn('font-medium leading-5', !n.readAt && 'text-primary')}>{n.title}</p>
                    {n.body && <p className="mt-0.5 leading-5 text-muted-foreground">{n.body}</p>}
                    <p className="mt-1 text-[10px] text-muted-foreground/70">{new Date(n.createdAt).toLocaleString('fa-IR')}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function MarketingShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? '/marketing';
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [actor, setActor] = useState<MarketingMe | null>(null);
  const [state, setState] = useState<'checking' | 'ready' | 'denied' | 'forbidden' | 'no-access'>('checking');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(LS_SIDEBAR_KEY) === '1';
    } catch {
      return false;
    }
  });

  /** بارگذاری بازیگر — هدر x-crm-supporter از localStorage می‌آید (انتخاب مدیر) */
  const loadActor = useCallback(async () => {
    try {
      const me = await marketingApi.me();
      setActor(me);
      setState('ready');
    } catch (e) {
      const msg = String((e as Error).message);
      if (msg.includes('کارشناس فروش فعال پنل بازاریابی نیست')) setState('no-access');
      else setState('denied');
    }
  }, []);

  useEffect(() => {
    let alive = true;
    void fetchAdminMe()
      .then(async (me) => {
        if (!alive) return;
        if (!me) {
          // ۲۵-۱۲: مسیر فعلی را به ورود بفرست تا بعد از لاگین به همین صفحه برگردد
          const next = window.location.pathname + window.location.search;
          router.replace(`/admin/login?next=${encodeURIComponent(next)}`);
          return;
        }
        setAdmin(me);
        if (me.role === 'SUPER_ADMIN' || me.role === 'SUPPORTER') await loadActor();
        else setState('forbidden');
      })
      .catch(() => {
        if (alive) setState('denied');
      });
    return () => {
      alive = false;
    };
  }, [loadActor, router]);

  /** مدیر به‌جای کارشناس فروش بازی می‌کند — برای پیش‌نمایش/پشتیبانی خودش */
  const actAs = async (supporterId: string | null) => {
    setActingSupporterId(supporterId);
    await loadActor();
    router.refresh();
    window.location.reload();
  };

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

  /** شمار قرمز کارتابل — تا وقتی حتی یک تسک هست عددش را نشان می‌دهد (خواستهٔ مالک ۳۰-۱۱) */
  const taskCounts = useQuery({
    queryKey: ['crm', 'task-counts'],
    queryFn: () => marketingApi.taskCounts(),
    refetchInterval: 60_000,
  });

  if (state !== 'ready') {
    return (
      <div className="grid min-h-screen place-items-center bg-background">
        {state === 'checking' ? (
          <div className="flex flex-col items-center gap-3 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-sm">در حال بازکردن نشست پنل بازاریابی…</p>
          </div>
        ) : state === 'no-access' ? (
          <div className="mx-auto max-w-sm space-y-3 rounded-xl border bg-background p-6 text-center">
            <UserCog className="mx-auto h-8 w-8 text-muted-foreground" />
            <h2 className="text-base font-bold">حساب شما کارشناس فروش فعال پنل بازاریابی نیست</h2>
            <p className="text-sm text-muted-foreground">با مدیر آیمچ هماهنگ کنید تا شما را به‌عنوان کارشناس فروش با دسته‌های مشخص ثبت کند.</p>
          </div>
        ) : state === 'forbidden' ? (
          <div className="mx-auto max-w-sm space-y-3 rounded-xl border bg-background p-6 text-center">
            <UserCog className="mx-auto h-8 w-8 text-muted-foreground" />
            <h2 className="text-base font-bold">دسترسی محدود</h2>
            <p className="text-sm text-muted-foreground">این پنل برای مدیر ارشد و کارشناسان فروش دعوت است.</p>
          </div>
        ) : (
          <div className="mx-auto max-w-sm space-y-3 rounded-xl border bg-background p-6 text-center">
            <p className="text-sm text-muted-foreground">نشست منقضی شده است؛ دوباره وارد شوید.</p>
            <Button asChild variant="outline">
              <Link href="/admin/login">ورود مدیران</Link>
            </Button>
          </div>
        )}
      </div>
    );
  }

  const nav = actor?.role === 'MANAGER' ? [...MANAGER_HEAD, ...SUPPORTER_NAV, ...MANAGER_TAIL] : SUPPORTER_NAV;
  const navBadge = (href: string): number | null => {
    if (href !== '/marketing/tasks') return null;
    const open = taskCounts.data?.open ?? 0;
    return open > 0 ? open : null;
  };

  const isActive = (href: string) => (href === '/marketing' ? pathname === '/marketing' : pathname === href || pathname.startsWith(`${href}/`));

  const actingSupporterName =
    actor?.role === 'SUPPORTER' ? actor.name : actor?.supporterId ? actor.name : null;

  return (
    <div className="flex min-h-screen bg-background">
      {/* سایدبار دسکتاپ */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 flex-col border-l bg-background transition-[width] lg:flex',
          collapsed ? 'w-14' : 'w-60',
        )}
      >
        <div className="flex h-14 items-center gap-2 border-b px-3">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-600 text-white">
            <Users size={16} />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold leading-4">پنل بازاریابی</p>
              <p className="truncate text-[10px] text-muted-foreground">فعال‌سازی فروشندگان باسکولی</p>
            </div>
          )}
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-2 py-2" aria-label="منوی پنل بازاریابی">
          {nav.map(({ href, label, Icon }) => {
            const active = isActive(href);
            const badge = navBadge(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors',
                  collapsed && 'justify-center px-0',
                  active
                    ? 'bg-emerald-50 font-bold text-emerald-700'
                    : 'font-normal text-muted-foreground hover:bg-secondary/70 hover:text-foreground',
                )}
                title={collapsed ? label : undefined}
              >
                <span className="relative shrink-0">
                  <Icon size={18} className={cn(active ? 'text-emerald-600' : 'text-muted-foreground/70')} />
                  {badge != null && (
                    <span className="absolute -left-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
                      {toFa(badge > 99 ? '99+' : badge)}
                    </span>
                  )}
                </span>
                {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
              </Link>
            );
          })}
        </nav>
        {!collapsed && actor && (
          <div className="mx-2 mb-2 rounded-lg border bg-secondary/40 p-2.5 text-[11px] leading-5">
            {actor.role === 'MANAGER' ? (
              <p className="font-bold text-foreground">دید مدیر (کل تیم)</p>
            ) : (
              <>
                <p className="font-bold text-foreground">{actor.name}</p>
                <p className="text-muted-foreground">دامنه: {actor.categoryNames.length ? actor.categoryNames.join('، ') : 'بدون دسته'}</p>
              </>
            )}
          </div>
        )}
        <button
          className="hidden items-center gap-2 border-t px-3 py-2.5 text-xs text-muted-foreground hover:text-foreground lg:flex"
          onClick={() => {
            const next = !collapsed;
            setCollapsed(next);
            try {
              localStorage.setItem(LS_SIDEBAR_KEY, next ? '1' : '0');
            } catch {
              /* خصوصی */
            }
          }}
          aria-label={collapsed ? 'باز کردن منو' : 'جمع کردن منو'}
        >
          {collapsed ? <PanelRightOpen size={16} /> : <PanelRightClose size={16} />}
          {!collapsed && 'جمع کردن منو'}
        </button>
      </aside>

      {/* بدنه */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* نوار بالا */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 backdrop-suk px-3 sm:px-4">
          <Button variant="ghost" size="icon" className="h-9 w-9 lg:hidden" onClick={() => setDrawerOpen(true)} aria-label="منو">
            <Menu size={18} />
          </Button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">
              {actor?.role === 'MANAGER' ? 'پنل بازاریابی — دید مدیر' : actor ? `پنل بازاریابی — ${actor.name}` : 'پنل بازاریابی'}
            </p>
            <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
              دعوت کاربران باسکول به آیمچ: تماس ← موافقت ← ورود مستقیم پنل ← آپدیت قیمت
            </p>
          </div>
          {actor && <NotificationsBell actor={actor} />}
          {actor && actor.referral.link && (
            <Badge variant="outline" className="hidden gap-1 border-emerald-200 bg-emerald-50 text-emerald-700 md:inline-flex">
              کد دعوت: {actor.referral.code}
            </Badge>
          )}
          {actor?.role === 'MANAGER' && (actor.supporters?.length ?? 0) > 0 && (
            <div className="flex items-center gap-1.5">
              <select
                className="h-9 rounded-md border bg-background px-2 text-xs text-muted-foreground"
                value={actor.supporterId ?? 'none'}
                onChange={(e) => void actAs(e.target.value === 'none' ? null : e.target.value)}
                aria-label="بازی به‌جای کارشناس فروش"
              >
                <option value="none">دید مدیر</option>
                {actor.supporters?.map((s) => (
                  <option key={s.id} value={s.id}>
                    بازی: {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Badge variant="secondary" className="hidden shrink-0 sm:inline-flex">{admin?.name ?? '—'}</Badge>
        </header>

        <main className="min-w-0 flex-1 p-3 sm:p-4 lg:p-5">{children}</main>
      </div>

      {/* دراور موبایل */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-64 flex-col border-l bg-background">
            <div className="flex h-14 items-center justify-between border-b px-3">
              <p className="text-sm font-extrabold">پنل بازاریابی</p>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setDrawerOpen(false)} aria-label="بستن">
                <X size={16} />
              </Button>
            </div>
            <nav className="flex flex-1 flex-col gap-0.5 px-2 py-2">
              {nav.map(({ href, label, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setDrawerOpen(false)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-md px-2.5 py-2.5 text-[13px]',
                    isActive(href) ? 'bg-emerald-50 font-bold text-emerald-700' : 'text-muted-foreground',
                  )}
                >
                  <span className="relative shrink-0">
                    <Icon size={18} />
                    {navBadge(href) != null && (
                      <span className="absolute -left-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">
                        {toFa(navBadge(href)! > 99 ? '99+' : navBadge(href)!)}
                      </span>
                    )}
                  </span>
                  <span>{label}</span>
                </Link>
              ))}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
