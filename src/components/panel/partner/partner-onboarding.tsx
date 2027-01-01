'use client';

/**
 * ویزارد ثبت‌نام همکاری در فروش (خواستهٔ مالک ۲۷-۱۲):
 *  گام ۰ — معرفی: همکار فروش کیست، درآمد چطور است (پورسانت با توافق
 *           مستقیم فروشنده — آیمچ دخالت نمی‌کند)، قاعدهٔ شروع متمرکز
 *           (یک شهر + یک صنف؛ با موفقیت، ادمین شهرها/اصناف بیشتر اعطا می‌کند).
 *  گام ۱ — فرم: شهر + صنف + نام کسب‌وکار + درباره + سابقه + تخصص‌ها.
 *  گام ۲ — ثبت و خوش‌آمد: «در حال ساخت شبکه» + دکمهٔ رفتن به شبکه.
 * پس از ثبت، وضعیت building است تا شبکه به ۱۰ مشتری برسد (فعال‌سازی خودکار).
 */

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BadgeCheck,
  Check,
  ChevronLeft,
  Handshake,
  Loader2,
  MapPin,
  Rocket,
  Store,
  Target,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { PanelCard } from '@/components/panel/panel-parts';
import { useCategoryTree, useCities, usePanelProfile, useProvinces } from '@/lib/mock/hooks';
import { useAuth } from '@/lib/mock/auth';
import { useCreatePartnerProfile } from '@/lib/sales-partner-hooks';
import { PARTNER_CAPABILITY_PRESETS } from '@/lib/sales-partner';
import { TaxonomyIcon } from '@/lib/category-icons';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Category } from '@/lib/types';

/** صفحهٔ «ثبت شد» — پس از ساخت پروفایل، در خانهٔ پنل همکاری نشان داده
 *  می‌شود (خارج از کامپوننت ویزارد تا به‌روزرسانی کش پروفایل، آن را
 *  زودهنگام unmount نکند). */
export function PartnerCreated({ onGoNetwork }: { onGoNetwork: () => void }) {
  return (
    <div className="mx-auto max-w-xl">
      <PanelCard className="grid place-items-center p-8 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
          <BadgeCheck size={30} />
        </span>
        <h2 className="mt-4 text-base font-extrabold sm:text-lg">ثبت‌نام همکاری انجام شد</h2>
        <p className="mt-2 max-w-md text-xs leading-6 text-muted-foreground">
          پروفایل همکاری شما با وضعیت «در حال ساخت شبکه» ساخته شد. لینک دعوت را برای مشتریان‌تان بفرستید؛
          هر کس با لینک شما ثبت‌نام کند یا پروفایل‌تان را ذخیره کند، مشتری شما می‌شود. با ۱۰ مشتری،
          پروفایل شما فعال و در لیست همکاران فروش دیده می‌شود.
        </p>
        <Button className="mt-5 rounded-md" onClick={onGoNetwork}>
          <Users size={15} />
          شروع ساخت شبکهٔ مشتریان
        </Button>
      </PanelCard>
    </div>
  );
}

const RULES = [
  {
    icon: Handshake,
    title: 'پورسانت با توافق خودتان',
    body: 'میزان پورسانت روی هر کالا بین شما و فروشنده توافق می‌شود؛ آیمچ در آن دخالتی ندارد و از معاملات شما درصدی نمی‌برد.',
  },
  {
    icon: Target,
    title: 'شروع متمرکز: یک شهر، یک صنف',
    body: 'برای اینکه سریع‌تر به درآمد برسید، ابتدا فقط در یک شهر و یک صنف تخصصی فعالیت می‌کنید؛ با موفقیت، ادمین آیمچ شهرها و اصناف بیشتری به شما اعطا می‌کند.',
  },
  {
    icon: Users,
    title: 'شبکهٔ ۱۰ نفره = پروفایل فعال',
    body: 'با رسیدن شبکهٔ مشتریان شما به ۱۰ نفر، پروفایل همکاری‌تان به‌طور خودکار در لیست همکاران فروش فعال می‌شود و فروشندگان می‌توانند پیشنهاد همکاری بفرستند.',
  },
  {
    icon: Store,
    title: 'کاتالوگ شخصی شما',
    body: 'مثل فروشندگان که کاتالوگ کالا دارند، شما هم پروفایل همکاری با شبکه، سابقه و تخصص‌هایتان می‌گیرید — ویترینی که کار از آن می‌آید.',
  },
];

