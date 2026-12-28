'use client';

/**
 * کیف پول — پرداخت آنلاین زیبال (روش اصلی، ۱۷-۱۲) + کارت‌به‌کارت (روش جایگزین):
 * ۱) انتخاب یکی از پکیج‌ها یا «سایر» (مبلغ دلخواه) — همه اعداد از تنظیمات پویای
 *    ادمین می‌آیند («تنظیمات کیف شارژ و مصرف شارژ») — هیچ عددی hardcode نیست.
 * ۲) پرداخت آنلاین: دکمه «پرداخت آنلاین» → درگاه زیبال → پس از پرداخت، شارژ
 *    (با درصد اضافه) «بلافاصله» به کیف اعمال و در تراکنش‌ها ثبت می‌شود.
 * ۳) روش جایگزین: کارت‌به‌کارت + بارگذاری تصویر فیش → تأیید ادمین (برای هنگامی
 *    که کاربر ترجیح می‌دهد یا درگاه در دسترس نیست) — عین رفتار قبل.
 *
 * ساختار مرتب (خواسته مالک TEST-D6):
 *  • تب «تراکنش‌ها» = اقلام قطعی‌شده (شارژ آنلاین + شارژ کارت‌به‌کارت تأییدشده + نردبان + اصلاح + ارسال گروهی)
 *  • تب «کارت به کارت» = فیش‌های خودم: در انتظار / تأییدشده / ردشده + دلیل رد + راهنمای اقدام
 */

import { useMemo, useRef, useState } from 'react';
import { imgSrc } from '@/lib/image-host';
import {
  ChevronDown,
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  Globe,
  Headset,
  Hourglass,
  ImagePlus,
  PencilRuler,
  ReceiptText,
  TrendingDown,
  TrendingUp,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  useBillingConfig,
  useCreateZibalPayment,
  useMyChargeOrders,
  usePanelProfile,
  useSubmitChargeRequest,
  useWalletTransactions,
} from '@/lib/mock/hooks';
import { useToast } from '@/hooks/use-toast';
import { isLikelyImageFile, optimizeImage } from '@/lib/image-optimize';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PanelCard } from '@/components/panel/panel-parts';
import { SupportCallButton } from '@/components/shared/support-call';
import { AIMCH_CARD_NUMBER, AIMCH_CARD_OWNER } from '@/lib/mock/data';
import { dateFa, priceFa, toFa } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { MyChargeOrder, WalletTransaction } from '@/lib/types';

/** درصد شارژ اضافه مبلغ دلخواه — از پله‌های تنظیمات پویا */
function tierPercent(amount: number, tiers: { aboveAmount: number; percent: number }[]): number {
  let percent = 0;
  for (const t of tiers) {
    if (amount > t.aboveAmount) percent = t.percent;
  }
  return percent;
}

