'use client';

/**
 * پروفایل همکاری (/panel/partner/profile) — «کاتالوگ شخصی» همکار (مالک ۲۷-۱۲).
 * ویرایش بخش‌های آزاد (نام کسب‌وکار، درباره، سابقه، روش‌های فروش) +
 * نمایش شهر/صنف (تغییرش با ادمین — قاعدهٔ شروع متمرکز) + لینک پروفایل
 * عمومی و اشتراک‌گذاری + توقف/ادامهٔ موقت نمایش در لیست.
 * فرم در کامپوننت جدا با key=code مونت می‌شود تا از دادهٔ تازه پر شود
 * (الگوی استاندارد reset-state-with-key به‌جای setState در effect).
 */

import { useState } from 'react';
import {
  Check,
  CircleAlert,
  ExternalLink,
  Handshake,
  Loader2,
  MapPin,
  PauseCircle,
  PlayCircle,
  Send,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { PanelCard } from '@/components/panel/panel-parts';
import { ShareBox } from '@/components/shared/share-box';
import { TaxonomyIcon } from '@/lib/category-icons';
import {
  useMyPartnerProfile,
  useSetMyPartnerStatus,
  useUpdateMyPartnerProfile,
} from '@/lib/sales-partner-hooks';
import { PARTNER_CAPABILITY_PRESETS, PARTNER_STATUS_FA } from '@/lib/sales-partner';
import type { PartnerProfile } from '@/lib/sales-partner';
import { useAuth } from '@/lib/mock/auth';
import { useOrigin } from '@/lib/use-origin';
import { useToast } from '@/hooks/use-toast';
import { dateFa } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function PartnerProfilePage() {
  const { user } = useAuth();
  const origin = useOrigin();
  const { toast } = useToast();
  const profileQ = useMyPartnerProfile(user?.phone);
  const statusQ = useSetMyPartnerStatus(user?.phone);

  const profile = profileQ.data;
  const publicUrl = profile ? `${origin}/sales-partners/${profile.code}` : '';

  if (profileQ.isLoading) {
    return (
      <div className="mx-auto max-w-2xl space-y-3">
        <Skeleton className="h-24 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl">
        <PanelCard className="grid place-items-center p-8 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-secondary text-muted-foreground">
            <Handshake size={26} />
          </span>
          <p className="mt-4 text-sm font-bold">ابتدا ثبت‌نام همکاری را کامل کنید</p>
          <Button asChild className="mt-4 rounded-md" size="sm">
            <a href="/panel/partner">شروع ثبت‌نام همکاری</a>
          </Button>
        </PanelCard>
      </div>
    );
  }

  const activated = profile.status === 'active';

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      {/* هدر پروفایل — شهر/صنف قفل + وضعیت */}
      <PanelCard className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
              <TaxonomyIcon icon={profile.categoryIcon} size={20} />
            </span>
            <div>
              <p className="text-sm font-extrabold">{profile.categoryName}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                <MapPin size={11} className="text-primary/70" />
                {profile.provinceName} — {profile.cityName}
              </p>
            </div>
          </div>
          <span
            className={cn(
              'rounded-full px-2.5 py-1 text-[10px] font-bold',
              activated ? 'bg-emerald-100 text-emerald-700' : profile.status === 'building' ? 'bg-amber-100 text-amber-700' : 'bg-secondary text-muted-foreground',
            )}
          >
            {PARTNER_STATUS_FA[profile.status]}
          </span>
        </div>
        <p className="border-t border-border/70 px-4 py-2.5 text-[11px] leading-5 text-muted-foreground">
          <CircleAlert size={12} className="me-1 inline-block text-amber-500" />
          تغییر شهر یا صنف فعلاً فقط از طریق ادمین انجام می‌شود — با موفقیت در این صنف، شهرها و اصناف بیشتری به شما اعطا می‌شود.
        </p>
      </PanelCard>

      {/* فرم ویرایش — key=code: با هر پروفایل تازه از نو پر می‌شود */}
      <PartnerProfileForm key={profile.code} profile={profile} />

      {/* لینک عمومی + اشتراک‌گذاری */}
      <PanelCard>
        <h2 className="mb-1 flex items-center gap-1.5 text-sm font-bold">
          <ExternalLink size={14} className="text-primary" />
          پروفایل عمومی شما
        </h2>
        <p className="mb-3 text-[11px] leading-5 text-muted-foreground">
          ویترین شما برای فروشندگان — شبکه، سابقه و تخصص‌ها. برای فروشندگان بفرستید تا اعتماد کنند.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            readOnly
            dir="ltr"
            value={publicUrl}
            onFocus={(e) => e.target.select()}
            className="min-w-0 flex-1 rounded-md bg-secondary/40 font-mono text-xs"
            aria-label="آدرس پروفایل عمومی"
          />
          <Button asChild variant="outline" className="shrink-0 rounded-md text-xs">
            <a href={`/sales-partners/${profile.code}`} target="_blank" rel="noreferrer">
              <ExternalLink size={13} />
              مشاهده
            </a>
          </Button>
        </div>
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold">
            <Send size={13} className="text-primary" />
            اشتراک‌گذاری
          </p>
          <ShareBox path={`/sales-partners/${profile.code}`} hint="پروفایل همکاری‌تان را برای فروشندگان بفرستید." />
        </div>
      </PanelCard>

      {/* توقف/ادامهٔ موقت — فقط وقتی فعال است */}
      {activated && (
        <PanelCard className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="text-xs font-bold">نمایش در لیست همکاران فروش</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              با توقف موقت، پروفایل شما از لیست برداشته می‌شود؛ شبکه و مشتریان شما دست‌نخورده می‌مانند.
            </p>
          </div>
          <Button
            variant={profile.status === 'paused' ? 'default' : 'outline'}
            size="sm"
            className="shrink-0 rounded-md text-xs"
            disabled={statusQ.isPending}
            onClick={() =>
              statusQ.mutate(profile.status === 'paused' ? 'active' : 'paused', {
                onSuccess: () =>
                  toast({
                    description:
                      profile.status === 'paused'
                        ? 'پروفایل شما دوباره در لیست نمایش داده می‌شود.'
                        : 'نمایش پروفایل موقتاً متوقف شد.',
                  }),
              })
            }
          >
            {statusQ.isPending ? (
              <Loader2 size={13} className="animate-spin" />
            ) : profile.status === 'paused' ? (
              <PlayCircle size={14} />
            ) : (
              <PauseCircle size={14} />
            )}
            {profile.status === 'paused' ? 'ادامهٔ نمایش در لیست' : 'توقف موقت نمایش'}
          </Button>
        </PanelCard>
      )}
    </div>
  );
}

