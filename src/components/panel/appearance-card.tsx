'use client';

/**
 * کارت «ظاهر آیمچ» — روی صفحهٔ پروفایل پنل: حالت نمایش روشن/تیره/تک‌رنگ.
 *
 * (۲۸-۱۲ برندبوک v8 — رفع ریشه‌ای) انتخابگر ۴۳ رنگی + رنگ دلخواه که از
 * ۱۷-۱۲ زیر پرچم غیرفعال مانده بود، به‌طور کامل حذف شد (خواستهٔ مالک:
 * «بقیهٔ رنگ‌ها رو هم بردار»). رنگ سایت برای همه همیشه «قرمز دیواری»
 * (رنگ برند دیوار) است و از هیچ جای دیگری قابل تغییر نیست.
 */

import { Contrast, Moon, Palette, Sun } from 'lucide-react';
import { PanelCard } from '@/components/panel/panel-parts';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/utils';

export function AppearanceCard() {
  const { mode, setMode } = useTheme();

  return (
    <PanelCard>
      <h2 className="flex items-center gap-2 text-sm font-extrabold">
        <Palette size={17} className="text-primary" /> ظاهر آیمچ
      </h2>
      <p className="mt-1 text-xs leading-6 text-muted-foreground">
        حالت نمایش (روشن، تیره یا روشن تک‌رنگ) را انتخاب کنید — روی همهٔ صفحات اعمال و ذخیره
        می‌شود. رنگ آیمچ همیشه رنگ برند (قرمز دیواری) است.
      </p>

      {/* حالت نمایش — سه گزینه (خواستهٔ مالک ۲-۱۱): روشن / تیره /
          روشن تک‌رنگ (دوقلوی روشنِ تم تیره — سفید و خاکستری خالص با
          خط‌های مویی؛ رنگ برند روی همین بوم خنثی می‌نشیند) */}
      <div
        className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-secondary/70 p-1"
        role="radiogroup"
        aria-label="حالت نمایش"
      >
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'light'}
          onClick={() => setMode('light')}
          className={cn(
            'flex h-10 items-center justify-center gap-1.5 rounded-md text-[11px] font-bold transition-colors',
            mode === 'light'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Sun size={15} /> روشن
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'dark'}
          onClick={() => setMode('dark')}
          className={cn(
            'flex h-10 items-center justify-center gap-1.5 rounded-md text-[11px] font-bold transition-colors',
            mode === 'dark'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Moon size={15} /> تیره
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={mode === 'mono'}
          onClick={() => setMode('mono')}
          title="تم روشن تک‌رنگ — سفید و خاکستری خالص با خط‌های مویی و سایه‌های ظریف؛ رنگ برند روی همین بوم خنثی می‌نشیند"
          className={cn(
            'flex h-10 items-center justify-center gap-1.5 rounded-md text-[11px] font-bold transition-colors',
            mode === 'mono'
              ? 'bg-card text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Contrast size={15} /> روشن تک‌رنگ
        </button>
      </div>
    </PanelCard>
  );
}
