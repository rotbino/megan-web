'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2 } from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CityPicker, type CityPick } from '@/components/shared/city-picker';
import { readReferralCookie } from '@/components/shared/referral-capture';
import { useLoginSession, useUpdatePanelProfile } from '@/lib/mock/hooks';
import { useAuth } from '@/lib/mock/auth';
import { getTokens } from '@/lib/api/client';
import { resolveAfterAuthDest } from '@/lib/pending-rfq';
import { recordReferralCustomer } from '@/lib/sales-partner';
import { toFa } from '@/lib/format';

/**
 * ورود/ثبت‌نام سه‌مرحله‌ای (خواستهٔ مالک ۰۲-۰۱ — کاهش رهاشدن نیمه‌کار):
 * ۱) شماره موبایل → ورود مستقیم (کاربر رمزدار → مرحله رمز عبور)
 * ۲) فقط نام و نام خانوادگی — یک کارِ ساده، بدون انتخاب
 * ۳) شهر — تک‌کادر جستجو (CityPicker): تایپ نام شهر → انتخاب → استان خودکار.
 *    جایگزین جفتِ دراپ‌داون استان/شهر که برای کاربر سخت بود.
 *
 * پشتیبانی از /register?step=info — ریدایرکت کاربر تازه‌ثبت‌نام‌شده از مودال ورود.
 * بعد از ورود/تکمیل، کاربر بلافاصله به پنل می‌رود (خواسته مالک — بدون دکمه اضافه).
 */
