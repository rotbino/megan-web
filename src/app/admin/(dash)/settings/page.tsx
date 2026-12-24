'use client';

/**
 * تنظیمات (فاز A5) — حساب مدیریت جاری:
 *  • اطلاعات حساب + نقش + آخرین ورود
 *  • تغییر رمز عبور خودم (با رمز فعلی — admin/auth/changePassword)
 */

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, KeyRound, Loader2, Palette, Pipette, Settings, ShieldCheck } from 'lucide-react';
import { adminChangePassword, fetchAdminMe, fetchBrandTheme, setBrandTheme } from '@/lib/admin/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { timeAgoFa } from '@/lib/format';

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: me, isLoading } = useQuery({ queryKey: ['admin-me'], queryFn: fetchAdminMe });

  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const changePassword = useMutation({
    mutationFn: () => adminChangePassword(currentPassword, newPassword),
    onSuccess: () => {
      setCurrent('');
      setNew('');
      setConfirm('');
      setError('');
      setDone(true);
      void queryClient.invalidateQueries({ queryKey: ['admin-me'] });
      toast({ description: 'رمز عبور مدیریت تغییر کرد.' });
    },
    onError: (err: Error) => {
      setDone(false);
      setError(err.message);
    },
  });

  const submit = () => {
    setError('');
    setDone(false);
    if (newPassword.length < 8) return setError('رمز جدید باید حداقل ۸ نویسه باشد.');
    if (newPassword !== confirm) return setError('تکرار رمز جدید مطابقت ندارد.');
    changePassword.mutate();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* سربرگ */}
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-md bg-primary/10 text-primary">
          <Settings size={18} />
        </span>
        <div>
          <h1 className="text-base font-extrabold">تنظیمات</h1>
          <p className="text-[11px] text-muted-foreground">حساب مدیریت جاری و امنیت آن</p>
        </div>
      </div>

      {/* اطلاعات حساب */}
      <div className="rounded-lg border bg-card p-4 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
          <ShieldCheck size={15} className="text-verified" />
          حساب مدیریت
        </h2>
        {isLoading || !me ? (
          <div className="space-y-2">
            <Skeleton className="h-6 w-40 rounded-md" />
            <Skeleton className="h-6 w-56 rounded-md" />
          </div>
        ) : (
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
            <div>
              <dt className="text-[11px] text-muted-foreground">نام نمایشی</dt>
              <dd className="text-[13px] font-bold">{me.name}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">نام کاربری</dt>
              <dd className="text-[13px] font-bold" dir="ltr">
                {me.username}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">نقش</dt>
              <dd className="text-[13px] font-bold">
                {me.role === 'SUPER_ADMIN' ? 'مدیر ارشد (SUPER_ADMIN)' : 'ادمین (ADMIN)'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">آخرین ورود</dt>
              <dd className="text-[13px] font-bold">
                {me.lastLoginAt ? timeAgoFa(me.lastLoginAt) : '—'}
              </dd>
            </div>
          </dl>
        )}
        <p className="mt-3 border-t border-border/60 pt-2.5 text-[11px] leading-5 text-muted-foreground">
          مدیریت ادمین‌ها (ایجاد/غیرفعال‌سازی/تعیین رمز) در صفحه «ادمین‌ها» انجام می‌شود — فقط
          برای مدیر ارشد.
        </p>
      </div>

      {/* تغییر رمز */}
      <div className="rounded-lg border bg-card p-4 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
          <KeyRound size={15} className="text-primary" />
          تغییر رمز عبور
        </h2>
        <div className="max-w-sm space-y-3">
          <div className="space-y-1.5">
            <Label className="text-[12px]">رمز عبور فعلی</Label>
            <Input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrent(e.target.value)}
              dir="ltr"
              className="h-9 rounded-md"
              autoComplete="current-password"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-[12px]">رمز عبور جدید (حداقل ۸ نویسه)</Label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNew(e.target.value)}
              dir="ltr"
              className="h-9 rounded-md"
              autoComplete="new-password"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-[12px]">تکرار رمز عبور جدید</Label>
            <Input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              dir="ltr"
              className="h-9 rounded-md"
              autoComplete="new-password"
            />
          </div>
          {error && <p className="text-[11.5px] font-bold text-destructive">{error}</p>}
          {done && (
            <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-[11.5px] font-bold text-emerald-700">
              رمز عبور با موفقیت تغییر کرد.
            </p>
          )}
          <Button
            size="sm"
            className="h-9"
            disabled={changePassword.isPending || !currentPassword || !newPassword || !confirm}
            onClick={submit}
          >
            {changePassword.isPending ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
            تغییر رمز
          </Button>
        </div>
        <p className="mt-3 border-t border-border/60 pt-2.5 text-[11px] leading-5 text-muted-foreground">
          پس از تغییر رمز، نشست‌های دیگر با توکن ۱۲ ساعته تا انقضایشان معتبر می‌مانند — اگر
          رمز در دست دیگران است غیرفعال‌سازی ادمین فوری‌تر است.
        </p>
      </div>

      {/* برندبوک رنگ برند (۲۴-۱۲ — خواستهٔ مالک): «امکان تغییر رنگ برند بزاری
          تا امتحان کنم و ببینم کدام رنگ بهتره — چند برندبوک یکی یکی تست کنم».
          انتخاب = hex در SiteSetting.brandTheme؛ فرانت با اسکریپت بوت تم همان
          hex را می‌ریزد. کش سرور ۳۰ ثانیه → رفرش صفحه = رنگ جدید. */}
      <div className="rounded-lg border bg-card p-4 shadow-sm">
        <h2 className="mb-1 flex items-center gap-2 text-sm font-bold">
          <Palette size={15} className="text-primary" />
          رنگ برند سایت (برندبوک)
        </h2>
        <p className="mb-3 text-[11px] leading-5 text-muted-foreground">
          برندبوک فعال برای «همهٔ» بازدیدکنندگان اعمال می‌شود؛ فیلدهای semantic (سبز موفقیت،
          کهربایی نردبان) در همهٔ برندبوک‌ها یکسان می‌مانند. بعد از انتخاب، صفحه‌های عمومی را
          رفرش کنید تا رنگ جدید دیده شود (کش تا ۳۰ ثانیه).
        </p>
        <BrandThemePicker />
      </div>
    </div>
  );
}