export default function WalletPage() {
  const { data: profile } = usePanelProfile();
  const { data: transactions } = useWalletTransactions();
  const { data: chargeOrders } = useMyChargeOrders();
  const { data: billing } = useBillingConfig();
  const submitCharge = useSubmitChargeRequest();
  const createZibal = useCreateZibalPayment();
  const { toast } = useToast();

  const [pkgKey, setPkgKey] = useState<string | null>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [receipt, setReceipt] = useState<{ url: string; name: string } | null>(null);
  const [sent, setSent] = useState<{ amount: number; charge: number } | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // پکیج‌های زنده از تنظیمات ادمین — تا بارگیری، فرم غیرفعال است
  const packages = useMemo(
    () =>
      (billing?.chargePackages ?? []).map((p) => ({
        ...p,
        charge: Math.round(p.amount * (1 + p.bonusPercent / 100)),
      })),
    [billing],
  );

  // انتخاب پیش‌فرض — پکیج میانی (بهترین تعادل)؛ نبود → «سایر».
  // الگوی رسمی React (تنظیم حین رندر، بدون effect) — فقط بار اول
  if (packages.length > 0 && pkgKey === null) {
    setPkgKey(packages[Math.min(1, packages.length - 1)].key);
  }

  const customMin = billing?.customCharge.minAmount ?? 400_000;
  const customMax = billing?.customCharge.maxAmount ?? 100_000_000;
  const customTiers = billing?.customCharge.tiers ?? [];
  const maxBonus = customTiers.reduce((m, t) => Math.max(m, t.percent), 0);

  const isCustom = pkgKey === 'custom';
  const customNum = useMemo(() => {
    const en = customAmount.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
    const n = Math.round(Number(en.replace(/[^\d]/g, '')));
    return Number.isFinite(n) ? n : 0;
  }, [customAmount]);

  const fixedPkg = packages.find((p) => p.key === pkgKey);

  /** پکیج مؤثر — برای «سایر» از مبلغ واردشده محاسبه می‌شود */
  const pkg: { amount: number; bonusPercent: number; charge: number } | null = isCustom
    ? customNum >= customMin
      ? {
          amount: customNum,
          bonusPercent: tierPercent(customNum, customTiers),
          charge: Math.round(customNum * (1 + tierPercent(customNum, customTiers) / 100)),
        }
      : null
    : fixedPkg
      ? { amount: fixedPkg.amount, bonusPercent: fixedPkg.bonusPercent, charge: fixedPkg.charge }
      : null;

  const balance = profile?.userInfo.walletBalance ?? 0;
  const customError =
    isCustom && customNum > 0 && customNum < customMin
      ? `حداقل مبلغ شارژ دلخواه ${priceFa(customMin)} است.`
      : isCustom && customNum > customMax
        ? `حداکثر مبلغ شارژ دلخواه ${priceFa(customMax)} است.`
        : null;

  const copyCard = async () => {
    try {
      await navigator.clipboard.writeText(AIMCH_CARD_NUMBER.replace(/-/g, ''));
      toast({ description: 'شماره کارت کپی شد.' });
    } catch {
      toast({ description: `شماره کارت: ${AIMCH_CARD_NUMBER}` });
    }
  };

  const pickReceipt = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!isLikelyImageFile(file)) {
      toast({ description: 'فیش باید تصویر باشد.' });
      return;
    }
    // کاهش حجم خودکار سمت کلاینت (خواستهٔ مالک ۲۷-۱۲: به فرمت/حجم/ابعاد گیر نده؛
    // عکس موبایل چند-مگابایتی همان لحظه JPEG ≤۱MB می‌شود)
    const optimized = await optimizeImage(file, { maxEdge: 1800, maxBytes: 1024 * 1024 });
    const reader = new FileReader();
    reader.onload = () => setReceipt({ url: String(reader.result), name: optimized.name });
    reader.readAsDataURL(optimized);
  };

  /** پرداخت آنلاین (زیبال) — روش اصلی؛ ریدایرکت به درگاه و بازگشت به نتیجه */
  const payOnline = async () => {
    if (!pkg || !pkgKey) {
      toast({ description: customError ?? 'ابتدا پکیج شارژ یا مبلغ دلخواه را تعیین کنید.', variant: 'destructive' });
      return;
    }
    try {
      const res = await createZibal.mutateAsync({
        purpose: 'wallet',
        packageKey: pkgKey,
        ...(isCustom ? { amount: customNum } : {}),
      });
      // ریدایرکت به درگاه زیبال — پس از پرداخت به /payment/result برمی‌گردیم
      window.location.href = res.paymentUrl;
    } catch (err) {
      toast({
        description:
          err instanceof Error && err.message
            ? err.message
            : 'اتصال به درگاه پرداخت برقرار نشد — دوباره تلاش کنید.',
        variant: 'destructive',
      });
    }
  };

  const sendReceipt = async () => {
    if (!receipt) {
      toast({ description: 'ابتدا تصویر فیش واریزی را بارگذاری کنید.' });
      return;
    }
    if (!pkg || !pkgKey) {
      toast({
        description:
          customError ?? 'مبلغ دلخواه را وارد کنید.',
        variant: 'destructive',
      });
      return;
    }
    try {
      await submitCharge.mutateAsync({
        packageKey: pkgKey,
        receiptDataUrl: receipt.url,
        ...(isCustom ? { amount: customNum } : {}),
      });
      setSent({ amount: pkg.amount, charge: pkg.charge });
      setReceipt(null);
      setCustomAmount('');
    } catch (err) {
      // پیام ناموفق بودن فیش (خواسته مالک ۴-۱۱) — «در زمان دیگر تلاش کنید» هم صریح بیاید
      toast({
        description:
          err instanceof Error && err.message
            ? `${err.message} — لطفا در زمان دیگری دوباره تلاش کنید.`
            : 'خطا در ارسال فیش — لطفا در زمان دیگری دوباره تلاش کنید.',
        variant: 'destructive',
      });
    }
  };

  const pendingCount = chargeOrders?.filter((c) => c.status === 'pending').length ?? 0;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* موجودی */}
      <PanelCard className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-600">
            <Coins size={22} />
          </span>
          <div>
            <p className="text-xs text-muted-foreground">موجودی کیف پول</p>
            <p className="mt-0.5 text-lg font-extrabold">{priceFa(balance)}</p>
          </div>
        </div>
        <p className="text-[11px] leading-5 text-muted-foreground">
          پکیج‌ها و درصدهای شارژ توسط مدیریت تعیین می‌شود؛ برای شارژ دلخواه (سایر) حداقل {priceFa(customMin)}
          (برابر گران‌ترین پکیج) است.
        </p>
      </PanelCard>

      {/* شارژ — پرداخت آنلاین (روش اصلی) */}
      <PanelCard className="space-y-4">
        <div>
          <h1 className="flex items-center gap-2 text-base font-extrabold sm:text-lg">
            <Globe size={19} className="text-primary" /> شارژ کیف پول — پرداخت آنلاین
          </h1>
          <p className="mt-2 text-xs leading-6 text-muted-foreground">
            یکی از پکیج‌های شارژ را انتخاب کنید یا با «سایر» مبلغ دلخواه خود را وارد کنید؛ با پرداخت آنلاین،
            شارژ (با احتساب درصد اضافه) <b className="text-foreground">بلافاصله</b> به کیف پول شما اضافه می‌شود.
          </p>
        </div>

        {/* پکیج‌ها + سایر — همه از تنظیمات پویای ادمین */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="پکیج‌های شارژ">
          {packages.map((p) => (
            <button
              key={p.key}
              type="button"
              role="radio"
              aria-checked={pkgKey === p.key}
              onClick={() => {
                setPkgKey(p.key);
                setSent(null);
              }}
              className={cn(
                'relative flex flex-col items-center rounded-lg border-2 p-4 text-center transition-colors',
                pkgKey === p.key ? 'border-primary bg-primary/5' : 'border-border bg-card hover:border-primary/40',
              )}
            >
              {p.bonusPercent > 0 && (
                <span className="absolute -top-2.5 right-3 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {toFa(p.bonusPercent)}٪ شارژ اضافه
                </span>
              )}
              <span className="text-sm font-extrabold">{priceFa(p.amount)}</span>
              <span className="mt-1 text-[11px] text-muted-foreground">پرداخت آنلاین</span>
              <span
                className={cn(
                  'mt-2 rounded-full px-2.5 py-1 text-[11px] font-bold',
                  p.bonusPercent > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-secondary text-muted-foreground',
                )}
              >
                {p.bonusPercent > 0 ? `شارژ ${priceFa(p.charge)}` : 'بدون شارژ اضافه'}
              </span>
            </button>
          ))}

          {/* سایر — مبلغ دلخواه (خواسته مالک ۳۱-۱۰) */}
          <button
            type="button"
            role="radio"
            aria-checked={isCustom}
            onClick={() => {
              setPkgKey('custom');
              setSent(null);
            }}
            className={cn(
              'relative flex flex-col items-center rounded-lg border-2 p-4 text-center transition-colors',
              isCustom ? 'border-primary bg-primary/5' : 'border-border bg-card hover:border-primary/40',
            )}
          >
            {maxBonus > 0 && (
              <span className="absolute -top-2.5 right-3 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                تا {toFa(maxBonus)}٪ شارژ اضافه
              </span>
            )}
            <span className="flex items-center gap-1.5 text-sm font-extrabold">
              <PencilRuler size={15} className="text-primary" /> سایر
            </span>
            <span className="mt-1 text-[11px] text-muted-foreground">مبلغ دلخواه شما</span>
            <span
              className={cn(
                'mt-2 rounded-full px-2.5 py-1 text-[11px] font-bold',
                isCustom ? 'bg-emerald-50 text-emerald-600' : 'bg-secondary text-muted-foreground',
              )}
            >
              از {priceFa(customMin)}
            </span>
          </button>
        </div>

        {/* مبلغ دلخواه — فقط با «سایر» */}
        {isCustom && (
          <div className="space-y-2.5 rounded-lg border border-dashed border-primary/40 bg-primary/[0.03] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold">مبلغ دلخواه:</span>
              <div className="relative w-44">
                <Input
                  dir="ltr"
                  inputMode="numeric"
                  value={customAmount ? customNum.toLocaleString('fa-IR') : ''}
                  onChange={(e) => {
                    const en = e.target.value.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
                    const digits = en.replace(/[^\d]/g, '').slice(0, 11);
                    setCustomAmount(digits);
                  }}
                  placeholder="مثلاً ۵۰۰٬۰۰۰"
                  className="h-9 rounded-md pe-12 text-center font-num"
                  aria-label="مبلغ دلخواه شارژ (تومان)"
                />
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[10px] text-muted-foreground">
                  تومان
                </span>
              </div>
            </div>
            <p className="text-[11px] leading-5 text-muted-foreground">
              {customTiers.length > 0
                ? customTiers
                    .map((t, i) =>
                      i === 0 || t.aboveAmount === 0
                        ? `هر مبلغی → ${toFa(t.percent)}٪ شارژ اضافه`
                        : `بیش از ${priceFa(t.aboveAmount)} → ${toFa(t.percent)}٪ شارژ اضافه`,
                    )
                    .join('؛ ')
                : 'درصد شارژ اضافه پس از تعیین توسط مدیریت نمایش داده می‌شود.'}
            </p>
          </div>
        )}

        {/* خلاصه مبلغ + دکمه پرداخت آنلاین */}
        {customError ? (
          <p className="rounded-md bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-600">{customError}</p>
        ) : (
          pkg && (
            <p className="rounded-md bg-secondary px-2.5 py-1.5 text-[11px] leading-5 text-muted-foreground">
              مبلغ قابل پرداخت <b className="text-foreground">{priceFa(pkg.amount)}</b>
              {pkg.bonusPercent > 0 && (
                <>
                  {' '}— با {toFa(pkg.bonusPercent)}٪ شارژ اضافه،{' '}
                  <b className="text-foreground">{priceFa(pkg.charge)}</b> به کیف پول شما اضافه می‌شود.
                </>
              )}
            </p>
          )
        )}
        <Button
          className="w-full rounded-md"
          onClick={() => void payOnline()}
          disabled={createZibal.isPending || !pkg}
        >
          <Zap size={15} />
          {createZibal.isPending ? 'در حال انتقال به درگاه…' : 'پرداخت آنلاین'}
        </Button>
        <p className="text-center text-[10px] leading-5 text-muted-foreground">
          پرداخت امن آنلاین؛ اگر پرداخت را لغو کنید یا ناموفق باشد، هیچ مبلغی از حساب شما کسر نمی‌شود.
        </p>
      </PanelCard>

      {/* روش جایگزین — کارت به کارت (فیش + تأیید ادمین) */}
      <PanelCard className="overflow-hidden">
        <button
          type="button"
          onClick={() => setCardOpen((o) => !o)}
          aria-expanded={cardOpen}
          className="flex w-full cursor-pointer items-center gap-3 text-start transition-colors hover:bg-secondary/40 sm:px-1"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
            <CreditCard size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-extrabold">روش جایگزین: کارت به کارت</span>
            <span className="mt-0.5 block text-[11px] leading-5 text-muted-foreground">
              واریز به کارت آیمچ + ارسال تصویر فیش — شارژ پس از تأیید ادمین اعمال می‌شود
            </span>
          </span>
          <ChevronDown
            size={18}
            className={cn('shrink-0 text-muted-foreground/70 transition-transform duration-300', cardOpen && 'rotate-180')}
          />
        </button>

        {/* بازشو — انیمیشن grid-rows مثل آکاردئون‌های دیگر سایت */}
        <div
          aria-hidden={!cardOpen}
          className={cn(
            'grid transition-all duration-300 ease-in-out',
            cardOpen ? 'visible grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0',
          )}
        >
          <div className="overflow-hidden">
            <div className="mt-4 space-y-4 border-t pt-4">
              {sent ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-center">
                  <p className="text-sm font-extrabold text-emerald-700">فیش شما با موفقیت ارسال شد.</p>
                  <p className="mt-1.5 text-xs leading-6 text-emerald-700/90">
                    وضعیت فیش را در تب <span className="font-bold">«کارت به کارت»</span> در پایین همین صفحه دنبال کنید؛
                    پس از بررسی و تایید ادمین، {priceFa(sent.charge)} به کیف پول اضافه شده و در تراکنش‌ها ثبت می‌شود.
                  </p>
                  <Button variant="outline" size="sm" className="mt-3 rounded-md" onClick={() => setSent(null)}>
                    شارژ مجدد
                  </Button>
                </div>
              ) : (
                <>
                  {/* راهنمای واریز */}
                  <div className="rounded-lg bg-secondary/60 p-4">
                    <p className="text-xs font-bold">مراحل شارژ کارت‌به‌کارت:</p>
                    <ol className="mt-2 space-y-2 text-[11px] leading-5 text-muted-foreground">
                      <li className="flex items-start gap-2">
                        <StepNo n={1} />
                        <span>
                          مبلغ{' '}
                          <span className="font-bold text-foreground">{pkg ? priceFa(pkg.amount) : '—'}</span> را به کارت زیر واریز کنید:
                        </span>
                      </li>
                    </ol>
                    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-md border bg-card p-3">
                      <span dir="ltr" className="flex-1 text-center text-base font-extrabold tracking-widest">
                        {AIMCH_CARD_NUMBER.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])}
                      </span>
                      <Button size="sm" variant="outline" className="rounded-md" onClick={() => void copyCard()}>
                        <Copy size={14} /> کپی شماره کارت
                      </Button>
                    </div>
                    <p className="mt-1.5 text-center text-[11px] text-muted-foreground">به نام: {AIMCH_CARD_OWNER}</p>
                    <ol className="mt-2 space-y-2 text-[11px] leading-5 text-muted-foreground" start={2}>
                      <li className="flex items-start gap-2">
                        <StepNo n={2} />
                        <span>تصویر فیش رسید واریزی را در کادر پایین بارگذاری کنید.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <StepNo n={3} />
                        <span>
                          فیش برای ادمین ارسال می‌شود؛ پس از تایید،{' '}
                          <span className="font-bold text-foreground">
                            {pkg ? priceFa(pkg.charge) : '—'}
                            {pkg && pkg.bonusPercent > 0 && ` (${toFa(pkg.bonusPercent)}٪ شارژ اضافه)`}
                          </span>{' '}
                          به کیف پول شما اضافه می‌شود.
                        </span>
                      </li>
                    </ol>
                  </div>

                  {/* بارگذاری فیش */}
                  <div>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="grid w-full cursor-pointer place-items-center rounded-lg border-2 border-dashed border-border bg-secondary/40 p-6 text-center transition-colors hover:border-primary/50 hover:bg-secondary/70"
                      aria-label="بارگذاری فیش واریزی"
                    >
                      {receipt ? (
                        <>
                          {/* پیش‌نمایش فیش بارگذاری‌شده */}
                          <img src={imgSrc(receipt.url)} alt="فیش واریزی" className="max-h-28 rounded-md border" />
                          <span className="mt-2 max-w-full truncate text-[11px] text-muted-foreground">{receipt.name}</span>
                          <span className="mt-0.5 text-[10px] text-primary">برای تغییر، کلیک کنید</span>
                        </>
                      ) : (
                        <>
                          <span className="grid size-12 place-items-center rounded-full bg-card text-primary shadow-sm">
                            <ImagePlus size={22} />
                          </span>
                          <span className="mt-2 flex items-center gap-1.5 text-xs font-bold">
                            <ReceiptText size={14} /> انتخاب تصویر فیش
                          </span>
                          <span className="mt-0.5 text-[11px] text-muted-foreground">یا کلیک کنید — هر تصویری؛ بهینه‌سازی خودکار انجام می‌شود</span>
                        </>
                      )}
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        void pickReceipt(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </div>

                  <Button
                    variant="outline"
                    className="w-full rounded-md"
                    onClick={() => void sendReceipt()}
                    disabled={submitCharge.isPending || !pkg}
                  >
                    {submitCharge.isPending ? 'در حال ارسال فیش…' : 'ارسال فیش برای تایید ادمین'}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </PanelCard>

      {/* پشتیبان مالی (خواسته مالک ۴-۱۱) — جای کادر نردبان؛ شارژ کیف پول فقط
          برای نردبان نیست (ارسال گروهی پیشنهاد تامین و مصرف‌کننده‌های آینده هم
          از همین کیف برمی‌دارند)؛ متن اطمینان + دکمه تماس: موبایل مستقیم
          شماره‌گیری، دسکتاپ شماره در مدال — خود شماره در صفحه چسبان نیست */}
      <PanelCard className="space-y-3">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
            <Headset size={20} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-extrabold">پشتیبان مالی آیمچ</p>
            <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
              شارژ آنلاین بلافاصله و شارژ کارت‌به‌کارت پس از تایید فیش اضافه می‌شود؛ در صورت نیاز می‌توانید
              با پشتیبانی تماس بگیرید.
            </p>
          </div>
        </div>
        <div>
          <SupportCallButton label="تماس با پشتیبانی" />
        </div>
      </PanelCard>

      {/* تاریخچه — دو تب: تراکنش‌های قطعی / فیش‌های کارت به کارت */}
      <PanelCard>
        <Tabs defaultValue="transactions">
          <TabsList className="mb-3 w-full">
            <TabsTrigger value="transactions" className="gap-1.5">
              <ReceiptText size={14} /> تراکنش‌ها
            </TabsTrigger>
            <TabsTrigger value="charges" className="gap-1.5">
              <CreditCard size={14} /> کارت به کارت
              {pendingCount > 0 && (
                <span className="ms-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-700">
                  {toFa(pendingCount)}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* ── تب تراکنش‌ها: فقط اقلام قطعی‌شده ── */}
          <TabsContent value="transactions">
            {!transactions || transactions.length === 0 ? (
              <p className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
                هنوز تراکنشی ثبت نشده است — پس از شارژ آنلاین، تایید فیش کارت‌به‌کارت یا خرید نردبان، اینجا دیده می‌شود.
              </p>
            ) : (
              <ul className="divide-y divide-border/70">
                {transactions.map((t) => (
                  <TransactionRow key={t.id} t={t} />
                ))}
              </ul>
            )}
          </TabsContent>

          {/* ── تب کارت به کارت: فیش‌های خودم + وضعیت + دلیل رد ── */}
          <TabsContent value="charges">
            {!chargeOrders || chargeOrders.length === 0 ? (
              <p className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
                فیشی برای بررسی نفرستاده‌اید — با روش جایگزین «کارت به کارت» بالای صفحه می‌توانید شروع کنید.
              </p>
            ) : (
              <ul className="space-y-3">
                {chargeOrders.map((c) => (
                  <ChargeOrderRow key={c.id} c={c} />
                ))}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </PanelCard>
    </div>
  );
}

/** ردیف تراکنش قطعی‌شده — نوع + جهت + مبلغ */
function TransactionRow({ t }: { t: WalletTransaction }) {
  const icon =
    t.type === 'online' ? Zap : t.type === 'card' ? CreditCard : t.incoming ? TrendingUp : TrendingDown;
  const Icon = icon;
  return (
    <li className="flex items-center gap-3 py-3">
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-full ${
          t.incoming ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'
        }`}
      >
        <Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-bold">{t.title}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
          {dateFa(t.at)}
          <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground">
            {t.type === 'card'
              ? 'کارت به کارت'
              : t.type === 'online'
                ? 'پرداخت آنلاین'
                : t.type === 'ladder'
                  ? 'نردبان'
                  : t.type === 'offer'
                    ? 'ارسال گروهی پیشنهاد'
                    : 'اصلاح ادمین'}
          </span>
        </p>
      </div>
      <span className={cn('shrink-0 text-xs font-extrabold', t.incoming ? 'text-emerald-600' : 'text-red-500')}>
        {t.incoming ? '+' : '−'} {priceFa(t.amount)}
      </span>
    </li>
  );
}

/** ردیف فیش کارت‌به‌کارت — وضعیت (در انتظار/تایید/رد) + دلیل رد + راهنمای اقدام */
function ChargeOrderRow({ c }: { c: MyChargeOrder }) {
  return (
    <li
      className={cn(
        'rounded-lg border p-3',
        c.status === 'pending' ? 'border-amber-200 bg-amber-50/40' : c.status === 'rejected' ? 'border-red-200 bg-red-50/40' : 'border-emerald-200 bg-emerald-50/40',
      )}
    >
      <div className="flex items-center gap-3">
        {/* بندانگشتی فیش — کلیک = تصویر کامل */}
        {c.receipt ? (
          <a href={c.receipt.url} target="_blank" rel="noreferrer" className="shrink-0" aria-label="مشاهده فیش">
            <img
              src={imgSrc(c.receipt.thumbUrl || c.receipt.url)}
              alt="فیش واریزی"
              className="size-14 rounded-md border object-cover transition-opacity hover:opacity-80"
            />
          </a>
        ) : (
          <span className="grid size-14 shrink-0 place-items-center rounded-md border bg-card text-muted-foreground">
            <ReceiptText size={18} />
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold">
            فیش شارژ {priceFa(c.amount)}
            {c.bonusPercent > 0 && <span className="text-[10px] text-muted-foreground"> ({toFa(c.bonusPercent)}٪ شارژ اضافه)</span>}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            ارسال: {dateFa(c.createdAt)}
            {c.status !== 'pending' && c.reviewedAt && <span> — بررسی: {dateFa(c.reviewedAt)}</span>}
          </p>
        </div>

        <StatusChip status={c.status} />
      </div>

      {/* شرح وضعیت + مبلغ تاییدی */}
      {c.status === 'pending' && (
        <p className="mt-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-[10px] leading-5 text-amber-800">
          فیش شما در صف بررسی است؛ پس از تایید ادمین، {priceFa(c.charge)} به کیف پول اضافه شده و در تب «تراکنش‌ها» ثبت می‌شود.
        </p>
      )}
      {c.status === 'approved' && (
        <p className="mt-2 rounded-md bg-emerald-50 px-2.5 py-1.5 text-[10px] leading-5 text-emerald-800">
          تایید شد — {priceFa(c.charge)} به کیف پول شما اضافه شد و در تراکنش‌ها ثبت شد.
        </p>
      )}

      {/* دلیل رد + راهنمای «حالا چه کنم؟» */}
      {c.status === 'rejected' && (
        <div className="mt-2 space-y-1.5">
          <p className="rounded-md bg-red-50 px-2.5 py-1.5 text-[10px] leading-5 text-red-800">
            <span className="font-extrabold">دلیل رد: </span>
            {c.rejectionReason || 'با پشتیبانی هماهنگ کنید.'}
          </p>
          <p className="rounded-md border border-dashed px-2.5 py-1.5 text-[10px] leading-5 text-muted-foreground">
            <span className="font-extrabold text-foreground">حالا چه کار کنید؟ </span>
            صحت شماره کارت، مبلغ واریزی و تصویر فیش را چک کنید و فیش درست را دوباره بفرستید.
            اگر مطمئنید مبلغ واریز شده است، با پشتیبانی تماس بگیرید تا پیگیری شود.
          </p>
        </div>
      )}
    </li>
  );
}

function StatusChip({ status }: { status: MyChargeOrder['status'] }) {
  const map = {
    pending: { icon: Hourglass, text: 'در انتظار تایید', cls: 'bg-amber-100 text-amber-700' },
    approved: { icon: CheckCircle2, text: 'تایید شد', cls: 'bg-emerald-100 text-emerald-700' },
    rejected: { icon: XCircle, text: 'رد شد', cls: 'bg-red-100 text-red-700' },
  } as const;
  const { icon: Icon, text, cls } = map[status];
  return (
    <span className={cn('flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-extrabold', cls)}>
      <Icon size={12} /> {text}
    </span>
  );
}

function StepNo({ n }: { n: number }) {
  return (
    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[10px] font-extrabold text-primary-foreground">
      {toFa(n)}
    </span>
  );
}
