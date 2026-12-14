'use client';

/**
 * صفحهٔ فیلتر پیشرفتهٔ عمده — دور ۸ (بازخورد مالک ۲۸-۱۱ دور ۸):
 *
 *  ۱) استان/شهر سایدبار دسکتاپ = دو دراپ‌داون سادهٔ سرچ‌دار (نه دریل
 *     دو-مرحله‌ای و نه لیست‌کردن شهرها) — شهر تا انتخاب استان خاموش؛
 *  ۲) نوار فیلترهای منتخب: سورت داخل همان ردیف اسکرول‌افقی است و
 *     «انتهای لیست» — با زیاد شدن چیپ‌ها کل ردیف اسکرول می‌گیرد؛ سورت
 *     دیگر بیرون ردیف نمی‌چسبد تا روی فیلترها نیفتد؛
 *  ۳) بقیهٔ دور ۷ (سوییچ چکی/حق‌العمل‌کاری، حجم فقط-با-واحد، بنر
 *     آزمایش، بدون شمارش‌های الکی) و دورهای قبل دست‌نخورده.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  ArrowUpDown,
  BadgeCheck,
  Banknote,
  ChevronDown,
  ImageOff,
  Layers,
  Loader2,
  MapPin,
  Package,
  Store,
  Truck,
} from 'lucide-react';
import {
  attrActive,
  attrImpliedParent,
  chainAttrs,
  chainOf,
  impliedParent,
  pruneAttrSelection,
  visibleAttrOptions,
  fetchCatalogV2List,
  fetchCatalogV2Tree,
  sellerTypeOptionsOf,
  type CatalogV2Attr,
  type CatalogV2Row,
  type CatalogV2Sort,
  type CatalogV2TreeNode,
  type ShippingPayer,
} from '@/lib/catalog-v2';
import { parsePfUrl, pfFilters, pfFiltersKey, type PfSsr } from './pf-url';
import { FILTER_SEARCH_SUBMIT, dispatchFilterSearchSync } from '@/lib/filter-search';
import { getCities, getProvinces } from '@/lib/mock/api';
import { useAuth } from '@/lib/mock/auth';
import { Button } from '@/components/ui/button';
import { Sheet, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { priceFa, toFa } from '@/lib/format';
import {
  ActiveChip,
  AttrCheckboxRow,
  CatalogCard,
  CatalogCardSkeleton,
  CountLabel,
  CategorySheetBody,
  DualChip,
  LocationPickerBody,
  MoqChips,
  OptionsSheetBody,
  PER_PAGE,
  RangeInputs,
  RangeSheetBody,
  SearchDropdown,
  SellerCtaCard,
  SellerCtaTop,
  SideCategories,
  SideFilterBox,
  SORTS,
  SwitchRow,
  ToggleChip,
  unitShort,
  type FilterState,
} from './product-filter-parts';
import type { CatalogV2List } from '@/lib/catalog-v2';

// ─── کامپوننت اصلی ─────────────────────────────────────────────────────────

/** شبه-اتریبیوت برای شیت موبایل نوع فروشنده — OptionsSheetBody همان کار را
 *  می‌کند؛ (۲۹-۱۱ بازخورد مالک) گزینه‌ها متناسب با شاخهٔ فعال‌اند */
const sellerTypeAttrOf = (nodeKey: string) => ({
  key: 'seller_type',
  label: 'نوع فروشنده',
  hint: 'از نگاه چه کسی می‌خری؟ (شمار آگهی هر گزینه — دیتای واقعی واردشده)',
  options: sellerTypeOptionsOf(nodeKey === 'all' ? undefined : nodeKey).map((label) => ({
    label,
    match: [] as string[],
  })),
});