/** انتخابگر برندبوک — کارت‌های رنگ با پیش‌نمایش، انتخاب با یک کلیک */
function BrandThemePicker() {
  const { toast } = useToast();
  const { data, isLoading } = useQuery({
    queryKey: ['brand-theme'],
    queryFn: fetchBrandTheme,
  });
  const [pending, setPending] = useState<string | null>(null);
  // (۲۴-۱۲ خواستهٔ مالک: «امکان انتخاب رنگ دلخواه») — input color + هگز
  // دستی؛ اعتبارسنجی ۶رقمی، ارسال به شکل custom:#RRGGBB
  const [customHex, setCustomHex] = useState('#2563eb');

  const select = (key: string) => {
    setPending(key);
    void setBrandTheme(key)
      .then(() => {
        toast({ description: 'برندبوک فعال شد — سایت بعد از رفرش (تا ۳۰ ثانیه) رنگ جدید را نشان می‌دهد.' });
      })
      .catch((err: Error) => toast({ description: err.message, variant: 'destructive' }))
      .finally(() => setPending(null));
  };

  const applyCustom = () => {
    const hex = customHex.trim();
    if (!/^#?[0-9a-fA-F]{6}$/.test(hex)) {
      toast({ description: 'کد رنگ باید ۶ رقم هگز باشد — مثل #A6234F', variant: 'destructive' });
      return;
    }
    select(`custom:${hex.startsWith('#') ? hex : `#${hex}`}`.toLowerCase());
  };

  if (isLoading || !data) {
    return (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Array.from({ length: 10 }).map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-md" />
        ))}
      </div>
    );
  }

  // برندبوک فعالِ دلخواه — «custom:#a6234f»؛ دایرهٔ رنگ همان هگز است
  const isCustomActive = data.active.startsWith('custom:');

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {data.books.map((b) => {
          const active = data.active === b.key;
          const isPending = pending === b.key;
          return (
            <button
              key={b.key}
              type="button"
              onClick={() => select(b.key)}
              disabled={active || pending != null}
              className={`group relative flex h-16 items-center justify-center rounded-md border transition-all ${
                active
                  ? 'border-primary ring-2 ring-primary/30'
                  : 'border-border hover:border-primary/50'
              }`}
              style={{ background: `${b.primary}12` }}
              aria-pressed={active}
            >
              <span className="flex flex-col items-center gap-1.5">
                <span
                  className="grid size-7 place-items-center rounded-full text-[11px] font-extrabold text-white"
                  style={{ background: b.primary }}
                >
                  {active ? <Check size={14} /> : b.label.slice(0, 1)}
                </span>
                <span className="text-[11px] font-bold leading-4">{b.label}</span>
              </span>
              {isPending && <Loader2 size={13} className="absolute left-2 top-2 animate-spin text-muted-foreground" />}
            </button>
          );
        })}
      </div>

      {/* رنگ دلخواه (۲۴-۱۲ — خواستهٔ مالک): picker مرورگر + هگز دستی.
          پالت (عمق/سافت/خط) سمت سرور از همین هگز ساخته می‌شود. */}
      <div className="rounded-md border bg-muted/30 p-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-bold">
          <Pipette size={14} className="text-primary" />
          رنگ دلخواه
          {isCustomActive && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
              <Check size={11} /> فعال ({data.active})
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(customHex) ? customHex : '#2563eb'}
            onChange={(e) => setCustomHex(e.target.value)}
            aria-label="انتخاب رنگ دلخواه"
            className="h-10 w-12 cursor-pointer rounded-md border border-input bg-card p-1"
            disabled={pending != null}
          />
          <Input
            value={customHex}
            onChange={(e) => setCustomHex(e.target.value)}
            dir="ltr"
            inputMode="text"
            placeholder="#A6234F"
            aria-label="کد رنگ دلخواه"
            className="h-10 w-32 font-num text-sm"
            disabled={pending != null}
          />
          <Button
            type="button"
            size="sm"
            onClick={applyCustom}
            disabled={pending != null}
            className="h-10 rounded-md"
          >
            {pending?.startsWith('custom:') ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            اعمال رنگ دلخواه
          </Button>
        </div>
        <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
          هر رنگی که بخواهید — کد ۶رقمی هگز را انتخاب یا تایپ کنید؛ بقیهٔ پالت (عمق،
          پس‌زمینهٔ ملایم و خط) خودکار از همان رنگ ساخته می‌شود.
        </p>
      </div>
    </div>
  );
}
