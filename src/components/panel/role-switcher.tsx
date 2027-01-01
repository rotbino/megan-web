'use client';

/**
 * سوییچر پنل — فروش/خرید/همکاری (خواسته مالک ۲۷-۱۲):
 *  • برچسب‌ها «پنل فروش» / «پنل خرید» / «پنل همکاری» — دکمه خودش می‌گوید
 *    کدام پنل را می‌بینی.
 *  • دایرهٔ رادیو روی هر دکمه — حس انتخاب/سوییچ القا می‌شود (خواستهٔ صریح مالک).
 *  • متن فعال سفید است (قانون متن‌سفید روی پس‌زمینهٔ رنگی — RULES §۱-ب).
 *  • «پنل همکاری» حالت نمایشی مستقل است (setPanelMode) — نقش واقعی حساب
 *    (فروشنده/خریدار روی بک‌اند) تغییر نمی‌کند؛ انتخاب فروش/خرید مثل قبل
 *    از setRole می‌گذرد تا بک‌اند همگام بماند.
 *  سوییچ = بازگشت به آیمچ من (فروش/خرید) یا خانهٔ پنل همکاری (همکاری).
 */

import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/mock/auth';
import type { PanelMode } from '@/lib/mock/auth';

export const ROLE_SWITCH_OPTIONS: { key: PanelMode; label: string; short: string }[] = [
  { key: 'seller', label: 'پنل فروش', short: 'ف' },
  { key: 'buyer', label: 'پنل خرید', short: 'خ' },
  { key: 'partner', label: 'پنل همکاری', short: 'ه' },
];

export function RoleSwitcher({
  className,
  onNavigate,
  size = 'md',
}: {
  className?: string;
  /** بستن دراور/بت‌شیت پس از سوییچ */
  onNavigate?: () => void;
  size?: 'md' | 'sm';
}) {
  const { panelMode, setPanelMode } = useAuth();
  const mode = panelMode ?? 'seller';

  return (
    <div
      className={cn('flex rounded-lg border border-border bg-secondary p-1.5', className)}
      role="radiogroup"
      aria-label="انتخاب پنل"
    >
      {ROLE_SWITCH_OPTIONS.map(({ key, label }) => {
        const active = mode === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              setPanelMode(key);
              onNavigate?.();
            }}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-md font-extrabold transition-all',
              size === 'md' ? 'h-10 text-[13px]' : 'h-9 text-xs',
              // پنل همکاری — دکمهٔ سوم کمی جمع‌وجورتر تا سه‌تایی جا شوند
              key === 'partner' && size === 'md' && 'text-xs',
              active
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-card hover:text-foreground',
            )}
          >
            {/* دایرهٔ رادیو — انتخاب‌شده: نقطهٔ پر؛ نه: حلقهٔ خالی */}
            <span
              aria-hidden
              className={cn(
                'grid size-4 shrink-0 place-items-center rounded-full border-2',
                active ? 'border-primary-foreground/90' : 'border-muted-foreground/50',
              )}
            >
              <span
                className={cn(
                  'size-1.5 rounded-full bg-primary-foreground transition-opacity',
                  active ? 'opacity-100' : 'opacity-0',
                )}
              />
            </span>
            {label}
          </button>
        );
      })}
    </div>
  );
}
