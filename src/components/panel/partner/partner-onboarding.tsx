
'use client';

/**
 * ویزارد ثبت‌نام همکاری در فروش
 *
 * گام ۰ — معرفی مدل فعالیت و روش‌های کسب درآمد
 * گام ۱ — فرم اطلاعات همکار فروش
 * گام ۲ — ثبت موفق و شروع ساخت شبکه
 */

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
    BadgeCheck,
    Check,
    Handshake,
    Loader2,
    MapPin,
    Rocket,
    Store,
    Target,
    Users,
    Package,
    Tags,
    Truck,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { PanelCard } from '@/components/panel/panel-parts';

import {
    useCategoryTree,
    useCities,
    usePanelProfile,
    useProvinces,
} from '@/lib/mock/hooks';

import { useAuth } from '@/lib/mock/auth';
import { useCreatePartnerProfile } from '@/lib/sales-partner-hooks';
import { PARTNER_CAPABILITY_PRESETS } from '@/lib/sales-partner';
import { TaxonomyIcon } from '@/lib/category-icons';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

import type { Category } from '@/lib/types';

const RULES = [
    {
        icon: Package,
        title: 'بدون نیاز به داشتن کالا',
        body: 'می‌توانید محصولات عمده‌فروشان و تأمین‌کنندگان را در کاتالوگ خود عرضه کنید؛ لازم نیست تولیدکننده باشید یا از ابتدا کالا بخرید.',
    },
    {
        icon: Tags,
        title: 'درآمد با روش توافقی',
        body: 'می‌توانید بابت فروش پورسانت بگیرید یا با قیمت همکاری از تأمین‌کننده خرید کنید و با حاشیه سود خودتان بفروشید. شرایط را مستقیماً با فروشنده توافق می‌کنید.',
    },
    {
        icon: Truck,
        title: 'قیمت و شرایط مشخص',
        body: 'قیمت، تخفیف‌های پلکانی، حداقل سفارش و شرایط حمل در کاتالوگ شما مشخص می‌شود. به‌روز نگه‌داشتن این اطلاعات از وظایف شماست.',
    },
    {
        icon: Users,
        title: 'شبکه خریداران شما',
        body: 'با دعوت مشتریان و دنبال‌کردن کاتالوگ شما توسط آن‌ها، شبکه خریداران خود را بسازید و محصولات بیشتری را به آن‌ها معرفی کنید.',
    },
];

const WORK_STEPS = [
    {
        title: 'انتخاب بازار هدف',
        body: 'یک شهر و یک صنف را انتخاب کنید و روی خریداران همان بازار تمرکز کنید.',
    },
    {
        title: 'پیدا کردن تأمین‌کننده',
        body: 'با عمده‌فروشان و تأمین‌کنندگان مناسب مذاکره کنید و درباره قیمت همکاری، نحوه فروش و شرایط عرضه به توافق برسید.',
    },
    {
        title: 'ساخت کاتالوگ و عرضه کالا',
        body: 'محصولات را با قیمت، تخفیف حجمی، موجودی و شرایط خرید و ارسال در کاتالوگ خود قرار دهید.',
    },
    {
        title: 'جذب خریدار و فروش',
        body: 'کاتالوگ را به مشتریان معرفی کنید، سفارش بگیرید و اطلاعات کالا و شرایط فروش را به‌روز نگه دارید.',
    },
];

export function PartnerCreated({
                                   onGoNetwork,
                               }: {
    onGoNetwork: () => void;
}) {
    return (
        <div className="mx-auto max-w-xl">
            <PanelCard className="grid place-items-center p-8 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
          <BadgeCheck size={30} />
        </span>

                <h2 className="mt-4 text-base font-extrabold sm:text-lg">
                    ثبت‌نام همکاری انجام شد
                </h2>

                <p className="mt-2 max-w-md text-xs leading-6 text-muted-foreground">
                    پروفایل همکاری شما ساخته شد. حالا می‌توانید مشتریان خود را دعوت
                    کنید تا کاتالوگ‌تان را دنبال کنند و شبکه خریداران خود را بسازید.
                    با رسیدن شبکه به {toFa(10)} نفر، پروفایل شما در فهرست همکاران
                    فروش فعال و قابل مشاهده خواهد شد.
                </p>

                <Button className="mt-5 rounded-md" onClick={onGoNetwork}>
                    <Users size={15} />
                    شروع ساخت شبکه مشتریان
                </Button>
            </PanelCard>
        </div>
    );
}

