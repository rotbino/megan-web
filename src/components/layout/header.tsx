'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {ArrowRight, ChevronDown, LayoutGrid, Plus, Search, SlidersHorizontal, Sparkles} from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand';
import { TaxonomyIcon } from '@/lib/category-icons';
import { HeaderUserMenu } from '@/components/layout/header-user-menu';
import { TasksBell } from '@/components/shared/tasks-bell';
import {
  BuyersIcon,
  MessagesIcon,
  MyAccountIcon,
  SearchIconPascal,
  SellersIcon,
} from '@/components/shared/pascal-icons';
import { useAuth } from '@/lib/mock/auth';
import { useCategoryTree, useSuggestions, useUnreadMessagesCount, useChatSocketEvents } from '@/lib/mock/hooks';
import { CarryFilters } from '@/components/shared/carry-filters';
import { searchPath } from '@/lib/popular-searches';
import { FILTER_SEARCH_SYNC, dispatchFilterSearchSubmit } from '@/lib/filter-search';
import { UnreadBadge } from '@/components/shared/unread-badge';
import { cn } from '@/lib/utils';
import type { Category } from '@/lib/types';

/**
 * هدر ایمچ (v9):
 * ردیف ۱ (هدر اصلی): [گروه راست: لوگو |۱۶px| جستجو (flex)] ⟵ فاصله آزاد ⟵ [نوار کاربر]
 *         جستجو داخل یک گروه flex-1 نشسته و با gap ثابت ۱۶px (nav-desktop:gap-4)
 *         به لوگو چسبیده است — هرچه صفحه پهن‌تر شود جستجو فقط پهن‌تر می‌شود و
 *         از لوگو دور نمی‌افتد (باگ justify-between نسخه قبل همین بود).
 *         نوار کاربر (خریداران/فروشندگان، پیام‌ها، پروفایل) با shrink-0 و
 *         پدینگ ۲۴px هدر (px-6) به منتهی‌الیه چپ می‌چسبد و وسط نمی‌ماند.
 *         باکس جستجو تپل‌تر (h-12) بدون بکگراند، فقط بوردر طوسی کمرنگ
 *         (خواسته مالک — بار سوم!) + دکمه آبی تمام‌ارتفاع در انتهای چپ.
 * ردیف ۲ (نوار زیر هدر — فقط دسکتاپ): [دسته بندی (مگامنو) | فروشنده شوید] — هم‌تراز با px-6
 *         با اسکرول به داخل صفحه جمع می‌شود (فضای بیشتری برای محتوا) و با
 *         اسکرول به سمت بالا دوباره باز می‌شود (خواسته مالک ۱-۱۱ — در همه صفحات).
 *
 * بعد از ورود (خواسته مالک): لینک ورود/ثبت‌نام حذف و به جایش آواتار + نام و
 * نام خانوادگی + آیکون دراپ‌داون می‌آید (منوی کانتکست نقش‌محور).
 * سیستم با نقش کاربر تطبیق می‌یابد: فروشنده → لینک «خریداران»، خریدار → لینک
 * «فروشندگان» (فید مطابق درخواست‌های خریدش — خواستهٔ مالک ۱۸-۱۱)؛ هر دو +
 * بدون آیکون پیام‌ها وقتی لاگین نیست.
 * موبایل: [لوگو | جستجو] — آواتار کاربر از هدر موبایل حذف شد تا جعبه جستجو
 *         جا داشته باشد (خواسته مالک ۸-۱۱)؛ حساب کاربری و منوی نقش‌محور از
 *         نوار پایین («ایمچ من») در دسترس است. ناوبری اصلی از نوار پایین.
 *         فیلتر استان/شهر در موبایل «سرتاسری کنار جستجو» نیست (خواستهٔ مالک
 *         ۸-۱۱ دور ۲۳) — عین دسکتاپ، بعد از جستجو در نوار فیلتر صفحهٔ
 *         لیست/جستجو انتخاب می‌شود (product-listing)؛ جعبهٔ جستجو فقط جستجوست.
 *
 * دو پراپ جدید (خواستهٔ مالک ۲۸-۱۱ دور ۴ — صفحهٔ فیلتر پیشرفته):
 *  • filterSearch — جعبهٔ جستجو همین‌جا در صفحه فیلتر می‌زند (رویداد محلی
 *    به /product-filter) نه مهاجرت به /product-list/search؛ عبارت فعال هم
 *    با چیپ جستجو آینه می‌شود (پاک‌شدن چیپ = خالی شدن جعبه). صفحات دیگر
 *    بدون پراپ = رفتار پیش‌فرض (جستجوی سراسری).
 *  • hideNavRow — نوار ردیف ۲ (دسته بندی + فروشنده شوید) در این صفحه حذف
 *    می‌شود؛ جای آن را زیر-هدر چسبانِ خودِ صفحه (نوار فیلتر + فیلترهای
 *    منتخب) می‌گیرد که با اسکرول هرگز غیب نمی‌شود.
 *
 * (۲۸-۱۱ دور ۶ — خواستهٔ مالک): در صفحات دستهٔ /product-list/category/* دکمهٔ
 * «دسته بندی» (مگامنو) جایش را «فیلتر پیشرفته» می‌گیرد — لینک مستقیم به
 * /product-filter?node=<slug> یعنی همان دسته در فیلتر پیشرفتهٔ عمده. در آن
 * صفحات درخت دسته سایدبار خود صفحه هست و مگامنو لازم نیست؛ «فروشنده شوید»
 * سر جایش می‌ماند. موبایل چنین نواری ندارد (nav-desktop) و پیمایش دسته از
 * سایدبار/شیت خود صفحه انجام می‌شود.
 */