export function ProductFilterClient({ ssr }: { ssr?: PfSsr }) {
  const sp = useSearchParams();

  /** (۱۵-۱۲) ورود عمیق ?page=N — لینک سئو/گوگل: صفحه‌های ۲..N بی‌صدا پشت هم
   *  لود می‌شوند. یک‌بار در مونت خوانده می‌شود (setState-اِول) چون همگام‌ساز URL
   *  بعد از مونت پارامتر page را بازنویسی می‌کند و خوانش دوباره از sp عمق
   *  ورود را گم می‌کند. */
  const [initialPage] = useState(() => parsePfUrl(sp).page ?? 1);

  const [f, setF] = useState<FilterState>(() => {
    // پارس واحد سرور/کلاینت (pf-url.ts) — seed سرور فقط وقتی کار می‌افتد که
    // کلید فیلترها دقیقاً یکی باشد؛ پس پارس باید عین سرور باشد
    const s = parsePfUrl(sp);
    return {
      nodeKey: s.nodeKey,
      provinceId: s.provinceId,
      cityId: s.cityId,
      attrs: s.attrs,
      priceMin: s.priceMin,
      priceMax: s.priceMax,
      moqMin: s.moqMin,
      moqMax: s.moqMax,
      sellerTypes: s.sellerTypes,
      chequeOnly: s.chequeOnly,
      commissionOnly: s.commissionOnly,
      analysisOnly: s.analysisOnly,
      shippingOnly: s.shippingOnly,
      shippingPayer: s.shippingPayer,
      sort: s.sort,
    };
  });
  /** عبارت جستجوی فعال — سرچ‌باکس فقط در هدر است (دور ۴)؛ این‌جا با رویداد
   *  FILTER_SEARCH_SUBMIT پر می‌شود و با چیپ جستجو خالی؛ SYNC آن را به هدر
   *  آینه می‌کند. debounce-state حذف شد — اینترِ هدر نتیجهٔ نهایی است. */
  const [q, setQ] = useState(() => parsePfUrl(sp).q);

  /** تغییر هر فیلتر (صفحه در state نیست — اسکرول بی‌نهایت) */
  const patch = (p: Partial<FilterState>) => setF((cur) => ({ ...cur, ...p }));

  // جستجوی هدر ↔ صفحه (پراپ filterSearch) — رویداد محلی، بدون ناوبری
  useEffect(() => {
    const onSubmit = (e: Event) => {
      const term = ((e as CustomEvent<string>).detail ?? '').trim();
      setQ(term);
    };
    window.addEventListener(FILTER_SEARCH_SUBMIT, onSubmit);
    return () => window.removeEventListener(FILTER_SEARCH_SUBMIT, onSubmit);
  }, []);

  // عبارت فعال → آینهٔ جعبهٔ هدر (ورود عمیق ?q / پاک‌شدن چیپ / جستجوی تازه)
  useEffect(() => {
    dispatchFilterSearchSync(q);
  }, [q]);

  // ─── داده‌ها: درخت / استان‌ها / شهرها ─────────────────────────────
  /** بینندهٔ واردشده — سورت «مرتبط‌ترین» برایش شهر خودش را در امتیاز می‌آورد؛
   *  مهمان هم همان اندپوینت را می‌زند (توکن فقط وقتی هست چسبیده) */
  const { user } = useAuth();

  const { data: tree, isLoading: treeLoading } = useQuery({
    queryKey: ['catalog-v2-tree'],
    queryFn: fetchCatalogV2Tree,
    // (۱۵-۱۲) seed از prefetch سرور — درخت فقط با تغییر دسته‌ها عوض می‌شود؛
    // staleTime بلند یعنی بازدیدها بدون فچ مجدد ۴۱۴KB
    staleTime: 10 * 60_000,
    ...(ssr?.tree
      ? { initialData: ssr.tree, initialDataUpdatedAt: ssr.ts }
      : {}),
  });

  const { data: provinces } = useQuery({
    queryKey: ['catalog-v2-provinces'],
    queryFn: () => getProvinces(),
    staleTime: 10 * 60_000,
    ...(ssr?.provinces
      ? { initialData: ssr.provinces, initialDataUpdatedAt: ssr.ts }
      : {}),
  });

  const provinceId = f.provinceId;
  const { data: cities } = useQuery({
    queryKey: ['catalog-v2-cities', provinceId],
    queryFn: () => getCities(provinceId!),
    enabled: Boolean(provinceId),
    staleTime: 10 * 60_000,
  });

  // ─── لیست بی‌نهایت (عین useInfiniteProducts در product-list) ────────
  /** ساخت کلید فیلترها با منبع واحد pf-url — seed سرور را می‌سازد و می‌سنجد */
  const filters = useMemo(() => pfFilters({ ...f, q }, PER_PAGE), [f, q]);

  /** (۱۵-۱۲) seed سرور فقط وقتی معتبر است که فیلترهای فعلی == فیلترهای
   *  prefetch شده باشند (ورود عمیق از همان URL)؛ تغییر هر فیلتر = کلید جدید
   *  = فچ عادی. مهمان seed را فوراً می‌بیند؛ بینندهٔ واردشده پس از مونت با
   *  keepPreviousData کارت‌ها را حین ری‌فچ شخصی‌سازی حفظ می‌کند. */
  const ssrList =
    ssr?.list instanceof Object && ssr.list.items && ssr.filtersKey === pfFiltersKey({ ...f, q }, PER_PAGE)
      ? (ssr.list as CatalogV2List)
      : undefined;

  const { data, isLoading, isFetching, isFetchingNextPage, fetchNextPage, hasNextPage, isError, refetch, error } =
    useInfiniteQuery({
      // بیننده جزء کلید است — ورود/خروج کاربر نتایج شخصی‌شده را تازه می‌کند
      queryKey: ['catalog-v2-infinite', filters, user?.phone ?? 'guest'],
      queryFn: ({ pageParam }: { pageParam: number }) =>
        fetchCatalogV2List({ ...filters, page: pageParam }),
      initialPageParam: 1,
      // (۱۵-۱۲) گارد پیشروی صفحه: اگر پاسخِ سرور صفحه‌ای عقب‌تر از درخواست
      // برگرداند (کش معیوب/ناسازگاری)، حلقهٔ بی‌نهایتِ «همان صفحه را دوباره
      // بخواه» نمی‌سازد — hasNextPage خاموش می‌شود و اسکرول محترمانه متوقف
      getNextPageParam: (lastPage, _allPages, lastPageParam) =>
        lastPage.page < lastPage.pageCount && lastPage.page >= (lastPageParam as number)
          ? lastPage.page + 1
          : undefined,
      placeholderData: keepPreviousData,
      // هم‌قدم با TTL کش سرور (۵ دقیقه) — نه ۶۰ ثانیه؛ بازدیدهای تکراری فچ نمی‌زنند
      staleTime: 5 * 60_000,
      ...(ssrList
        ? {
            initialData: { pages: [ssrList], pageParams: [1] },
            initialDataUpdatedAt: ssr!.ts,
          }
        : {}),
      // (۱۴-۱۲ باگ گلابی) خطای شبکه/سرور سه‌بار پشت‌سرهم دنبال می‌شود؛
      // (۱۵-۱۲) سقف ۲۰ ثانیه‌ای fetch کاتالوگ «آویزان‌شدن بی‌پایان روی
      // شبکهٔ لرزان» را به خطای قابل-retry تبدیل می‌کند (در catalog-v2.ts)
      retry: 3,
      retryDelay: 1200,
    });

  /** مسطح + ضدتکرار (تغییر داده بین صفحه‌ها نباید کارت تکراری بیاورد) */
  const items = useMemo(() => {
    const seen = new Set<number>();
    const out: CatalogV2Row[] = [];
    for (const pg of data?.pages ?? []) {
      for (const p of pg.items) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          out.push(p);
        }
      }
    }
    return out;
  }, [data]);

  const loadedCount = data?.pages.length ?? 0;
  const lastMeta = data?.pages.at(-1);
  const total = lastMeta?.total ?? 0;
  const facets = lastMeta?.facets;
  const tradeFacets = facets?.trade;
  const unit = lastMeta?.unit?.top;
  const bounds = facets ?? {
    price: { min: null, max: null },
    moq: { min: null, max: null },
    trade: { sellerTypes: {}, cheque: 0, commission: 0, analysis: 0, shipping: 0, shippingBuyer: 0, shippingSeller: 0 },
  };

  /** ورود عمیق ?page=N: صفحه‌های ۲..N بی‌صدا لود شوند تا کاربر همان عمق را ببیند */
  useEffect(() => {
    if (initialPage <= 1 || isLoading) return;
    if (loadedCount >= initialPage) return;
    if (isFetching) return;
    void fetchNextPage();
  }, [initialPage, loadedCount, isLoading, isFetching, fetchNextPage]);

  /** صفحهٔ در حال مشاهده — از جایگاه ویوپورت در گرید (عین product-list) */
  const gridRef = useRef<HTMLDivElement | null>(null);
  const [viewedPage, setViewedPage] = useState(1);
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0 || loadedCount <= 0) return;
      const perPage = rect.height / loadedCount; // میانگین ارتفاع هر صفحه
      if (perPage <= 0) return;
      const depth = Math.ceil((window.innerHeight - rect.top) / perPage);
      const v = Math.max(1, Math.min(loadedCount, depth));
      setViewedPage((prev) => (prev !== v ? v : prev));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [loadedCount]);

  /** بافر پیش‌واکش (عین product-list): همیشه ۲ صفحه جلوترِ صفحهٔ در حال
   *  مشاهده در پس‌زمینه آماده باشد؛ بعد از لود اولیه idle می‌شود تا با
   *  هیدریشن/LCP رقابت نکند. */
  useEffect(() => {
    if (!hasNextPage || isFetching || isLoading) return;
    if (loadedCount >= viewedPage + 2) return; // بافر کامل

    let cancelled = false;
    const go = () => {
      if (!cancelled) void fetchNextPage();
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (h: number) => void;
    };
    const ric = w.requestIdleCallback;
    const handle = ric !== undefined ? ric(go, { timeout: 1500 }) : window.setTimeout(go, 400);
    return () => {
      cancelled = true;
      if (ric !== undefined) w.cancelIdleCallback?.(handle);
      else window.clearTimeout(handle);
    };
  }, [viewedPage, hasNextPage, isFetching, isLoading, loadedCount, fetchNextPage]);

  /** نگهبان انتهای گرید — ۱۲۰۰px قبل از رسیدن کاربر صفحهٔ بعد را می‌خواهد */
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && hasNextPage && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { rootMargin: '1200px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // ─── زیر-هدر چسبان — اندازه‌گیری زندهٔ ارتفاع هدر (دور ۴) ───────────────
  /** نوار «دسته بندی | فروشنده شوید» روی این صفحه حذف است (hideNavRow)؛
   *  زیر-هدر خودمان به‌جایش زیرِ هدر می‌چسبد و با اسکرول غیب نمی‌شود (نه
   *  دسکتاپ نه موبایل). ارتفاع هدر بریک‌پوینت‌به‌بریک‌پوینت فرق دارد —
   *  اندازه‌گیری زمان اجرا (مونت + تغییر اندازه) تا چسبندگی بی‌درز باشد. */
  const [headerH, setHeaderH] = useState<number | null>(null);
  const [subH, setSubH] = useState<number | null>(null);
  const subRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const measureHeader = () => {
      const h = document.querySelector('header');
      setHeaderH(h ? Math.round(h.getBoundingClientRect().height) : null);
    };
    measureHeader();
    window.addEventListener('resize', measureHeader);
    return () => window.removeEventListener('resize', measureHeader);
  }, []);
  /** ارتفاع زیر-هدر با تغییر فیلترها/چیپ‌ها عوض می‌شود — ResizeObserver آن
   *  را زنده نگه می‌دارد تا سایدبارِ چسبان همیشه زیرش بنشیند. */
  useEffect(() => {
    const el = subRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      setSubH(Math.round(el.getBoundingClientRect().height));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ─── URL لینک‌پذیر — «page» = عمق لودشده (لینک سئوی دکمهٔ «مشاهده بیشتر») ───
  const buildUrl = useCallback(
    (page?: number) => {
      const qp = new URLSearchParams();
      if (f.nodeKey !== 'all') qp.set('node', f.nodeKey);
      if (f.provinceId) qp.set('province', String(f.provinceId));
      if (f.cityId) qp.set('city', String(f.cityId));
      if (f.priceMin) qp.set('pmin', String(f.priceMin));
      if (f.priceMax) qp.set('pmax', String(f.priceMax));
      if (f.moqMin) qp.set('mmin', String(f.moqMin));
      if (f.moqMax) qp.set('mmax', String(f.moqMax));
      if (f.sellerTypes.length) qp.set('st', f.sellerTypes.join('|'));
      if (f.chequeOnly) qp.set('cheque', '1');
      if (f.commissionOnly) qp.set('comm', '1');
      if (f.analysisOnly) qp.set('cert', '1');
      if (f.shippingOnly) qp.set('ship', '1');
      if (f.shippingOnly && f.shippingPayer) qp.set('spay', f.shippingPayer === 'خریدار' ? 'buyer' : 'seller');
      if (f.sort !== 'related') qp.set('sort', f.sort);
      if (q) qp.set('q', q);
      const attrEntries = Object.entries(f.attrs).filter(([, v]) => v.length > 0);
      if (attrEntries.length) qp.set('a', attrEntries.map(([k, v]) => `${k}:${v.join('|')}`).join(','));
      if (page && page > 1) qp.set('page', String(page));
      const qs = qp.toString();
      return qs ? `/product-filter?${qs}` : '/product-filter';
    },
    [f, q],
  );

  useEffect(() => {
    window.history.replaceState(null, '', buildUrl(loadedCount > 1 ? loadedCount : undefined));
  }, [buildUrl, loadedCount]);

  // ─── زنجیرهٔ گره + اتریبیوت‌های مؤثر (خانواده + خود دسته) ────────────
  const nodeChain = useMemo(() => chainOf(tree?.roots, f.nodeKey), [tree, f.nodeKey]);
  const selectedNode = nodeChain.length ? nodeChain[nodeChain.length - 1] : null;
  /** (دور ۷) دستهٔ فعال زیر «کشاورزی و باغبانی» است؟ — سوییچ «فروش
   *  حق‌العمل‌کاری» فقط همان‌جا معنا دارد (خواستهٔ مالک) */
  const isAgri = nodeChain.length > 0 && nodeChain[0].key === 'agri';

  /** ویژگی‌های سایدبار دسکتاپ + چیپ‌های نوار موبایل — زنجیرهٔ خانواده،
   *  بی‌تکرار (برگ بر خانواده مقدم — دور ۷: کادر «درجه کیفیت» دوبار نمی‌آید) */
  const attrList = useMemo(
    () => chainAttrs(nodeChain),
    [nodeChain],
  );
  /** (۲۹-۱۱) ویژگی‌های فعال — وابستهٔ سطح‌ویژگی (وضعیت آبستنی فقط جنسیت=
   *  ماده) تا پیش از برقراری شرط والد، نمایش داده نمی‌شود؛ منطق با لیست کامل */
  const visibleAttrList = useMemo(
    () => attrList.filter((a) => attrActive(a, f.attrs)),
    [attrList, f.attrs],
  );

  const uShort = unitShort(unit);

  /** (۱۵-۱۲ سرعت سوئیچ دسته) هاور روی ردیف‌های درخت سایدبار، بعد از ۳۰۰ms
   *  سکون، همان فیلترها با nodeKey هاورشده را یک‌بار فچ می‌کند تا کش سرد
   *  بک‌اند (~۵ث) حین هاور گرم شود و کلیکِ بعدی ~۱ثانیه‌ای باشد. fire-and-forget؛
   *  هم‌زمان فقط یک گرم‌کردن؛ خطا بی‌صدا (تجربهٔ اصلی تغییری نمی‌کند). */
  const warmTimer = useRef<number | undefined>(undefined);
  const warmBusy = useRef(false);
  const warmNode = (key: string) => {
    if (key === f.nodeKey) return;
    window.clearTimeout(warmTimer.current);
    warmTimer.current = window.setTimeout(() => {
      if (warmBusy.current) return;
      warmBusy.current = true;
      fetchCatalogV2List({ ...pfFilters({ ...f, q }, PER_PAGE), nodeKey: key, page: 1 })
        .catch(() => {})
        .finally(() => {
          warmBusy.current = false;
        });
    }, 300);
  };

  const resetFilters = () => {
    patch({
      nodeKey: 'all',
      provinceId: undefined,
      cityId: undefined,
      attrs: {},
      priceMin: undefined,
      priceMax: undefined,
      moqMin: undefined,
      moqMax: undefined,
      sellerTypes: [],
      chequeOnly: false,
      commissionOnly: false,
      analysisOnly: false,
      shippingOnly: false,
      shippingPayer: undefined,
    });
    setQ('');
  };

  // ─── انتخاب اتریبیوت با وابستگی کشور/نوع (دور ۴) ─────────────────────
  /** انتخاب گزینهٔ وابسته والدش را خودکار می‌نشاند («صدری پاکستانی» → کشور
   *  =پاکستان) و والدِ عوض‌شده فرزندِ ناهمخوان را می‌پاکد (کشور=ایران →
   *  «هاشمی» می‌ماند، کشور=پاکستان → «هاشمی» می‌رود). */
  const toggleAttr = (key: string, label: string) => {
    const attr = attrList.find((a) => a.key === key);
    const opt = attr?.options.find((o) => o.label === label);
    const cur = f.attrs[key] ?? [];
    const removing = cur.includes(label);
    let attrs = { ...f.attrs };
    if (removing) {
      const next = cur.filter((l) => l !== label);
      if (next.length) attrs[key] = next;
      else delete attrs[key];
    } else {
      attrs[key] = [...cur, label];
      const imp = opt ? impliedParent(opt, attrs) : undefined;
      if (imp) attrs[imp.key] = [...(attrs[imp.key] ?? []), imp.value];
      // (۲۹-۱۱) ویژگیِ خودش وابسته است — والدش را خودکار می‌نشاند (آبستن → جنسیت=ماده)
      const aimp = attr ? attrImpliedParent(attr, attrs) : undefined;
      if (aimp) attrs[aimp.key] = [...(attrs[aimp.key] ?? []), aimp.value];
    }
    attrs = pruneAttrSelection(attrList, attrs);
    patch({ attrs });
  };
  const clearAttr = (key: string) => {
    const attrs = { ...f.attrs };
    delete attrs[key];
    patch({ attrs });
  };

  // ─── (دور ۵/۷؛ ۲۹-۱۱) شرایط معاملهٔ عمده ─────────────────────────────
  const toggleSellerType = (label: string) => {
    const cur = f.sellerTypes;
    const next = cur.includes(label) ? cur.filter((l) => l !== label) : [...cur, label];
    patch({ sellerTypes: next });
  };
  /** رادیوی هزینهٔ ارسال — تک‌انتخابی؛ کلیک دوباره = برداشتن انتخاب */
  const pickPayer = (payer: ShippingPayer) =>
    patch({ shippingPayer: f.shippingPayer === payer ? undefined : payer });
  /** گزینه‌های «نوع فروشنده» متناسب با شاخهٔ فعال (۲۹-۱۱) */
  const sellerOptions = useMemo(() => sellerTypeOptionsOf(f.nodeKey === 'all' ? undefined : f.nodeKey), [f.nodeKey]);

  /** شمارش زندهٔ یک گزینه — «چند آگهی با این گزینه می‌ماند» */
  const attrCount = (key: string, label: string): number | undefined =>
    facets?.attrs?.[key]?.[label];
  const sellerTypeCount = (label: string): number | undefined =>
    tradeFacets?.sellerTypes?.[label];
  /** (دور ۷) شمارش‌ها فقط دیتای واقعی — صفر در UI پنهان می‌شود */
  const chequeCount = tradeFacets?.cheque;
  const commissionCount = tradeFacets?.commission;
  const provinceCount = (id: number): number | undefined =>
    facets?.provinces?.find((p) => p.id === id)?.count;
  const cityCount = (id: number): number | undefined =>
    facets?.cities?.find((c) => c.id === id)?.count;

  const provinceName = f.provinceId
    ? (provinces ?? []).find((p) => p.id === f.provinceId)?.name
    : undefined;
  const cityLabel = f.cityId
    ? (cities ?? []).find((c) => c.id === f.cityId)?.name
    : provinceName;
  const activeCount =
    (q ? 1 : 0) +
    (f.nodeKey !== 'all' ? 1 : 0) +
    (f.provinceId || f.cityId ? 1 : 0) +
    (f.priceMin || f.priceMax ? 1 : 0) +
    (f.moqMin || f.moqMax ? 1 : 0) +
    f.sellerTypes.length +
    (f.chequeOnly ? 1 : 0) +
    (f.commissionOnly ? 1 : 0) +
    (f.analysisOnly ? 1 : 0) +
    (f.shippingOnly ? 1 : 0) +
    Object.values(f.attrs).reduce((a, v) => a + v.length, 0);

  const priceValue =
    f.priceMin || f.priceMax
      ? [f.priceMin ? `از ${priceFa(f.priceMin)}` : '', f.priceMax ? `تا ${priceFa(f.priceMax)}` : '']
          .filter(Boolean)
          .join('، ')
      : undefined;
  const moqValue =
    f.moqMin || f.moqMax
      ? [
          f.moqMin ? `از ${toFa(f.moqMin)}` : '',
          f.moqMax ? `تا ${toFa(f.moqMax)}` : '',
        ]
          .filter(Boolean)
          .join('، ') + (uShort ? ` ${uShort}` : '')
      : undefined;
  const sellerTypeValue =
    f.sellerTypes.length === 1
      ? f.sellerTypes[0]
      : f.sellerTypes.length > 1
        ? `${toFa(f.sellerTypes.length)} گزینه`
        : undefined;

  const sortValue = SORTS.find((s) => s.key === f.sort)?.label;
  const attrValue = (attr: CatalogV2Attr): string | undefined => {
    const sel = f.attrs[attr.key] ?? [];
    if (!sel.length) return undefined;
    return sel.length === 1 ? sel[0] : `${toFa(sel.length)} گزینه`;
  };

  // ─── چیپ‌های فیلتر فعال (حذف‌پذیر تکی) ──────────────────────────────
  /** جستجو = چیپ اول (الگوی دیوار)؛ دستهٔ انتخابی چیپ دوم؛ بقیه فیلترها */
  const chips: { label: string; onClear: () => void }[] = [];
  if (q) chips.push({ label: q, onClear: () => setQ('') });
  if (selectedNode) {
    chips.push({ label: selectedNode.name, onClear: () => patch({ nodeKey: 'all' }) });
  }
  /** مکان: فقط عمیق‌ترین سطح — شهر حذف شد به استان برمی‌گردد (دریل برعکس)؛
   *  وقتی شهر انتخاب است استان در چیپ‌ها نیست */
  if (f.cityId && cityLabel) {
    chips.push({ label: cityLabel, onClear: () => patch({ cityId: undefined }) });
  } else if (provinceId && cityLabel) {
    chips.push({ label: cityLabel, onClear: () => patch({ provinceId: undefined, cityId: undefined }) });
  }
  if (f.priceMin) chips.push({ label: `قیمت از ${priceFa(f.priceMin)}`, onClear: () => patch({ priceMin: undefined }) });
  if (f.priceMax) chips.push({ label: `قیمت تا ${priceFa(f.priceMax)}`, onClear: () => patch({ priceMax: undefined }) });
  if (f.moqMin) chips.push({ label: `حجم از ${toFa(f.moqMin)} ${uShort}`.trim(), onClear: () => patch({ moqMin: undefined }) });
  if (f.moqMax) chips.push({ label: `حجم تا ${toFa(f.moqMax)} ${uShort}`.trim(), onClear: () => patch({ moqMax: undefined }) });
  // (دور ۵/۷) شرایط معامله
  for (const st of f.sellerTypes) {
    chips.push({ label: st, onClear: () => toggleSellerType(st) });
  }
  if (f.chequeOnly) {
    chips.push({ label: 'پرداخت چکی', onClear: () => patch({ chequeOnly: false }) });
  }
  if (f.commissionOnly) {
    chips.push({ label: 'فروش حق‌العمل‌کاری', onClear: () => patch({ commissionOnly: false }) });
  }
  if (f.analysisOnly) {
    chips.push({ label: 'فقط گواهی/آنالیز‌دار', onClear: () => patch({ analysisOnly: false }) });
  }
  if (f.shippingOnly) {
    chips.push({
      label: 'ارسال بار به محل فروشنده',
      onClear: () => patch({ shippingOnly: false, shippingPayer: undefined }),
    });
    if (f.shippingPayer) {
      chips.push({
        label: `هزینه ارسال با ${f.shippingPayer}`,
        onClear: () => patch({ shippingPayer: undefined }),
      });
    }
  }
  for (const [key, labels] of Object.entries(f.attrs)) {
    for (const l of labels) {
      chips.push({ label: l, onClear: () => toggleAttr(key, l) });
    }
  }

  /** بدنهٔ شیتِ مرتب‌سازی (موبایل) — با کلیک بسته می‌شود؛ تابع ساده (نه
   *  کامپوننت داخلی) تا هویتش با هر رندر عوض نشود و ریمانت نگیرد */
  const sortSheetBody = (onPick: (k: CatalogV2Sort) => void, close: () => void) => (
    <div className="pb-6">
      <SheetHeader className="px-4 pt-4 pb-1 text-start">
        <SheetTitle className="text-[14px]">مرتب‌سازی بر اساس</SheetTitle>
      </SheetHeader>
      <ul>
        {SORTS.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              onClick={() => {
                onPick(s.key);
                close();
              }}
              className={cn(
                'flex w-full items-center justify-between gap-2 px-4 py-3 text-start text-[13px] transition-colors hover:bg-secondary/40',
                f.sort === s.key && 'font-bold text-primary',
              )}
            >
              <span>{s.label}</span>
              {f.sort === s.key && <BadgeCheck size={15} className="text-primary" />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  // ─── سایدبار دسکتاپ (دور ۵ — الگوی دیجی‌کالا/دیوار): دسته‌بندی + همهٔ
  //      فیلترها در کادرهای بازِ جمع‌شونده؛ خود سایدبار یک اسکرول عمودی
  //      مستقل با نوار نامرئی دارد و به زیر-هدر می‌چسبد ───────────────────
  const sidebar = (
    <div className="space-y-2.5">
      {/* «فروشنده شوید» — فشرده، بالای سایدبار (خواستهٔ مالک ۱۵-۱۲): جای
          نوار زیر هدر که در این صفحه حذف شده؛ بدون شلوغی، یک ردیف */}
      <SellerCtaTop />

      {/* دسته‌بندی‌ها — دریل‌شونده، بدون بولد (دور ۵) */}
      <SideFilterBox title="دسته‌بندی‌ها" icon={Layers}>
        <SideCategories
          tree={tree?.roots}
          loading={treeLoading}
          selected={f.nodeKey}
          onSelect={(k) => patch({ nodeKey: k })}
          onWarm={warmNode}
        />
      </SideFilterBox>

      {/* استان و شهر — (دور ۸) دو دراپ‌داون سادهٔ سرچ‌دار به‌جای دریل
          دو-مرحله‌ای/لیست شهرها (خواستهٔ مالک: «خیلی ساده یک دراپ‌داون استان و
          یک دراپ‌داون شهر — نه اینکه شهرها را لیست کنی؛ دراپ‌داون‌ها سرچ
          داشته باشند»)؛ شهر تا انتخاب استان خاموش؛ کوچک است، باز می‌ماند */}
      <SideFilterBox
        title="استان و شهر"
        icon={MapPin}
        activeCount={f.provinceId || f.cityId ? 1 : 0}
      >
        <div className="space-y-2 p-1">
          <SearchDropdown
            placeholder="همهٔ استان‌ها"
            allLabel="همهٔ ایران"
            options={(provinces ?? []).map((p) => ({ id: p.id, name: p.name, count: provinceCount(p.id) }))}
            selectedId={f.provinceId ?? null}
            onPick={(id) => patch({ provinceId: id ?? undefined, cityId: undefined })}
          />
          <SearchDropdown
            placeholder={f.provinceId ? `همهٔ شهرهای ${provinceName ?? 'استان'}` : 'اول استان را انتخاب کنید'}
            allLabel={provinceName ? `همهٔ شهرهای ${provinceName}` : 'همهٔ شهرها'}
            options={(cities ?? []).map((c) => ({ id: c.id, name: c.name, count: cityCount(c.id) }))}
            selectedId={f.cityId ?? null}
            disabled={!f.provinceId}
            emptyText={cities == null ? 'در حال دریافت شهرها…' : 'شهری پیدا نشد'}
            onPick={(id) => patch({ cityId: id ?? undefined })}
          />
        </div>
      </SideFilterBox>

      {/* (دور ۵/۷؛ ۲۹-۱۱) نوع فروشنده — متناسب با شاخهٔ فعال (بدون گزینه‌های
          بی‌معنای همان رشته)؛ فیلتر مهم خریدار عمده */}
      <SideFilterBox title="نوع فروشنده" icon={Store} activeCount={f.sellerTypes.length}>
        {sellerOptions.map((label) => (
          <AttrCheckboxRow
            key={label}
            label={label}
            count={sellerTypeCount(label)}
            on={f.sellerTypes.includes(label)}
            onClick={() => toggleSellerType(label)}
          />
        ))}
      </SideFilterBox>

      {/* (دور ۷) پرداخت و تحویل بار — سوییچ «پرداخت چکی» (نه سه گزینه — خواستهٔ
          مالک؛ پیش‌فرض هر آگهی نقد است) + گواهی/آنالیز + ارسال‌دار + (زیر
          کشاورزی) فروش حق‌العمل‌کاری */}
      <SideFilterBox
        title="پرداخت و تحویل بار"
        icon={Truck}
        activeCount={
          (f.chequeOnly ? 1 : 0) +
          (f.commissionOnly ? 1 : 0) +
          (f.analysisOnly ? 1 : 0) +
          (f.shippingOnly ? 1 : 0) +
          (f.shippingPayer ? 1 : 0)
        }
      >
        <SwitchRow
          label="پرداخت چکی"
          on={f.chequeOnly}
          onToggle={() => patch({ chequeOnly: !f.chequeOnly })}
          count={chequeCount}
        />
        {isAgri && (
          <SwitchRow
            label="فروش حق‌العمل‌کاری"
            on={f.commissionOnly}
            onToggle={() => patch({ commissionOnly: !f.commissionOnly })}
            count={commissionCount}
          />
        )}
        <SwitchRow
          label="فقط بارهای دارای گواهی / آنالیز کیفیت"
          on={f.analysisOnly}
          onToggle={() => patch({ analysisOnly: !f.analysisOnly })}
          count={tradeFacets?.analysis}
        />
        <SwitchRow
          label="ارسال بار به محل فروشنده"
          on={f.shippingOnly}
          onToggle={() => patch({ shippingOnly: !f.shippingOnly, shippingPayer: undefined })}
          count={tradeFacets?.shipping}
        />
        {/* (۲۹-۱۱) هزینهٔ ارسال با کیست؟ — فقط با ارسال‌دار؛ تک‌انتخابی */}
        {f.shippingOnly && (
          <div className="flex flex-wrap items-center gap-1.5 px-2 pb-2" role="radiogroup" aria-label="هزینه ارسال با کیست؟">
            {(['خریدار', 'فروشنده'] as const).map((payer) => {
              const on = f.shippingPayer === payer;
              const n = payer === 'خریدار' ? tradeFacets?.shippingBuyer : tradeFacets?.shippingSeller;
              return (
                <button
                  key={payer}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => pickPayer(payer)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-[11px] font-bold transition-colors',
                    on ? 'border-primary bg-primary/10 text-primary' : 'text-foreground/70 hover:bg-secondary/60',
                  )}
                >
                  هزینه ارسال با {payer}
                  <CountLabel n={n} className="ms-1" />
                </button>
              );
            })}
          </div>
        )}
      </SideFilterBox>

      {/* قیمت — بازهٔ دو-ورودی + بازهٔ واقعی دسته */}
      <SideFilterBox
        title={`قیمت${uShort ? ` (هر ${uShort})` : ''}`}
        icon={Banknote}
        activeCount={f.priceMin || f.priceMax ? 1 : 0}
      >
        <p className="px-1 pb-1 text-[10px] text-muted-foreground">تومان</p>
        <RangeInputs
          min={f.priceMin}
          max={f.priceMax}
          onMin={(v) => patch({ priceMin: v })}
          onMax={(v) => patch({ priceMax: v })}
        />
        {bounds.price.min != null &&
          bounds.price.max != null &&
          bounds.price.min > 0 &&
          bounds.price.max / bounds.price.min < 1000 && (
            <p className="px-1 pt-1 text-[10px] text-muted-foreground">
              بازهٔ واقعی این دسته: {priceFa(bounds.price.min)} تا {priceFa(bounds.price.max)} تومان
            </p>
          )}
        {(f.priceMin || f.priceMax) && (
          <button
            type="button"
            onClick={() => patch({ priceMin: undefined, priceMax: undefined })}
            className="mt-1 w-full rounded-lg border border-dashed px-2 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/5"
          >
            حذف محدودیت قیمت
          </button>
        )}
      </SideFilterBox>

      {/* حجم خرید — (دور ۷) فقط وقتی واحد مشخص است نمایش می‌یابد (کالا/دستهٔ
          انتخابی) — بدون واحد، فیلتر حجم بی‌معناست (خواستهٔ مالک) */}
      {unit && (
      <SideFilterBox
        title={`حجم خرید (حداقل سفارش — ${unitShort(unit)})`}
        icon={Package}
        activeCount={f.moqMin || f.moqMax ? 1 : 0}
      >
        <RangeInputs
          min={f.moqMin}
          max={f.moqMax}
          onMin={(v) => patch({ moqMin: v })}
          onMax={(v) => patch({ moqMax: v })}
          unit={unit}
        />
        <MoqChips unit={unit} f={f} onPick={(p) => patch({ moqMin: p.min, moqMax: p.max })} />
        {(f.moqMin || f.moqMax) && (
          <button
            type="button"
            onClick={() => patch({ moqMin: undefined, moqMax: undefined })}
            className="mt-1 w-full rounded-lg border border-dashed px-2 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/5"
          >
            حذف محدودیت حجم
          </button>
        )}
      </SideFilterBox>
      )}

      {/* ویژگی‌های تخصصی دستهٔ فعال — گزینه‌های وابسته فقط مرئی‌ها */}
      {visibleAttrList.map((attr) => {
        const vis = visibleAttrOptions(attr, f.attrs);
        return (
          <SideFilterBox
            key={attr.key}
            title={attr.label}
            activeCount={(f.attrs[attr.key] ?? []).length}
          >
            {attr.hint && (
              <p className="px-1 pb-1 text-[10px] leading-5 text-muted-foreground">{attr.hint}</p>
            )}
            {vis.map((opt) => (
              <AttrCheckboxRow
                key={opt.label}
                label={opt.label}
                count={attrCount(attr.key, opt.label)}
                on={(f.attrs[attr.key] ?? []).includes(opt.label)}
                onClick={() => toggleAttr(attr.key, opt.label)}
              />
            ))}
          </SideFilterBox>
        );
      })}

    </div>
  );

  // ─── نوار افقی فیلترها — فقط موبایل (دور ۵: دسکتاپ فیلترها را در سایدبار
  //      دارد؛ الگوی دیوار)؛ متغیر JSX (نه کامپوننت داخلی!) تا با هر رندرِ
  //      والد، ساب‌تری نریمانت نشود — ریمانت DualChipها را می‌بست و کلیک‌ها
  //      را می‌خورد (باگ کشف‌شدهٔ دور ۴) ──────────────────────────────────
  const filterBar = (
    <div
      className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      role="toolbar"
      aria-label="فیلترها"
    >
      {/* دسته‌بندی — موبایل؛ دسکتاپ: سایدبار دریل‌شونده */}
      <DualChip
        mobileOnly
        fixedSheet
        label="دسته‌بندی"
        value={selectedNode?.name}
        active={Boolean(selectedNode)}
        icon={Layers}
        sheet={(close) => (
          <CategorySheetBody
            tree={tree?.roots}
            selected={f.nodeKey}
            onPick={(k) => {
              patch({ nodeKey: k });
              close();
            }}
          />
        )}
      />

      {/* شهر فروشنده — انتخابگر دو-مرحله‌ای (دور ۳) */}
      <DualChip
        fixedSheet
        popClass="h-[min(520px,70vh)] w-80 overflow-hidden"
        label="شهر"
        value={cityLabel}
        active={Boolean(f.provinceId || f.cityId)}
        icon={MapPin}
        panel={(close) => (
          <LocationPickerBody
            variant="popover"
            provinces={provinces ?? []}
            provinceId={provinceId}
            cityId={f.cityId}
            provinceCount={provinceCount}
            cityCount={cityCount}
            onAll={() => {
              patch({ provinceId: undefined, cityId: undefined });
              close();
            }}
            onProvince={(id) => {
              patch({ provinceId: id, cityId: undefined });
              close();
            }}
            onCity={(pid, id) => {
              patch({ provinceId: pid, cityId: id });
              close();
            }}
          />
        )}
        sheet={(close) => (
          <LocationPickerBody
            provinces={provinces ?? []}
            provinceId={provinceId}
            cityId={f.cityId}
            provinceCount={provinceCount}
            cityCount={cityCount}
            onAll={() => {
              patch({ provinceId: undefined, cityId: undefined });
              close();
            }}
            onProvince={(id) => patch({ provinceId: id, cityId: undefined })}
            onCity={(pid, id) => {
              patch({ provinceId: pid, cityId: id });
              close();
            }}
          />
        )}
      />

      {/* (دور ۵؛ ۲۹-۱۱) نوع فروشنده — شیت چندانتخابی با شمارش زنده؛ گزینه‌ها
          متناسب با شاخهٔ فعال */}
      <DualChip
        fixedSheet
        label="نوع فروشنده"
        value={sellerTypeValue}
        active={f.sellerTypes.length > 0}
        icon={Store}
        sheet={(close) => (
          <OptionsSheetBody
            attr={sellerTypeAttrOf(f.nodeKey)}
            selected={f.sellerTypes}
            counts={tradeFacets?.sellerTypes}
            onApply={(vals) => {
              patch({ sellerTypes: vals });
              close();
            }}
          />
        )}
      />

      {/* (دور ۷) پرداخت چکی — سوییچ یک‌کلیکی (خواستهٔ مالک: سه‌گزینه‌ای نباش) */}
      <ToggleChip
        label="پرداخت چکی"
        on={f.chequeOnly}
        onToggle={() => patch({ chequeOnly: !f.chequeOnly })}
        count={chequeCount}
      />
      {isAgri && (
        <ToggleChip
          label="فروش حق‌العمل‌کاری"
          on={f.commissionOnly}
          onToggle={() => patch({ commissionOnly: !f.commissionOnly })}
          count={commissionCount}
        />
      )}

      {/* قیمت */}
      <DualChip
        label="قیمت"
        value={priceValue}
        active={Boolean(f.priceMin || f.priceMax)}
        icon={Banknote}
        popClass="w-80"
        panel={() => (
          <div className="p-2">
            <p className="px-1 pb-1 text-[11px] font-bold text-foreground/80">
              قیمت هر {uShort || 'واحد'} <span className="text-[9.5px] font-normal text-muted-foreground">(تومان)</span>
            </p>
            <RangeInputs
              min={f.priceMin}
              max={f.priceMax}
              onMin={(v) => patch({ priceMin: v })}
              onMax={(v) => patch({ priceMax: v })}
            />
            {bounds.price.min != null &&
              bounds.price.max != null &&
              bounds.price.min > 0 &&
              bounds.price.max / bounds.price.min < 1000 && (
                <p className="px-1 pt-1 text-[10px] text-muted-foreground">
                  بازهٔ واقعی این دسته: {priceFa(bounds.price.min)} تا {priceFa(bounds.price.max)} تومان
                </p>
              )}
            {(f.priceMin || f.priceMax) && (
              <button
                type="button"
                onClick={() => patch({ priceMin: undefined, priceMax: undefined })}
                className="mt-1 w-full rounded-lg border border-dashed px-2 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/5"
              >
                حذف محدودیت قیمت
              </button>
            )}
          </div>
        )}
        sheet={(close) => (
          <RangeSheetBody
            kind="price"
            unit={unit}
            bounds={bounds}
            current={{ min: f.priceMin, max: f.priceMax }}
            onApply={(min, max) => {
              patch({ priceMin: min, priceMax: max });
              close();
            }}
          />
        )}
      />

      {/* حجم خرید — (دور ۷) فقط وقتی واحد مشخص است (کالای انتخابی) */}
      {unit && (
      <DualChip
        label="حجم خرید"
        value={moqValue}
        active={Boolean(f.moqMin || f.moqMax)}
        icon={Package}
        popClass="w-80"
        panel={() => (
          <div className="p-2">
            <p className="px-1 pb-1 text-[11px] font-bold text-foreground/80">
              حداقل سفارش فروشنده{unit ? ` — ${uShort}` : ''}
            </p>
            <RangeInputs
              min={f.moqMin}
              max={f.moqMax}
              onMin={(v) => patch({ moqMin: v })}
              onMax={(v) => patch({ moqMax: v })}
              unit={unit}
            />
            <MoqChips unit={unit} f={f} onPick={(p) => patch({ moqMin: p.min, moqMax: p.max })} />
            {(f.moqMin || f.moqMax) && (
              <button
                type="button"
                onClick={() => patch({ moqMin: undefined, moqMax: undefined })}
                className="mt-1 w-full rounded-lg border border-dashed px-2 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/5"
              >
                حذف محدودیت حجم
              </button>
            )}
          </div>
        )}
        sheet={(close) => (
          <RangeSheetBody
            kind="moq"
            unit={unit}
            bounds={bounds}
            current={{ min: f.moqMin, max: f.moqMax }}
            onApply={(min, max) => {
              patch({ moqMin: min, moqMax: max });
              close();
            }}
          />
        )}
      />
      )}

      {/* مرتب‌سازی اینجا نیست — «تهِ» نوار نتیجه است (خواستهٔ مالک دور ۴) */}

      {/* (دور ۵) سوییچ‌های بار — چیپ یک‌کلیکی، بدون شیت (الگوی «فقط…» دیوار) */}
      <ToggleChip
        label="فقط گواهی/آنالیز"
        on={f.analysisOnly}
        onToggle={() => patch({ analysisOnly: !f.analysisOnly })}
        count={tradeFacets?.analysis}
      />
      <ToggleChip
        label="ارسال بار"
        on={f.shippingOnly}
        onToggle={() => patch({ shippingOnly: !f.shippingOnly, shippingPayer: undefined })}
        count={tradeFacets?.shipping}
      />
      {/* (۲۹-۱۱) هزینهٔ ارسال — فقط با ارسال‌دار؛ دو چیپ منحصربه‌فرد */}
      {f.shippingOnly &&
        (['خریدار', 'فروشنده'] as const).map((payer) => (
          <ToggleChip
            key={payer}
            label={`هزینه با ${payer}`}
            on={f.shippingPayer === payer}
            onToggle={() => pickPayer(payer)}
            count={payer === 'خریدار' ? tradeFacets?.shippingBuyer : tradeFacets?.shippingSeller}
          />
        ))}

      {/* ویژگی‌های تخصصی دستهٔ فعال — چیپ خودشان، بدون عنوان‌بندیِ بخش؛
          گزینه‌های وابسته فقط مرئی‌هایشان لیست می‌شوند (کشور ← نوع/برند) */}
      {visibleAttrList.map((attr) => {
        const vis = visibleAttrOptions(attr, f.attrs);
        return (
          <DualChip
            key={attr.key}
            label={attr.label}
            value={attrValue(attr)}
            active={Boolean((f.attrs[attr.key] ?? []).length)}
            panel={() => (
              <div className="py-1">
                {attr.hint && <p className="px-3 pt-1.5 pb-0.5 text-[10px] leading-5 text-muted-foreground">{attr.hint}</p>}
                <button
                  type="button"
                  onClick={() => clearAttr(attr.key)}
                  className={cn(
                    'flex w-full items-center justify-between px-3 py-2 text-[12px] transition-colors hover:bg-secondary/40',
                    !(f.attrs[attr.key] ?? []).length && 'bg-primary/10 font-bold text-primary',
                  )}
                >
                  همه
                  {!(f.attrs[attr.key] ?? []).length && <BadgeCheck size={14} />}
                </button>
                <div className="max-h-72 overflow-y-auto">
                  {vis.map((opt) => (
                    <AttrCheckboxRow
                      key={opt.label}
                      label={opt.label}
                      count={attrCount(attr.key, opt.label)}
                      on={(f.attrs[attr.key] ?? []).includes(opt.label)}
                      onClick={() => toggleAttr(attr.key, opt.label)}
                    />
                  ))}
                </div>
              </div>
            )}
            sheet={(close) => (
              <OptionsSheetBody
                attr={attr}
                options={vis}
                selected={f.attrs[attr.key] ?? []}
                counts={facets?.attrs?.[attr.key]}
                onApply={(vals) => {
                  let attrs = { ...f.attrs };
                  if (vals.length) {
                    attrs[attr.key] = vals;
                    // گزینه‌های وابسته‌ای که از شیت تیک خوردند → والدشان
                    for (const label of vals) {
                      const opt = attr.options.find((o) => o.label === label);
                      const imp = opt ? impliedParent(opt, attrs) : undefined;
                      if (imp) attrs[imp.key] = [...(attrs[imp.key] ?? []), imp.value];
                    }
                    // (۲۹-۱۱) خودِ ویژگیِ وابسته → والدش (آبستن → جنسیت=ماده)
                    const aimp = attrImpliedParent(attr, attrs);
                    if (aimp) attrs[aimp.key] = [...(attrs[aimp.key] ?? []), aimp.value];
                  } else delete attrs[attr.key];
                  attrs = pruneAttrSelection(attrList, attrs);
                  patch({ attrs });
                  close();
                }}
              />
            )}
          />
        );
      })}
    </div>
  );

  // ─── نوار نتیجه — (دور ۸) یک ردیف تختِ اسکرول‌افقی: چیپ‌های فیلتر فعال +
  //      «حذف همه» + مرتب‌سازی، همه shrink-0 داخل همان کانتینر اسکرولی.
  //      قبلاً سورت با justify-between بیرون ردیف می‌ماند و با زیاد شدن چیپ‌ها
  //      روی فیلترها می‌افتاد (خواستهٔ مالک: سورت باید انتهای لیست افقی
  //      باشد و با زیاد شدن فیلترها اسکرول بخورد)؛ متغیر JSX نه کامپوننت
  //      داخلی — هویت پایدار
  const resultsBar = (
    <div
      className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      aria-label="نتیجه‌ها و فیلترهای فعال"
    >
      {/* چیپ‌ها + حذف همه — (دور ۷) بدون شمارش‌ها: نه «N آگهی» و نه شمار
          گزینه‌ها (خواستهٔ مالک: «لازم نیست تعداد آگهی‌ها را نشان بدهی») */}
      {chips.map((c, i) => (
        <ActiveChip key={`${i}:${c.label}`} label={c.label} onClear={c.onClear} />
      ))}

      {chips.length > 0 && (
        <button
          type="button"
          onClick={resetFilters}
          className="shrink-0 rounded-full text-[11px] font-bold text-primary hover:underline"
        >
          حذف همه
        </button>
      )}

      {/* مرتب‌سازی — (دور ۸) داخل همان ردیف اسکرولی، انتهای لیست افقی؛
          پیش‌فرض «مرتبط‌ترین» = امتیاز تطابق؛ خود امتیاز نمایش نمی‌یابد */}
      <DualChip
        label="مرتب‌سازی"
        value={sortValue}
        active={f.sort !== 'related'}
        icon={ArrowUpDown}
        popClass="w-52"
        panel={(close) => (
          <ul className="p-1">
            {SORTS.map((s) => (
              <li key={s.key}>
                <button
                  type="button"
                  onClick={() => {
                    patch({ sort: s.key });
                    close();
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-start text-[12.5px] transition-colors hover:bg-secondary/60',
                    f.sort === s.key && 'font-bold text-primary',
                  )}
                >
                  <span>{s.label}</span>
                  {f.sort === s.key && <BadgeCheck size={14} className="text-primary" />}
                </button>
              </li>
            ))}
          </ul>
        )}
        sheet={(close) => sortSheetBody((k) => patch({ sort: k }), close)}
      />
    </div>
  );

  /** بالای سایدبار چسبان — زیر هدر + زیر-هدر (اندازه‌گیری زنده) */
  const asideTop =
    headerH != null && subH != null ? headerH + subH + 12 : undefined;

  return (
    <div className="mx-auto w-full max-w-[1240px] px-3 pt-2 sm:px-4 lg:px-5 lg:pt-3">
      {/* سربرگ فقط برای سئو/a11y — هیچ خط سربرگ بصری وجود ندارد (دور ۳) */}
      <h1 className="sr-only">
        {selectedNode ? `خرید و فروش عمده ${selectedNode.name}` : 'خرید و فروش عمده'}
      </h1>

      {/* ═══ زیر-هدر چسبان (دور ۴) — جای نوار «دسته بندی | فروشنده شوید»؛
          موبایل: نوار فیلتر + نوار نتیجه؛ دسکتاپ (دور ۵): فقط نوار نتیجه —
          فیلترهای منتخب + شمار + مرتب‌سازی؛ بقیهٔ فیلترها در سایدبار ═══ */}
      <div
        ref={subRef}
        style={headerH != null ? { top: headerH } : undefined}
        className="sticky top-[60px] z-30 -mx-3 border-b bg-background/95 px-3 py-2 backdrop-blur sm:-mx-4 sm:px-4 lg:-mx-5 lg:px-5"
      >
        <div className="lg:hidden">{filterBar}</div>
        <div className="mt-1.5 lg:mt-0">
          {resultsBar}
        </div>
      </div>

      <div className="grid items-start gap-4 py-3 lg:grid-cols-[276px_minmax(0,1fr)] lg:py-4">
        {/* ═══ سایدبار دسکتاپ (دور ۵) — دسته‌بندی‌ها + همهٔ فیلترها در کادرهای
                جمع‌شونده + کارت دعوت؛ چسبان به زیر-هدر با اسکرول عمودی مستقل و
                نوار نامرئی (عرض اسکرول صفر — خواستهٔ مالک دور ۵) ═══ */}
        <aside
          className="hidden lg:block lg:sticky lg:overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:pe-1"
          style={
            asideTop != null
              ? { top: asideTop, maxHeight: `calc(100vh - ${asideTop + 20}px)` }
              : undefined
          }
        >
          {sidebar}
        </aside>

        {/* ═══ محتوای اصلی ═══ */}
        <main className="min-w-0 space-y-3">
          {/* کارت‌ها — اسکرول بی‌نهایت */}
          {isLoading && !data ? (
            <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <CatalogCardSkeleton key={i} />
              ))}
            </div>
          ) : isError && items.length === 0 ? (
            /* (۱۴-۱۲ باگ گلابی) خطای شبکه/سرور دیگر خودش را «آگهی پیدا نشد»
                جا نمی‌زند — کارت‌ها موقع فچ شکست‌خورده غیب نمی‌شوند بلکه
                پیام صادقانه + تلاش دوباره می‌آید */
            <div className="rounded-xl border bg-card px-6 py-12 text-center">
              <p className="text-[13px] font-bold">دریافت آگهی‌ها از سرور انجام نشد</p>
              <p className="mx-auto mt-1 max-w-sm text-[11px] leading-6 text-muted-foreground">
                ارتباط با سرور برای بار سوم هم برقرار نشد؛ اتصال یا سرور را چک کن —
                آگهی‌ها از دست نرفته‌اند، فقط دوباره تلاش کن.
              </p>
              <div className="mt-4 flex justify-center">
                <Button variant="outline" size="sm" className="text-[12px]" onClick={() => void refetch()}>
                  تلاش دوباره
                </Button>
              </div>
              {error ? (
                <p className="mt-3 text-[10px] text-muted-foreground/70">{String(error.message ?? '')}</p>
              ) : null}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border bg-card px-6 py-12 text-center">
              <ImageOff size={36} className="mx-auto text-muted-foreground/40" />
              <p className="mt-3 text-[13px] font-bold">با این فیلترها آگهی‌ای پیدا نشد</p>
              <p className="mx-auto mt-1 max-w-sm text-[11px] leading-6 text-muted-foreground">
                بازهٔ قیمت یا حجم را کمی بازتر کن، یا یکی از گزینه‌ها را حذف کن —
                بازار ایمچ سریع‌تر از فکرت جواب می‌دهد.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-[12px]"
                  onClick={() => {
                    resetFilters();
                    patch({ nodeKey: 'all' });
                  }}
                >
                  بازنشانی کامل
                </Button>
                {/* (۱۳-۱۲) بافتِ سئو/کاربر — دستهٔ دیگری از بازار: بدون فیلتر همان
                    دسته را ببین تا انتخاب نباید بن‌بست باشد */}
                {f.nodeKey !== 'all' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[12px]"
                    onClick={() => resetFilters()}
                  >
                    نمایش همهٔ همین دسته
                  </Button>
                )}
              </div>
              {/* (۱۳-۱۲ خواستهٔ مالک) دعوت به تکمیل ویژگی‌ها — ویژگی‌های پُرشده
                  فیلتر دقیق‌تر و دیده‌شدن درست‌تر می‌آورد */}
              <p className="mx-auto mt-4 max-w-md rounded-lg bg-secondary/70 px-3 py-2 text-[11px] leading-6 text-muted-foreground">
                فروشندهٔ همین کالا هستی؟{' '}
                <Link href="/panel/products" className="font-bold text-primary hover:underline">
                  ویژگی‌های تخصصی آگهی‌هایت را تکمیل کن
                </Link>{' '}
                تا خریداران با دقیق‌ترین فیلترها پیدایت کنند.
              </p>
            </div>
          ) : (
            <div
              ref={gridRef}
              className={cn(
                'grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 transition-opacity',
                isFetching && !isFetchingNextPage && 'opacity-60',
              )}
            >
              {items.map((row) => (
                <CatalogCard key={row.id} row={row} />
              ))}
            </div>
          )}

          {/* ─── اسکرول بی‌نهایت: لینک «مشاهده بیشتر» سئو (عین product-list) ─── */}
          {!isLoading && items.length > 0 && hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button asChild variant="outline" className="gap-1.5 rounded-md px-6 font-bold">
                <a
                  href={buildUrl(loadedCount + 1)}
                  onClick={(e) => {
                    e.preventDefault();
                    if (!isFetchingNextPage) void fetchNextPage();
                  }}
                >
                  {isFetchingNextPage ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <ChevronDown size={15} />
                  )}
                  مشاهده آگهی‌های بیشتر
                </a>
              </Button>
            </div>
          )}

          {/* پایان لیست — همهٔ آگهی‌ها دیده شد */}
          {!isLoading && items.length > 0 && !hasNextPage && loadedCount > 1 && (
            <p className="pt-1 text-center text-xs text-muted-foreground">
              همهٔ {toFa(total)} آگهی این لیست نمایش داده شد
            </p>
          )}

          {/* دعوت فروشنده — انتهای لیست (موبایل؛ دسکتاپ کارت خودش را در
              سایدبار دارد — دور ۴) */}
          {!isLoading && items.length > 0 && (
            <SellerCtaCard className="mx-auto max-w-md lg:hidden" />
          )}

          {/* نگهبان اسکرول — ۱۲۰۰px قبل از رسیدن به انتها صفحهٔ بعد را می‌خواهد */}
          <div ref={sentinelRef} aria-hidden className="h-px" />
        </main>
      </div>
    </div>
  );
}
