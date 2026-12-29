'use client';

/**
 * صفحهٔ فیلتر پیشرفتهٔ عمده — دور ۳ (بازخورد مالک ۱۶-۱۲):
 *
 *  ۱) موبایل: «یک» نوار واحد زیر هدر — دکمهٔ «فیلترها» (فرم مجتمعِ همهٔ
 *     فیلترها) + «همهٔ فیلترها به‌صورت چیپ‌های مستقیم روی نوار» (دسته/شهر/
 *     نوع فروشنده/سوییچ‌ها/قیمت/حجم/ویژگی‌های تخصصی) + «سورت» همیشه
 *     آخرین دکمه؛ چیپ‌های فعال (انتخاب‌شده) همیشه جلوتر از خاموش‌ها
 *     می‌روند و حالت active خود را نگه می‌دارند (خواستهٔ مالک: «فیلتر از
 *     نوار هم اعمال شود؛ انتخاب‌شده‌ها برون اول؛ سورت آخر»);
 *  ۲) فرم مجتمع موبایل دست‌نخورده: همهٔ فیلترها + سورت در شیت ۸۸٪؛
 *     انتخاب از فرم و نوار همیشه هم‌گام است (یک state واحد)؛
 *  ۳) (۱۶-۱۲) لیست هرگز خالی نمی‌شود: اگر تیک‌های فیلتر (چکی/تولیدکننده/…)
 *     روی دادهٔ هنوز ناقص هیچ آگهی‌ای نگه نگذاشت، ابتدا مطابق فیلترها و
 *     سپس بقیهٔ آگهی‌های همان بخش (و اگر لازم شد کل بازار) می‌آیند — با
 *     بنر شفاف «حذف فیلترها»؛ لود اولیهٔ عادی هیچ تأخیری نمی‌گیرد؛
 *  ۴) سورت پیش‌فرض = «جدیدترین» (مثل دیوار)؛ دسکتاپ دست‌نخورده:
 *     سایدبار همهٔ فیلترها + نوار نتیجه (چیپ‌ها + سورت).
 */

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  ArrowUpDown,
  BadgeCheck,
  Banknote,
  ChevronDown,
  ImageOff,
  Info,
  Layers,
  Loader2,
  MapPin,
  Package,
  SlidersHorizontal,
  Store,
  TrendingUp,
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
import { parsePfUrl, pfFilters, pfFiltersKey, pfCanonicalUrl, PF_DEFAULT_SORT, PF_ATTR_FACETS, PF_BASE, type PfSsr } from './pf-url';
import { FILTER_SEARCH_SUBMIT, dispatchFilterSearchSync } from '@/lib/filter-search';
import { getCities, getProvinces } from '@/lib/mock/api';
import { useAuth } from '@/lib/mock/auth';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { priceFa, toFa } from '@/lib/format';
import {
  ActiveChip,
  AttrCheckboxRow,
  CatalogCard,
  CatalogCardSkeleton,
  CategoryDrill,
  CategorySheetBody,
  CountLabel,
  DualChip,
  LocationPickerBody,
  MoqChips,
  OptionsSheetBody,
  PER_PAGE,
  parseNum,
  PROFIT_PRESETS,
  ProfitSheetBody,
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

/** تغییر یک گزینهٔ اتریبیوت در آبجکت attrs دلخواه — خالص و مشترک بین
 *  سایدبار/چیپ‌ها و فرم فیلتر موبایل: والدِ وابسته خودکار می‌نشیند
 *  («صدری پاکستانی» → کشور=پاکستان) و انتخاب ناهمخوان پاک می‌شود */
function toggleAttrIn(
  attrs: Record<string, string[]>,
  attrList: CatalogV2Attr[],
  key: string,
  label: string,
): Record<string, string[]> {
  const attr = attrList.find((a) => a.key === key);
  const opt = attr?.options.find((o) => o.label === label);
  const cur = attrs[key] ?? [];
  const removing = cur.includes(label);
  let next = { ...attrs };
  if (removing) {
    const vals = cur.filter((l) => l !== label);
    if (vals.length) next[key] = vals;
    else delete next[key];
  } else {
    next[key] = [...cur, label];
    const imp = opt ? impliedParent(opt, next) : undefined;
    if (imp) next[imp.key] = [...(next[imp.key] ?? []), imp.value];
    const aimp = attr ? attrImpliedParent(attr, next) : undefined;
    if (aimp) next[aimp.key] = [...(next[aimp.key] ?? []), aimp.value];
  }
  return pruneAttrSelection(attrList, next);
}

export function ProductFilterClient({ ssr, simple = false }: { ssr?: PfSsr; simple?: boolean }) {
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
      profitMin: s.profitMin,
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
  /** (۳۰-۱۲) ورودی سفارشی درصد سود در سایدبار — جدا از state فیلتر تا «اعمال»
   *  صریح باشد مثل بقیهٔ ورودی‌های فرم */
  const [profitInput, setProfitInput] = useState('');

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

  const { data, isLoading, isFetching, isFetchingNextPage, fetchNextPage, hasNextPage, isError, refetch, error, isPlaceholderData } =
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

  // ─── (۱۶-۱۲) پشتیبان لیست خالی — «اول مطابق فیلترها، بعد بقیهٔ آگهی‌ها» ──
  /** چون ویژگی‌های آگهی‌ها هنوز کامل پر نشده‌اند، تیکِ فیلترهایی مثل «چکی» یا
   *  «تولیدکننده» گاهی هیچ کالایی نگه نمی‌گذارد و لیستِ خالی حس بدی می‌دهد
   *  (خواستهٔ مالک). پشتیبان فقط بعد از «پاسخ خالیِ» کوئری اصلی روشن می‌شود —
   *  لود اولیهٔ عادی هیچ تأخیر اضافه‌ای نمی‌گیرد؛ دو مرحله:
   *  ۱) همان دسته/جستجو، بدون تیک‌های فیلتر/بازه‌ها/مکان؛
   *  ۲) اگر دسته خودش هم خالی بود، کل بازار.
   *  جستجوی متنِ بی‌نتیجه (بدون هیچ فیلتر دیگری) پشتیبان نمی‌گیرد — حالت
   *  خالی صادقانه می‌ماند (الگوی دیوار برای جست‌وجوست). */
  const strictEmpty = !isLoading && !isPlaceholderData && !isError && items.length === 0;
  const hasOtherFilters =
    f.nodeKey !== 'all' ||
    Object.keys(f.attrs).length > 0 ||
    f.sellerTypes.length > 0 ||
    f.chequeOnly ||
    f.commissionOnly ||
    f.analysisOnly ||
    f.shippingOnly ||
    Boolean(f.priceMin || f.priceMax || f.moqMin || f.moqMax || f.provinceId || f.cityId);
  const fbEnabled = strictEmpty && hasOtherFilters;

  /** پارامتر مرحلهٔ ۱ — فقط دسته + جستجو + سورت؛ تیک‌ها/بازه‌ها/مکان می‌روند */
  const fbL1 = useMemo(
    () =>
      pfFilters(
        {
          ...f,
          q,
          attrs: {},
          sellerTypes: [],
          chequeOnly: false,
          commissionOnly: false,
          analysisOnly: false,
          shippingOnly: false,
          shippingPayer: undefined,
          priceMin: undefined,
          priceMax: undefined,
          moqMin: undefined,
          moqMax: undefined,
          provinceId: undefined,
          cityId: undefined,
        },
        PER_PAGE,
      ),
    [f, q],
  );
  const fbKey = useMemo(() => JSON.stringify(filters), [filters]);
  /** مرحلهٔ انتخاب‌شده (۱/۲؛ ۰ = همه‌جا خالی) — keyed به فیلترهای فعال */
  const fbState = useRef<{ key: string; level: 0 | 1 | 2 } | null>(null);

  const fbQuery = useInfiniteQuery({
    queryKey: ['catalog-v2-fallback', filters, user?.phone ?? 'guest'],
    enabled: fbEnabled,
    queryFn: async ({ pageParam }: { pageParam: number }) => {
      if (!fbState.current || fbState.current.key !== fbKey) {
        // مرحلهٔ ۱ — همان دسته/جستجو بدون تیک‌ها
        const r1 = await fetchCatalogV2List({ ...fbL1, page: 1 });
        if (r1.total > 0) {
          fbState.current = { key: fbKey, level: 1 };
          return r1;
        }
        // مرحلهٔ ۲ — دسته خودش خالی بود ← کل بازار (بدون دسته)
        if (f.nodeKey !== 'all') {
          const r2 = await fetchCatalogV2List({ ...fbL1, nodeKey: 'all', page: 1 });
          if (r2.total > 0) {
            fbState.current = { key: fbKey, level: 2 };
            return r2;
          }
        }
        fbState.current = { key: fbKey, level: 0 };
        return r1; // همه‌جا خالی — حالت خالی می‌ماند
      }
      const level = fbState.current?.level ?? 1;
      const base = level === 2 ? { ...fbL1, nodeKey: 'all' } : fbL1;
      return fetchCatalogV2List({ ...base, page: pageParam });
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, _allPages, lastPageParam) =>
      lastPage.page < lastPage.pageCount && lastPage.page >= (lastPageParam as number)
        ? lastPage.page + 1
        : undefined,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    retry: 2,
    retryDelay: 1200,
  });

  const fbItems = useMemo(() => {
    const seen = new Set<number>();
    const out: CatalogV2Row[] = [];
    for (const pg of fbQuery.data?.pages ?? []) {
      for (const p of pg.items) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          out.push(p);
        }
      }
    }
    return out;
  }, [fbQuery.data]);
  const fbLastMeta = fbQuery.data?.pages.at(-1);
  const fbActive = fbEnabled && fbItems.length > 0;
  const fbLoading = fbEnabled && fbQuery.isLoading;
  /** مرحلهٔ ۲ (کل بازار) را از خودِ پاسخ تشخیص می‌دهیم — node=null و دستهٔ فعال ≠ همه */
  const fbLevel2 = fbActive && f.nodeKey !== 'all' && !fbLastMeta?.node;

  // ─── نمای فعال لیست — در حالت پشتیبان از داده‌های پشتیبان می‌آید ──────
  const listItems = fbActive ? fbItems : items;
  const listPages = fbActive ? (fbQuery.data?.pages.length ?? 0) : loadedCount;
  const listMeta = fbActive ? fbLastMeta : lastMeta;
  const listHasNext = fbActive ? Boolean(fbQuery.hasNextPage) : hasNextPage;
  const listFetchNext = fbActive ? fbQuery.fetchNextPage : fetchNextPage;
  const listFetchingNext = fbActive ? fbQuery.isFetchingNextPage : isFetchingNextPage;
  const listFetching = fbActive ? fbQuery.isFetching : isFetching;

  // ─── اسکلتون هنگام تعویض دسته (خواستهٔ مالک ۱۵-۱۲) ────────────────────
  // keepPreviousData برای تغییر نرم فیلترها/سورت عمداً می‌ماند (کارت‌ها
  // کمی محو می‌شوند و همان‌جا تازه می‌شوند)؛ اما در «تعویض دسته» ادامهٔ نمایش
  // سیب‌ها هنگام رفتن به گلابی حس گیرکردن می‌دهد. پس گرهِ دیتای واقعاً
  // نمایش‌داده‌شده را دنبال می‌کنیم: اگر دادهٔ جای‌نگهدار (دستهٔ قبلی) است و
  // گره فعال عوض شده، به‌جای کارت‌های کهنه گرید اسکلتون می‌آید — بازخورد فوریِ
  // کلیک؛ سوییچ با کش گرم عملاً بی‌اسکلت (فوری) است.
  const [loadedNodeKey, setLoadedNodeKey] = useState(f.nodeKey);
  if (!isPlaceholderData && data && loadedNodeKey !== f.nodeKey) {
    setLoadedNodeKey(f.nodeKey);
  }
  const switchingNode = isPlaceholderData && loadedNodeKey !== f.nodeKey;

  const total = listMeta?.total ?? 0;
  const facets = listMeta?.facets;
  const tradeFacets = facets?.trade;
  const unit = listMeta?.unit?.top;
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
      if (rect.height <= 0 || listPages <= 0) return;
      const perPage = rect.height / listPages; // میانگین ارتفاع هر صفحه
      if (perPage <= 0) return;
      const depth = Math.ceil((window.innerHeight - rect.top) / perPage);
      const v = Math.max(1, Math.min(listPages, depth));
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
  }, [listPages]);

  /** بافر پیش‌واکش (عین product-list): همیشه ۲ صفحه جلوترِ صفحهٔ در حال
   *  مشاهده در پس‌زمینه آماده باشد؛ بعد از لود اولیه idle می‌شود تا با
   *  هیدریشن/LCP رقابت نکند. */
  useEffect(() => {
    if (!listHasNext || listFetching || isLoading) return;
    if (listPages >= viewedPage + 2) return; // بافر کامل

    let cancelled = false;
    const go = () => {
      if (!cancelled) void listFetchNext();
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
  }, [viewedPage, listHasNext, listFetching, isLoading, listPages, listFetchNext]);

  /** نگهبان انتهای گرید — ۱۲۰۰px قبل از رسیدن کاربر صفحهٔ بعد را می‌خواهد */
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && listHasNext && !listFetchingNext) {
          void listFetchNext();
        }
      },
      { rootMargin: '1200px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [listHasNext, listFetchingNext, listFetchNext]);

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

  // ─── URL لینک‌پذیر — منبع واحد pfCanonicalUrl (عین کنونیکال سئو)؛ «page» =
  //      عمق لودشدهٔ اسکرول بی‌نهایت (لینک سئوی دکمهٔ «مشاهده بیشتر») ────
  /** (۲۳-۱۲ دو-صفحه‌ای) پایهٔ URL بر اساس روت: ساده /product-list —
   *  پیشرفته /product-filter (PF_BASE)؛ چیپ‌ها/کنونیکال همیشه همان‌جا */
  const urlBase = simple ? '/product-list' : PF_BASE;
  const buildUrl = useCallback(
    (page?: number) => {
      const base = pfCanonicalUrl({ ...f, q }, urlBase);
      return page && page > 1 ? `${base}${base.includes('?') ? '&' : '?'}page=${page}` : base;
    },
    [f, q, urlBase],
  );

  useEffect(() => {
    window.history.replaceState(null, '', buildUrl(listPages > 1 ? listPages : undefined));
  }, [buildUrl, listPages]);

  // ─── زنجیرهٔ گره + اتریبیوت‌های مؤثر (خانواده + خود دسته) ────────────
  const nodeChain = useMemo(() => chainOf(tree?.roots, f.nodeKey), [tree, f.nodeKey]);
  const selectedNode = nodeChain.length ? nodeChain[nodeChain.length - 1] : null;
  /** (دور ۷) دستهٔ فعال زیر «کشاورزی و باغبانی» است؟ — سوییچ «فروش
   *  حق‌العمل‌کاری» فقط همان‌جا معنا دارد (خواستهٔ مالک) */
  const isAgri = nodeChain.length > 0 && nodeChain[0].key === 'agri';

  /** ویژگی‌های سایدبار دسکتاپ + چیپ‌های نوار موبایل — زنجیرهٔ خانواده،
   *  بی‌تکرار (برگ بر خانواده مقدم — دور ۷). (۱۹-۱۲ — خواستهٔ مالک)
   *  موقتاً خاموش: فروشندگان هنوز ویژگی‌های آگهی‌ها را پر نکرده‌اند؛
   *  PF_ATTR_FACETS در pf-url.ts را true کنید تا سایدبار/شیت/چیپ‌های
   *  ویژگی برگردند — درخت و فاست‌های سرور و URLهای ؟a= قدیمی همین
   *  حالا هم سالم‌اند. */
  const attrList = useMemo(
    () => (PF_ATTR_FACETS && !simple ? chainAttrs(nodeChain) : []),
    [nodeChain, simple],
  );
  /** (۲۹-۱۱) ویژگی‌های فعال — وابستهٔ سطح‌ویژگی (strict = تا انتخاب والد
   *  اصلاً دیده نمی‌شود — بخش‌های سر باغ/سلف، ۲۱-۱۲)؛ منطق با لیست کامل */
  const visibleAttrList = useMemo(
    () =>
      attrList.filter(
        (a) =>
          attrActive(a, f.attrs) &&
          // (۲۱-۱۲) عددی بدون باند — فقط فرم؛ چیزی برای فیلتر ندارد
          (a.type !== 'number' || (a.bands?.length ?? 0) > 0) &&
          // (۲۳-۱۲) چیپی بدون گزینه (مثل رقم عمومیِ خالی) — چیزی برای فیلتر ندارد؛
          // با گزینه‌های پویا که آمد، خودبه‌خود ظاهر می‌شود
          (a.type === 'number' || (a.options?.length ?? 0) > 0),
      ),
    [attrList, f.attrs],
  );

  /** (۲۳-۱۲ ساده‌سازی — جدول اولویت مالک) فیلترهای اصلی خریدار = پرچم filter
   *  روی تعریف تاکسونومی (رقم/اندازه/رنگ/درجه/وضعیت بار + اختصاصی‌های هر
   *  میوه)؛ بقیه (برند/بافت/واکس/… ) زیر «فیلترهای بیشتر» جمع می‌شوند تا
   *  فیلترهای کاربردی در سردرگمیِ فهرست بلند گم نشوند */
  const mainAttrList = useMemo(() => visibleAttrList.filter((a) => a.filter), [visibleAttrList]);
  const extraAttrList = useMemo(() => visibleAttrList.filter((a) => !a.filter), [visibleAttrList]);
  /** شمار فیلترهای بیشترِ دارای انتخاب فعال — روی دکمه بج می‌نشیند و
   *  بخش را خودکار باز نگه می‌دارد (فیلتر URL-seeded گم/یتیم نشود) */
  const extraActiveCount = useMemo(
    () => extraAttrList.filter((a) => (f.attrs[a.key] ?? []).length > 0).length,
    [extraAttrList, f.attrs],
  );
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => {
    if (extraActiveCount > 0) setMoreOpen(true);
  }, [extraActiveCount]);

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

  /** (۱۵-۱۲ سرعت سوئیچ موبایل) گرم‌کردن فوری لحظهٔ «انتخاب» در دریل موبایل —
   *  موبایل hover ندارد؛ کاربر بعد از انتخاب ۱-۳ ثانیه بعد «نمایش آگهی‌ها»
   *  را می‌زند؛ فچ همین لحظه شروع می‌شود و تا اعمال، کش /api پراکسی گرم
   *  شده است → نتیجه تقریباً فوری. بدون single-flight: انتخاب صریح کاربر
   *  هرگز به‌خاطر گرم‌کردن دیگری از دست نمی‌رود (کش سرراست درخواست تکراری
   *  را ارزان می‌کند). */
  const warmNodeNow = (key: string) => {
    if (key === f.nodeKey) return;
    fetchCatalogV2List({ ...pfFilters({ ...f, q }, PER_PAGE), nodeKey: key, page: 1 }).catch(() => {});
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
    patch({ attrs: toggleAttrIn(f.attrs, attrList, key, label) });
  };

  /** (۱۶-۱۲ دور ۳) اعمال دسته‌ایِ انتخاب‌های یک ویژگی از شیتِ نوار — از
   *  مسیر toggleAttrIn می‌گذرد تا وابستگی والد/فرزند («صدری پاکستانی» ←
   *  کشور=پاکستان) و هرسِ انتخاب ناهمخوان عین بقیهٔ مسیرها برقرار بماند */
  const applyAttrValues = (attr: CatalogV2Attr, vals: string[]) => {
    const cur = f.attrs[attr.key] ?? [];
    let next = f.attrs;
    for (const l of cur) if (!vals.includes(l)) next = toggleAttrIn(next, attrList, attr.key, l);
    for (const l of vals) if (!cur.includes(l)) next = toggleAttrIn(next, attrList, attr.key, l);
    patch({ attrs: next });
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
  /** شمار فیلترهای انتخاب‌شده — مشترک بین دکمهٔ «فیلترها» (نوار) و سربرگ فرم */
  const countActive = (st: FilterState, qv: string) =>
    (qv ? 1 : 0) +
    (st.nodeKey !== 'all' ? 1 : 0) +
    (st.provinceId || st.cityId ? 1 : 0) +
    (st.priceMin || st.priceMax ? 1 : 0) +
    (st.moqMin || st.moqMax ? 1 : 0) +
    (st.profitMin ? 1 : 0) +
    st.sellerTypes.length +
    (st.chequeOnly ? 1 : 0) +
    (st.commissionOnly ? 1 : 0) +
    (st.analysisOnly ? 1 : 0) +
    (st.shippingOnly ? 1 : 0) +
    Object.values(st.attrs).reduce((a, v) => a + v.length, 0);
  const activeCount = countActive(f, q);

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
  // (۳۰-۱۲ سلام‌تامین) حاشیه سود
  if (f.profitMin) {
    chips.push({ label: `سود از ${toFa(f.profitMin)}٪`, onClear: () => patch({ profitMin: undefined }) });
  }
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

      {/* (۲۳-۱۲ لیست ساده) نوع فروشنده/شرایط معامله/حجم/ویژگی‌ها فقط در
          فیلتر پیشرفته — این‌جا صفحهٔ سریعِ عمومی است؛ لینک دعوت زیر همین کادر */}
      {!simple && (
      <>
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
      </>
      )}

      {/* (۲۳-۱۲ لیست ساده — خواستهٔ مالک) دعوت به فیلتر پیشرفته: ویژگی‌های
          تخصصی کالا (رقم/رنگ/درجه/…) فقط در /product-filter؛ این لینک حالتِ
          فعلی فیلترها را حمل می‌کند تا خریدار بی‌درنگ در همان دسته/شهر به
          تجربهٔ کامل برود + دعوت فروشنده به تکمیل ویژگی‌ها (خواستهٔ مالک:
          «به کاربرا بگیم هرکی ویژگی‌هاشو تکمیل کنه در فیلتر پیشرفته بهتر
          دیده میشه») */}
      {simple && (
        <div className="space-y-2 rounded-xl border border-dashed border-primary/35 bg-primary/5 p-3">
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal size={14} className="shrink-0 text-primary" aria-hidden />
            <p className="text-[12px] font-extrabold text-foreground/85">دنبال فیلتر دقیق‌تری؟</p>
          </div>
          <p className="text-[11px] leading-5 text-muted-foreground">
            نوع فروشنده، شرایط پرداخت، حجم خرید و ویژگی‌های تخصصی هر کالا در فیلتر پیشرفته.
          </p>
          <Link
            href={pfCanonicalUrl({ ...f, q }, PF_BASE)}
            className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-[12px] font-bold text-primary-foreground transition-colors hover:bg-primary-deep"
          >
            فیلتر پیشرفته
            <ChevronDown size={13} className="size-3.5 rotate-90 shrink-0" aria-hidden />
          </Link>
          <p className="text-[10px] leading-5 text-muted-foreground/80">
            فروشنده‌ای؟{' '}
            <Link href="/panel/products" className="font-bold text-primary hover:underline">
              ویژگی‌های آگهی‌هایت را تکمیل کن
            </Link>{' '}
            تا در فیلتر پیشرفته دقیق‌تر دیده شوی.
          </p>
        </div>
      )}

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
          انتخابی) — بدون واحد، فیلتر حجم بی‌معناست (خواستهٔ مالک) —
          (۲۳-۱۲ لیست ساده: فقط در فیلتر پیشرفته) */}
      {!simple && unit && (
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

      {/* (۳۰-۱۲ سلام‌تامین) حاشیه سود — کف درصد سود خرید و فروش خریدار؛
          آیتم جذاب خرده‌فروش‌ها؛ فقط فیلتر پیشرفته */}
      {!simple && (
        <SideFilterBox
          title="حاشیه سود خرید و فروش"
          icon={TrendingUp}
          activeCount={f.profitMin ? 1 : 0}
        >
          <p className="px-1 pb-1 text-[10px] leading-4 text-muted-foreground">
            سود فروش خرده از قیمت مصرف‌کنندهٔ اعلام‌شدهٔ فروشنده
            {facets?.profit != null ? ` — ${toFa(facets.profit)} آگهی دارای سود` : ''}.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {PROFIT_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => patch({ profitMin: f.profitMin === p ? undefined : p })}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors',
                  f.profitMin === p
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'bg-card text-foreground/75 hover:bg-secondary',
                )}
              >
                از {toFa(p)}٪
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <input
              inputMode="numeric"
              value={profitInput}
              onChange={(e) => setProfitInput(e.target.value)}
              placeholder="سفارشی (٪)"
              className="h-9 min-w-0 flex-1 rounded-xl bg-muted px-3 text-center text-[12.5px] outline-none"
            />
            <button
              type="button"
              onClick={() => patch({ profitMin: parseNum(profitInput) })}
              className="h-9 shrink-0 rounded-xl bg-primary px-3 text-[12px] font-extrabold text-primary-foreground"
            >
              اعمال
            </button>
          </div>
          {f.profitMin != null && (
            <button
              type="button"
              onClick={() => patch({ profitMin: undefined })}
              className="mt-1 w-full rounded-lg border border-dashed px-2 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/5"
            >
              حذف محدودیت سود
            </button>
          )}
        </SideFilterBox>
      )}

      {/* ویژگی‌های تخصصی دستهٔ فعال — (۲۳-۱۲) فیلترهای اصلی (پرچم filter)
          باز و همیشه دیدنی؛ کم‌کاربردی‌ها زیر «فیلترهای بیشتر» جمع می‌شوند؛
          دسته‌بندی‌شده بر بخش (۲۱-۱۲)؛ گزینه‌های وابسته فقط مرئی‌ها */}
      {mainAttrList.map((attr, i) => {
        const vis = visibleAttrOptions(attr, f.attrs);
        const prevGroup = i > 0 ? mainAttrList[i - 1].group : undefined;
        const showGroupHeader = attr.group && attr.group !== prevGroup;
        return (
          <Fragment key={attr.key}>
          {showGroupHeader && (
            <div className="pt-3 pb-0.5 lg:pt-4">
              <p className="px-1 text-[12px] font-extrabold text-foreground/80">{attr.group}</p>
              <div className="mx-1 mt-1.5 h-px bg-border" aria-hidden />
            </div>
          )}
          <SideFilterBox
            title={attr.label}
            activeCount={(f.attrs[attr.key] ?? []).length}
          >
            {attr.hint && (
              <p className="px-1 pb-1 text-[10px] leading-5 text-muted-foreground">{attr.hint}</p>
            )}
            {attr.type === 'number' && attr.unit && (
              <p className="px-1 pb-1 text-[10px] leading-5 text-muted-foreground">واحد: {attr.unit}</p>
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
          </Fragment>
        );
      })}

      {/* (۲۳-۱۲) فیلترهای بیشتر — جمع‌شونده؛ انتخاب فعال = بج + بازِ خودکار */}
      {extraAttrList.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            className="mt-1 flex w-full items-center gap-2 rounded-xl border border-dashed bg-card px-3 py-2.5 text-[12.5px] font-bold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
          >
            <SlidersHorizontal size={14} className="shrink-0" aria-hidden />
            فیلترهای بیشتر ({toFa(extraAttrList.length)})
            {extraActiveCount > 0 && (
              <span className="grid size-4.5 shrink-0 place-items-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                {toFa(extraActiveCount)}
              </span>
            )}
            <ChevronDown
              size={14}
              className={cn('ms-auto shrink-0 transition-transform', moreOpen && 'rotate-180')}
              aria-hidden
            />
          </button>
          {moreOpen &&
            extraAttrList.map((attr, i) => {
              const vis = visibleAttrOptions(attr, f.attrs);
              const prevGroup = i > 0 ? extraAttrList[i - 1].group : undefined;
              const showGroupHeader = attr.group && attr.group !== prevGroup;
              return (
                <Fragment key={attr.key}>
                {showGroupHeader && (
                  <div className="pt-3 pb-0.5">
                    <p className="px-1 text-[12px] font-extrabold text-foreground/80">{attr.group}</p>
                    <div className="mx-1 mt-1.5 h-px bg-border" aria-hidden />
                  </div>
                )}
                <SideFilterBox
                  title={attr.label}
                  activeCount={(f.attrs[attr.key] ?? []).length}
                >
                  {attr.hint && (
                    <p className="px-1 pb-1 text-[10px] leading-5 text-muted-foreground">{attr.hint}</p>
                  )}
                  {attr.type === 'number' && attr.unit && (
                    <p className="px-1 pb-1 text-[10px] leading-5 text-muted-foreground">واحد: {attr.unit}</p>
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
                </Fragment>
              );
            })}
        </>
      )}

    </div>
  );

  // ─── فرم فیلتر مجتمع موبایل (۱۵-۱۲ دور ۲ — الگوی دیوار) ────────────────
  /** درفت = ویرایش‌های فرم تا لحظهٔ «نمایش آگهی‌ها»؛ هنگام بازشدن از فیلترهای
   *  فعال seed می‌شود. پشت چیپ‌ها و فرم «یک» state است — «انتخاب از فرم به
   *  دکمه‌های افقی هم اعمال شود و بالعکس» ذاتاً برقرار است. */
  const [formOpen, setFormOpen] = useState(false);
  const [sortSheetOpen, setSortSheetOpen] = useState(false);
  const [draft, setDraft] = useState<FilterState>(() => ({ ...f }));
  const [draftTotal, setDraftTotal] = useState<number | null>(null);

  const openForm = () => {
    setDraft({ ...f });
    setDraftTotal(total > 0 ? total : null);
    setFormOpen(true);
  };
  const closeForm = () => setFormOpen(false);
  const applyForm = () => {
    patch({ ...draft });
    setFormOpen(false);
  };
  const patchDraft = (pf: Partial<FilterState>) => setDraft((cur) => ({ ...cur, ...pf }));
  /** «حذف همه» داخل فرم — فیلترها پاک، سورت دست‌نخورده (عین دیوار) */
  const resetDraft = () =>
    setDraft((cur) => ({
      ...cur,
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
    }));

  // دادهٔ مشتق‌شدهٔ درفت — زنجیره/ویژگی‌های دستهٔ درفت + گزینه‌های نوع فروشنده
  const draftChain = useMemo(() => chainOf(tree?.roots, draft.nodeKey), [tree, draft.nodeKey]);
  const draftSelectedNode = draftChain.at(-1) ?? null;
  const draftAttrList = useMemo(() => chainAttrs(draftChain), [draftChain]);
  const draftVisibleAttrList = useMemo(
    () =>
      draftAttrList.filter(
        (a) =>
          attrActive(a, draft.attrs) &&
          (a.type !== 'number' || (a.bands?.length ?? 0) > 0) &&
          // (۲۳-۱۲) چیپی بدون گزینه — چیزی برای فیلتر ندارد
          (a.type === 'number' || (a.options?.length ?? 0) > 0),
      ),
    [draftAttrList, draft.attrs],
  );
  /** (۲۳-۱۲) اصلی/بیشتر در فرم مجتمع موبایل — همان تفکیک سایدبار */
  const draftMainAttrList = useMemo(
    () => draftVisibleAttrList.filter((a) => a.filter),
    [draftVisibleAttrList],
  );
  const draftExtraAttrList = useMemo(
    () => draftVisibleAttrList.filter((a) => !a.filter),
    [draftVisibleAttrList],
  );
  const [draftMoreOpen, setDraftMoreOpen] = useState(false);
  useEffect(() => {
    // هر بار باز شدن فرم: بخش «بیشتر» فقط وقتی باز شروع شود که فیلتر فعال دارد
    if (formOpen)
      setDraftMoreOpen(draftExtraAttrList.some((a) => (draft.attrs[a.key] ?? []).length > 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formOpen]);
  const draftIsAgri = draftChain.length > 0 && draftChain[0].key === 'agri';
  const draftSellerOptions = useMemo(
    () => sellerTypeOptionsOf(draft.nodeKey === 'all' ? undefined : draft.nodeKey),
    [draft.nodeKey],
  );
  const draftProvinceName = draft.provinceId
    ? (provinces ?? []).find((p) => p.id === draft.provinceId)?.name
    : undefined;
  const draftActiveCount = countActive(draft, q);

  const toggleDraftSellerType = (label: string) =>
    patchDraft({
      sellerTypes: draft.sellerTypes.includes(label)
        ? draft.sellerTypes.filter((l) => l !== label)
        : [...draft.sellerTypes, label],
    });
  const toggleDraftAttr = (key: string, label: string) =>
    patchDraft({ attrs: toggleAttrIn(draft.attrs, draftAttrList, key, label) });
  const clearDraftAttr = (key: string) => {
    const attrs = { ...draft.attrs };
    delete attrs[key];
    patchDraft({ attrs });
  };
  const pickDraftPayer = (payer: ShippingPayer) =>
    patchDraft({ shippingPayer: draft.shippingPayer === payer ? undefined : payer });

  /** شهرهای استانِ درفت — همان کش مشترک صفحه (کلید یکسان = کش یکسان) */
  const { data: draftCities } = useQuery({
    queryKey: ['catalog-v2-cities', draft.provinceId],
    queryFn: () => getCities(draft.provinceId!),
    enabled: formOpen && Boolean(draft.provinceId),
    staleTime: 10 * 60_000,
  });

  /** شمارش زندهٔ نتایج درفت برای دکمهٔ «نمایش N آگهی» — debounced؛ فقط وقتی
   *  فرم باز است و درفت با فیلترهای فعال فرق دارد، یک فچ کوچک صفحهٔ ۱ */
  const activeKey = useMemo(() => JSON.stringify(filters), [filters]);
  const draftKey = useMemo(() => pfFiltersKey({ ...draft, q }, PER_PAGE), [draft, q]);
  useEffect(() => {
    if (!formOpen) return;
    if (draftKey === activeKey) {
      setDraftTotal(total > 0 ? total : null);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(() => {
      fetchCatalogV2List({ ...pfFilters({ ...draft, q }, PER_PAGE), page: 1 })
        .then((r) => {
          if (!cancelled) setDraftTotal(r.total > 0 ? r.total : null);
        })
        .catch(() => {
          if (!cancelled) setDraftTotal(null);
        });
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [formOpen, draftKey, activeKey, total]);

  // ─── نوار فیلتر موبایل (۱۶-۱۲ دور ۳ — الگوی دیوار، بازخورد مالک) ────────
  // یک نوار واحد زیر هدر: «فیلترها» (فرم مجتمع همهٔ فیلترها — دکمهٔ اول)
  // + «همهٔ فیلترها به‌صورت چیپ‌های مستقیمِ نوار» (دسته/شهر/نوع فروشنده/
  // سوییچ‌های معامله/قیمت/حجم/ویژگی‌های تخصصی) + «سورت» همیشه آخرین دکمه.
  // چیپ‌های فعال (انتخاب‌شده) همیشه جلوتر از خاموش‌ها می‌روند و حالت
  // انتخاب‌شدهٔ خود را نگه می‌دارند (خواستهٔ مالک: «فیلتر هم از نوار افقی
  // اعمال شود؛ انتخاب‌شده‌ها برون اول و active بمانند؛ سورت وسط نروید»).
  /** چیپ‌های فیلتر نوار — هر کدام شیت خودش را دارد (DualChip) یا یک‌کلیکی
   *  روشن/خاموش می‌شود (ToggleChip)؛ انتخاب‌ها بی‌درنگ روی همان state
   *  واحدِ فرم می‌نشینند و همیشه هم‌گام‌اند. */
  const barChips: { key: string; active: boolean; node: ReactNode }[] = [];

  // دسته‌بندی — شیت دریل (دسکتاپ سایدبار خودش را دارد)
  barChips.push({
    key: 'cat',
    active: f.nodeKey !== 'all',
    node: (
      <DualChip
        mobileOnly
        label="دسته‌بندی"
        value={selectedNode?.name}
        active={f.nodeKey !== 'all'}
        icon={Layers}
        sheet={(close) => (
          <CategorySheetBody
            tree={tree?.roots}
            selected={f.nodeKey}
            onPick={(k) => {
              patch({ nodeKey: k });
              warmNodeNow(k);
              close();
            }}
          />
        )}
      />
    ),
  });

  // استان و شهر — شیت دریل دو-مرحله‌ای مشترک
  barChips.push({
    key: 'loc',
    active: Boolean(f.provinceId || f.cityId),
    node: (
      <DualChip
        mobileOnly
        label="شهر"
        value={cityLabel}
        active={Boolean(f.provinceId || f.cityId)}
        icon={MapPin}
        sheet={(close) => (
          <LocationPickerBody
            provinces={provinces ?? []}
            provinceId={f.provinceId}
            cityId={f.cityId}
            provinceCount={provinceCount}
            cityCount={cityCount}
            onAll={() => {
              patch({ provinceId: undefined, cityId: undefined });
              close();
            }}
            onProvince={(id) => patch({ provinceId: id, cityId: undefined })}
            onCity={(pid, cid) => {
              patch({ provinceId: pid, cityId: cid });
              close();
            }}
          />
        )}
      />
    ),
  });

  // (۲۳-۱۲ لیست ساده) نوار موبایل فقط: دسته‌بندی + شهر + قیمت + سورت +
  // دکمهٔ «فیلتر پیشرفته» — نوع فروشنده/سوییچ‌ها/حجم/ویژگی‌ها آن‌جا
  const simpleBarExtra = simple ? (
    <Link
      href={pfCanonicalUrl({ ...f, q }, PF_BASE)}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-primary/45 bg-primary/10 px-3 text-[12px] font-bold text-primary transition-colors hover:bg-primary/15"
    >
      <SlidersHorizontal size={13} className="shrink-0" aria-hidden />
      فیلتر پیشرفته
    </Link>
  ) : null;

  // نوع فروشنده — گزینه‌های متناسب با شاخهٔ فعال؛ شیت چندانتخابی با شمارش
  // (۲۳-۱۲ لیست ساده: این چیپ فقط در فیلتر پیشرفته)
  if (!simple) {
  barChips.push({
    key: 'seller',
    active: f.sellerTypes.length > 0,
    node: (
      <DualChip
        mobileOnly
        label="نوع فروشنده"
        icon={Store}
        value={
          f.sellerTypes.length === 1
            ? f.sellerTypes[0]
            : f.sellerTypes.length > 1
              ? `${toFa(f.sellerTypes.length)} گزینه`
              : undefined
        }
        active={f.sellerTypes.length > 0}
        sheet={(close) => (
          <OptionsSheetBody
            attr={{ key: 'sellerTypes', label: 'نوع فروشنده', options: sellerOptions.map((l) => ({ label: l })) }}
            selected={f.sellerTypes}
            counts={tradeFacets?.sellerTypes}
            onApply={(vals) => {
              patch({ sellerTypes: vals });
              close();
            }}
          />
        )}
      />
    ),
  });

  // سوییچ‌های شرایط معامله — یک‌کلیکی روی نوار (بدون شیت)
  barChips.push({
    key: 'cheque',
    active: f.chequeOnly,
    node: (
      <ToggleChip
        label="پرداخت چکی"
        on={f.chequeOnly}
        onToggle={() => patch({ chequeOnly: !f.chequeOnly })}
        count={chequeCount}
      />
    ),
  });
  if (isAgri) {
    barChips.push({
      key: 'comm',
      active: f.commissionOnly,
      node: (
        <ToggleChip
          label="حق‌العمل‌کاری"
          on={f.commissionOnly}
          onToggle={() => patch({ commissionOnly: !f.commissionOnly })}
          count={commissionCount}
        />
      ),
    });
  }
  barChips.push({
    key: 'cert',
    active: f.analysisOnly,
    node: (
      <ToggleChip
        label="گواهی/آنالیز"
        on={f.analysisOnly}
        onToggle={() => patch({ analysisOnly: !f.analysisOnly })}
        count={tradeFacets?.analysis}
      />
    ),
  });
  barChips.push({
    key: 'ship',
    active: f.shippingOnly,
    node: (
      <ToggleChip
        label="ارسال بار"
        on={f.shippingOnly}
        onToggle={() => patch({ shippingOnly: !f.shippingOnly, shippingPayer: undefined })}
        count={tradeFacets?.shipping}
      />
    ),
  });
  }

  // قیمت — شیت بازه
  barChips.push({
    key: 'price',
    active: Boolean(f.priceMin || f.priceMax),
    node: (
      <DualChip
        mobileOnly
        label="قیمت"
        icon={Banknote}
        value={
          f.priceMin && f.priceMax
            ? `${priceFa(f.priceMin)}–${priceFa(f.priceMax)}`
            : f.priceMin
              ? `از ${priceFa(f.priceMin)}`
              : f.priceMax
                ? `تا ${priceFa(f.priceMax)}`
                : undefined
        }
        active={Boolean(f.priceMin || f.priceMax)}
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
    ),
  });

  // حجم خرید — فقط وقتی واحد دسته مشخص است (عین سایدبار/فرم) —
  // (۲۳-۱۲ لیست ساده: فقط در فیلتر پیشرفته)
  if (!simple && unit) {
    barChips.push({
      key: 'moq',
      active: Boolean(f.moqMin || f.moqMax),
      node: (
        <DualChip
          mobileOnly
          label="حجم خرید"
          icon={Package}
          value={
            f.moqMin && f.moqMax
              ? `${toFa(f.moqMin)}–${toFa(f.moqMax)} ${uShort}`.trim()
              : f.moqMin
                ? `از ${toFa(f.moqMin)} ${uShort}`.trim()
                : f.moqMax
                  ? `تا ${toFa(f.moqMax)} ${uShort}`.trim()
                  : undefined
          }
          active={Boolean(f.moqMin || f.moqMax)}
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
      ),
    });
  }

  // (۳۰-۱۲ سلام‌تامین) حاشیه سود — آیتم جذاب خرده‌فروش‌ها؛ فقط فیلتر
  // پیشرفته؛ چیپ فعال اولِ نوار می‌رود مثل بقیه (barChips ترتیب می‌دهد)
  if (!simple) {
    barChips.push({
      key: 'profit',
      active: Boolean(f.profitMin),
      node: (
        <DualChip
          mobileOnly
          label="حاشیه سود"
          icon={TrendingUp}
          value={f.profitMin ? `از ${toFa(f.profitMin)}٪` : undefined}
          active={Boolean(f.profitMin)}
          sheet={(close) => (
            <ProfitSheetBody
              current={f.profitMin}
              count={facets?.profit}
              onApply={(min) => {
                patch({ profitMin: min });
                close();
              }}
            />
          )}
        />
      ),
    });
  }

  // ویژگی‌های تخصصی دستهٔ فعال — چیپ خودشان؛ شیت چندانتخابی با شمارش زنده.
  // (۲۳-۱۲ ساده‌سازی) نوار فقط فیلترهای اصلی + فیلترهای بیشترِ دارای انتخاب
  // فعال — بقیه از فرم «فیلترها» در دسترس‌اند تا نوار کوتاه بماند
  const barAttrList = [
    ...mainAttrList,
    ...extraAttrList.filter((a) => (f.attrs[a.key] ?? []).length > 0),
  ];
  for (const attr of barAttrList) {
    const selected = f.attrs[attr.key] ?? [];
    barChips.push({
      key: attr.key,
      active: selected.length > 0,
      node: (
        <DualChip
          mobileOnly
          label={attr.label}
          value={attrValue(attr)}
          active={selected.length > 0}
          sheet={(close) => (
            <OptionsSheetBody
              attr={attr}
              options={visibleAttrOptions(attr, f.attrs)}
              selected={selected}
              counts={facets?.attrs?.[attr.key]}
              onApply={(vals) => {
                applyAttrValues(attr, vals);
                close();
              }}
            />
          )}
        />
      ),
    });
  }

  // انتخاب‌شده‌ها اولِ نوار — ترتیب نسبی در هر گروه حفظ می‌شود
  const orderedBarChips = [
    ...barChips.filter((c) => c.active),
    ...barChips.filter((c) => !c.active),
  ];

  const mobileBar = (
    <div
      className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      role="toolbar"
      aria-label="فیلترها"
    >
      {/* فیلترها — دکمهٔ اول؛ فرم مجتمعِ همهٔ فیلترها را باز می‌کند (الگوی دیوار) */}
      <button
        type="button"
        onClick={openForm}
        className={cn(
          'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-[12px] font-bold transition-colors',
          activeCount > 0 ? 'border-primary bg-primary/10 text-primary' : 'bg-card text-foreground/85 hover:bg-secondary/60',
        )}
        aria-haspopup="dialog"
      >
        <SlidersHorizontal size={13} className="shrink-0" />
        فیلترها
        {activeCount > 0 && (
          <span className="grid size-4.5 shrink-0 place-items-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
            {toFa(activeCount)}
          </span>
        )}
      </button>

      {/* همهٔ فیلترها روی نوار — انتخاب‌شده‌ها اول، بعد بقیه؛ هر چیپ بی‌درنگ
          روی همان state واحدِ فرم می‌نشیند (هم‌گامی ذاتی) */}
      {orderedBarChips.map((c) => (
        <div key={c.key} className="shrink-0">
          {c.node}
        </div>
      ))}

      {/* (۲۳-۱۲ لیست ساده) لینک فیلتر پیشرفته — آخر نوار، قبل از سورت */}
      {simpleBarExtra}

      {/* سورت — «همیشه» آخرین دکمهٔ نوار (خواستهٔ مالک ۱۶-۱۲: وسط نروید) */}
      <button
        type="button"
        onClick={() => setSortSheetOpen(true)}
        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border bg-card px-3 text-[12px] font-bold text-foreground/85 transition-colors hover:bg-secondary/60"
        aria-haspopup="dialog"
      >
        <ArrowUpDown size={13} className="shrink-0" />
        <span className="max-w-32 truncate">{sortValue ?? 'جدیدترین'}</span>
        <ChevronDown size={12} className="shrink-0 opacity-60" />
      </button>
    </div>
  );

  /** شیت سورت موبایل — انتخاب بی‌درنگ اعمال و بسته می‌شود (عین دیوار) */
  const mobileSortSheet = (
    <Sheet open={sortSheetOpen} onOpenChange={setSortSheetOpen}>
      <SheetContent side="bottom" className="gap-0 p-0">
        {sortSheetBody((k) => patch({ sort: k }), () => setSortSheetOpen(false))}
      </SheetContent>
    </Sheet>
  );

  // ─── فرم فیلتر مجتمع موبایل — همهٔ فیلترها + سورت یکجا (الگوی دیوار) ────
  const mobileFilterForm = (
    <Sheet
      open={formOpen}
      onOpenChange={(o) => {
        if (!o) closeForm();
      }}
    >
      <SheetContent side="bottom" className="h-[88dvh] gap-0 overflow-hidden p-0">
        <SheetHeader className="shrink-0 border-b px-4 pt-4 pb-2 text-start">
          <SheetTitle className="flex items-center gap-2 text-[14px]">
            فیلترها
            {draftActiveCount > 0 && (
              <span className="grid size-4.5 place-items-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                {toFa(draftActiveCount)}
              </span>
            )}
            {draftActiveCount > 0 && (
              <button
                type="button"
                onClick={resetDraft}
                className="ms-auto text-[11px] font-bold text-primary hover:underline"
              >
                حذف همه
              </button>
            )}
          </SheetTitle>
          <SheetDescription className="text-[11px]">
            همهٔ فیلترها یکجا — انتخاب کن و «نمایش آگهی‌ها» را بزن.
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3">
          {/* دسته‌بندی — دریل فشرده داخل فرم */}
          <SideFilterBox title="دسته‌بندی" icon={Layers} activeCount={draft.nodeKey !== 'all' ? 1 : 0}>
            <p className="px-1 pb-1 text-[10.5px] font-bold text-muted-foreground">
              {draftSelectedNode ? `انتخاب‌شده: ${draftSelectedNode.name}` : 'همهٔ دسته‌ها'}
            </p>
            <CategoryDrill
              tree={tree?.roots}
              selected={draft.nodeKey}
              onPick={(k) => {
                patchDraft({ nodeKey: k });
                warmNodeNow(k);
              }}
              compact
            />
          </SideFilterBox>

          {/* استان و شهر — همان دراپ‌داون‌های سرچ‌دار سایدبار */}
          <SideFilterBox title="استان و شهر" icon={MapPin} activeCount={draft.provinceId || draft.cityId ? 1 : 0}>
            <div className="space-y-2 p-1">
              <SearchDropdown
                placeholder="همهٔ استان‌ها"
                allLabel="همهٔ ایران"
                options={(provinces ?? []).map((p) => ({ id: p.id, name: p.name, count: provinceCount(p.id) }))}
                selectedId={draft.provinceId ?? null}
                onPick={(id) => patchDraft({ provinceId: id ?? undefined, cityId: undefined })}
              />
              <SearchDropdown
                placeholder={draft.provinceId ? `همهٔ شهرهای ${draftProvinceName ?? 'استان'}` : 'اول استان را انتخاب کنید'}
                allLabel={draftProvinceName ? `همهٔ شهرهای ${draftProvinceName}` : 'همهٔ شهرها'}
                options={(draftCities ?? []).map((c) => ({ id: c.id, name: c.name, count: cityCount(c.id) }))}
                selectedId={draft.cityId ?? null}
                disabled={!draft.provinceId}
                emptyText={draftCities == null ? 'در حال دریافت شهرها…' : 'شهری پیدا نشد'}
                onPick={(id) => patchDraft({ cityId: id ?? undefined })}
              />
            </div>
          </SideFilterBox>

          {/* (۲۳-۱۲ لیست ساده) فرم فقط دسته + مکان + قیمت + سورت؛ بقیه با
              لینک «فیلتر پیشرفته» به /product-filter (حالت فعلی حمل می‌شود) */}
          {!simple && (
          <>
          {/* نوع فروشنده — گزینه‌های متناسب با شاخهٔ درفت */}
          <SideFilterBox title="نوع فروشنده" icon={Store} activeCount={draft.sellerTypes.length}>
            {draftSellerOptions.map((label) => (
              <AttrCheckboxRow
                key={label}
                label={label}
                count={sellerTypeCount(label)}
                on={draft.sellerTypes.includes(label)}
                onClick={() => toggleDraftSellerType(label)}
              />
            ))}
          </SideFilterBox>

          {/* پرداخت و تحویل بار */}
          <SideFilterBox
            title="پرداخت و تحویل بار"
            icon={Truck}
            activeCount={
              (draft.chequeOnly ? 1 : 0) +
              (draft.commissionOnly ? 1 : 0) +
              (draft.analysisOnly ? 1 : 0) +
              (draft.shippingOnly ? 1 : 0) +
              (draft.shippingPayer ? 1 : 0)
            }
          >
            <SwitchRow
              label="پرداخت چکی"
              on={draft.chequeOnly}
              onToggle={() => patchDraft({ chequeOnly: !draft.chequeOnly })}
              count={chequeCount}
            />
            {draftIsAgri && (
              <SwitchRow
                label="فروش حق‌العمل‌کاری"
                on={draft.commissionOnly}
                onToggle={() => patchDraft({ commissionOnly: !draft.commissionOnly })}
                count={commissionCount}
              />
            )}
            <SwitchRow
              label="فقط بارهای دارای گواهی / آنالیز کیفیت"
              on={draft.analysisOnly}
              onToggle={() => patchDraft({ analysisOnly: !draft.analysisOnly })}
              count={tradeFacets?.analysis}
            />
            <SwitchRow
              label="ارسال بار به محل فروشنده"
              on={draft.shippingOnly}
              onToggle={() => patchDraft({ shippingOnly: !draft.shippingOnly, shippingPayer: undefined })}
              count={tradeFacets?.shipping}
            />
            {draft.shippingOnly && (
              <div className="flex flex-wrap items-center gap-1.5 px-2 pb-2" role="radiogroup" aria-label="هزینه ارسال با کیست؟">
                {(['خریدار', 'فروشنده'] as const).map((payer) => {
                  const on = draft.shippingPayer === payer;
                  const n = payer === 'خریدار' ? tradeFacets?.shippingBuyer : tradeFacets?.shippingSeller;
                  return (
                    <button
                      key={payer}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => pickDraftPayer(payer)}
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

          </>
          )}

          {/* (۲۳-۱۲ لیست ساده) دعوت فیلتر پیشرفته داخل فرم — همان لینک سایدبار */}
          {simple && (
            <Link
              href={pfCanonicalUrl({ ...f, q }, PF_BASE)}
              className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-primary/45 bg-primary/10 px-3 text-[12.5px] font-bold text-primary transition-colors hover:bg-primary/15"
              onClick={() => setFormOpen(false)}
            >
              <SlidersHorizontal size={14} className="shrink-0" aria-hidden />
              فیلتر پیشرفته: نوع فروشنده، شرایط پرداخت، حجم و ویژگی‌های کالا
            </Link>
          )}

          {/* قیمت */}
          <SideFilterBox
            title={`قیمت${uShort ? ` (هر ${uShort})` : ''}`}
            icon={Banknote}
            activeCount={draft.priceMin || draft.priceMax ? 1 : 0}
          >
            <p className="px-1 pb-1 text-[10px] text-muted-foreground">تومان</p>
            <RangeInputs
              min={draft.priceMin}
              max={draft.priceMax}
              onMin={(v) => patchDraft({ priceMin: v })}
              onMax={(v) => patchDraft({ priceMax: v })}
            />
            {bounds.price.min != null &&
              bounds.price.max != null &&
              bounds.price.min > 0 &&
              bounds.price.max / bounds.price.min < 1000 && (
                <p className="px-1 pt-1 text-[10px] text-muted-foreground">
                  بازهٔ واقعی این دسته: {priceFa(bounds.price.min)} تا {priceFa(bounds.price.max)} تومان
                </p>
              )}
          </SideFilterBox>

          {/* حجم خرید — فقط وقتی واحد مشخص است — (۲۳-۱۲ لیست ساده: فقط در
              فیلتر پیشرفته) */}
          {!simple && unit && (
            <SideFilterBox
              title={`حجم خرید (حداقل سفارش — ${unitShort(unit)})`}
              icon={Package}
              activeCount={draft.moqMin || draft.moqMax ? 1 : 0}
            >
              <RangeInputs
                min={draft.moqMin}
                max={draft.moqMax}
                onMin={(v) => patchDraft({ moqMin: v })}
                onMax={(v) => patchDraft({ moqMax: v })}
                unit={unit}
              />
              <MoqChips unit={unit} f={draft} onPick={(pr) => patchDraft({ moqMin: pr.min, moqMax: pr.max })} />
            </SideFilterBox>
          )}

          {/* ویژگی‌های تخصصی دستهٔ درفت — (۲۳-۱۲) اصلی‌ها باز، کم‌کاربردی‌ها
              زیر «فیلترهای بیشتر»؛ دسته‌بندی‌شده (۲۱-۱۲)؛ گزینه‌های وابسته فقط مرئی‌ها */}
          {draftMainAttrList.map((attr, i) => {
            const vis = visibleAttrOptions(attr, draft.attrs);
            const prevGroup = i > 0 ? draftMainAttrList[i - 1].group : undefined;
            const showGroupHeader = attr.group && attr.group !== prevGroup;
            return (
              <Fragment key={attr.key}>
              {showGroupHeader && (
                <div className="pt-3">
                  <p className="px-1 text-[12px] font-extrabold text-foreground/80">{attr.group}</p>
                  <div className="mx-1 mt-1.5 h-px bg-border" aria-hidden />
                </div>
              )}
              <SideFilterBox key={attr.key} title={attr.label} activeCount={(draft.attrs[attr.key] ?? []).length}>
                {attr.hint && <p className="px-1 pb-1 text-[10px] leading-5 text-muted-foreground">{attr.hint}</p>}
                {attr.type === 'number' && attr.unit && (
                  <p className="px-1 pb-1 text-[10px] leading-5 text-muted-foreground">واحد: {attr.unit}</p>
                )}
                {vis.map((opt) => (
                  <AttrCheckboxRow
                    key={opt.label}
                    label={opt.label}
                    count={attrCount(attr.key, opt.label)}
                    on={(draft.attrs[attr.key] ?? []).includes(opt.label)}
                    onClick={() => toggleDraftAttr(attr.key, opt.label)}
                  />
                ))}
                {(draft.attrs[attr.key] ?? []).length > 0 && (
                  <button
                    type="button"
                    onClick={() => clearDraftAttr(attr.key)}
                    className="mt-1 w-full rounded-lg border border-dashed px-2 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/5"
                  >
                    حذف انتخاب این ویژگی
                  </button>
                )}
              </SideFilterBox>
              </Fragment>
            );
          })}

          {/* (۲۳-۱۲) فیلترهای بیشترِ فرم — جمع‌شونده؛ انتخاب فعال = بازِ خودکار */}
          {draftExtraAttrList.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setDraftMoreOpen((o) => !o)}
                aria-expanded={draftMoreOpen}
                className="flex w-full items-center gap-2 rounded-xl border border-dashed bg-card px-3 py-2.5 text-[12.5px] font-bold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                <SlidersHorizontal size={14} className="shrink-0" aria-hidden />
                فیلترهای بیشتر ({toFa(draftExtraAttrList.length)})
                {draftExtraAttrList.filter((a) => (draft.attrs[a.key] ?? []).length > 0).length > 0 && (
                  <span className="grid size-4.5 shrink-0 place-items-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground">
                    {toFa(draftExtraAttrList.filter((a) => (draft.attrs[a.key] ?? []).length > 0).length)}
                  </span>
                )}
                <ChevronDown
                  size={14}
                  className={cn('ms-auto shrink-0 transition-transform', draftMoreOpen && 'rotate-180')}
                  aria-hidden
                />
              </button>
              {draftMoreOpen &&
                draftExtraAttrList.map((attr, i) => {
                  const vis = visibleAttrOptions(attr, draft.attrs);
                  const prevGroup = i > 0 ? draftExtraAttrList[i - 1].group : undefined;
                  const showGroupHeader = attr.group && attr.group !== prevGroup;
                  return (
                    <Fragment key={attr.key}>
                    {showGroupHeader && (
                      <div className="pt-3">
                        <p className="px-1 text-[12px] font-extrabold text-foreground/80">{attr.group}</p>
                        <div className="mx-1 mt-1.5 h-px bg-border" aria-hidden />
                      </div>
                    )}
                    <SideFilterBox key={attr.key} title={attr.label} activeCount={(draft.attrs[attr.key] ?? []).length}>
                      {attr.hint && <p className="px-1 pb-1 text-[10px] leading-5 text-muted-foreground">{attr.hint}</p>}
                      {attr.type === 'number' && attr.unit && (
                        <p className="px-1 pb-1 text-[10px] leading-5 text-muted-foreground">واحد: {attr.unit}</p>
                      )}
                      {vis.map((opt) => (
                        <AttrCheckboxRow
                          key={opt.label}
                          label={opt.label}
                          count={attrCount(attr.key, opt.label)}
                          on={(draft.attrs[attr.key] ?? []).includes(opt.label)}
                          onClick={() => toggleDraftAttr(attr.key, opt.label)}
                        />
                      ))}
                      {(draft.attrs[attr.key] ?? []).length > 0 && (
                        <button
                          type="button"
                          onClick={() => clearDraftAttr(attr.key)}
                          className="mt-1 w-full rounded-lg border border-dashed px-2 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/5"
                        >
                          حذف انتخاب این ویژگی
                        </button>
                      )}
                    </SideFilterBox>
                    </Fragment>
                  );
                })}
            </>
          )}

          {/* مرتب‌سازی — همان گزینه‌ها؛ پیش‌فرض «جدیدترین» (الگوی دیوار) */}
          <SideFilterBox title="مرتب‌سازی" icon={ArrowUpDown} activeCount={draft.sort !== PF_DEFAULT_SORT ? 1 : 0}>
            {SORTS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => patchDraft({ sort: s.key })}
                className={cn(
                  'flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-start text-[12px] transition-colors hover:bg-secondary/60',
                  draft.sort === s.key && 'bg-primary/10 font-bold text-primary',
                )}
              >
                <span>{s.label}</span>
                {draft.sort === s.key && <BadgeCheck size={14} className="shrink-0 text-primary" />}
              </button>
            ))}
          </SideFilterBox>
        </div>

        {/* اعمال — عین دیوار: «نمایش N آگهی» با شمارش زندهٔ درفت */}
        <div className="shrink-0 border-t p-3">
          <button
            type="button"
            onClick={applyForm}
            className="h-12 w-full rounded-xl bg-primary text-[14px] font-extrabold text-primary-foreground transition-colors hover:bg-primary-deep"
          >
            {draftTotal != null && draftTotal > 0 ? `نمایش ${toFa(draftTotal)} آگهی` : 'مشاهدهٔ آگهی‌ها'}
          </button>
        </div>
      </SheetContent>
    </Sheet>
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
      {/* (۲۱-۱۲ خواستهٔ مالک) «حذف همه» اولِ ردیف — نه وسطِ بین چیپ‌ها و
          مرتب‌سازی؛ مرتب‌سازی همچنان انتهای لیست افقی می‌ماند (۱۵-۱۲ دور ۸) */}
      {chips.length > 0 && (
        <button
          type="button"
          onClick={resetFilters}
          className="shrink-0 rounded-full border border-border/70 bg-card px-2.5 py-1 text-[11px] font-bold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          حذف همه
        </button>
      )}

      {/* چیپ‌ها — (دور ۷) بدون شمارش‌ها: نه «N آگهی» و نه شمار گزینه‌ها
          (خواستهٔ مالک: «لازم نیست تعداد آگهی‌ها را نشان بدهی») */}
      {chips.map((c, i) => (
        <ActiveChip key={`${i}:${c.label}`} label={c.label} onClear={c.onClear} />
      ))}

      {/* مرتب‌سازی — داخل همان ردیف اسکرولی، انتهای لیست افقی؛ پیش‌فرض
          «مرتبط‌ترین» = فرمول تطابق؛ نردبان اول، بعد ویژه‌ها (۲۱-۱۲) */}
      <DualChip
        label="مرتب‌سازی"
        value={sortValue}
        active={f.sort !== PF_DEFAULT_SORT}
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

      {/* ═══ زیر-هدر چسبان (دور ۲) — جای نوار «دسته بندی | فروشنده شوید»؛
          موبایل (الگوی دیوار): نوار واحد — «فیلترها» + «سورت» + چیپ‌های فعال؛
          دسکتاپ: نوار نتیجه — فیلترهای منتخب + مرتب‌سازی؛ بقیه در سایدبار ═══ */}
      <div
        ref={subRef}
        style={headerH != null ? { top: headerH } : undefined}
        className="sticky top-[60px] z-30 -mx-3 border-b bg-background/95 px-3 py-2 backdrop-blur sm:-mx-4 sm:px-4 lg:-mx-5 lg:px-5"
      >
        <div className="lg:hidden">{mobileBar}</div>
        <div className="hidden lg:block">{resultsBar}</div>
      </div>

      {/* شیت‌های موبایل — فرم مجتمع فیلتر + سورت (پورتال‌اند؛ جای رندر مهم نیست) */}
      {mobileFilterForm}
      {mobileSortSheet}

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
          {/* (۱۶-۱۲) بنر شفافیت پشتیبان — لیست خالی ماند اما «بقیهٔ آگهی‌ها»
              می‌آیند؛ کاربر می‌داند چرا نتیجهٔ دقیق نیست و با یک دکمه فیلترها
              را پاک می‌کند (حس بدِ لیست خالی حذف شد — خواستهٔ مالک) */}
          {fbActive && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-3 py-2.5">
              <Info size={15} className="shrink-0 text-primary" aria-hidden />
              <p className="min-w-0 flex-1 text-[11.5px] leading-5 text-foreground/80">
                {fbLevel2
                  ? 'در این دسته فعلاً آگهی‌ای موجود نیست — آگهی‌های سایر دسته‌های آیمچ را می‌بینی.'
                  : 'با فیلترهای انتخابی‌ات آگهی‌ای پیدا نشد — بقیهٔ آگهی‌های این بخش را می‌بینی.'}
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="shrink-0 rounded-full bg-primary px-3 py-1 text-[11px] font-bold text-primary-foreground transition-colors hover:bg-primary-deep"
              >
                حذف فیلترها
              </button>
            </div>
          )}

          {/* کارت‌ها — اسکرول بی‌نهایت؛ لود اولیه/تعویض دسته/پشتیبان = اسکلتون */}
          {(isLoading && !data) || switchingNode || fbLoading ? (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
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
          ) : listItems.length === 0 ? (
            <div className="rounded-xl border bg-card px-6 py-12 text-center">
              <ImageOff size={36} className="mx-auto text-muted-foreground/40" />
              <p className="mt-3 text-[13px] font-bold">با این فیلترها آگهی‌ای پیدا نشد</p>
              <p className="mx-auto mt-1 max-w-sm text-[11px] leading-6 text-muted-foreground">
                بازهٔ قیمت یا حجم را کمی بازتر کن، یا یکی از گزینه‌ها را حذف کن —
                بازار آیمچ سریع‌تر از فکرت جواب می‌دهد.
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
                'grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4 transition-opacity',
                listFetching && !listFetchingNext && 'opacity-60',
              )}
            >
              {listItems.map((row) => (
                <CatalogCard key={row.id} row={row} />
              ))}
            </div>
          )}

          {/* ─── اسکرول بی‌نهایت: لینک «مشاهده بیشتر» سئو (عین product-list) ─── */}
          {!isLoading && !switchingNode && listItems.length > 0 && listHasNext && (
            <div className="flex justify-center pt-2">
              <Button asChild variant="outline" className="gap-1.5 rounded-md px-6 font-bold">
                <a
                  href={buildUrl(listPages + 1)}
                  onClick={(e) => {
                    e.preventDefault();
                    if (!listFetchingNext) void listFetchNext();
                  }}
                >
                  {listFetchingNext ? (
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
          {!isLoading && !switchingNode && listItems.length > 0 && !listHasNext && listPages > 1 && (
            <p className="pt-1 text-center text-xs text-muted-foreground">
              همهٔ {toFa(total)} آگهی این لیست نمایش داده شد
            </p>
          )}

          {/* دعوت فروشنده — انتهای لیست (موبایل؛ دسکتاپ کارت خودش را در
              سایدبار دارد — دور ۴) */}
          {!isLoading && !switchingNode && listItems.length > 0 && (
            <SellerCtaCard className="mx-auto max-w-md lg:hidden" />
          )}

          {/* نگهبان اسکرول — ۱۲۰۰px قبل از رسیدن به انتها صفحهٔ بعد را می‌خواهد */}
          <div ref={sentinelRef} aria-hidden className="h-px" />
        </main>
      </div>
    </div>
  );
}