export function Header({
  backButton = false,
  filterSearch = false,
  hideNavRow = false,
}: {
  backButton?: boolean;
  /** جعبهٔ جستجو به صفحهٔ فیلتر همین‌جا وصل می‌شود (/product-filter) */
  filterSearch?: boolean;
  /** نوار «دسته بندی | فروشنده شوید» رندر نشود (جایش را زیر-هدر صفحه می‌گیرد) */
  hideNavRow?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();

  // ── آینهٔ مسیر در جعبهٔ جستجو (خواستهٔ مالک ۲۳-۱۱) ────────────────────
  // «همزمان با سرچ، کلمهٔ واردشده در سرچ‌باکس بماند و به محض حذف فیلتر
  // جستجو پاک شود»: منبع حقیقت، مسیر سئو /product-list/search/[q] است —
  // عبارت فعال از URL خوانده می‌شود؛ حذف چیپ جستجو/«حذف همهٔ فیلترها» که
  // به /product-list برمی‌گردد، جعبه را همان لحظه خالی می‌کند.
  const routeTerm = useMemo(() => {
    if (!pathname?.startsWith('/product-list/search/')) return '';
    const seg = pathname.slice('/product-list/search/'.length).split('/')[0] ?? '';
    try {
      return decodeURIComponent(seg);
    } catch {
      return seg;
    }
  }, [pathname]);
  const [q, setQ] = useState(routeTerm);

  // هم‌نمایی زنده با مسیر — جستجوی تازه از هدر، حذف فیلتر، خروج از خانوادهٔ
  // جستجو … همهٔ تغییرِ عبارت فعال، بی‌درنگ در جعبه منعکس می‌شود. پیوندهای
  // کهنهٔ /product-list?s= (پل F5) هم هنگام هر تغییر مسیر آینه می‌شوند.
  useEffect(() => {
    let term = routeTerm;
    if (
      !term &&
      typeof window !== 'undefined' &&
      window.location.pathname.startsWith('/product-list')
    ) {
      term = new URLSearchParams(window.location.search).get('s') ?? '';
    }
    setQ((cur) => (cur !== term ? term : cur));
  }, [routeTerm]);

  const [focused, setFocused] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [activeRoot, setActiveRoot] = useState<number | null>(null);
  const [barHidden, setBarHidden] = useState(false);
  /** آینهٔ وضعیت نوار — تشخیص «تغییر واقعی» بدون وابستگی به رندر */
  const barHiddenRef = useRef(false);
  /** پایان پنجرهٔ قفل پس از هر تغییر واقعی وضعیت نوار — رویدادهای اسکرولِ
   *  ناشی از تغییر ارتفاع خود نوار (scroll anchoring) در این پنجره نادیده
   *  گرفته می‌شوند و فقط بیس مقایسه تازه می‌شود */
  const barLockUntilRef = useRef(0);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const searchWrap = useRef<HTMLDivElement>(null);
  const megaWrap = useRef<HTMLDivElement>(null);

  // بج پیام‌ها در همهٔ صفحات سایت لحظه‌ای تازه شود (WS) — نه فقط پنل.
  // حلقهٔ اعلان پشتیبانی (خواستهٔ مالک ۸-۱۱ دور ۲۴): پاسخ پشتیبان → بج
  // هم‌ان لحظه روی صفحهٔ اول می‌نشیند، بدون انتظار برای polling ۳۰s.
  useChatSocketEvents();

  /**
   * تغییر وضعیت نوار — فقط هنگام تغییر واقعی؛ هر تغییر واقعی پنجرهٔ قفل ~۴۰۰ms
   * باز می‌کند (کمی بیشتر از ترنزیشن ۳۰۰ms).
   *
   * ریشهٔ باگ نوسان/لرزش نوار (خواستهٔ مالک ۹-۱۱): جمع‌شدن نوار ارتفاع سند را
   * کم می‌کند، scroll anchoring مرورگر برای ثابت‌نگه‌داشتن محتوا scrollY را
   * برمی‌گرداند و دلتای برگشتی نوار را دوباره تغییر وضعیت می‌داد → حلقهٔ
   * بی‌نهایت «مخفی ← انکور −H ← نمایش ← انکور +H ← مخفی …» (بخصوص با تیک
   * شهرها که ارتفاع لیست عوض می‌شود). در پنجرهٔ قفل دلتاها فقط در lastY
   * جذب می‌شوند و اقدامی نمی‌گیرند؛ پس از پایان قفل هم اگر اسکرول نزدیک
   * بالای صفحه آمده باشد نوار دوباره باز می‌گردد (تضمین «بالا همیشه باز»).
   */
  const setBar = useCallback((hidden: boolean) => {
    if (barHiddenRef.current === hidden) return; // بدون تغییر واقعی → بدون قفل/رندر
    barHiddenRef.current = hidden;
    barLockUntilRef.current = performance.now() + 400;
    setBarHidden(hidden);
    clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      if (window.scrollY <= 64) setBar(false);
    }, 440);
  }, []);

  useEffect(() => () => clearTimeout(settleTimerRef.current), []);

  // ─── نوار زیر هدر: با اسکرول به پایین جمع، با اسکرول به بالا باز ───
  // جهش‌های ریز (کمتر از ۴px) نادیده گرفته می‌شوند؛ نزدیک بالای صفحه همیشه
  // باز است (آستانه ۱۰۰ ≈ ارتفاع هدر + نوار — پایین‌تر از این، جمع‌شدن نوار
  // با انکورینگ دوباره به بالای صفحه برمی‌گردد و چشمک می‌زند).
  // مگامنوی باز هم همراهِ جمع‌شدن نوار بسته می‌شود (بدون افکت — همان رویداد).
  useEffect(() => {
    let raf = 0;
    let lastY = window.scrollY;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY;
        const dy = y - lastY;
        lastY = y;
        // دلتای برگشتیِ خود نوار (انکورینگ) — فقط بیس تازه شود، اقدام نه
        if (performance.now() < barLockUntilRef.current) return;
        if (y <= 100) {
          setBar(false);
          return;
        }
        if (dy > 4) {
          setBar(true);
          setMegaOpen(false);
        } else if (dy < -4) {
          setBar(false);
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [setBar]);

  /**
   * بازگشت هوشمند (خواسته مالک ۹-۱۱ — صفحه جزئیات کالا): ناوبری داخلی در
   * همین تب بوده → صفحهٔ قبلی سایت؛ ورود مستقیم از گوگل/لینک (صفحهٔ نخستِ
 * تب) → صفحه اول. نکست ۱۶ idx تاریخچه را در state نمی‌گذارد، پس علامت
   * نشست: هر مونت هدر، اگر مسیس ذخیره‌شده با مسیر فعلی فرق دارد یعنی
   * کاربر داخل سایت جابه‌جا شده است.
   */
  useEffect(() => {
    try {
      const last = sessionStorage.getItem('imach:lastPath');
      if (last && last !== window.location.pathname) {
        sessionStorage.setItem('imach:internalNav', '1');
      }
      sessionStorage.setItem('imach:lastPath', window.location.pathname);
    } catch {
      /* حالت خصوصی مرورگر — بازگشت به صفحه اول بی‌خطر است */
    }
  }, []);

  // ── (دور ۶) صفحهٔ دستهٔ لیست محصولات؟ ← دکمهٔ «دسته بندی» به «فیلتر پیشرفته»
  //    تغییر می‌کند و به همان دسته در /product-filter لینک می‌دهد (خواستهٔ مالک:
  //    «در زیر هدر به جای اون دسته بندی که کنار فروشنده شوید هست، بذار فیلتر
  //    پیشرفته. و لینک بده به صفحه فیلتر پیشرفته»).
  const categorySlug = useMemo(() => {
    if (!pathname?.startsWith('/product-list/category/')) return null;
    const seg = pathname.slice('/product-list/category/'.length).split('?')[0]?.split('/')[0] ?? '';
    try {
      return decodeURIComponent(seg) || null;
    } catch {
      return seg || null;
    }
  }, [pathname]);

  const goBack = () => {
    let internal = false;
    try {
      internal = sessionStorage.getItem('imach:internalNav') === '1';
    } catch {
      /* خواندن نشست ممکن نشد */
    }
    if (internal) router.back();
    else router.push('/');
  };

  const isSeller = user?.role === 'seller';

  // بج پیام‌های خوانده‌نشده — کنار آیکون پیام‌ها (کاربر واردشده)
  const { data: unread } = useUnreadMessagesCount(Boolean(user));
  const unreadCount = unread?.count ?? 0;

  const { data: tree = [] } = useCategoryTree();
  const { data: suggestions = [] } = useSuggestions(q);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (searchWrap.current && !searchWrap.current.contains(e.target as Node)) setFocused(false);
      if (megaWrap.current && !megaWrap.current.contains(e.target as Node)) setMegaOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMegaOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, []);

  const submit = (term?: string) => {
    const value = (term ?? q).trim();
    if (!value) return;
    setFocused(false);
    // عبارت در جعبه می‌ماند (خواستهٔ مالک ۲۳-۱۱) — پاک‌شدن جعبه فقط با حذف
    // فیلتر جستجو (چیپ ✕ یا «حذف همه») اتفاق می‌افتد؛ بعد از ناوبری، هم‌نماکنندهٔ
    // مسیر عبارت را با نسخهٔ پاک‌سازی‌شدهٔ URL (stripSearchNoise) هم‌طرز می‌کند.
    if (term) setQ(term); // کلیک روی پیشنهاد — همان لحظه در جعبه بنشیند

    // صفحهٔ فیلتر پیشرفته (خواستهٔ مالک ۲۸-۱۱ دور ۴): جستجو محلی است — عبارت
    // با رویداد به همان صفحه می‌رسد، بدون ناوبری؛ عبارت/URL خودِ صفحه مدیریتش
    // می‌کند. صفحات دیگر = رفتار پیش‌فرض: مهاجرت به مسیر سئو-پسند جستجو —
    // کلمات اضافه همان‌جا حذف می‌شوند ("خرید سیب زمینی عمده در تهران" ←
    // /product-list/search/سیب زمینی)
    if (filterSearch) {
      dispatchFilterSearchSubmit(value);
      return;
    }
    router.push(searchPath(value));
  };

  // آینهٔ عبارت فعال صفحهٔ فیلتر → جعبهٔ جستجو (فقط حالت filterSearch): چیپ
  // جستجو پاک شد / ورود عمیق ?q= / هم‌نمایی اولیه — جعبه همان لحظه هم‌طرز می‌شود.
  useEffect(() => {
    if (!filterSearch) return;
    const onSync = (e: Event) => {
      const term = (e as CustomEvent<string>).detail ?? '';
      setQ((cur) => (cur !== term ? term : cur));
    };
    window.addEventListener(FILTER_SEARCH_SYNC, onSync);
    return () => window.removeEventListener(FILTER_SEARCH_SYNC, onSync);
  }, [filterSearch]);

  const closeMega = () => {
    setMegaOpen(false);
    setActiveRoot(null);
  };

  const openMega = () => {
    setBar(false); // قفل هم باز می‌شود → انکورینگِ بلندشدن نوار جذب می‌شود
    setMegaOpen(true);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card shadow-[0_2px_12px_rgba(35,38,43,0.08)]">
      {/* مگامنو/لینک‌های بازار — کلیک با فیلترهای فعالِ URL همراه می‌شود (خواستهٔ مالک ۱۷-۱۱ دور ۲) */}
      <CarryFilters>
      {/* ─── ردیف ۱ — هدر اصلی ──
          گروه راست (لوگو + جستجو) flex-1 است؛ یعنی فضای اضافه همیشه داخل گروه
          می‌ماند و جستجو هرگز از لوگو جدا نمی‌شود. نوار کاربر shrink-0 است و
          چون گروه راست تمام فضای آزاد را می‌بلعد، به منتهی‌الیه چپ (۲۴px = px-6)
          می‌چسبد. */}
      <div className="flex items-center gap-2.5 px-3 py-2.5 nav-desktop:gap-4 nav-desktop:px-6 nav-desktop:py-3">
        {/* گروه راست — لوگو + جستجو؛ جستجو با ۱۶px به لوگو چسبیده */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5 nav-desktop:gap-4">
          {/* صفحه جزئیات کالا: به‌جای لوگو دکمهٔ بازگشت (خواسته مالک ۹-۱۱) —
              ورود مستقیم از گوگل → خانه؛ در غیر این‌صورت صفحهٔ قبلی سایت */}
          {backButton ? (
            <button
              type="button"
              onClick={goBack}
              aria-label="بازگشت به صفحه قبل"
              title="بازگشت"
              className="grid size-9 shrink-0 place-items-center rounded-full text-foreground transition-colors hover:bg-secondary"
            >
              <ArrowRight size={22} />
            </button>
          ) : (
            <Link href="/" aria-label="ایمچ — صفحه اصلی" className="shrink-0">
              <BrandLogo size="sm" className="h-7" />
            </Link>
          )}

          {/* جستجوی دسکتاپ — تپل (h-12)، بدون بکگراند، بوردر طوسی کمرنگ؛
              چسبیده به لوگو (۱۶px) و کشسان تا خود نوار کاربر (مثل پاسکال) */}
          <div ref={searchWrap}  className="relative hidden min-w-0 flex-1 nav-desktop:block nav-desktop:max-w-[500px]">
            <form
                onSubmit={(e) => { e.preventDefault(); submit(); }}
                className="flex h-12 items-stretch overflow-hidden rounded border border-input bg-transparent transition-[border-color,box-shadow] focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/10"
                role="search"
            >
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onFocus={() => setFocused(true)}
                placeholder="به دنبال چه محصولی هستید؟"
                className="min-w-0 flex-1 bg-transparent px-4 text-[15px] outline-none placeholder:text-muted-foreground"
                aria-label="جستجوی محصول"
              />
              <button
                type="submit"
                aria-label="جستجو"
                className="flex w-14 shrink-0 items-center justify-center bg-primary text-primary-foreground transition-colors hover:bg-primary-deep"
              >
                <Search size={19} strokeWidth={2.4} />
              </button>
            </form>

            {focused && q.trim().length >= 2 && (
              <div className="absolute inset-x-0 top-full z-50 mt-1.5 overflow-hidden rounded-md border bg-popover shadow-lg">
                {suggestions.length > 0 ? (
                  <ul className="max-h-72 overflow-y-auto p-1 text-sm">
                    {suggestions.map((s) => (
                      <li key={s}>
                        <button
                          type="button"
                          onClick={() => submit(s)}
                          className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-start hover:bg-accent"
                        >
                          <Search size={14} className="text-muted-foreground" />
                          {s}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 py-3 text-sm text-muted-foreground">نتیجه‌ای یافت نشد.</p>
                )}
              </div>
            )}
          </div>

          {/* نوار جستجوی موبایل — چیپ خاکستری ملایم + همه ایران */}
          <form
            onSubmit={(e) => { e.preventDefault(); submit(); }}
            role="search"
            className="flex min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-secondary px-2 nav-desktop:hidden"
          >
            {/* ذره‌بین سمت چپِ اینپوت — متن فارسی از راست شروع می‌شود و
                زیر آیکون نمی‌رود (خواسته مالک ۲-۱۱) */}
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="جستجوی محصول"
              className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              aria-label="جستجوی محصول"
            />
            <button type="submit" aria-label="جستجو" className="shrink-0 text-muted-foreground">
              <SearchIconPascal size={24} />
            </button>
          </form>

          {/* زنگولهٔ کارهای مهم — موبایل (خواستهٔ مالک ۱۱-۱۱ دور ۴): فقط آیکون
              کنار جستجو؛ دراپ‌داون دسکتاپ همان بالا در نوار کاربر است */}
          {user && (
            <div className="nav-desktop:hidden shrink-0">
              <TasksBell breakpoint="nav-desktop" variant="plain" />
            </div>
          )}
        </div>

        {/* نوار کاربر — منتهی‌الیه چپ؛ گروه راست flex-1 است پس این نوار به لبه
            چپ می‌چسبد (فقط ۲۴px پدینگ هدر) و وسط هدر معلق نمی‌ماند */}
        <nav className="hidden shrink-0 items-center nav-desktop:flex" aria-label="حساب کاربری">
          {user ? (
            <>
              {/* فروشنده → خریداران پنل (سورت امتیاز تطابق — خواسته مالک ۴-۱۱) /
                  خریدار → صفحهٔ «فروشندگان» (خواستهٔ مالک ۱۸-۱۱): فید آگهی‌های
                  فروشِ مطابق درخواست‌های خرید خودش — درخواست‌ها از «ایمچ من»
                  و کاشی‌های پنل در دسترس است */}
              <Link
                href={isSeller ? '/panel/buyers' : '/sellers'}
                className="flex min-w-20 flex-col items-center rounded-md px-2.5 py-1 text-sm text-secondary-foreground hover:bg-accent hover:text-foreground"
              >
                {isSeller ? <BuyersIcon size={24} /> : <SellersIcon size={24} />}
                <span className="mt-1">{isSeller ? 'خریداران' : 'فروشندگان'}</span>
              </Link>
              <span className="mx-1 h-9 w-px bg-border" aria-hidden />
              {/* زنگولهٔ کارهای مهم (خواستهٔ مالک ۱۱-۱۱ دور ۴) — سرنخ سررسیده،
                  احراز، تکمیل پروفایل، اولین آگهی/درخواست؛ بج تا انجام نشود نمی‌پرد */}
              <TasksBell showLabel />
              <span className="mx-1 h-9 w-px bg-border" aria-hidden />
              {/* آیکون پیام‌ها — فقط برای کاربر واردشده؛ بج خوانده‌نشده با push WS زنده می‌ماند */}
              <Link
                href="/panel/messages"
                aria-label={unreadCount > 0 ? `پیام‌ها — ${unreadCount} پیام خوانده‌نشده` : 'پیام‌ها'}
                title="پیام‌ها"
                className="flex min-w-20 flex-col items-center rounded-md px-2.5 py-1 text-sm text-secondary-foreground hover:bg-accent hover:text-foreground"
              >
                <span className="relative">
                  <MessagesIcon size={24} />
                  <UnreadBadge count={unreadCount} />
                </span>
                <span className="mt-1">پیام ها</span>
              </Link>
              <span className="mx-1 h-9 w-px bg-border" aria-hidden />
              {/* آواتار + نام + آیکون دراپ‌داون → منوی کانتکست نقش‌محور */}
              <HeaderUserMenu />
            </>
          ) : (
            <>
              <Link
                href="/product-list"
                className="flex min-w-20 flex-col items-center rounded-md px-2.5 py-1 text-sm text-secondary-foreground hover:bg-accent hover:text-foreground"
              >
                <SellersIcon size={24} />
                <span className="mt-1">فروشندگان</span>
              </Link>
              <span className="mx-1 h-9 w-px bg-border" aria-hidden />
              <Link
                href="/buyers"
                className="flex min-w-20 flex-col items-center rounded-md px-2.5 py-1 text-sm text-secondary-foreground hover:bg-accent hover:text-foreground"
              >
                <BuyersIcon size={24} />
                <span className="mt-1">خریداران</span>
              </Link>
              <span className="mx-1 h-9 w-px bg-border" aria-hidden />
              <Link
                href="/register"
                className="flex min-w-20 flex-col items-center rounded-md px-2.5 py-1 text-sm text-secondary-foreground hover:bg-accent hover:text-foreground"
              >
                {/* نقطه ورود = نارنجی ثابت (خواسته مالک ۲-۱۱ دور دوازدهم) — مثل
                    طلاییِ فروشنده ویژه از رنگ برند کاربر پیروی نمی‌کند تا در هر تمی
                    دیده شود؛ آدمک داخل دایره هم‌خانوادهٔ باقی آیکون‌های نوار است */}
                <MyAccountIcon size={24} className="text-orange-500" />
                <span className="mt-1">ورود / ثبت نام</span>
              </Link>
            </>
          )}
        </nav>
      </div>

      {/* ─── ردیف ۲ — نوار زیر هدر (دسکتاپ): دسته بندی | فروشنده شوید ──
          در صفحهٔ فیلتر پیشرفته حذف می‌شود (پراپ hideNavRow — خواستهٔ مالک
          ۲۸-۱۱ دور ۴): جای آن را زیر-هدر چسبان خودِ صفحه می‌گیرد و با اسکرول
          غیب نمی‌شود. با اسکرول به داخل صفحه جمع می‌شود (grid-rows 1fr→0fr +
          محو تدریجی) تا فضای بیشتری برای محتوا باز شود؛ با اسکرول به بالا
          برمی‌گردد. */}
      {!hideNavRow && (
      <div
        className={cn(
          'hidden nav-desktop:grid nav-desktop:transition-[grid-template-rows,opacity] nav-desktop:duration-300 nav-desktop:ease-in-out',
          barHidden
            ? 'nav-desktop:grid-rows-[0fr] nav-desktop:opacity-0'
            : 'nav-desktop:grid-rows-[1fr] nav-desktop:opacity-100',
        )}
      >
        {/* مگامنو absolute با top-full زیر نوار آویزان می‌شود؛ اگر این ظرف
            هنگام باز بودن منو overflow-hidden بماند، منو کاملاً کلیپ می‌شود و
            کاربر چیزی نمی‌بیند (باگ مالک ۱۱-۱۲: «روی دسته بندی کلیک می‌کنم
            باز نمی‌شود»). هنگام باز بودن منو overflow-visible است؛ کلید
            جمع‌شدن نوار (overflow-hidden برای انیمیشن) فقط وقتی منو بسته است
            لازم می‌شود و اسکرول به پایین هم که نوار را جمع می‌کند، همزمان
            منو را می‌بندد — پس حالت «نوار در حال جمع‌شدن + منو باز» رخ نمی‌دهد. */}
        <div
          className={cn(
            'nav-desktop:min-h-0',
            megaOpen ? 'nav-desktop:overflow-visible' : 'nav-desktop:overflow-hidden',
          )}
        >
          <div
            ref={megaWrap}
            onMouseLeave={() => setMegaOpen(false)}
            inert={barHidden ? true : undefined}
            className="relative  items-center gap-2.5 border-t border-border/60 nav-desktop:flex nav-desktop:gap-3 nav-desktop:px-6"
          >
            {/* دسته بندی — در صفحات دستهٔ /product-list/category/* خودش را «فیلتر
                پیشرفته» نشان می‌دهد و به همان دسته در فیلتر پیشرفتهٔ عمده لینک
                می‌دهد (خواستهٔ مالک ۲۸-۱۱ دور ۶)؛ بقیهٔ صفحات: مگامنوی قبلی */}
            {categorySlug ? (
              <Link
                href={`/product-filter?node=${encodeURIComponent(categorySlug)}`}
                onClick={() => setMegaOpen(false)}
                title="فیلتر پیشرفتهٔ عمده این دسته — ویژگی‌های تخصصی، قیمت، حجم خرید و شرایط معامله"
                className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent"
              >
                <SlidersHorizontal size={17} className="text-primary" />
                فیلتر پیشرفته
              </Link>
            ) : (
              <button
                type="button"
                onClick={openMega}
                onMouseEnter={openMega}
                aria-expanded={megaOpen}
                aria-haspopup="true"
                aria-label="باز کردن دسته‌بندی‌ها"
                className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent"
              >
                <LayoutGrid size={17} className="text-primary" />
                دسته بندی
                <ChevronDown size={14} className={cn('transition-transform', megaOpen && 'rotate-180')} />
              </button>
            )}

            <span className="h-5 w-px shrink-0 bg-border" aria-hidden />

            <Link
                href={user ? '/panel/products/new' : '/register'}
                onClick={() => setMegaOpen(false)}
                className="flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent"
            >
              <Plus size={20} className="text-primary" />
              فروشنده شوید
            </Link>

            <span className="h-5 w-px shrink-0 bg-border" aria-hidden />

            {/* CTA بازاریابی — رنگ تمایز (آبی زندهٔ ثابت، نه رنگ برند کاربر) */}
           {/* <Link
              href={user ? '/panel/products/new' : '/register'}
              className="flex h-9 shrink-0 items-center whitespace-nowrap rounded-md px-2.5 text-sm font-bold text-emphasis transition-colors hover:bg-emphasis-soft hover:text-emphasis-deep"
            >
              فروشنده شوید
            </Link>*/}

            {/* مگامنوی دسته‌بندی — چسبیده به نوار (بدون فاصله تا هاور قطع نشود) */}
            {megaOpen && (
              <MegaMenu
                tree={tree}
                activeRoot={activeRoot}
                setActiveRoot={setActiveRoot}
                onNavigate={closeMega}
              />
            )}
          </div>
        </div>
      </div>
      )}
      </CarryFilters>
    </header>
  );
}

/** مگامنوی دسته‌بندی — مثل قبل: ستون ریشه‌ها راست + گرید زیرشاخه‌ها */
function MegaMenu({
  tree,
  activeRoot,
  setActiveRoot,
  onNavigate,
}: {
  tree: Category[];
  activeRoot: number | null;
  setActiveRoot: (id: number | null) => void;
  onNavigate: () => void;
}) {
  const current = tree.find((c) => c.id === activeRoot) ?? tree[0];
  return (
    <div
      className="absolute start-0 top-full z-50 flex w-[720px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border bg-popover shadow-xl"
      role="menu"
      aria-label="دسته‌بندی محصولات"
    >
      <ul className="w-52 shrink-0 border-e bg-secondary/30 p-2 text-sm">
        {tree.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              role="menuitem"
              onMouseEnter={() => setActiveRoot(c.id)}
              onFocus={() => setActiveRoot(c.id)}
              onClick={() => setActiveRoot(c.id)}
              className={cn(
                'flex w-full items-center gap-2 rounded-sm px-3 py-2 text-start hover:bg-accent',
                current?.id === c.id && 'bg-accent font-semibold text-accent-foreground',
              )}
            >
              {/* (۲۶-۱۱) درخت عمومی = تاکسونومی ایمچ — آیکون اختصاصی ریشه‌ها */}
              <TaxonomyIcon icon={c.icon} size={15} className="shrink-0 text-primary" />
              <span className="line-clamp-1">{c.categoryName}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="grid max-h-96 flex-1 grid-cols-3 gap-x-4 gap-y-5 overflow-y-auto p-4">
        {current?.children?.map((l2) => (
          <div key={l2.id}>
            <Link
              href={`/product-list/category/${l2.slug}`}
              onClick={onNavigate}
              className="text-sm font-bold text-foreground hover:text-primary"
            >
              {l2.categoryName}
            </Link>
            <ul className="mt-1.5 space-y-1">
              {l2.children?.map((l3) => (
                <li key={l3.id}>
                  <Link
                    href={`/product-list/category/${l3.slug}`}
                    onClick={onNavigate}
                    className="line-clamp-1 block text-[13px] text-muted-foreground hover:text-primary"
                  >
                    {l3.categoryName}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {current && !current.children?.length && (
          <p className="col-span-3 py-8 text-center text-sm text-muted-foreground">زیرشاخه‌ای برای این دسته ثبت نشده است.</p>
        )}
      </div>
    </div>
  );
}
