'use client';

/**
 * نوار قرمز تپش‌دارِ امنیت حساب (خواستهٔ مالک ۱-۲ نهایی — کم‌اصطکاک‌ترین حالت).
 *
 * هیچ اجباری در کار نیست — کاربر آزادانه در پنل کار می‌کند (محتوای پنل هرگز
 * قفل نمی‌شود)؛ فقط همین نوار در بالای همهٔ صفحات پنل، با تپش ملایم (نه آنقدر
 * آرام که بی‌تفاوت شود، نه آنقدر تند که روی اعصاب باشد — soft-blink ۲.۴s)،
 * یادآور امنیت حساب است. دو حالت دارد:
 *
 * ۱) دعوت‌شدهٔ رمزموقت: با کلیک روی لینک دعوت، سیستم برایش رمز موقت ۴ رقمی
 *    ساخته (tempPassword) و همین نوار آن را به خودش نشان می‌دهد:
 *    «رمز عبور موقت شما ۲۶۷۵ می‌باشد؛ برای امنیت حساب خود همین الان رمز
 *    عبور خود را تغییر دهید.» — اگر عوضش نکند، دفعات بعد هم با همین رمزِ
 *    نوار وارد می‌شود. موبایلش هم تایید شده است (لینک دعوت = مالک شماره).
 * ۲) بی‌رمز (ورود خودشود مثل گوگل — جدید یا قدیم): «جهت امنیت حساب خود همین
 *    الان برای حساب خود رمز عبور تعیین کنید.» — با سشن موقت وارد شده و
 *    فعلاً رمزی ندارد؛ موبایلش هم تایید نشده می‌ماند.
 *
 * کلیک روی نوار → مودال (موبایل: بات‌شیت / دسکتاپ: مودال مرکزی):
 *  • شمارهٔ موبایل مشتری درشت بالای فرم (در حالت تعیین، با مداد ویرایش —
 *    خواستهٔ مالک ۱-۱۱ برای غلط تایپیِ ورود سشن؛ در حالت دعوت شماره تایید
 *    شده است و بدون مداد نمایش داده می‌شود).
 *  • رمز دلخواه + تکرار — بدون پرسیدن رمز فعلی (رمز موقت را خود نوار به
 *    او نشان می‌دهیم؛ بک‌اند برای رمز موقت گیتِ رمز فعلی را رد می‌کند).
 *  • پس از موفقیت کاربر بیرون نمی‌رود (خواستهٔ مالک ۱-۱۲ عصر): توکن تازه
 *    در همان پاسخ جایگزین می‌شود، پروفایل تازه می‌شود و نوار همان لحظه
 *    کنار می‌رود + اعلان «رمز عبور شما تغییر کرد/تعیین شد».
 *
 * منطق: SessionUser.hasPassword + SessionUser.tempPassword (پروفایل بک‌اند —
 * has_password/temp_password). رمز حقیقی = بدون نوار.
 */