export function PartnerOnboarding({ onCreated }: { onCreated?: () => void }) {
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
  const cats = (tree ?? []).slice(); // ۱۵ ریشهٔ تاکسونومی v2

  const province = useMemo(() => (provinces ?? []).find((p) => p.id === provinceId), [provinces, provinceId]);
  const city = useMemo(() => (cities ?? []).find((c) => c.id === cityId), [cities, cityId]);
  const category: Category | undefined = useMemo(() => cats.find((c) => c.id === categoryId), [cats, categoryId]);

  const toggleCapability = (c: string) =>
    setCapabilities((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  const submit = () => {
    if (!provinceId || !cityId) return setError('استان و شهر فعالیت خود را انتخاب کنید.');
    if (!categoryId) return setError('صنف تخصصی خود را انتخاب کنید.');
    if (!businessName.trim()) return setError('نام کسب‌وکار خود را وارد کنید (نام مغازه، برند شخصی یا «نام و فامیل»).');
    if (about.trim().length < 20) return setError('دربارهٔ شبکه و سابقهٔ خود کمی توضیح بدهید (حداقل ۲۰ حرف).');
    setError('');
    createQ.mutate(
      {
        user: {
          userName: user?.userName ?? '',
          name: profile ? `${profile.userInfo.firstName} ${profile.userInfo.lastName}`.trim() : 'کاربر آیمچ',
          avatarUrl: profile?.userInfo.avatarUrl ?? null,
          phone: user?.phone ?? '',
        },
        provinceId: Number(provinceId),
        provinceName: province?.name ?? '',
        cityId: Number(cityId),
        cityName: city?.name ?? '',
        category: category
          ? { id: category.id, categoryName: category.categoryName, key: category.key ?? '', icon: category.icon }
          : { id: 0, categoryName: '', key: '', icon: '' },
        businessName,
        about,
        experienceYears: Math.max(0, Math.min(50, Number(experienceYears) || 0)),
        capabilities,
      },
      { onSuccess: () => { onCreated?.(); setStep(2); } },
    );
  };

  // ─── گام ۲ — ثبت شد ───
  if (step === 2) {
    return (
      <div className="mx-auto max-w-xl">
        <PanelCard className="grid place-items-center p-8 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-emerald-50 text-emerald-600">
            <BadgeCheck size={30} />
          </span>
          <h2 className="mt-4 text-base font-extrabold sm:text-lg">ثبت‌نام همکاری انجام شد</h2>
          <p className="mt-2 max-w-md text-xs leading-6 text-muted-foreground">
            پروفایل همکاری شما با وضعیت «در حال ساخت شبکه» ساخته شد. لینک دعوت را برای مشتریان‌تان بفرستید؛
            هر کس با لینک شما ثبت‌نام کند یا پروفایل‌تان را ذخیره کند، مشتری شما می‌شود. با{' '}
            {toFa(10)} مشتری، پروفایل شما فعال و در لیست همکاران فروش دیده می‌شود.
          </p>
          <Button className="mt-5 rounded-md" onClick={() => router.push('/panel/partner/network')}>
            <Users size={15} />
            شروع ساخت شبکهٔ مشتریان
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
                <h1 className="text-base font-extrabold sm:text-lg">همکاری در فروش آیمچ</h1>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  کالایی ندارید اما شبکهٔ مشتریان دارید؟ برای کالای فروشندگان آیمچ خریدار پیدا کنید و پورسانت بگیرید.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {RULES.map(({ icon: Icon, title, body }) => (
                <div key={title} className="rounded-md border bg-secondary/30 p-3.5">
                  <p className="flex items-center gap-1.5 text-xs font-bold">
                    <Icon size={15} className="text-primary" />
                    {title}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">{body}</p>
                </div>
              ))}
            </div>
          </PanelCard>

          {/* چرخهٔ کار — چهار گام ساده */}
          <PanelCard>
            <p className="mb-3 text-sm font-bold">مسیر شما در آیمچ</p>
            <ol className="space-y-2.5">
              {[
                'ثبت‌نام همکاری و انتخاب شهر و صنف تخصصی',
                'ساخت شبکهٔ مشتریان با لینک دعوت (ثبت‌نام مشتری = عضویت خودکار در شبکه)',
                'فعال‌سازی پروفایل با ۱۰ مشتری — فروشندگان شما را می‌بینند',
                'دریافت پیشنهاد همکاری از فروشندگان یا تماس مستقیم — توافق پورسانت و شروع فروش',
              ].map((t, i) => (
                <li key={i} className="flex items-center gap-2.5 text-xs leading-6 text-foreground/90">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-extrabold text-primary">
                    {toFa(i + 1)}
                  </span>
                  {t}
                </li>
              ))}
            </ol>
          </PanelCard>

          <Button className="w-full rounded-md" size="lg" onClick={() => setStep(1)}>
            <Rocket size={16} />
            شروع ثبت‌نام همکاری
          </Button>
        </>
      )}

      {/* ─── گام ۱ — فرم ─── */}
      {step === 1 && (
        <PanelCard>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h1 className="text-base font-extrabold sm:text-lg">اطلاعات همکاری</h1>
            <Button variant="ghost" size="sm" className="rounded-md text-xs" onClick={() => setStep(0)}>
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
                    setProvinceId(e.target.value ? Number(e.target.value) : '');
                    setCityId('');
                  }}
                  className="h-11 w-full rounded-md border border-border bg-card px-3 text-sm"
                >
                  <option value="">انتخاب استان…</option>
                  {(provinces ?? []).map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sp-city">شهر فعالیت</Label>
                <select
                  id="sp-city"
                  value={cityId}
                  onChange={(e) => setCityId(e.target.value ? Number(e.target.value) : '')}
                  disabled={!provinceId}
                  className="h-11 w-full rounded-md border border-border bg-card px-3 text-sm disabled:opacity-50"
                >
                  <option value="">{provinceId ? 'انتخاب شهر…' : 'ابتدا استان را انتخاب کنید'}</option>
                  {(cities ?? []).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <p className="flex items-center gap-1.5 text-[11px] leading-5 text-muted-foreground">
              <MapPin size={12} className="text-primary/70" />
              فعلاً فقط در همین یک شهر فعالیت می‌کنید؛ با موفقیت، شهرهای بیشتری از طرف ادمین به شما اعطا می‌شود.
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
                        <TaxonomyIcon icon={c.icon} size={16} className="shrink-0" />
                        <span className="min-w-0 flex-1 text-start leading-4">{c.categoryName}</span>
                        {active && <Check size={13} className="shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* نام کسب‌وکار */}
            <div className="space-y-1.5">
              <Label htmlFor="sp-business">نام کسب‌وکار شما</Label>
              <Input
                id="sp-business"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="مثلاً: پخش ریاضی تهران — یا نام و فامیل‌تان"
                className="h-11 rounded-md"
                maxLength={60}
              />
              <p className="text-[11px] leading-5 text-muted-foreground">
                این نام روی پروفایل عمومی شما دیده می‌شود — برند شخصی‌تان.
              </p>
            </div>

            {/* درباره */}
            <div className="space-y-1.5">
              <Label htmlFor="sp-about">دربارهٔ من و شبکه‌ام</Label>
              <Textarea
                id="sp-about"
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                placeholder="مثلاً: سه سال است در … با فروشگاه‌های … کار می‌کنم؛ هفته‌ای دو روز ویزیت دارم و…"
                className="min-h-24 rounded-md text-sm leading-6"
                maxLength={600}
              />
            </div>

            {/* سابقه */}
            <div className="space-y-1.5">
              <Label htmlFor="sp-exp">سابقهٔ فروش (سال)</Label>
              <Input
                id="sp-exp"
                dir="ltr"
                inputMode="numeric"
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value.replace(/[^\d]/g, '').slice(0, 2))}
                className="h-11 rounded-md text-center font-num"
              />
            </div>

            {/* تخصص‌ها */}
            <div className="space-y-1.5">
              <Label>روش‌های فروش شما</Label>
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

            {error && <p className="text-xs text-destructive">{error}</p>}

            <Button className="w-full rounded-md" size="lg" disabled={createQ.isPending} onClick={submit}>
              {createQ.isPending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
              {createQ.isPending ? 'در حال ثبت…' : 'ثبت‌نام همکاری'}
            </Button>
          </div>
        </PanelCard>
      )}
    </div>
  );
}
