'use client';

/**
 * صفحهٔ ورود مخصوص دعوت (/invite-login — خواستهٔ مالک ۱-۱۲ شب):
 * فروشنده‌ای که از-قبل در آیمچ ثبت‌نام شده، لینکِ «ارسال لینک پنل» بازاریاب را
 * (با ?ref=کد دعوت) باز می‌کند → این صفحه بالا می‌آید؛ کد دعوت از URL در
 * کوکی چند-ماههٔ مرورگرش ذخیره شده (ReferralCapture سراسری) و همین‌جا با
 * شمارهٔ خودش و رمز موقت وارد می‌شود → صفحهٔ خوش‌آمد با راهنمای آیمپورت.
 *
 * کاربر جدید هم همین‌جا می‌افتد → مرحلهٔ اطلاعات /register (next=این خوش‌آمد).
 */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, KeyRound, Loader2, Smartphone, UserRoundCheck } from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { readReferralCookie } from '@/components/shared/referral-capture';
import { useLoginSession } from '@/lib/mock/hooks';
import { useAuth } from '@/lib/mock/auth';
import { toFa } from '@/lib/format';

/** پس از ورود — صفحهٔ توضیحات اولیهٔ دعوت‌شده (خواستهٔ مالک) */
const WELCOME_DEST = '/invite-welcome';

export default function InviteLoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [step, setStep] = useState<'phone' | 'password'>('phone');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  // کد دعوت از کوکی (چند لحظه پس از لود، ?ref= توسط ReferralCapture ذخیره شده).
  // نکته: افکت این صفحه (فرزند) قبل از افکت ReferralCapture (پدر/لیاوت) اجرا
  // می‌شود — پس در لودِ مستقیم، اول کوکی را می‌خوانیم و نبود از خود URL ?ref=
  const [referrerCode, setReferrerCode] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- کوکی/آدرس مرورگر فقط بعد از مونت
    try {
      const fromCookie = readReferralCookie();
      const fromUrl = new URLSearchParams(window.location.search).get('ref');
      const v = fromCookie ?? (/^\d{3,8}$/.test(fromUrl ?? '') ? fromUrl : null);
      setReferrerCode(v);
    } catch {
      /* noop */
    }
  }, []);

  const loginMutation = useLoginSession();

  const handleLogin = (withPassword: boolean) => {
    setError('');
    loginMutation.mutate(
      withPassword ? { phone, password } : { phone },
      {
        onSuccess: (res) => {
          if (res.ok && res.user) {
            login(res.user);
            if (res.isNewUser) {
              // ثبت‌نام تازه → تکمیل اطلاعات، بعد خوش‌آمد دعوت
              router.push(`/register?step=info&next=${encodeURIComponent(WELCOME_DEST)}`);
            } else {
              setDone(true);
              router.push(WELCOME_DEST);
            }
          } else if (res.requiresPassword) {
            setStep('password');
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
    if (password.length < 4) {
      setError('رمز عبور خود را وارد کنید.');
      return;
    }
    handleLogin(true);
  };

  return (
    <>
      <Header />
      <main className="flex flex-1 items-center justify-center bg-gradient-to-b from-secondary/60 to-background px-4 py-12">
        <div className="w-full max-w-sm rounded-md border bg-card p-6 shadow-sm">
          {done ? (
            <div className="grid place-items-center gap-3 py-10 text-center">
              <Loader2 size={30} className="animate-spin text-primary" />
              <p className="text-sm font-bold">ورود موفق — در حال انتقال…</p>
            </div>
          ) : (
            <>
              <div className="mb-6 space-y-2 text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-md bg-primary/10 text-primary">
                  {step === 'password' ? <KeyRound size={22} /> : <Smartphone size={22} />}
                </span>
                <h1 className="text-lg font-bold">ورود دعوت‌شدگان به آیمچ</h1>
                <p className="text-xs leading-5 text-muted-foreground">
                  {step === 'phone'
                    ? 'با همان شمارهٔ موبایلی که کارشناس فروش ما باهاتون تماس گرفت، وارد شوید.'
                    : `رمز موقت/عبور خود را برای ${phone} وارد کنید.`}
                </p>
              </div>

              {step === 'phone' ? (
                <form onSubmit={sendPhone} className="space-y-4">
                  {referrerCode && (
                    <p className="flex items-center gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs leading-5 text-foreground/80">
                      <UserRoundCheck size={15} className="shrink-0 text-primary" />
                      شما با کد دعوت <b className="font-num">{toFa(referrerCode)}</b> وارد شده‌اید؛
                      بعد از ورود، دعوت‌کنندهٔ شما ثبت می‌شود.
                    </p>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-phone">شماره موبایل</Label>
                    <Input
                      id="invite-phone"
                      dir="ltr"
                      inputMode="numeric"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ''))}
                      placeholder="0912…"
                      maxLength={11}
                      className="font-num rounded-md text-center text-base tracking-widest"
                      autoFocus
                      autoComplete="tel"
                    />
                  </div>
                  {error && <p className="text-xs text-destructive">{error}</p>}
                  <Button type="submit" size="lg" className="h-12 w-full rounded-md md:h-13" disabled={loginMutation.isPending}>
                    {loginMutation.isPending ? <Loader2 className="animate-spin" size={18} /> : null}
                    {loginMutation.isPending ? 'در حال ورود…' : 'ورود به آیمچ'}
                  </Button>
                </form>
              ) : (
                <form onSubmit={sendPassword} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-password">رمز عبور</Label>
                    <Input
                      id="invite-password"
                      type="password"
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="rounded-md text-center"
                      autoFocus
                    />
                  </div>
                  {loginMutation.isPending && (
                    <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                      <Loader2 size={12} className="animate-spin" /> در حال بررسی…
                    </p>
                  )}
                  {error && <p className="text-center text-xs text-destructive">{error}</p>}
                  <Button type="submit" size="lg" className="h-12 w-full rounded-md md:h-13" disabled={loginMutation.isPending}>
                    {loginMutation.isPending ? <Loader2 className="animate-spin" size={18} /> : null}
                    {loginMutation.isPending ? 'در حال بررسی…' : 'ورود'}
                  </Button>
                  <Button variant="ghost" size="sm" className="w-full gap-1 text-muted-foreground" onClick={() => { setStep('phone'); setPassword(''); setError(''); }}>
                    <ArrowRight size={14} />
                    تغییر شماره موبایل
                  </Button>
                </form>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
