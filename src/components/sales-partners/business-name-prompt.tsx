'use client';

/**
 * پرامپت «نام کسب‌وکار» (خواستهٔ مالک ۲۷-۱۲): وقتی کاربر در شبکهٔ یک همکار
 * عضو می‌شود (پروفایلش را ذخیره می‌کند)، اگر نام کسب‌وکارش را در پروفایل
 * نزده باشد از او می‌پرسیم — «اگر کسب‌وکار دارید نامش را وارد کنید».
 * فاز اتصال (۱-۱): فیلد companyName از /users/updateProfile ماندگار می‌شود
 * (همان کلیدی که کاتالوگ/شبکهٔ همکار می‌خواند) + کپی محلی برای نمایش فوری.
 */

import { useState } from 'react';
import { Loader2, Store } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useUpdatePanelProfile } from '@/lib/mock/hooks';
import { useToast } from '@/hooks/use-toast';

const MY_BIZ_KEY = 'imach:sp-my-business-name';

export function readMyBusinessName(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(MY_BIZ_KEY);
  } catch {
    /* noop */
  }
  return null;
}

export function BusinessNamePrompt({ onDone }: { onDone?: () => void }) {
  const { toast } = useToast();
  const updateQ = useUpdatePanelProfile();
  const [value, setValue] = useState('');

  const skip = () => {
    try {
      window.localStorage.setItem(`${MY_BIZ_KEY}:dismissed`, '1');
    } catch {
      /* noop */
    }
    onDone?.();
  };

  const save = () => {
    const v = value.trim();
    if (!v) return;
    updateQ.mutate(
      { companyName: v },
      {
        onSuccess: () => {
          try {
            window.localStorage.setItem(MY_BIZ_KEY, v);
          } catch {
            /* noop */
          }
          toast({ description: 'نام کسب‌وکار شما ذخیره شد.' });
          onDone?.();
        },
        onError: () =>
          toast({ description: 'ذخیره نام کسب‌وکار ناموفق بود — بعداً از پروفایل تکمیلش کنید.', variant: 'destructive' }),
      },
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="نام کسب‌وکار شما"
    >
      <div className="w-full max-w-sm rounded-lg border bg-card p-5 shadow-xl">
        <div className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-md bg-primary/10 text-primary">
            <Store size={19} />
          </span>
          <p className="text-sm font-extrabold">اگر کسب‌وکار دارید، نامش را وارد کنید</p>
        </div>
        <p className="mt-2.5 text-[11px] leading-6 text-muted-foreground">
          همکار فروش با نام کسب‌وکار شما بهتر می‌تواند کالای متناسب برایتان پیدا کند. این نام فقط برای همان
          همکار نمایش داده می‌شود.
        </p>
        <div className="mt-4 space-y-3">
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="مثلاً: سوپرمارکت رضایی / قنادی نیلوفر"
            className="h-11 rounded-md"
            maxLength={60}
            autoFocus
            onKeyDown={(e) => e.key === 'Enter' && save()}
          />
          <div className="flex items-center gap-2">
            <Button className="flex-1 rounded-md" disabled={updateQ.isPending || !value.trim()} onClick={save}>
              {updateQ.isPending ? <Loader2 size={14} className="animate-spin" /> : null}
              ذخیره
            </Button>
            <Button variant="ghost" className="rounded-md text-muted-foreground" onClick={skip}>
              کسب‌وکار ندارم
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
