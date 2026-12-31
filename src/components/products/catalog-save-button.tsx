'use client';

/**
 * دکمهٔ «ذخیره کاتالوگ» روی صفحهٔ کاتالوگ کاربر (خواسته مالک ۱۰-۱۱
 * + بازنگری). کاتالوگ فروشنده همان صفحهٔ عمومی اوست؛ هر کاربر واردشده
 * می‌تواند آن را در «کاتالوگ های ذخیره شده» پنل خودش ذخیره کند — مهمان →
 * مودال ورود با نیات ذخیره (ابزار جذب کاربر جدید). خود فروشنده دکمه را
 * نمی‌بیند (کاتالوگ خودش را که ذخیره نکند).
 */

import { Bookmark, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/mock/auth';
import { useCatalogSaved, useToggleCatalogSave } from '@/lib/mock/hooks';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export function CatalogSaveButton({
  sellerUserName,
  className,
  label,
  variant = 'default',
}: {
  /** userName فروشندهٔ صاحب کاتالوگ — کلید ذخیره در بک‌اند */
  sellerUserName: string;
  className?: string;
  label?: string;
  /** banner = قرص روشن روی بنر کاتالوگ (دسکتاپ) — خواستهٔ مالک ۱۰-۱۱ دور ۵
   *  header (۳۱-۱۲) = قرص رنگی در هدر کاتالوگ کنار اشتراک‌گذاری — پیش از
   *  ذخیره آبی، پس از ذخیره سبز؛ جایگزین قرص روی بنر شد */
  variant?: 'default' | 'banner' | 'header';
}) {
  const { user, requireAuth } = useAuth();
  const { toast } = useToast();
  const isSelf = !!user && user.userName === sellerUserName;
  const { data: saved } = useCatalogSaved(sellerUserName, !!user && !isSelf);
  const toggle = useToggleCatalogSave();

  // صاحب کاتالوگ دکمهٔ ذخیره ندارد — دکمه‌های تماس/چت خودش کافی است
  if (isSelf) return null;

  const isSaved = saved === true;

  const onClick = () => {
    if (!user) {
      // مهمان → مودال ورود/ثبت‌نام با نیات ذخیرهٔ کاتالوگ (خواستهٔ مالک ۱۰-۱۱
      // دور ۵: کاربر تازه وارد به /register هدایت می‌شود)
      requireAuth('save-catalog');
      return;
    }
    toggle.mutate(sellerUserName, {
      onSuccess: (now) =>
        toast({
          description: now
            ? 'کاتالوگ در «کاتالوگ های ذخیره شده» شما ذخیره شد.'
            : 'کاتالوگ از لیست ذخیره‌شده‌ها حذف شد.',
        }),
      onError: () =>
        toast({ description: 'ذخیره موقتاً ممکن نشد؛ دوباره تلاش کنید.', variant: 'destructive' }),
    });
  };

  if (variant === 'header') {
    // (۳۱-۱۲ خواستهٔ مالک) دکمهٔ ذخیره از بنر به هدر کاتالوگ منتقل شد تا
    // «کاملاً واضح و در دسترس» باشد — کنار اشتراک‌گذاری؛ رنگ متفاوت:
    // پیش از ذخیره آبی (متمایز از قرمزِ اشتراک‌گذاری)، پس از ذخیره سبز.
    // هم‌قالب دکمهٔ اشتراک‌گذاری هدر (h-9/text-xs)؛ موبایل فقط آیکون
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={isSaved}
        aria-label={isSaved ? 'حذف ذخیرهٔ کاتالوگ' : 'ذخیرهٔ کاتالوگ'}
        title={isSaved ? 'ذخیره شده — حذف از لیست' : 'ذخیرهٔ کاتالوگ در آیمچ'}
        className={cn(
          'flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold text-white shadow-sm transition-[filter] hover:brightness-95',
          isSaved
            ? 'bg-emerald-600 hover:bg-emerald-700'
            : 'bg-blue-600 hover:bg-blue-700',
          className,
        )}
      >
        {toggle.isPending ? (
          <Loader2 size={15} className="animate-spin" />
        ) : isSaved ? (
          <Check size={15} strokeWidth={2.6} />
        ) : (
          <Bookmark size={15} strokeWidth={2.2} />
        )}
        <span className="hidden sm:inline">{label ?? (isSaved ? 'ذخیره شد' : 'ذخیره کاتالوگ')}</span>
      </button>
    );
  }

  if (variant === 'banner') {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={isSaved}
        aria-label={isSaved ? 'حذف ذخیرهٔ کاتالوگ' : 'ذخیرهٔ کاتالوگ'}
        title={isSaved ? 'ذخیره شده — حذف از لیست' : 'ذخیرهٔ کاتالوگ در آیمچ'}
        className={cn(
          // (۳۰-۱۲ بازنگری مالک — «روی عکس واضح نیست») دکمهٔ مهم است و باید
          // بی‌واسطه چشم بیفتد: سبز پررنگ با متن سفید — نه رنگ برند (بیش‌ازحد
          // استفاده شده) و نه سفیدِ کم‌رنگِ قبل. قبل/بعدِ ذخیره هر دو سبز
          // می‌مانند؛ تیک + متن تفاوت را می‌گوید
          'flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold text-white transition',
          isSaved
            ? 'bg-emerald-700 shadow-[0_2px_10px_rgba(4,120,87,0.45)] ring-1 ring-white/40 hover:bg-emerald-800'
            : 'bg-emerald-600 shadow-[0_2px_10px_rgba(5,150,105,0.45)] hover:bg-emerald-700',
          className,
        )}
      >
        {toggle.isPending ? (
          <Loader2 size={17} className="animate-spin" />
        ) : isSaved ? (
          <Check size={17} strokeWidth={2.6} />
        ) : (
          <Bookmark size={17} strokeWidth={2.4} />
        )}
        {label ?? (isSaved ? 'ذخیره شد' : 'ذخیره کاتالوگ')}
      </button>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      aria-pressed={isSaved}
      aria-label={isSaved ? 'حذف ذخیرهٔ کاتالوگ' : 'ذخیرهٔ کاتالوگ'}
      className={cn(
        'h-11 w-full rounded-lg px-5 text-sm font-bold lg:h-10 lg:w-[142px]',
        // (۳۰-۱۲ خواستهٔ مالک) حالت ذخیره‌شده = لیبل سبز ظریف (outline) به‌جای
        // دکمهٔ پرِ رنگ برند؛ «ذخیره شد» بازخورد است نه فرمان
        isSaved
          ? 'border-emerald-500/50 bg-emerald-50/60 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 dark:hover:bg-emerald-950/40'
          : 'hover:border-primary/40',
        className,
      )}
    >
      {toggle.isPending ? (
        <Loader2 size={18} className="animate-spin" />
      ) : isSaved ? (
        <Check size={18} strokeWidth={2.4} />
      ) : (
        <Bookmark size={18} />
      )}
      {label ?? (isSaved ? 'ذخیره شد' : 'ذخیره کاتالوگ')}
    </Button>
  );
}
