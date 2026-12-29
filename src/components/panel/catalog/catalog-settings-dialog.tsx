'use client';

/**
 * دکمه + دیالوگ «تنظیمات کاتالوگ» (خواستهٔ مالک ۱۰-۱۱ دور ۳) — سربرگ
 * «محصولات من». کاتالوگ فروشنده همان صفحهٔ عمومی اوست (/c/{id}) که
 * با ثبت اولین محصول خودبه‌خود ساخته می‌شود. این دیالوگ شخصی‌سازی آن است:
 *  • آیدی پیش‌فرض لینک (userName) قابل تغییر به آیدی دلخواه است — با
 *    بررسی زندهٔ آزاد بودن (resolvePublicId) + اعتبارسنجی فرمت
 *  • نام برند و آیکون دلخواه — با پیش‌نمایش زندهٔ هدر کاتالوگ
 *    (۲۸-۱۲) «رنگ کاتالوگ» حذف شد — همهٔ کاتالوگ‌ها هم‌رنگ برند آیمچ
 *    (قرمز دیواری) هستند؛ رنگ از کاربر گرفته شد.
 *  • دکمهٔ تماس کاتالوگ (خواستهٔ مالک ۱۱-۱۱) — کلید مستقل این صفحه؛ خاموش =
 *    خریداران فقط دکمهٔ چت می‌بینند (دفتر خرید/پروفایل کلید خودش را دارند)
 *  • آمار ذخیره‌کنندگان
 * ذخیره: catalog/updateSettings (سرور منبع حقیقت ولیدیشن است — خطای
 * تکراری‌بودن آیدی با پیام خودش نمایش داده می‌شود).
 * چیدمان (خواستهٔ مالک ۱۰-۱۱ دور ۴): بدنهٔ اسکرول‌شونده + فوتر فیکسِ
 * پایین مودال با دکمه‌های «انصراف» و «ذخیره تغییرات» که با اسکرول
 * حرکت نمی‌کنند؛ بدون اسکرول افقی.
 * (۲۸-۱۲ عصر) کامپوننت «کنترل‌شونده» شد (open/onOpenChange از والد) —
 * هم دکمهٔ آیکون تنظیمات سربرگ و هم هشدار «آدرس تصادفی» نمای کلی
 * همین یک دیالوگ را باز می‌کنند؛ عنوان مودال هم «تنظیمات کاتالوگ» شد
 * (خواستهٔ مالک ۲۸-۱۲ عصر — حرفه‌ای‌تر شدن پنل کاتالوگ).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  PhoneOff,
  Settings,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/lib/mock/auth';
import { useCatalogSavers, useMyCatalogSettings, useUpdateCatalogSettings } from '@/lib/mock/hooks';
import { useQueryClient } from '@tanstack/react-query';
import { resolveCatalogPublicId } from '@/lib/mock/api';
import { uploadImageWithProgress } from '@/lib/api/client';
import { isLikelyImageFile, optimizeImage } from '@/lib/image-optimize';
import { useToast } from '@/hooks/use-toast';
import { useOrigin } from '@/lib/use-origin';
import { toFa } from '@/lib/format';
import { CATALOG_ICONS, catalogIdError } from '@/lib/catalog-brand';
import type { CatalogSettings } from '@/lib/types';
import { cn } from '@/lib/utils';

type IdStatus = { kind: 'idle' } | { kind: 'checking' } | { kind: 'free' } | { kind: 'taken'; by: string } | { kind: 'error'; message: string };

export interface CatalogSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** دیالوگ «تنظیمات کاتالوگ» — کنترل‌شونده؛ والد (صفحهٔ کاتالوگ من) باز/بسته
 *  می‌کند تا هشدار «آدرس تصادفی» هم بتواند همین دیالوگ را باز کند. */