import { useState } from 'react';
import { Check, KeyRound, Loader2, Pencil, ShieldAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { BottomSheet } from '@/components/shared/bottom-sheet';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/lib/mock/auth';
import { useSetPassword } from '@/lib/mock/hooks';

const PHONE_RE = /^09\d{9}$/;

export function PasswordBanner() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const mutation = useSetPassword();

  /** حالت ۱ (تغییر): دعوت‌شده‌ای که رمزش هنوز موقتِ سیستم است */
  const tempPassword = user?.tempPassword ?? null;
  const isChange = tempPassword !== null;
  /** حالت ۲ (تعیین): بی‌رمز. رمز حقیقی → هیچ نوار. */
  const show = Boolean(user && (isChange || !user.hasPassword));

  if (!show || !user) return null;

  // شمارهٔ مؤثر — تا وقتی ویرایش نشده همان شمارهٔ نشست است
  const effectivePhone = phoneDraft || user.phone;
  const phoneChanged = effectivePhone !== user.phone;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!PHONE_RE.test(effectivePhone)) {
      setError('شماره موبایل معتبر نیست (مثل 09123456789).');
      return;
    }
    if (password.length < 6) {
      setError('رمز عبور باید حداقل ۶ نویسه باشد.');
      return;
    }
    if (password !== confirm) {
      setError('تکرار رمز عبور با رمز عبور یکسان نیست.');
      return;
    }
    try {
      // بدون currentPassword — رمز موقت سیستم است و بک‌اند گیتش را رد می‌کند
      await mutation.mutateAsync({
        password,
        // شمارهٔ ویرایش‌شده فقط وقتی فرستاده می‌شود که واقعاً عوض شده است
        newPhone: phoneChanged ? effectivePhone : undefined,
      });
      // موفق — بی‌خروج (خواستهٔ مالک ۱-۱۲ عصر): توکن تازه در setPasswordRemote
      // جایگزین شده؛ پروفایل تازه → hasPassword=true و tempPassword=null →
      // نوار همین لحظه کنار می‌رود.
      setOpen(false);
      setPassword('');
      setConfirm('');
      toast({ title: isChange ? 'رمز عبور شما تغییر کرد.' : 'رمز عبور شما تعیین شد.' });
      await refreshUser();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعیین رمز عبور ناموفق بود — دوباره تلاش کنید.');
    }
  };

  /** فرم مودال — با پسوند شناسهٔ یکتا رندر می‌شود چون بات‌شیت موبایل و مودال
   *  دسکتاپ هم‌زمان در DOM هستند (هرکدام روی صفحهٔ دیگری پنهان) و id
   *  تکراری مجاز HTML نیست */
  const formBody = (idSuffix: string) => (
    <form onSubmit={submit} className="space-y-4">
      {/* پیام نوار — جملهٔ همان حالت؛ ساده و کوتاه */}
      <p
        className="flex items-center gap-2 rounded-md bg-destructive/10 px-3 py-2.5 text-xs font-bold leading-5 text-destructive"
        role="alert"
      >
        <ShieldAlert size={16} className="shrink-0" aria-hidden />
        {isChange ? (
          <span>
            برای امنیت حساب خود، همین الان رمز عبور خود را تغییر دهید — جایگزین رمز موقت{' '}
            <span dir="ltr" className="font-num tracking-widest">
              {tempPassword}
            </span>{' '}
            می‌شود.
          </span>
        ) : (
          <span>جهت امنیت حساب خود، همین الان برای حساب خود رمز عبور تعیین کنید.</span>
        )}
      </p>

      {/* شماره موبایل مشتری — درشت، دقیقاً بالای باکس رمز (خواستهٔ مالک)؛
          مداد ویرایش فقط در حالت تعیین (غلط تایپی ورود سشن) — دعوتی شماره‌اش
          تاییدشده است و بدون مداد نمایش می‌شود */}
      <div className="rounded-lg border bg-secondary/50 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-muted-foreground">شماره موبایل شما</span>
          {!isChange ? (
            !editingPhone ? (
              <button
                type="button"
                onClick={() => {
                  setPhoneDraft(user.phone);
                  setEditingPhone(true);
                }}
                aria-label="ویرایش شماره موبایل"
                title="ویرایش شماره موبایل"
                className="flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              >
                <Pencil size={15} />
              </button>
            ) : (
              <span className="flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setEditingPhone(false)}
                  aria-label="تایید شماره موبایل"
                  title="تایید شماره موبایل"
                  className="flex size-9 items-center justify-center rounded-md text-success-deep transition-colors hover:bg-success-soft"
                >
                  <Check size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPhoneDraft(user.phone);
                    setEditingPhone(false);
                  }}
                  aria-label="انصراف از ویرایش"
                  title="انصراف از ویرایش"
                  className="flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <X size={16} />
                </button>
              </span>
            )
          ) : null}
        </div>
        {!editingPhone ? (
          <p
            dir="ltr"
            className="mt-0.5 text-center font-num text-xl font-extrabold tracking-widest text-foreground"
          >
            {effectivePhone}
          </p>
        ) : (
          <Input
            dir="ltr"
            inputMode="numeric"
            value={phoneDraft}
            onChange={(e) => setPhoneDraft(e.target.value.replace(/[^\d]/g, ''))}
            placeholder="0912…"
            maxLength={11}
            autoFocus
            aria-label="شماره موبایل"
            className="mt-1.5 rounded-md text-center font-num text-base tracking-widest"
          />
        )}
        {editingPhone && (
          <p className="mt-1.5 text-center text-[10px] leading-4 text-muted-foreground">
            رمز عبور برای همین شمارهٔ جدید تعیین می‌شود و دفعهٔ بعد با آن وارد می‌شوید.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`panel-password-${idSuffix}`}>{isChange ? 'رمز عبور جدید' : 'رمز عبور'}</Label>
        <Input
          id={`panel-password-${idSuffix}`}
          type="password"
          dir="ltr"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="حداقل ۶ نویسه"
          maxLength={72}
          className="rounded-md"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`panel-password-confirm-${idSuffix}`}>تکرار رمز عبور</Label>
        <Input
          id={`panel-password-confirm-${idSuffix}`}
          type="password"
          dir="ltr"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="تکرار رمز عبور"
          maxLength={72}
          className="rounded-md"
        />
      </div>
      {error && <p className="text-xs leading-5 text-destructive font-num">{error}</p>}
      {/* هم‌قدِ اینپوت‌های فرم — قانون تناسب RULES.md §۱ (h-12 / md:h-13) */}
      <Button
        type="submit"
        size="lg"
        className="h-12 w-full rounded-md md:h-13"
        disabled={mutation.isPending}
      >
        {mutation.isPending ? <Loader2 className="animate-spin" size={18} /> : <KeyRound size={17} />}
        {mutation.isPending ? 'در حال ذخیره…' : isChange ? 'تغییر رمز عبور' : 'تعیین رمز عبور'}
      </Button>
    </form>
  );

  const modalTitle = isChange ? 'تغییر رمز عبور' : 'تعیین رمز عبور پنل';

  return (
    <>
      {/* نوار قرمز تپش‌دار — یادآور ملایمِ همیشگی (top-14 = هم‌قدِ هدر موبایل
          ۵۶px جدید — خواسته مالک ۷-۱۱ دور هفدهم) */}
      <div
        className="animate-soft-blink sticky top-14 z-20 bg-red-600 text-white shadow-sm lg:top-0"
        role="alert"
        aria-live="polite"
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-2.5">
          <p className="flex min-w-0 items-center gap-2 text-xs font-bold leading-5 sm:text-[13px]">
            <ShieldAlert size={17} className="shrink-0" aria-hidden />
            <span className="min-w-0">
              {isChange ? (
                <>
                  رمز عبور موقت شما{' '}
                  <span dir="ltr" className="mx-0.5 rounded bg-white/20 px-1.5 py-0.5 font-num tracking-widest">
                    {tempPassword}
                  </span>{' '}
                  می‌باشد؛ برای امنیت حساب خود همین الان رمز عبور خود را تغییر دهید.
                </>
              ) : (
                <>جهت امنیت حساب خود همین الان برای حساب خود رمز عبور تعیین کنید.</>
              )}
            </span>
          </p>
          <Button
            size="sm"
            variant="secondary"
            className="h-7 gap-1.5 rounded-sm px-3 text-[11px] font-bold text-red-700 hover:bg-white/90"
            onClick={() => setOpen(true)}
          >
            <KeyRound size={13} />
            {isChange ? 'تغییر رمز عبور' : 'تعیین رمز عبور'}
          </Button>
        </div>
      </div>

      {/* موبایل — بات‌شیت پایین‌رونده (قانون §۲) */}
      <BottomSheet open={open} onClose={() => setOpen(false)} title={modalTitle}>
        <div className="p-1">{formBody('sheet')}</div>
      </BottomSheet>

      {/* دسکتاپ — مودال مرکزی */}
      {open && (
        <div
          className="fixed inset-0 z-[60] hidden items-center justify-center p-4 nav-desktop:flex"
          role="dialog"
          aria-modal="true"
          aria-label={modalTitle}
        >
          <div className="animate-sheet-fade absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative w-full max-w-sm rounded-xl bg-card p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-border/70 pb-3">
              <h2 className="text-base font-bold">{modalTitle}</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="بستن"
                className="flex size-8 items-center justify-center rounded-lg text-foreground hover:bg-accent"
              >
                <X size={20} />
              </button>
            </div>
            {formBody('desktop')}
          </div>
        </div>
      )}
    </>
  );
}