/** فرم بخش‌های آزاد — با key از دادهٔ پروفایل پر می‌شود (بدون effect) */
function PartnerProfileForm({ profile }: { profile: PartnerProfile }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const updateQ = useUpdateMyPartnerProfile(user?.phone);

  const [businessName, setBusinessName] = useState(profile.businessName);
  const [about, setAbout] = useState(profile.about);
  // سابقه اختیاری (۰۲-۰۱) — صفر یعنی «ثبت نشده» → ورودی خالی
  const [experienceYears, setExperienceYears] = useState(
    profile.experienceYears > 0 ? String(profile.experienceYears) : '',
  );
  const [capabilities, setCapabilities] = useState<string[]>(profile.capabilities);

  const toggleCapability = (c: string) =>
    setCapabilities((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  const save = () => {
    if (about.trim().length < 20) {
      toast({ description: 'متن معرفی کوتاه است — حداقل ۲۰ حرف بنویسید.', variant: 'destructive' });
      return;
    }
    updateQ.mutate(
      {
        businessName: businessName.trim(),
        about: about.trim(),
        // اختیاری — خالی = ۰ (بدون سابقهٔ ثبت‌شده)
        experienceYears:
          experienceYears.trim() === ''
            ? 0
            : Math.max(0, Math.min(50, Number(experienceYears) || 0)),
        capabilities,
      },
      { onSuccess: () => toast({ description: 'پروفایل همکاری ذخیره شد.' }) },
    );
  };

  return (
    <PanelCard>
      <h2 className="mb-4 text-sm font-bold">معرفی شما به فروشندگان</h2>
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="pp-business">نام کسب‌وکار</Label>
          <Input
            id="pp-business"
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            className="h-11 rounded-md"
            maxLength={60}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="pp-about">دربارهٔ من و شبکه‌ام</Label>
          <Textarea
            id="pp-about"
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            className="min-h-28 rounded-md text-sm leading-6"
            maxLength={600}
          />
          <p className="text-[11px] text-muted-foreground">این متن روی پروفایل عمومی شما می‌نشیند — شفاف و واقعی بنویسید.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pp-exp">
              سابقهٔ فروش (سال)
              <span className="ms-1 text-[10px] font-normal text-muted-foreground">(اختیاری)</span>
            </Label>
            <Input
              id="pp-exp"
              dir="ltr"
              inputMode="numeric"
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value.replace(/[^\d]/g, '').slice(0, 2))}
              placeholder="مثلاً: ۳"
              className="h-11 rounded-md text-center font-num"
            />
            <p className="text-[11px] leading-5 text-muted-foreground">
              خالی بگذارید یعنی بدون سابقهٔ ثبت‌شده.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>شروع همکاری</Label>
            <div className="flex h-11 items-center rounded-md border bg-secondary/40 px-3 text-sm text-muted-foreground">
              {dateFa(profile.createdAt)}
            </div>
          </div>
        </div>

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

        <Button className="w-full rounded-md" disabled={updateQ.isPending} onClick={save}>
          {updateQ.isPending ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
          {updateQ.isPending ? 'در حال ذخیره…' : 'ذخیرهٔ پروفایل'}
        </Button>
      </div>
    </PanelCard>
  );
}