export default function RegisterPage() {
  const router = useRouter();
  const { user, login, refreshUser } = useAuth();
  const [step, setStep] = useState<'phone' | 'password' | 'info' | 'city'>('phone');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  // (۳۰-۱۲ خواستهٔ مالک) دکمهٔ ورود باید با باز‌شدن صفحه‌کلید موبایل بی‌صدا
  // بالای کیبورد بیاید — نه اینکه زیرش قایم شود و کاربر از ادامه منصرف شود
  const submitRef = useRef<HTMLButtonElement>(null);
  const revealSubmit = () => {
    setTimeout(
      () => submitRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
      350,
    );
  };
  // کد معرف (کوکی imach_ref) بی‌صدا در loginWithSession به بک‌اند می‌رود —
  // بدون نمایش به کاربر (خواستهٔ مالک ۱-۱۲ عصر: بدون توضیحات اضافی)

  // مرحله ۲ — فقط نام/نام‌خانوادگی
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');

  // مرحله ۳ — شهرِ تک‌کادره؛ استان درون آن خودکار ست می‌شود
  const [cityPick, setCityPick] = useState<CityPick | null>(null);

  const loginMutation = useLoginSession();
  const profileMutation = useUpdatePanelProfile();

  // ورود عمیق ?step=info — کاربر تازه‌واردشده از مودال ورود
  // window فقط بعد از مونت در دسترس است — الگوی استاندارد هیدریشن
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('step') === 'info' && getTokens()?.accessToken) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- خواندن آدرس مرورگر فقط بعد از مونت ممکن است (ورود عمیق)
        setStep('info');
        if (user?.phone) setPhone(user.phone);
      }
    } catch {
      /* noop */
    }
  }, [user?.phone]);

  // ورود/تکمیل موفق → نیت‌های معلق اجرا می‌شوند به ترتیب:
  // ۱) درخواست خرید صفحه اول → ثبت + پنل خرید ۲) مقصد بنر فروشگاه →
  // /panel/products ۳) ?next= داده‌شده ۴) پنل عمومی
  const [nextDest, setNextDest] = useState('/panel');
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const n = params.get('next');
      // فقط مسیر داخلی — جلوگیری از open-redirect
      if (n && n.startsWith('/') && !n.startsWith('//')) setNextDest(n);
    } catch {
      /* noop */
    }
  }, []);

  useEffect(() => {
    if (!done) return;
    let cancelled = false;
    void (async () => {
      const dest = await resolveAfterAuthDest(nextDest);
      if (!cancelled) router.push(dest);
    })();
    return () => {
      cancelled = true;
    };
  }, [done, nextDest, router]);

  const handleLogin = (withPassword: boolean) => {
    setError('');
    loginMutation.mutate(
      withPassword ? { phone, password } : { phone },
      {
        onSuccess: (res) => {
          if (res.ok && res.user) {
            login(res.user);
            // کاربر جدید → مرحله ۲ (نام)؛ کاربر قبلی → مستقیم به پنل
            if (res.isNewUser) setStep('info');
            else setDone(true);
          } else if (res.requiresPassword) {
            setStep('password'); // کاربر رمز تعیین کرده است
          }
        },
        onError: (err) => setError(err instanceof Error ? err.message : 'ورود ناموفق بود.'),
      },
    );
  };

  const sendPhone = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^09\d{9}$/.test(phone)) {
      setError('شماره موبایل معتبر نیست (مثال: 09123456789)');
      return;
    }
    handleLogin(false);
  };

  const sendPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('رمز عبور حداقل ۶ نویسه است.');
      return;
    }
    handleLogin(true);
  };

  // مرحله ۲ → ۳ — فقط نام؛ انتخاب شهر مرحلهٔ بعد است (خواستهٔ مالک ۰۲-۰۱)
  const submitInfo = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (firstName.trim().length < 2) {
      setError('نام را وارد کنید (حداقل ۲ حرف).');
      return;
    }
    if (lastName.trim().length < 2) {
      setError('نام خانوادگی را وارد کنید (حداقل ۲ حرف).');
      return;
    }
    setStep('city');
  };

  // مرحله ۳ — ثبت نهایی: نام (از مرحله ۲) + شهر و استانِ خودکارِ آن
  const submitCity = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    // رفرش وسط راه / ورود عمیق مستقیم به شهر — نام گم شده → برگرد به مرحله ۲
    if (firstName.trim().length < 2 || lastName.trim().length < 2) {
      setStep('info');
      setError('لطفاً ابتدا نام و نام خانوادگی خود را وارد کنید.');
      return;
    }
    if (!cityPick) {
      setError('شهر خود را از فهرست انتخاب کنید.');
      return;
    }
    try {
      await profileMutation.mutateAsync({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        province_id: cityPick.provinceId,
        city_id: cityPick.cityId,
      });
      // نشست فرانت با نام/مکان جدید به‌روز شود (هدر، منوها)
      await refreshUser();
      // عضویت خودکار در شبکهٔ همکار فروش (خواستهٔ مالک ۲۷-۱۲): ثبت‌نام با
      // لینک دعوت همکار = ذخیرهٔ خودکار پروفایل او = مشتری او.
      const refCode = readReferralCookie();
      if (refCode) {
        void recordReferralCustomer(refCode, {
          name: `${firstName.trim()} ${lastName.trim()}`.trim(),
          phone,
          cityName: cityPick.cityName,
        }).catch(() => undefined);
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ذخیره اطلاعات ناموفق بود — دوباره تلاش کنید.');
    }
  };

  const stepTitle =
    step === 'phone'
      ? 'ورود / ثبت‌نام'
      : step === 'password'
        ? 'رمز عبور'
        : step === 'info'
          ? 'نام شما'
          : 'شهر شما';

  // شاخص گام‌ها — فقط مراحل ثبت‌نام کاربر جدید (۲ و ۳)؛ موبایل گام ۱ است
  const stepIndex = step === 'info' ? 2 : step === 'city' ? 3 : 0;

  return (
    <>
      <Header />
      <main className="flex flex-1 items-center justify-center bg-gradient-to-b from-secondary/60 to-background px-4 py-12">
        <div className="w-full max-w-sm rounded-md border bg-card p-6 shadow-sm">
          {done ? (
            // ورود/تکمیل موفق — لحظه‌ای بعد خودکار به پنل می‌رود (بدون دکمه اضافه)
            <div className="grid place-items-center gap-3 py-10 text-center">
              <Loader2 size={30} className="animate-spin text-primary" />
              <p className="text-sm font-bold">ورود موفق — در حال انتقال به پنل…</p>
            </div>
          ) : (
            <>
              <div className="mb-6 space-y-2 text-center">
                {/* لوگوی آیمچ بالای فرم (خواستهٔ مالک ۱۳-۱۲) — به‌جای آیکون گوشی؛
                    جملهٔ توضیحی زیر آیکون حذف شد، شماره در پلیس‌هولدر اینپوت */}
                <img src="/logo2.svg" alt="آیمچ" width={112} height={44} className="mx-auto h-[40px] w-auto" />
                <h1 className="text-lg font-bold">{stepTitle}</h1>
                {stepIndex > 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    مرحلهٔ {toFa(stepIndex)} از {toFa(3)}{' '}
                    {step === 'info' && '— با این نام در آیمچ شناخته می‌شوید'}
                  </p>
                )}
              </div>

              {step === 'phone' ? (
                <form onSubmit={sendPhone} className="space-y-4">
                  {/* کد معرف از کوکی بی‌صدا به بک‌اند می‌رود (referredById) —
                      بدون نمایش به کاربر: سیاست داخلی به کاربر فاش نمی‌شود
                      (خواستهٔ مالک ۱-۱۲ عصر: بدون توضیحات اضافی، مینیمال) */}
                  <div className="space-y-1.5">
                    <Label htmlFor="phone">شماره موبایل</Label>
                    <Input
                      id="phone"
                      dir="ltr"
                      inputMode="numeric"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="شماره موبایل را وارد کنید"
                      maxLength={11}
                      className="font-num rounded-md text-center text-base tracking-widest"
                      autoFocus
                      autoComplete="tel"
                      onFocus={revealSubmit}
                    />
                  </div>
                  {error && <p className="text-xs text-destructive">{error}</p>}
                  {/* هم‌قدِ اینپوت موبایل — قانون تناسب RULES.md §۱ (h-12 / md:h-13) */}
                  <Button ref={submitRef} type="submit" size="lg" className="h-12 w-full rounded-md md:h-13" disabled={loginMutation.isPending}>
                    {loginMutation.isPending ? <Loader2 className="animate-spin" size={18} /> : null}
                    {loginMutation.isPending ? 'در حال ورود…' : 'ورود به آیمچ'}
                  </Button>
                </form>
              ) : step === 'password' ? (
                <form onSubmit={sendPassword} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="reg-password">رمز عبور</Label>
                    <Input
                      id="reg-password"
                      type="password"
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder=""
                      maxLength={72}
                      className="rounded-md text-center"
                      autoFocus
                      onFocus={revealSubmit}
                    />
                  </div>
                  {loginMutation.isPending && (
                    <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                      <Loader2 size={12} className="animate-spin" /> در حال بررسی…
                    </p>
                  )}
                  {error && <p className="text-center text-xs text-destructive">{error}</p>}
                  {/* هم‌قدِ اینپوت رمز (h-12 / md:h-13) */}
                  <Button ref={submitRef} type="submit" size="lg" className="h-12 w-full rounded-md md:h-13" disabled={loginMutation.isPending}>
                    {loginMutation.isPending ? <Loader2 className="animate-spin" size={18} /> : null}
                    {loginMutation.isPending ? 'در حال بررسی…' : 'ورود'}
                  </Button>
                  <Button variant="ghost" size="sm" className="w-full gap-1 text-muted-foreground" onClick={() => { setStep('phone'); setPassword(''); setError(''); }}>
                    <ArrowRight size={14} />
                    تغییر شماره موبایل
                  </Button>
                </form>
              ) : step === 'info' ? (
                /* ─── مرحله ۲ — فقط نام (خواستهٔ مالک ۰۲-۰۱) ─── */
                <form onSubmit={submitInfo} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="first-name">نام <span className="text-red-500">*</span></Label>
                    <Input
                      id="first-name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      maxLength={60}
                      autoFocus
                      onFocus={revealSubmit}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="last-name">نام خانوادگی <span className="text-red-500">*</span></Label>
                    <Input
                      id="last-name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      maxLength={60}
                      onFocus={revealSubmit}
                    />
                  </div>
                  {error && <p className="text-xs text-destructive">{error}</p>}
                  <Button ref={submitRef} type="submit" size="lg" className="h-12 w-full rounded-md md:h-13">
                    ادامه
                    <ArrowLeft size={17} />
                  </Button>
                </form>
              ) : (
                /* ─── مرحله ۳ — شهر با جستجو، استان خودکار (خواستهٔ مالک ۰۲-۰۱) ─── */
                <form onSubmit={submitCity} className="space-y-4">
                  <CityPicker value={cityPick} onChange={setCityPick} autoFocus />

                  {error && <p className="text-xs text-destructive">{error}</p>}

                  <Button
                    ref={submitRef}
                    type="submit"
                    size="lg"
                    className="h-12 w-full rounded-md md:h-13"
                    disabled={profileMutation.isPending}
                  >
                    {profileMutation.isPending ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle2 size={17} />}
                    {profileMutation.isPending ? 'در حال ذخیره…' : 'ذخیره و ورود به آیمچ'}
                  </Button>

                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full gap-1 text-muted-foreground"
                    onClick={() => { setStep('info'); setError(''); }}
                  >
                    <ArrowRight size={14} />
                    ویرایش نام
                  </Button>

                  <p className="text-center text-[11px] leading-5 text-muted-foreground">
                    استان و شهر شما در ثبت آگهی خرید/فروش به‌صورت پیش‌فرض انتخاب می‌شود و هر وقت بخواهید قابل تغییر است.
                  </p>
                </form>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