export function PartnerOnboarding({
                                      onCreated,
                                  }: {
    onCreated?: () => void;
}) {
    const router = useRouter();
    const { user } = useAuth();

    const { data: profile } = usePanelProfile();
    const { data: provinces } = useProvinces();
    const { data: tree } = useCategoryTree();

    const createQ = useCreatePartnerProfile(user?.phone);

    const [step, setStep] = useState<0 | 1 | 2>(0);

    const [provinceId, setProvinceId] = useState<number | ''>('');
    const [cityId, setCityId] = useState<number | ''>('');
    const [categoryId, setCategoryId] = useState<number | ''>('');

    const [businessName, setBusinessName] = useState('');
    const [about, setAbout] = useState('');
    const [experienceYears, setExperienceYears] = useState<string>('1');
    const [capabilities, setCapabilities] = useState<string[]>([]);
    const [error, setError] = useState('');

    const { data: cities } = useCities(provinceId || undefined);

    const cats = (tree ?? []).slice();

    const province = useMemo(
        () => (provinces ?? []).find((p) => p.id === provinceId),
        [provinces, provinceId],
    );

    const city = useMemo(
        () => (cities ?? []).find((c) => c.id === cityId),
        [cities, cityId],
    );

    const category: Category | undefined = useMemo(
        () => cats.find((c) => c.id === categoryId),
        [cats, categoryId],
    );

    const toggleCapability = (c: string) =>
        setCapabilities((prev) =>
            prev.includes(c)
                ? prev.filter((x) => x !== c)
                : [...prev, c],
        );

    const submit = () => {
        if (!provinceId || !cityId) {
            return setError('استان و شهر فعالیت خود را انتخاب کنید.');
        }

        if (!categoryId) {
            return setError('صنف تخصصی خود را انتخاب کنید.');
        }

        if (!businessName.trim()) {
            return setError(
                'نام کسب‌وکار خود را وارد کنید (نام مغازه، برند شخصی یا نام و نام خانوادگی).',
            );
        }

        if (about.trim().length < 20) {
            return setError(
                'درباره شبکه و سابقه خود کمی توضیح بدهید (حداقل ۲۰ حرف).',
            );
        }

        setError('');

        createQ.mutate(
            {
                user: {
                    userName: user?.userName ?? '',
                    name: profile
                        ? `${profile.userInfo.firstName} ${profile.userInfo.lastName}`.trim()
                        : 'کاربر آیمچ',
                    avatarUrl: profile?.userInfo.avatarUrl ?? null,
                    phone: user?.phone ?? '',
                },

                provinceId: Number(provinceId),
                provinceName: province?.name ?? '',

                cityId: Number(cityId),
                cityName: city?.name ?? '',

                category: category
                    ? {
                        id: category.id,
                        categoryName: category.categoryName,
                        key: category.key ?? '',
                        icon: category.icon,
                    }
                    : {
                        id: 0,
                        categoryName: '',
                        key: '',
                        icon: '',
                    },

                businessName,
                about,

                experienceYears: Math.max(
                    0,
                    Math.min(50, Number(experienceYears) || 0),
                ),

                capabilities,
            },
            {
                onSuccess: () => {
                    onCreated?.();
                    setStep(2);
                },
            },
        );
    };

    // ─── گام ۲ — ثبت موفق ───
    if (step === 2) {
        return (
            <div className="mx-auto max-w-xl">
                <PanelCard className="grid place-items-center p-8 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
            <BadgeCheck size={30} />
          </span>

                    <h2 className="mt-4 text-base font-extrabold sm:text-lg">
                        ثبت‌نام همکاری انجام شد
                    </h2>

                    <p className="mt-2 max-w-md text-xs leading-6 text-muted-foreground">
                        پروفایل همکاری شما ساخته شد. حالا می‌توانید مشتریان خود را
                        دعوت کنید تا کاتالوگ‌تان را دنبال کنند و شبکه خریداران خود را
                        بسازید. با رسیدن شبکه به {toFa(10)} نفر، پروفایل شما در فهرست
                        همکاران فروش فعال و قابل مشاهده خواهد شد.
                    </p>

                    <Button
                        className="mt-5 rounded-md"
                        onClick={() => router.push('/panel/partner/network')}
                    >
                        <Users size={15} />
                        شروع ساخت شبکه مشتریان
                    </Button>
                </PanelCard>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-2xl space-y-4">
            {/* ─── گام ۰ — معرفی ─── */}
            {step === 0 && (
                <>
                    <PanelCard>
                        <div className="flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                <Handshake size={22} />
              </span>

                            <div>
                                <h1 className="text-base font-extrabold sm:text-lg">
                                    همکار فروش آیمچ شوید
                                </h1>

                                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                                    محصولات تأمین‌کنندگان را عرضه کنید، از شبکه خریداران
                                    خود فروش داشته باشید و درآمد کسب کنید.
                                </p>
                            </div>
                        </div>

                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            {RULES.map(({ icon: Icon, title, body }) => (
                                <div
                                    key={title}
                                    className="rounded-md border bg-secondary/30 p-3.5"
                                >
                                    <p className="flex items-center gap-1.5 text-xs font-bold">
                                        <Icon size={15} className="text-primary" />
                                        {title}
                                    </p>

                                    <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
                                        {body}
                                    </p>
                                </div>
                            ))}
                        </div>

                        <div className="mt-4 rounded-md border border-primary/20 bg-primary/[0.04] px-3.5 py-3 text-xs leading-6">
                            <span className="font-extrabold">نکته:</span>{' '}
                            لازم نیست خودتان صاحب کالا باشید. می‌توانید با تأمین‌کنندگان
                            توافق کنید و محصولات آن‌ها را در کاتالوگ خود عرضه کنید.
                            نحوه درآمد و قیمت همکاری نیز با توافق مستقیم شما و تأمین‌کننده
                            تعیین می‌شود؛ ایمچ در این توافق دخالتی ندارد.
                        </div>
                    </PanelCard>

                    {/* مسیر فعالیت */}
                    <PanelCard>
                        <p className="mb-4 text-sm font-bold">
                            چطور فعالیت را شروع کنید؟
                        </p>

                        <ol className="space-y-4">
                            {WORK_STEPS.map((item, i) => (
                                <li key={item.title} className="flex gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-extrabold text-primary">
                    {toFa(i + 1)}
                  </span>

                                    <div className="min-w-0">
                                        <p className="text-xs font-extrabold">
                                            {item.title}
                                        </p>

                                        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                                            {item.body}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                    </PanelCard>

                    <PanelCard>
                        <p className="text-sm font-bold">
                            چه کسانی می‌توانند همکار فروش شوند؟
                        </p>

                        <p className="mt-2 text-xs leading-6 text-muted-foreground">
                            ویزیتورها، بازاریاب‌ها، فعالان بازار، صاحبان کسب‌وکارهای
                            صنفی و افرادی که به گروهی از خریداران دسترسی دارند.
                            حتی اگر تاکنون در این حوزه فعالیت نکرده‌اید، می‌توانید
                            با انتخاب یک بازار مشخص و پیدا کردن تأمین‌کنندگان مناسب
                            شروع کنید.
                        </p>
                    </PanelCard>

                    <Button
                        className="w-full rounded-md"
                        size="lg"
                        onClick={() => setStep(1)}
                    >
                        <Rocket size={16} />
                        شروع ثبت‌نام همکاری
                    </Button>
                </>
            )}

            {/* ─── گام ۱ — فرم ─── */}
            {step === 1 && (
                <PanelCard>
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <h1 className="text-base font-extrabold sm:text-lg">
                            اطلاعات همکاری
                        </h1>

                        <Button
                            variant="ghost"
                            size="sm"
                            className="rounded-md text-xs"
                            onClick={() => setStep(0)}
                        >
                            بازگشت
                        </Button>
                    </div>

                    <div className="space-y-4">
                        {/* استان + شهر */}
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="sp-province">استان فعالیت</Label>

                                <select
                                    id="sp-province"
                                    value={provinceId}
                                    onChange={(e) => {
                                        setProvinceId(
                                            e.target.value ? Number(e.target.value) : '',
                                        );
                                        setCityId('');
                                    }}
                                    className="h-11 w-full rounded-md border border-border bg-card px-3 text-sm"
                                >
                                    <option value="">انتخاب استان…</option>

                                    {(provinces ?? []).map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="sp-city">شهر فعالیت</Label>

                                <select
                                    id="sp-city"
                                    value={cityId}
                                    onChange={(e) =>
                                        setCityId(
                                            e.target.value ? Number(e.target.value) : '',
                                        )
                                    }
                                    disabled={!provinceId}
                                    className="h-11 w-full rounded-md border border-border bg-card px-3 text-sm disabled:opacity-50"
                                >
                                    <option value="">
                                        {provinceId
                                            ? 'انتخاب شهر…'
                                            : 'ابتدا استان را انتخاب کنید'}
                                    </option>

                                    {(cities ?? []).map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <p className="flex items-center gap-1.5 text-[11px] leading-5 text-muted-foreground">
                            <MapPin size={12} className="text-primary/70" />
                            برای شروع، یک شهر را انتخاب کنید. پس از توسعه فعالیت،
                            امکان گسترش محدوده کاری وجود دارد.
                        </p>

                        {/* صنف */}
                        <div className="space-y-1.5">
                            <Label>صنف تخصصی</Label>

                            {!tree ? (
                                <Skeleton className="h-20 rounded-md" />
                            ) : (
                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                    {cats.map((c) => {
                                        const active = categoryId === c.id;

                                        return (
                                            <button
                                                key={c.id}
                                                type="button"
                                                onClick={() => setCategoryId(c.id)}
                                                aria-pressed={active}
                                                className={cn(
                                                    'flex min-h-11 items-center gap-2 rounded-md border px-2.5 py-2 text-[11px] font-bold transition-colors',
                                                    active
                                                        ? 'border-primary/50 bg-primary/5 text-primary'
                                                        : 'border-border bg-card text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                <TaxonomyIcon
                                                    icon={c.icon}
                                                    size={16}
                                                    className="shrink-0"
                                                />

                                                <span className="min-w-0 flex-1 text-start leading-4">
                          {c.categoryName}
                        </span>

                                                {active && (
                                                    <Check size={13} className="shrink-0" />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* نام کسب‌وکار */}
                        <div className="space-y-1.5">
                            <Label htmlFor="sp-business">
                                نام کسب‌وکار شما
                            </Label>

                            <Input
                                id="sp-business"
                                value={businessName}
                                onChange={(e) => setBusinessName(e.target.value)}
                                placeholder="مثلاً: پخش ریاضی تهران یا نام و نام خانوادگی"
                                className="h-11 rounded-md"
                                maxLength={60}
                            />

                            <p className="text-[11px] leading-5 text-muted-foreground">
                                این نام روی پروفایل عمومی شما نمایش داده می‌شود.
                            </p>
                        </div>

                        {/* درباره */}
                        <div className="space-y-1.5">
                            <Label htmlFor="sp-about">
                                درباره فعالیت و شبکه مشتریان
                            </Label>

                            <Textarea
                                id="sp-about"
                                value={about}
                                onChange={(e) => setAbout(e.target.value)}
                                placeholder="مثلاً: سه سال است در زمینه پخش و فروش محصولات غذایی فعالیت می‌کنم و با فروشگاه‌های مواد غذایی در شهر همدان ارتباط دارم..."
                                className="min-h-24 rounded-md text-sm leading-6"
                                maxLength={600}
                            />

                            <p className="text-[11px] leading-5 text-muted-foreground">
                                درباره صنف، مشتریان، محدوده فعالیت و تجربه خود توضیح دهید.
                            </p>
                        </div>

                        {/* سابقه */}
                        <div className="space-y-1.5">
                            <Label htmlFor="sp-exp">
                                سابقه فروش (سال)
                            </Label>

                            <Input
                                id="sp-exp"
                                dir="ltr"
                                inputMode="numeric"
                                value={experienceYears}
                                onChange={(e) =>
                                    setExperienceYears(
                                        e.target.value.replace(/[^\d]/g, '').slice(0, 2),
                                    )
                                }
                                className="h-11 rounded-md text-center font-num"
                            />
                        </div>

                        {/* روش‌های فروش */}
                        <div className="space-y-1.5">
                            <Label>روش‌های فعالیت و فروش شما</Label>

                            <div className="flex flex-wrap gap-1.5">
                                {PARTNER_CAPABILITY_PRESETS.map((c) => {
                                    const active = capabilities.includes(c);

                                    return (
                                        <button
                                            key={c}
                                            type="button"
                                            onClick={() => toggleCapability(c)}
                                            aria-pressed={active}
                                            className={cn(
                                                'flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors',
                                                active
                                                    ? 'border-primary/50 bg-primary/5 text-primary'
                                                    : 'border-border bg-card text-muted-foreground hover:text-foreground',
                                            )}
                                        >
                                            {active && <Check size={12} />}
                                            {c}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {error && (
                            <p className="text-xs text-destructive">{error}</p>
                        )}

                        {createQ.isError && (
                            <p className="text-xs text-destructive">
                                ثبت اطلاعات با خطا مواجه شد. لطفاً دوباره تلاش کنید.
                            </p>
                        )}

                        <Button
                            className="w-full rounded-md"
                            size="lg"
                            disabled={createQ.isPending}
                            onClick={submit}
                        >
                            {createQ.isPending ? (
                                <Loader2 size={16} className="animate-spin" />
                            ) : (
                                <Check size={16} />
                            )}

                            {createQ.isPending
                                ? 'در حال ثبت…'
                                : 'ثبت‌نام همکاری'}
                        </Button>
                    </div>
                </PanelCard>
            )}
        </div>
    );
}
