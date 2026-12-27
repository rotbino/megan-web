'use client';

/**
 * مودال نردبان (۲۸-۱۲ — دو مسیر):
 *
 * ۱. سهمیهٔ رایگان بستهٔ اشتراک: دارندگان بستهٔ فعال در هر ماهِ اشتراک
 *    سهمیهٔ نردبان رایگان دارند (برنزی ۱ / نقره‌ای ۲ / طلایی ۳). اگر
 *    باقی‌مانده باشد، چیپ «رایگان این ماه» پیش‌فرض انتخاب شده است و
 *    دکمهٔ اصلی «نردبان رایگان» است — بدون کسر از کیف پول.
 * ۲. مسیر پرداختی: ۱ تا ۴ ماه × قیمت ماهانه از کیف پول
 *    (wallet/ladderProduct). موجودی ناکافی → مودال شارژ کارت‌به‌کارت.
 *
 * اتمام سهمیه (دارندهٔ بسته): پیام عین خواستهٔ مالک — «شما نردبان رایگان
 * خود را در این ماه استفاده کرده‌اید — برای نردبان بیشتر، کیف پول خود را
 * شارژ کنید.»
 */

import { useState } from 'react';
import { BadgeCheck, Gift, TrendingUp, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { NeedPackageModal } from '@/components/shared/need-package-modal';
import { useLadderProduct, useMyPackage } from '@/lib/mock/hooks';
import { useToast } from '@/hooks/use-toast';
import { LADDER_MAX_MONTHS, LADDER_MONTHLY_PRICE, ladderMonthsLabel } from '@/lib/mock/data';
import { priceFa, toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

export function LadderPayDialog({
  product,
  balance,
  onClose,
}: {
  /** آگهی هدف — null یعنی بسته */
  product: { id: number; productName: string } | null;
  /** موجودی کیف پول کاربر */
  balance: number;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const ladder = useLadderProduct();
  const { data: myPackage } = useMyPackage();

  /** سهمیهٔ نردبان رایگان ماه جاری — ۰ = بدون بسته/بدون سهمیه */
  const quota = myPackage?.features.ladder ?? {
    quotaMonthly: 0,
    usedThisMonth: 0,
    leftThisMonth: 0,
    windowEndsAt: null as string | null,
  };
  const hasFreeQuota = quota.leftThisMonth > 0;

  const [useFree, setUseFree] = useState(true);
  const [ladderMonths, setLadderMonths] = useState(1);
  // الگوی همیشگی ۱-۱۱: موجودی ناکافی برای نردبان → مودال شارژ
  const [needWalletMsg, setNeedWalletMsg] = useState<string | null>(null);

  // ریست انتخاب‌ها هنگام باز شدن مودال — الگوی «تنظیم state حین رندر»
  const [wasOpen, setWasOpen] = useState(Boolean(product));
  if (Boolean(product) !== wasOpen) {
    setWasOpen(Boolean(product));
    if (product) {
      setUseFree(hasFreeQuota);
      setLadderMonths(1);
    }
  }

  const ladderCost = LADDER_MONTHLY_PRICE * ladderMonths;
  const canPayLadder = balance >= ladderCost;

  const payFree = () =>
    ladder.mutate(
      { productId: product!.id, useFreeQuota: true },
      {
        onSuccess: (res) => {
          toast({
            description: `نردبان رایگان «${product?.productName}» فعال شد — اعتبار یک ماه${typeof res.quotaLeft === 'number' ? `؛ ${toFa(res.quotaLeft)} سهمیهٔ رایگان این ماه باقی مانده` : ''}.`,
          });
          onClose();
        },
        onError: (err: Error) => toast({ description: err.message, variant: 'destructive' }),
      },
    );

  const payFromWallet = () =>
    ladder.mutate(
      { productId: product!.id, months: ladderMonths },
      {
        onSuccess: () => {
          toast({
            description: `نردبان «${product?.productName}» برای ${ladderMonthsLabel(ladderMonths)} فعال شد — ${priceFa(ladderCost)} از کیف پول کسر شد.`,
          });
          onClose();
        },
        onError: (err: Error) => toast({ description: err.message, variant: 'destructive' }),
      },
    );

  return (
    <>
      <Dialog
        open={Boolean(product)}
        onOpenChange={(o) => {
          if (!o) onClose();
        }}
      >
        <DialogContent className="rounded-lg sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-start">نردبان آگهی</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 text-sm">
            <p className="flex items-center gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3.5 py-3 text-xs font-bold leading-5 text-primary">
              <TrendingUp size={16} className="shrink-0" />
              آگهی های نردبان شده حتی بالاتر از آگهی های ویژه قرار می گیرند.
            </p>

            {/* سهمیهٔ رایگان بسته — فقط دارندگان بستهٔ فعال با باقی‌مانده */}
            {hasFreeQuota ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-700">
                    <Gift size={15} className="shrink-0" />
                    نردبان رایگان بستهٔ اشتراک شما
                  </span>
                  <span className="font-num text-[11px] font-bold text-emerald-700">
                    {toFa(quota.leftThisMonth)} از {toFa(quota.quotaMonthly)} مانده
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setUseFree(true)}
                  aria-pressed={useFree}
                  className={cn(
                    'mt-2.5 flex w-full cursor-pointer items-center justify-between rounded-lg border-2 px-3 py-2.5 text-start transition-colors',
                    useFree
                      ? 'border-emerald-500 bg-emerald-50'
                      : 'border-border bg-card hover:border-emerald-300',
                  )}
                >
                  <span className="flex items-center gap-1.5 text-xs font-extrabold">
                    نردبان یک‌ماهه رایگان
                    {useFree && <BadgeCheck size={15} className="text-emerald-600" />}
                  </span>
                  <span className="font-num text-[11px] font-bold text-emerald-700">۰ تومان</span>
                </button>
                <p className="mt-1.5 text-[10px] leading-5 text-emerald-800/80">
                  از سهمیهٔ ماه جاری بستهٔ {myPackage?.planTitle ?? 'ویژه'} شما کسر می‌شود؛ در ماه‌های بعد دوباره شارژ می‌شود.
                </p>
              </div>
            ) : quota.quotaMonthly > 0 ? (
              /* دارندهٔ بسته ولی سهمیهٔ این ماه تمام — پیام عین خواستهٔ مالک */
              <p className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-[11px] font-bold leading-5 text-amber-800">
                <Wallet size={15} className="shrink-0" />
                شما نردبان رایگان خود را در این ماه استفاده کرده‌اید — برای نردبان بیشتر، کیف پول خود را شارژ کنید.
              </p>
            ) : null}

            {/* انتخاب مدت پرداختی — چیپ‌های ۱ تا ۴ ماه */}
            <div>
              <p className="mb-2 flex items-center justify-between gap-2 text-xs font-bold">
                <span>یا نردبان پرداختی از کیف پول:</span>
                {hasFreeQuota && (
                  <button
                    type="button"
                    onClick={() => setUseFree(false)}
                    className={cn(
                      'cursor-pointer rounded-full px-2.5 py-1 text-[10.5px] font-bold transition-colors',
                      !useFree
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/70',
                    )}
                  >
                    انتخاب مدت
                  </button>
                )}
              </p>
              <div
                className="grid grid-cols-4 gap-2"
                role="radiogroup"
                aria-label="مدت نردبان پرداختی"
              >
                {Array.from({ length: LADDER_MAX_MONTHS }, (_, i) => i + 1).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={!useFree && ladderMonths === m}
                    onClick={() => {
                      setUseFree(false);
                      setLadderMonths(m);
                    }}
                    className={cn(
                      'flex cursor-pointer flex-col items-center rounded-lg border-2 px-2 py-2.5 text-center transition-colors',
                      !useFree && ladderMonths === m
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-card hover:border-primary/40',
                    )}
                  >
                    <span className="text-xs font-extrabold">{ladderMonthsLabel(m)}</span>
                    <span className="mt-1 font-num text-[10px] text-muted-foreground">
                      {priceFa(LADDER_MONTHLY_PRICE * m)}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
                هر ماه نردبان {priceFa(LADDER_MONTHLY_PRICE)} تومان است — پیش‌فرض یک ماه، حداکثر چهار ماه
              </p>
            </div>

            <div className="rounded-md bg-secondary/70 p-3">
              <p className="text-xs text-muted-foreground">
                هزینه نردبان {ladderMonthsLabel(ladderMonths)} این محصول
              </p>
              <p className="font-num mt-1 text-base font-extrabold">
                {useFree && hasFreeQuota ? 'رایگان (سهمیهٔ بسته)' : priceFa(ladderCost)}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {product?.productName} — {ladderMonthsLabel(useFree && hasFreeQuota ? 1 : ladderMonths)} ({toFa((useFree && hasFreeQuota ? 1 : ladderMonths) * 30)} روز)
              </p>
            </div>

            {/* (۲۴-۱۲ — خواستهٔ مالک) یادآوری: آگهی با قیمت منقضی حتی با نردبان/ویژه
                پایین می‌رود — آگهیِ اعتبار‌دار قیمت همیشه بالاتر از نردبانِ منقضی است */}
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-800">
              بعد از نردبان کردن هم قیمت‌هایتان را همیشه به‌روز نگه دارید — آگهی با قیمت منقضی حتی با نردبان
              پایین‌تر از آگهی‌های با قیمت معتبر نمایش داده می‌شود.
            </p>

            <div className="flex items-center justify-between rounded-md border p-3">
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Wallet size={14} /> موجودی کیف پول
              </span>
              <span className="font-num text-sm font-extrabold">{priceFa(balance)}</span>
            </div>

            {useFree && hasFreeQuota ? (
              /* دکمهٔ مسیر رایگان — بدون کسر */
              <Button className="w-full rounded-md" disabled={ladder.isPending} onClick={payFree}>
                {ladder.isPending ? 'در حال فعال‌سازی…' : 'نردبان رایگان (یک ماه)'}
              </Button>
            ) : canPayLadder ? (
              <Button
                className="w-full rounded-md"
                disabled={ladder.isPending}
                onClick={payFromWallet}
              >
                {ladder.isPending ? 'در حال پرداخت…' : 'پرداخت از کیف پول'}
              </Button>
            ) : (
              <div className="space-y-2">
                <p className="rounded-md bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-700">
                  موجودی کیف پول برای نردبان {ladderMonthsLabel(ladderMonths)} کافی نیست — برای این گزینه{' '}
                  {priceFa(ladderCost)} شارژ لازم دارید.
                </p>
                <Button
                  className="w-full rounded-md"
                  onClick={() => {
                    // الگوی همیشگی: پیام داخل مودال شارژ؛ دیالوگ نردبان بسته می‌شود
                    setNeedWalletMsg(
                      `موجودی کیف پول شما برای نردبان ${ladderMonthsLabel(ladderMonths)} «${product?.productName}» کافی نیست — ${priceFa(ladderCost)} شارژ لازم دارید (موجودی فعلی: ${priceFa(balance)}).`,
                    );
                    onClose();
                  }}
                >
                  <Wallet size={15} /> شارژ کیف پول و پرداخت
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* الگوی همیشگی ۱-۱۱: کمبود شارژ نردبان → مودال شارژ */}
      {needWalletMsg && (
        <NeedPackageModal
          open
          onClose={() => setNeedWalletMsg(null)}
          kind="wallet"
          message={needWalletMsg}
          ctaLabel="شارژ کیف پول"
        />
      )}
    </>
  );
}
