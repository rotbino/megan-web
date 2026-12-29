'use client';

/**
 * نوار بخش‌های کاتالوگ/دفتر خرید — «تب‌ویوی واقعی» (خواستهٔ مالک ۱۱-۱۱):
 * نوار سفیدِ سایه‌دارِ تمام‌عرض که به زیر هدر چسبیده و با اسکرول سر جایش
 * می‌ماند؛ زبانه‌های پوشه‌ای عین زبانهٔ پرونده — تب فعال گوشه‌های بالای
 * گرد، خط ظریف دور، نوار لهجهٔ برند بالایش و لبهٔ پایینِ باز (خط زیرین
 * نوار را می‌پوشاند و به بخش جاریِ صفحه وصل می‌شود)؛ تب‌های بسته کوتاه‌تر
 * و محوترند. کلیک، اسکرول نرم به بخش مربوطه می‌برد و scroll-spy زبانهٔ
 * بخشِ جاری را باز نگه می‌دارد — نظرات همیشه یک کلیک دور است (خواستهٔ
 * مالک: «نظرات زیر اسکرول قایم نشود»).
 *
 * ترتیب پیش‌فرض: «نظرات» بلافاصله بعد از «محصولات» — نظرات برای
 * خریدار/فروشنده از گواهی‌نامه‌ها مهم‌تر است. بخش‌ها با prop قابل
 * تنظیم است (دفتر خرید عنوان‌های خودش را می‌دهد).
 *
 * نکتهٔ فنی: خط ظریف زیرین نوار با سایهٔ داخلی (inset) کشیده می‌شود نه
 * border — چون فرزندان بالای سایهٔ داخلی نقاشی می‌شوند، زبانهٔ بازِ
 * هم‌قدِ نوار این خط را زیر خودش می‌پوشاند و «باز» به نظر می‌رسد؛ با
 * border چنین چیزی ممکن نبود (کلیپ اسکرول افقی ردیف).
 */

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { toFa } from '@/lib/format';

export interface NavSection {
  id: string;
  label: string;
  /** شمار کنار برچسب (مثل تعداد محصولات) */
  count?: number;
  /** فقط وقتی دیتا دارد نمایش داده شود (گالری/مجوزها) */
  visible?: boolean;
}

/** ترتیب پیش‌فرض کاتالوگ (۳۰-۱۲ خواستهٔ مالک): «محصولات» اول — مهم‌ترین
 *  چیز کاتالوگ نمایش محصولات است و فروشنده باید قبل از هر چیز آن را ببیند؛
 *  دربارهٔ فروشنده بعدش، نظرات بعد از محصولات (خواستهٔ مالک ۱۱-۱۱) */
const DEFAULT_SECTIONS: NavSection[] = [
  { id: 'products', label: 'محصولات' },
  { id: 'about', label: 'درباره فروشنده' },
  { id: 'reviews', label: 'نظرات' },
  { id: 'gallery', label: 'مجوزها و گواهی‌نامه‌ها' },
];

export function ProfileScrollNav({
  productCount,
  hasGallery = false,
  sections,
  activeDefault = 'about',
  /** کلاس اضافهٔ نوار بیرونی — صفحه‌هایی که نوار داخل ظرف پدینگ‌دار است
   *  با -mx آن را تمام‌عرض می‌کنند (مثل دفتر خرید: -mx-4 lg:-mx-6) */
  className,
  /** کلاس ردیف داخلی — پهنای ستون محتوا (max-w-7xl کاتالوگ / max-w-6xl دفتر) */
  innerClassName = 'max-w-7xl',
}: {
  productCount?: number;
  /** بخش گالری/گواهی‌ها فقط وقتی دیتا دارد نمایش داده شود (خواستهٔ مالک ۱۰-۱۱ دور ۵) */
  hasGallery?: boolean;
  /** بخش‌های سفارشی (دفتر خرید) — پیش‌فرض ترتیب کاتالوگ */
  sections?: NavSection[];
  /** تب فعال اولیه */
  activeDefault?: string;
  className?: string;
  innerClassName?: string;
}) {
  const [active, setActive] = useState<string>(activeDefault);

  const list: NavSection[] =
    sections ??
    DEFAULT_SECTIONS.map((s) =>
      s.id === 'products' && productCount !== undefined ? { ...s, count: productCount } : s,
    );

  useEffect(() => {
    // scroll-spy: آخرین بخشی که از خط نشانگر گذشته فعال است
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      // خط نشانگر درست زیر نوارهای چسبان (هدر ۵۶px + تب‌بار ۴۸px) — زبانهٔ
      // بخشی که می‌خواند باز می‌شود
      { rootMargin: '-110px 0px -60% 0px', threshold: 0 },
    );
    for (const s of list) {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
    // list عمداً از وابستگی‌ها خارج است — ساختار بخش‌ها در طول عمر صفحه ثابت است
  }, []);

  return (
    <nav
      aria-label="بخش‌های صفحه"
      className={cn(
        // سفید، سایه‌دار، چسبیده به زیر هدر (h-14) — خط زیرینِ قابل‌دیدن با
        // سایهٔ داخلی تا زبانهٔ بازِ هم‌قدِ نوار آن را بپوشاند؛ z-30 زیر
        // هدر (z-40) و بالای محتوا
        'sticky top-14 z-30 bg-card shadow-[0_3px_14px_rgba(35,38,43,0.09),inset_0_-1px_0_0_var(--primary-line)]',
        className,
      )}
    >
      <div
        className={cn(
          'mx-auto flex h-12 items-end gap-1 overflow-x-auto px-4 no-scrollbar lg:px-6',
          innerClassName,
        )}
      >
        {list
          // سفارشی: فقط فلگ visible خودش حاکم است؛ پیش‌فرض کاتالوگ: گالری فقط با دیتا
          .filter((s) => s.visible !== false)
          .filter((s) => sections != null || s.id !== 'gallery' || hasGallery)
          .map(({ id, label, count }) => {
            const isActive = active === id;
            return (
              <a
                key={id}
                href={`#${id}`}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => setActive(id)}
                className={cn(
                  // زبانهٔ پوشه‌ای: تب فعال هم‌قدِ نوار است و لبهٔ پایینش را
                  // می‌پوشاند (باز به بخش جاری)؛ تب بسته کوتاه‌تر و بی‌خط
                  'relative flex shrink-0 items-center gap-1 rounded-t-lg px-3.5 py-2 text-[13px] transition-all sm:px-4 sm:text-sm',
                  isActive
                    ? 'border-x border-t border-primary-line bg-card py-2.5 font-bold text-foreground'
                    : 'font-normal text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                )}
              >
                {/* نوار لهجهٔ برند — فقط روی زبانهٔ باز */}
                {isActive && (
                  <span
                    aria-hidden
                    className="absolute inset-x-0 top-0 h-0.5 rounded-t-lg bg-(--catalog-accent)"
                  />
                )}
                {label}
                {count !== undefined && (
                  <span className="font-num text-[11px] font-medium text-muted-foreground">
                    ({toFa(count)})
                  </span>
                )}
              </a>
            );
          })}
      </div>
    </nav>
  );
}