export function CatalogSettingsDialog({ open, onOpenChange }: CatalogSettingsDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const userName = user?.userName ?? '';
  // تنظیمات فعلی — فقط وقتی دیالوگ باز است واکشی می‌شود. بک‌اند بدون
  // اندپوینت (بک‌اند واقعی هنوز نساخته) = پیش‌فرض‌های محلی — فقط بعد از
  // «تسویهٔ» فچ (isFetched) تا با پاسخ سرور مسابقه ندهد
  const settingsQuery = useMyCatalogSettings(open && !!userName);
  const fetched = settingsQuery.data;
  const settledEmpty =
    !settingsQuery.isLoading && settingsQuery.isFetched && !fetched && !!userName;
  const settings: CatalogSettings | null = fetched ??
    (settledEmpty ? { catalogId: userName, brandName: null, brandIcon: 'store', allowCalls: true } : null);
  const { data: savers } = useCatalogSavers(userName, open && !!userName);
  const updateSettings = useUpdateCatalogSettings();

  // ── پیش‌نویس فیلدها ── seed با دیتای سرور؛ اگر فچ با خطا تسویه شد
  // (بک‌اند واقعی هنوز اندپوینت نساخته) با پیش‌فرض‌های محلی seed می‌شود
  // تا مودال قفل نشود ──
  const [idDraft, setIdDraft] = useState('');
  const [nameDraft, setNameDraft] = useState('');
  const [iconDraft, setIconDraft] = useState('store');
  const [callsDraft, setCallsDraft] = useState(true);
  const [seeded, setSeeded] = useState(false);

  // ── لوگوی کاتالوگ (خواستهٔ مالک ۲۸-۱۲) — آپلود مستقل با درصد پیشرفت ──
  // همان الگوی آواتار: بهینه‌سازی سمت کلاینت → uploadImage با key='catalog_logo'
  // و replace؛ URL برگشتی هم‌زمان در draft می‌نشیند و با «ذخیره» ثبت می‌شود.
  const fileRef = useRef<HTMLInputElement>(null);
  const [logoPhase, setLogoPhase] = useState<'idle' | 'preparing' | 'uploading'>('idle');
  const [logoPercent, setLogoPercent] = useState(0);
  const [logoDraft, setLogoDraft] = useState<string | null>(null);
  const logoBusy = logoPhase !== 'idle';

  const pickLogo = async (file: File) => {
    if (logoBusy) return;
    if (!isLikelyImageFile(file)) {
      toast({ description: 'فایل انتخاب‌شده تصویر نیست.' });
      return;
    }
    setLogoPhase('preparing');
    setLogoPercent(0);
    try {
      const optimized = await optimizeImage(file, { maxEdge: 512, maxBytes: 400 * 1024, minEdge: 64 });
      setLogoPhase('uploading');
      const uploaded = await uploadImageWithProgress(
        optimized,
        // modelId لازم نیست — key=catalog_logo یونیک است و replace=true
        { model: 'User', key: 'catalog_logo', replace: true },
        { onUploadProgress: (p) => setLogoPercent(p.percent) },
      );
      setLogoDraft(uploaded.url);
      toast({ description: 'لوگو آپلود شد؛ برای اعمال، ذخیره کنید.' });
    } catch (err) {
      toast({ description: err instanceof Error ? err.message : 'آپلود لوگو ناموفق بود.' });
    } finally {
      setLogoPhase('idle');
      setLogoPercent(0);
    }
  };

  // seed — اولین دیتای غیرتهی (سرور یا پیش‌فرض محلی پس از تسویهٔ فچ)
  useEffect(() => {
    if (!settings || seeded) return;
    setIdDraft(settings.catalogId ?? userName);
    setNameDraft(settings.brandName ?? '');
    setIconDraft(settings.brandIcon || 'store');
    setLogoDraft(settings.brandLogo ?? null);
    // دکمهٔ تماس — undefined (بک‌اند قدیمی) = روشن
    setCallsDraft(settings.allowCalls !== false);
    setSeeded(true);
  }, [settings, seeded, userName]);

  // بستن دیالوگ = ریست پیش‌نویس‌ها برای باز شدن بعدی
  useEffect(() => {
    if (!open) setSeeded(false);
  }, [open]);

  // ── بررسی زندهٔ آزاد بودن آیدی (debounce) ──
  const formatError = useMemo(() => catalogIdError(idDraft), [idDraft]);
  const [idStatus, setIdStatus] = useState<IdStatus>({ kind: 'idle' });
  const currentCatalogId = settings?.catalogId ?? userName;

  useEffect(() => {
    // بدون تغییر یا فرمت غلط → سرور بی‌خیال
    if (!open || !seeded || formatError || idDraft === currentCatalogId) {
      setIdStatus({ kind: 'idle' });
      return;
    }
    let cancelled = false;
    setIdStatus({ kind: 'checking' });
    const t = setTimeout(async () => {
      try {
        const hit = await resolveCatalogPublicId(idDraft);
        if (cancelled) return;
        // رزولو شد = این آیدی یا userName کسی است یا کاتالوگ دیگری
        if (hit) {
          setIdStatus(
            hit.userName === userName
              ? { kind: 'free' } // مال خودم (userName خودم) — آزاد
              : { kind: 'taken', by: hit.userName },
          );
        } else {
          setIdStatus({ kind: 'free' });
        }
      } catch {
        if (!cancelled) setIdStatus({ kind: 'idle' }); // خطای شبکه → سرور موقع ذخیره می‌گوید
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [idDraft, open, seeded, formatError, currentCatalogId, userName]);

  // ── تغییرات ذخیره‌نشده؟ ──
  const dirty =
    !!settings &&
    (idDraft !== currentCatalogId ||
      (nameDraft || null) !== (settings.brandName ?? null) ||
      iconDraft !== (settings.brandIcon || 'store') ||
      (logoDraft ?? null) !== (settings.brandLogo ?? null) ||
      callsDraft !== (settings.allowCalls !== false));

  const idBlocked = !!formatError || idStatus.kind === 'taken' || idStatus.kind === 'checking';
  const canSave = dirty && !idBlocked && !updateSettings.isPending;

  // لینک کاتالوگ از location صفحهٔ فعلی ساخته می‌شود — نه دامنهٔ کانفیگ
  // (خواستهٔ مالک ۱۰-۱۱ دور ۴؛ قبلاً imach.example.com می‌آمد)
  const origin = useOrigin();
  const catalogUrl = settings ? `${origin}/c/${settings.catalogId}` : '';

  const copyLink = async () => {
    if (!catalogUrl) return;
    try {
      await navigator.clipboard.writeText(catalogUrl);
      toast({ description: 'لینک کاتالوگ کپی شد.' });
    } catch {
      toast({ description: 'کپی ممکن نشد؛ لینک را دستی انتخاب کنید.', variant: 'destructive' });
    }
  };

  const save = async () => {
    if (!canSave) return;
    try {
      const saved = await updateSettings.mutateAsync({
        catalogId: idDraft,
        brandName: nameDraft.trim(),
        brandIcon: iconDraft,
        ...(logoDraft !== (settings?.brandLogo ?? null) ? { brandLogo: logoDraft } : {}),
        ...(callsDraft !== (settings.allowCalls !== false) ? { allowCalls: callsDraft } : {}),
      });
      // (۳۰-۱۲ باگ‌فیکس خواستهٔ مالک) «به محض تغییر اسلاگ مودال باید بسته
      // بشه و لینک‌ها به لینک جدید تغییر پیدا کنه» — ذخیرهٔ موفق = بستن
      // مودال + تازه‌سازی کش تنظیمات؛ نمای کلی (لینک اشتراک، کپی، مشاهده)
      // همه از همان کش می‌خوانند و بلافاصله آدرس جدید را نشان می‌دهند
      await queryClient.invalidateQueries({ queryKey: ['my-catalog-settings'] });
      toast({
        description:
          saved?.catalogId && saved.catalogId !== currentCatalogId
            ? 'آدرس کاتالوگ تغییر کرد؛ لینک جدید اعمال شد.'
            : 'تنظیمات کاتالوگ ذخیره شد.',
      });
      onOpenChange(false);
    } catch (e) {
      // پیام خود بک‌اند (تکراری/ولیدیشن) یا پیام پیش‌فرض
      toast({
        description: e instanceof Error && e.message ? e.message : 'ذخیره ممکن نشد؛ دوباره تلاش کنید.',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
        {/* چیدمان ستونی: هدر ثابت + بدنهٔ اسکرول‌شونده (فقط عمودی) + فوتر
            فیکس پایین (خواستهٔ مالک ۱۰-۱۱ دور ۴). بدنهٔ ساده‌شده (۱۸-۱۱ دور ۲
            — مالک: «فرم ساده‌تر»): بخش‌های مو با خط جداکننده به‌جای کارت‌های
            تو‌در‌تو؛ متن‌های کمکی حذف شدند و پیش‌نمایش حذف شد */}
        <DialogContent dir="rtl" className="flex max-h-[88dvh] flex-col overflow-hidden sm:max-w-md">
          <DialogHeader className="shrink-0 text-start">
            <DialogTitle className="flex items-center gap-2 text-base">
              <Settings size={18} className="text-primary" />
              تنظیمات کاتالوگ
            </DialogTitle>
            <DialogDescription className="text-start leading-5">
              صفحهٔ عمومی شما — آدرس لینک، برند و ظاهر آن را شخصی کنید.
            </DialogDescription>
          </DialogHeader>

          {settingsQuery.isLoading || !settings || !seeded ? (
            <div className="flex min-h-24 flex-1 items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 size={16} className="animate-spin" />
              در حال دریافت تنظیمات…
            </div>
          ) : (
            <>
              {/* ── بدنه — تنها همین بخش اسکرول می‌خورد (عمودی) ── */}
              <div className="min-h-0 flex-1 divide-y overflow-y-auto overflow-x-hidden pb-1">
              {/* ── آیدی و لینک ── */}
              <div className="pb-3.5">
                <p className="mb-2 text-xs font-extrabold">آدرس و لینک کاتالوگ</p>
                <div className="flex items-center gap-2">
                  <span
                    dir="ltr"
                    className="shrink-0 rounded-md border bg-card px-2.5 py-2 font-mono text-[11px] text-muted-foreground"
                  >
                    /c/
                  </span>
                  <Input
                    dir="ltr"
                    value={idDraft}
                    onChange={(e) => {
                      setIdDraft(e.target.value.trim().toLowerCase());
                    }}
                    placeholder="ahmad"
                    className="h-10 rounded-md font-mono text-xs"
                    aria-label="آدرس کاتالوگ"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </div>
                {/* وضعیت آیدی — فرمت / آزاد / گرفته‌شده / در حال بررسی */}
                <div className="mt-1.5 min-h-5 text-[11px] leading-5">
                  {formatError ? (
                    <span className="flex items-center gap-1 text-destructive">
                      <X size={12} className="shrink-0" />
                      {formatError}
                    </span>
                  ) : idStatus.kind === 'checking' ? (
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Loader2 size={12} className="shrink-0 animate-spin" />
                      بررسی آزاد بودن…
                    </span>
                  ) : idStatus.kind === 'taken' ? (
                    <span className="flex items-center gap-1 text-destructive">
                      <X size={12} className="shrink-0" />
                      این آیدی قبلاً گرفته شده است؛ یکی دیگر انتخاب کنید.
                    </span>
                  ) : idStatus.kind === 'free' ? (
                    <span className="flex items-center gap-1 text-success">
                      <Check size={12} className="shrink-0" />
                      این آیدی آزاد است.
                    </span>
                  ) : (
                    <span className="text-muted-foreground">
                      حروف کوچک لاتین، رقم و خط تیره (۳ تا ۳۰ نویسه)
                    </span>
                  )}
                </div>
                {/* هشدار تغییر آیدی — لینک قبلی می‌میرد؛ فقط وقتی آیدی عوض شده */}
                {!formatError && idDraft !== currentCatalogId && idStatus.kind !== 'taken' && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] leading-5 text-amber-600 dark:text-amber-400">
                    <Bookmark size={11} className="shrink-0" />
                    با ذخیرهٔ آیدی جدید، لینک قبلی (‏{currentCatalogId}‏) از کار می‌افتد.
                  </p>
                )}
                {/* لینک + کپی + مشاهده — یک ردیف فشرده */}
                <div className="mt-2 flex items-center gap-1.5">
                  <span dir="ltr" className="min-w-0 flex-1 truncate rounded-md border bg-card px-3 py-2 font-mono text-xs">
                    {catalogUrl || '…'}
                  </span>
                  <button
                    type="button"
                    onClick={copyLink}
                    aria-label="کپی لینک کاتالوگ"
                    title="کپی لینک"
                    className="grid size-9 shrink-0 place-items-center rounded-md border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  >
                    <Copy size={15} />
                  </button>
                  <Button asChild size="icon" variant="outline" className="size-9 shrink-0 rounded-md" aria-label="مشاهده کاتالوگ" title="مشاهده کاتالوگ">
                    <Link href={`/c/${settings.catalogId}`} target="_blank">
                      <ExternalLink size={15} />
                    </Link>
                  </Button>
                </div>
              </div>

              {/* ── برند و ظاهر ── */}
              <div className="space-y-3 py-3.5">
                {/* لوگوی کاتالوگ (خواستهٔ مالک ۲۸-۱۲) — آپلود تصویر دلخواه */}
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold">لوگوی کاتالوگ</p>
                    <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                      در صفحهٔ کاتالوگ کنار نام برند نمایش داده می‌شود.
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {logoDraft ? (
                      <span className="grid size-11 place-items-center overflow-hidden rounded-lg border bg-card">
                        <img src={logoDraft} alt="لوگوی کاتالوگ" className="size-full object-contain" />
                      </span>
                    ) : null}
                    <Button
                      size="icon"
                      variant="outline"
                      className="size-11 rounded-lg"
                      disabled={logoBusy}
                      onClick={() => !logoBusy && fileRef.current?.click()}
                      aria-label="آپلود لوگو"
                      title="آپلود لوگو"
                    >
                      {logoBusy ? (
                        <span className="grid place-items-center gap-0.5">
                          <Loader2 size={16} className="animate-spin" />
                          {logoPhase === 'uploading' && logoPercent > 0 && (
                            <span className="font-num text-[9px] font-bold leading-none">{toFa(Math.round(logoPercent))}٪</span>
                          )}
                        </span>
                      ) : (
                        <Upload size={16} />
                      )}
                    </Button>
                  </div>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void pickLogo(file);
                    e.target.value = '';
                  }}
                />

                {/* نام برند */}
                <div className="space-y-1.5">
                  <label htmlFor="catalog-brand-name" className="text-xs font-bold">
                    نام برند / فروشگاه
                  </label>
                  <Input
                    id="catalog-brand-name"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value.slice(0, 40))}
                    placeholder={`${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || 'نام فروشگاه شما'}
                    className="h-10 rounded-md text-sm"
                    autoComplete="off"
                  />
                </div>

                {/* آیکون برند */}
                <div className="space-y-1.5">
                  <p className="text-xs font-bold">آیکون کاتالوگ</p>
                  {/* آیکون‌ها — موبایل  ستون کمتر تا دکمه‌ها ریز نشوند و
                      اسکرول افقی نیفتد (خواستهٔ مالک ۱۰-۱۱ دور ۴) */}
                  <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
                    {CATALOG_ICONS.map(({ key, label, Icon }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setIconDraft(key)}
                        title={label}
                        aria-label={`آیکون ${label}`}
                        aria-pressed={iconDraft === key}
                        className={cn(
                          'grid aspect-square place-items-center rounded-md border transition-colors',
                          iconDraft === key
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                        )}
                      >
                        <Icon size={17} />
                      </button>
                    ))}
                  </div>
                </div>

                {/* (۲۸-۱۲) «رنگ کاتالوگ» حذف شد — انتخاب رنگ از کاربر گرفته شد؛
                    همهٔ کاتالوگ‌ها همیشه هم‌رنگ برند آیمچ (قرمز دیواری)
                    هستند (--catalog-accent روی var(--primary)). */}
              </div>

              {/* ── دکمهٔ تماس (خواستهٔ مالک ۱۱-۱۱) — کلید مستقل کاتالوگ؛
                  خاموش = خریداران در کاتالوگ فقط دکمهٔ چت را می‌بینند ── */}
              <div className="flex items-start justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <label htmlFor="catalog-allow-calls" className="flex items-center gap-1.5 text-xs font-bold">
                    <PhoneOff size={14} className="text-muted-foreground/70" />
                    دکمهٔ تماس در کاتالوگ
                  </label>
                  <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                    خاموش = خریداران فقط چت می‌کنند؛ شمارهٔ شما نمایش داده نمی‌شود.
                  </p>
                </div>
                <Switch
                  id="catalog-allow-calls"
                  checked={callsDraft}
                  onCheckedChange={setCallsDraft}
                  aria-label="دکمهٔ تماس در کاتالوگ"
                  className="mt-1 shrink-0"
                />
              </div>

              {/* ── ذخیره‌کنندگان ── */}
              <div className="flex items-center justify-between gap-3 pt-3.5">
                <p className="flex items-center gap-2 text-xs font-bold">
                  <Users size={15} className="text-primary" />
                  ذخیره‌کنندگان کاتالوگ
                  <span className="font-num text-[13px] font-extrabold text-primary">
                    {toFa(savers?.count ?? 0)}
                  </span>
                  نفر
                </p>
                <Button asChild size="sm" variant="ghost" className="h-8 rounded-md text-[11px]">
                  <Link href={`/c/${settings.catalogId}#about`} target="_blank">
                    مشاهده لیست
                  </Link>
                </Button>
              </div>

              {/* ── فوتر فیکس — بیرون از ناحیهٔ اسکرول؛ همیشه پایین مودال
                  دیده می‌شود. انصراف = بستن (پیش‌نویس‌ها با باز شدن بعدی
                  از نو seed می‌شوند) ── */}
              </div>
              <div className="shrink-0 space-y-1.5 border-t pt-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    className="h-10 flex-1 rounded-md text-sm sm:flex-none sm:px-6"
                  >
                    انصراف
                  </Button>
                  <Button
                    onClick={save}
                    disabled={!canSave}
                    className="h-10 flex-1 rounded-md text-sm font-bold sm:flex-none sm:px-8"
                  >
                    {updateSettings.isPending && <Loader2 size={15} className="animate-spin" />}
                    ذخیره تغییرات
                  </Button>
                </div>
                {!dirty && (
                  <p className="text-center text-[10.5px] text-muted-foreground">
                    تغییری برای ذخیره نیست.
                  </p>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
  );
}
