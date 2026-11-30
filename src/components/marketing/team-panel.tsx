'use client';

/**
 * زیرمجموعه من (خواستهٔ مالک ۱-۱۲) — کارشناس فروش می‌بیند:
 *   · لینک دعوت خود — هر که با آن وارد پنلش شود/ثبت‌نام کند زیرمجموعه‌اش می‌شود
 *     (فلوی واقعی مالک ۱-۱۲ شب: فروشنده از-قبل در آیمچ ثبت‌نام شده؛ بازاریاب
 *     لینک پنل با کد دعوتش را می‌فرستد؛ کد در کوکی چند-ماههٔ فروشنده می‌نشیند و
 *     با ورود/ثبت‌نام، کد رفرالش ذخیره می‌شود؛ دعوت دوباره = کد جدید جایگزین)
 *   · زیرمجموعه‌ها: نام/شهر/استان + وضعیت بسته + مجموع خریدها + درآمدِ از هر نفر
 *     + لینک کاتالوگ هر نفر با کد دعوت (برای پیامک — خواستهٔ مالک ۱-۱۲ شب)
 * کارشناس با موبایل کار می‌کند — کارت‌های تک‌ستونه + دکمهٔ تماس مستقیم.
 */

import { useQuery } from '@tanstack/react-query';
import { Link2, MessageSquare, Phone, Store, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { marketingApi } from '@/lib/marketing/client';
import { toFa, priceFa, dateFa } from '@/lib/format';
import { smsHref } from '@/components/marketing/share-links';

export function TeamPanel() {
  const me = useQuery({ queryKey: ['marketing', 'me'], queryFn: marketingApi.me });
  const team = useQuery({ queryKey: ['marketing', 'my-team'], queryFn: marketingApi.myTeam });

  const rows = team.data?.rows ?? [];
  const isManager = me.data?.role === 'MANAGER';
  const referral = team.data?.referral ?? me.data?.referral ?? { code: null, link: '' };
  const marketerName = me.data?.name ?? 'کارشناس فروش آیمچ';
  const code = referral.code;

  /** لینک کاتالوگ زیرمجموعه با کد دعوت کارشناس — از مبدأ فعلی (لوکال/پروداکشن) */
  const memberCatalogLink = (publicId: string | null) =>
    publicId && code ? `${window.location.origin}/c/${publicId}?ref=${code}` : publicId ? `${window.location.origin}/c/${publicId}` : null;

  /** متن پیامک کاتالوگ — لینک بالا + سلام و معرفی (مثل متن پنل؛ خواستهٔ مالک) */
  const memberCatalogSms = (name: string, link: string) =>
    `${link}\nسلام ${name} عزیز، ${marketerName} هستم کارشناس فروش بازار خرید و فروش عمده آیمچ. این لینک کاتالوگ عمودی کالاهای شما در آیمچ است — همان صفحه‌ای که خریداران کالاهای شما را می‌بینند و از شما استعلام می‌گیرند.`;

  return (
    <div className="space-y-3">
      {/* سرتیتر */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Users size={19} className="text-emerald-600" /> زیرمجموعه من
          </h1>
          <p className="text-xs text-muted-foreground">
            {team.data ? `${toFa(rows.length)} زیر مجموعه` : ''}
          </p>
        </div>
      </div>

      {/* لینک دعوت — فلوی واقعی: فروشنده روی لینک کلیک می‌کند → کد دعوت در کوکی
          چند-ماههٔ مرورگرش ذخیره می‌شود → با ورود به پنل/ثبت‌نام، کد رفرالش
          می‌شود و زیرمجموعهٔ شما ثبت می‌شود (کد جدید = جایگزین کد قبلی) */}
      <div className="rounded-xl border bg-secondary/30 p-3">
        <p className="flex items-center gap-1.5 text-xs font-bold">
          <Link2 size={13} className="text-primary" /> لینک دعوت شما — بفرستید تا فروشنده وارد پنلش شود و زیرمجموعهٔ شما ثبت شود
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <input
            readOnly
            dir="ltr"
            value={referral.link || '—'}
            onFocus={(e) => e.target.select()}
            className="min-w-0 flex-1 rounded-md border bg-background px-2 py-1.5 font-mono text-[11px]"
            aria-label="لینک دعوت"
          />
          {referral.link && (
            <Button
              size="sm"
              variant="outline"
              className="h-8 shrink-0 gap-1 px-2.5 text-[11px]"
              onClick={() => {
                void navigator.clipboard.writeText(referral.link ?? '');
              }}
            >
              کپی
            </Button>
          )}
          {referral.link && (
            <Button size="sm" variant="outline" className="h-8 shrink-0 gap-1 bg-emerald-600 px-2.5 text-[11px] text-white hover:bg-emerald-700" asChild>
              <a href={smsHref(null, referral.link)} target="_blank" rel="noopener">
                <MessageSquare size={12} /> پیامک
              </a>
            </Button>
          )}
        </div>
        {referral.code && (
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            کد دعوت: <b className="font-num" dir="ltr">{toFa(referral.code)}</b>
          </p>
        )}
        <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
          فروشندهٔ از-قبل-عضو آیمچ روی لینک کلیک می‌کند، کد دعوت چند ماه در مرورگرش می‌ماند و با ورود به پنل یا ثبت‌نام، به‌عنوان
          رفرالِ او ذخیره می‌شود — یعنی زیرمجموعهٔ شما. اگر قبلاً با کد دیگری دعوت شده باشد، کد شما جایگزین می‌شود.
        </p>
      </div>

      {/* مدیر بدون بازی — راهنما */}
      {team.error && (
        <p className="rounded-lg border border-dashed bg-amber-50/60 p-3 text-xs text-amber-700">
          {String((team.error as Error)?.message ?? '')} — از فهرست «کارشناسان فروش» بالا، به‌جای یک کارشناس بازی کنید تا زیرمجموعه‌هایش را ببینید.
        </p>
      )}

      {/* لیست */}
      {team.isLoading ? (
        <div className="grid min-h-40 place-items-center text-muted-foreground text-xs">در حال بارگذاری…</div>
      ) : rows.length === 0 && !team.error ? (
        <div className="rounded-xl border border-dashed p-8 text-center">
          <p className="text-sm font-bold">هنوز کسی با لینک شما وارد نشده است</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            لینک دعوت را برای فروشنده‌هایی که تماس می‌گیرید بفرستید — با کلیکش، کد دعوت شما در مرورگرشان ذخیره می‌شود و به‌محض ورود
            به پنل یا ثبت‌نام، زیرمجموعهٔ شما می‌شوند.
          </p>
        </div>
      ) : (
        <div className="grid gap-2 lg:grid-cols-2">
          {rows.map((m) => {
            const catLink = memberCatalogLink(m.catalogPublicId);
            const catSms = catLink ? memberCatalogSms(m.name, catLink) : null;
            return (
              <div key={m.id} className="rounded-xl border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold leading-5">{m.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {m.provinceName ?? '—'} / {m.cityName ?? '—'} · از {dateFa(m.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {m.packageTitle ? (
                      <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">{m.packageTitle}</Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground">بدون بسته</Badge>
                    )}
                    {m.earnedFrom > 0 && (
                      <span className="text-[11px] font-extrabold text-emerald-600">+{priceFa(m.earnedFrom)}</span>
                    )}
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-[11px] text-muted-foreground">
                    مجموع خریدها: <b className="text-foreground">{priceFa(m.purchasesTotal)}</b>
                  </p>
                  <a
                    href={`tel:${m.phone}`}
                    className="flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[11px] font-bold text-white transition-colors hover:bg-emerald-700"
                  >
                    <Phone size={12} /> تماس
                  </a>
                </div>

                {/* لینک کاتالوگ این زیرمجموعه با کد دعوت (خواستهٔ مالک ۱-۱۲ شب) */}
                {catLink && catSms && (
                  <div className="mt-2 rounded-lg border border-dashed p-2">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground">
                      <Store size={12} className="text-primary" /> کاتالوگ او با کد دعوت شما — برای پیامک
                    </p>
                    <div className="mt-1 break-all font-mono text-[10px] leading-4 text-muted-foreground" dir="ltr">
                      {catLink}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 px-2 text-[10px]"
                        onClick={() => {
                          void navigator.clipboard.writeText(catLink);
                        }}
                      >
                        کپی لینک
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 gap-1 bg-emerald-600 px-2 text-[10px] text-white hover:bg-emerald-700" asChild>
                        <a href={smsHref(m.phone, catSms)} target="_blank" rel="noopener">
                          <MessageSquare size={11} /> پیامک
                        </a>
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {isManager && rows.length > 0 && (
        <p className="text-[11px] text-muted-foreground">
          نمای مدیر — این زیرمجموعه‌های کارشناسِ انتخاب‌شده در بالا هستند.
        </p>
      )}
    </div>
  );
}
