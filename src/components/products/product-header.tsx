'use client';

/**
 * (۳۰-۱۲ خواستهٔ مالک) هدر اختصاصی صفحهٔ جزئیات محصول — «در هدرِ صفحهٔ
 * جزئیات، هدر آیمچِ دارای باکس سرچ لازم نیست؛ عنوان محصول بیاد و به‌جای
 * آیکون اعلان، لینک اشتراک‌گذاری بیاد که برنامه‌های اشتراک‌گذاری را برای
 * به‌اشتراک‌گذاری لینک صفحه باز می‌کند».
 *
 *  • راست: دکمهٔ بازگشت (history، فالبک /product-list)
 *  • میانه: عنوان آگهی truncate شده (فونتم بولد)
 *  • چپ: دکمهٔ اشتراک‌گذاری — موبایل Web Share بومی (واتساپ/تلگرام/… خود
 *    گوشی همراه با لینک صفحه)؛ دسکتاپ کپی لینک + توست
 * چسبان، هم‌قد هدر اصلی (h-14)؛ جای زنجیرهٔ بردکرامبِ صفحه را می‌گیرد.
 */

import { useState } from 'react';
import { ArrowRight, Check, Share2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export function ProductHeader({ title, url }: { title: string; url: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back();
    else router.push('/product-list');
  };

  const share = async () => {
    const full = url.startsWith('http') ? url : `${window.location.origin}${url}`;
    // شیت اشتراک‌گذاری بومی — لینک صفحه همیشه همراه متن می‌رود
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, url: full });
        return;
      } catch {
        return; // کاربر شیت را بست
      }
    }
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      toast({ description: 'لینک آگهی کپی شد.' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ description: 'کپی لینک ممکن نشد.', variant: 'destructive' });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 lg:px-6">
        <button
          type="button"
          onClick={goBack}
          aria-label="بازگشت"
          title="بازگشت"
          className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <ArrowRight size={20} />
        </button>
        <p className="min-w-0 flex-1 truncate text-sm font-extrabold leading-5 sm:text-base" title={title}>
          {title}
        </p>
        <button
          type="button"
          onClick={share}
          aria-label="اشتراک‌گذاری آگهی"
          title="اشتراک‌گذاری لینک آگهی"
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-primary',
            copied && 'text-primary',
          )}
        >
          {copied ? <Check size={19} strokeWidth={2.4} /> : <Share2 size={19} strokeWidth={2.2} />}
        </button>
      </div>
    </header>
  );
}
