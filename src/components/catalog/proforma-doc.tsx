'use client';

import { CalendarClock, FileText, Truck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { dateFa, toFa } from '@/lib/format';
import type { CatalogInquiry, Proforma } from '@/lib/mock/api';

/**
 * سند پیش‌فاکتور (۲۸-۱۲ «کاتالوگ حرفه‌ای») — نمایش سند صادرهٔ فروشنده؛
 * هر دو طرف پنل همان بلوک را می‌بینند (فروشنده: صدور/ویرایش؛ خریدار: تأیید/اصلاح).
 */

const money = (n: number) => `${toFa(Math.round(n))} تومان`;

/** بج وضعیت سند — sent/accepted/edit_requested */
export function ProformaStatusBadge({ pf }: { pf: Proforma }) {
  const map = {
    sent: { label: 'ارسال شده — در انتظار تأیید', cls: 'bg-primary/10 text-primary' },
    accepted: { label: 'تأیید شده', cls: 'bg-success-soft text-success-deep' },
    edit_requested: { label: 'درخواست اصلاح خریدار', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-400' },
  } as const;
  const s = map[pf.status] ?? map.sent;
  return <span className={cn('rounded-full px-2.5 py-1 text-[10.5px] font-bold', s.cls)}>{s.label}</span>;
}

export function ProformaDoc({ inquiry, className }: { inquiry: CatalogInquiry; className?: string }) {
  const pf = inquiry.proforma;
  if (!pf) return null;
  return (
    <div className={cn('overflow-hidden rounded-lg border bg-card', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-secondary/40 px-4 py-2.5">
        <p className="flex items-center gap-1.5 text-[13px] font-extrabold">
          <FileText size={15} className="text-primary" />
          پیش‌فاکتور {pf.number > 1 ? `— نسخهٔ ${toFa(pf.number)}` : ''}
        </p>
        <ProformaStatusBadge pf={pf} />
      </div>

      {/* اقلام */}
      <div className="overflow-x-auto">
        <table className="w-full text-right text-xs">
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="px-4 py-2 font-bold">کالا</th>
              <th className="px-3 py-2 font-bold">مقدار</th>
              <th className="px-3 py-2 font-bold">قیمت واحد</th>
              <th className="px-4 py-2 font-bold">جمع</th>
            </tr>
          </thead>
          <tbody>
            {pf.items.map((it, i) => (
              <tr key={i} className="border-b last:border-0">
                <td className="max-w-[12rem] truncate px-4 py-2.5 font-bold" title={it.productName}>
                  {it.productName}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 font-num text-muted-foreground">
                  {toFa(it.quantity)} {it.unit}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 font-num">
                  {it.unitPrice > 0 ? money(it.unitPrice) : 'توافقی'}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 font-num font-bold">
                  {it.unitPrice > 0 ? money(it.lineTotal) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* جمع‌ها و شرایط */}
      <div className="space-y-1.5 border-t bg-secondary/25 px-4 py-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">جمع اقلام</span>
          <span className="font-num font-bold">{money(pf.itemsTotal)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1 text-muted-foreground">
            <Truck size={13} />
            هزینه حمل
          </span>
          <span className="font-num font-bold">{pf.shippingCost > 0 ? money(pf.shippingCost) : 'درج نشده'}</span>
        </div>
        <div className="flex items-center justify-between border-t pt-1.5 text-[13px]">
          <span className="font-extrabold">مبلغ نهایی</span>
          <span className="font-num text-[15px] font-black text-primary">{money(pf.total)}</span>
        </div>
        {(pf.paymentTerms || pf.note || pf.editNote) && (
          <div className="space-y-1 border-t pt-2 leading-6">
            {pf.paymentTerms && (
              <p className="text-muted-foreground">
                <b className="text-foreground">شرایط پرداخت: </b>
                {pf.paymentTerms}
              </p>
            )}
            {pf.note && (
              <p className="text-muted-foreground">
                <b className="text-foreground">یادداشت فروشنده: </b>
                {pf.note}
              </p>
            )}
            {pf.editNote && pf.status === 'edit_requested' && (
              <p className="rounded-md bg-amber-100/70 px-2 py-1.5 text-amber-800 dark:bg-amber-500/10 dark:text-amber-400">
                <b>درخواست اصلاح خریدار: </b>
                {pf.editNote}
              </p>
            )}
          </div>
        )}
        <p className="flex items-center gap-1 pt-1 text-[10.5px] text-muted-foreground">
          <CalendarClock size={12} />
          {pf.quotedAt ? `صدور: ${dateFa(pf.quotedAt)}` : ''} · اعتبار: {toFa(pf.validDays)} روز
          {pf.acceptedAt ? ` · تأیید خریدار: ${dateFa(pf.acceptedAt)}` : ''}
        </p>
      </div>
    </div>
  );
}
