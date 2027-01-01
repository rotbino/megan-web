'use client';

/**
 * تک‌کادر انتخاب شهر (خواستهٔ مالک ۰۲-۰۱) — جایگزین جفتِ
 * «انتخاب استان → انتخاب شهر» که کاربر را در مرحلهٔ آخر ثبت‌نام می‌انداخت.
 *
 *  · یک کادر جستجو: تایپ نام شهر → فهرست هم‌نام‌ها (با نام استان) زیرش.
 *  · انتخاب شهر → استان خودکار (خواستهٔ مالک: «با انتخاب شهر استان هم
 *    اتوماتیک ست بشه») — کاربر هرگز با منوی استان سروکار ندارد.
 *  · خالی → چیپ «شهرهای پرانتخاب» برای اکثریت که یک‌لم انتخاب می‌کنند.
 *  · نرمال‌سازی فارسی مثل رزولور: «بندر عباس» = «بندرعباس»، ی/ک عربی، ارقام.
 *
 * داده: getAllCities (همهٔ شهرها + province_id) — کش بی‌نهایت، یک فراخوانی
 * در کل نشست؛ نام استان از seed استان‌های صفحه (useProvinces).
 */

import { useMemo, useState } from 'react';
import {
    Building2,
    Check,
    MapPin,
    Search,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';

import { useAllCities, useProvinces } from '@/lib/mock/hooks';
import { cn } from '@/lib/utils';

/** انتخاب کاربر — استان به‌همراه شهر، آمادهٔ ارسال به updateProfile/createPartner */
export interface CityPick {
    cityId: number;
    provinceId: number;
    cityName: string;
    provinceName: string;
}

interface CityOption {
    id: number;
    name: string;
    provinceId: number;
    provinceName: string;
    /** کلید نرمال‌شدهٔ نام شهر — مقایسهٔ جستجو روی این */
    key: string;
    /** رتبهٔ شهر بزرگ — کوچک‌تر = مهم‌تر؛ غیر بزرگ = Infinity */
    majorRank: number;
}

/** نرمال‌سازی مقایسه — عین cityKey رزولور/city-markets (نیم‌فاصله/فاصله بی‌اثر) */
function cityKey(name: string): string {
    return name
        .replace(/ي/g, 'ی')
        .replace(/ك/g, 'ک')
        .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
        .replace(/\u200c/g, '')
        .replace(/\s+/g, '')
        .trim();
}

/** چیپ‌های شروع — نام، نه id؛ با دادهٔ زندهٔ بک‌اند مپ می‌شود تا هرگز شهر مرده نیاید */
const QUICK_PICKS = [
    'تهران',
    'مشهد',
    'اصفهان',
    'کرج',
    'شیراز',
    'تبریز',
    'قم',
    'اهواز',
    'کرمانشاه',
    'رشت',
    'همدان',
    'یزد',
    'کرمان',
    'ساری',
    'ارومیه',
    'زاهدان',
];

export function CityPicker({
    value,
    onChange,
    id = 'city-picker',
    label = 'شهر شما',
    autoFocus = false,
}: {
    /** انتخاب فعلی — null یعنی هنوز انتخاب نشده */
    value: CityPick | null;
    /** انتخاب/پاک‌کردن — «تغییر» onChange(null) می‌فرستد تا جستجو بازگردد */
    onChange: (pick: CityPick | null) => void;
    id?: string;
    label?: string;
    autoFocus?: boolean;
}) {
    const [query, setQuery] = useState('');

    const { data: cities, isLoading, isError, refetch } = useAllCities();
    const { data: provinces } = useProvinces();

    const provinceNames = useMemo(() => {
        const m = new Map<number, string>();
        for (const p of provinces ?? []) m.set(p.id, p.name);
        return m;
    }, [provinces]);

    const options: CityOption[] = useMemo(() => {
        const rank = new Map(QUICK_PICKS.map((n, i) => [cityKey(n), i]));
        const seen = new Set<string>(); // «قم» در دیتاست پاسکال دوبار است — یک بار کافی
        const list: CityOption[] = [];
        for (const c of cities ?? []) {
            const k = cityKey(c.name);
            const dedupe = `${k}:${c.provinceId}`;
            if (seen.has(dedupe)) continue;
            seen.add(dedupe);
            list.push({
                id: c.id,
                name: c.name,
                provinceId: c.provinceId,
                provinceName: provinceNames.get(c.provinceId) ?? '',
                key: k,
                majorRank: rank.get(k) ?? Infinity,
            });
        }
        return list;
    }, [cities, provinceNames]);

    /** چیپ‌های شروع — فقط شهرهایی که در دادهٔ زنده واقعاً هستند */
    const quickPicks = useMemo(() => {
        const byKey = new Map(options.map((o) => [o.key, o]));
        return QUICK_PICKS.map((n) => byKey.get(cityKey(n))).filter(
            (o): o is CityOption => Boolean(o),
        );
    }, [options]);

    /** نتایج جستجو — شروع‌با > شامل؛ سپس شهر بزرگ‌تر، سپس الفبا؛ سقف ۴۰ ردیف */
    const results = useMemo(() => {
        const q = cityKey(query);
        if (!q) return [];
        const hit = (o: CityOption) => o.key.includes(q);
        const starts = (o: CityOption) => o.key.startsWith(q);
        return options
            .filter(hit)
            .sort(
                (a, b) =>
                    Number(starts(b)) - Number(starts(a)) ||
                    a.majorRank - b.majorRank ||
                    a.name.localeCompare(b.name, 'fa'),
            )
            .slice(0, 40);
    }, [options, query]);

    const select = (o: CityOption) => {
        onChange({
            cityId: o.id,
            provinceId: o.provinceId,
            cityName: o.name,
            provinceName: o.provinceName,
        });
        setQuery('');
    };

    /* ─── انتخاب‌شده — جعبهٔ تأیید با «تغییر» ─── */
    if (value) {
        return (
            <div className="space-y-1.5">
                <Label htmlFor={id}>{label}</Label>

                <div className="flex items-center gap-2.5 rounded-md border border-primary/40 bg-primary/[0.04] px-3 py-2.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                        <MapPin size={17} />
                    </span>

                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold">{value.cityName}</p>
                        <p className="flex items-center gap-1 truncate text-[11px] text-muted-foreground">
                            <Building2 size={11} className="shrink-0" />
                            استان {value.provinceName || '—'} (خودکار انتخاب شد)
                        </p>
                    </div>

                    <Check size={16} className="shrink-0 text-primary" />

                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 shrink-0 rounded-md px-2.5 text-[11px]"
                        onClick={() => onChange(null)}
                    >
                        تغییر
                    </Button>
                </div>
            </div>
        );
    }

    /* ─── جستجو ─── */
    const q = query.trim();

    return (
        <div className="space-y-1.5">
            <Label htmlFor={id}>{label}</Label>

            <div className="relative">
                <Search
                    size={16}
                    className="pointer-events-none absolute start-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                />
                <Input
                    id={id}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="نام شهر خود را تایپ کنید…"
                    className="rounded-md ps-10"
                    // فرم پدر (register) با اینپوت submit می‌شود — اینتر = انتخاب
                    // نتیجهٔ اول، نه ارسال فرم بدون شهر
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            if (results[0]) select(results[0]);
                        }
                    }}
                    autoComplete="off"
                    autoFocus={autoFocus}
                />
            </div>

            {/* بارگذاری لیست شهرها */}
            {isLoading && (
                <div className="space-y-2 rounded-md border p-2">
                    <Skeleton className="h-9 rounded-md" />
                    <Skeleton className="h-9 rounded-md" />
                    <Skeleton className="h-9 rounded-md" />
                </div>
            )}

            {/* خطای شبکه — دکمهٔ تلاش دوباره، نه بن‌بست */}
            {isError && (
                <div className="flex items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5">
                    <p className="text-[11px] text-destructive">
                        لیست شهرها بارگذاری نشد.
                    </p>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 rounded-md text-[11px]"
                        onClick={() => void refetch()}
                    >
                        تلاش دوباره
                    </Button>
                </div>
            )}

            {/* خالی → شهرهای پرانتخاب (اکثریت یک‌لم تمام می‌کنند) */}
            {!isLoading && !isError && !q && (
                <div className="rounded-md border bg-secondary/30 p-2.5">
                    <p className="mb-2 text-[11px] font-bold text-muted-foreground">
                        شهرهای پرانتخاب
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                        {quickPicks.map((o) => (
                            <button
                                key={o.id}
                                type="button"
                                onClick={() => select(o)}
                                className="rounded-full border bg-card px-3 py-1.5 text-[11px] font-bold text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
                            >
                                {o.name}
                            </button>
                        ))}
                    </div>
                    <p className="mt-2.5 text-[10px] leading-4 text-muted-foreground">
                        شهر شما در فهرست نیست؟ نامش را در کادر بالا جستجو کنید.
                    </p>
                </div>
            )}

            {/* نتایج جستجو */}
            {!isLoading && !isError && q && (
                <div
                    role="listbox"
                    aria-label="نتایج جستجوی شهر"
                    className="max-h-64 overflow-y-auto rounded-md border"
                >
                    {results.length === 0 ? (
                        <p className="px-3 py-6 text-center text-xs leading-5 text-muted-foreground">
                            شهری با این نام پیدا نشد — املا را بررسی کنید.
                        </p>
                    ) : (
                        results.map((o) => (
                            <button
                                key={o.id}
                                type="button"
                                role="option"
                                aria-selected={false}
                                onClick={() => select(o)}
                                className={cn(
                                    'flex w-full items-center justify-between gap-2 border-b border-border/60 px-3 py-2.5 text-start transition-colors last:border-b-0 hover:bg-accent',
                                )}
                            >
                                <span className="truncate text-sm font-bold">{o.name}</span>
                                <span className="shrink-0 text-[11px] text-muted-foreground">
                                    {o.provinceName}
                                </span>
                            </button>
                        ))
                    )}
                </div>
            )}
        </div>
    );
}
