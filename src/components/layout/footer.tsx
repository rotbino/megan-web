import Link from 'next/link';
import { ChevronLeft, Headphones, Link2, Mail, Megaphone, Phone, UserRoundCheck } from 'lucide-react';
import { BrandLogo } from '@/components/shared/brand';
import { GOOGLE_ENTRIES, searchPath } from '@/lib/popular-searches';

/** نماد اعتماد الکترونیکی اینماد (id=9276354) — کد رسمیِ دریافتی از پنل اینماد.
 *  ⚠️ الزام اینماد: rel="noopener noreferrer" یا هر rel دیگری روی این لینک ممنوع است
 *  (باعث عدم نمایش لوگو می‌شود) و referrerpolicy='origin' باید حفظ شود؛ attrهای
 *  غیراستاندارد مثل code هم جزء کد رسمی‌اند. چون JSX/ESLint این موارد را «اصلاح»
 *  می‌کند، HTML خام با dangerouslySetInnerHTML تزریق می‌شود.
 *  (۲۸-۱۲) loading=lazy/decoding=async به img اضافه شد: لوگوی اینماد گاهی از
 *  شبکهٔ ایران ده‌ها ثانیه تایم‌اوت می‌شود و چون در اولین viewport نیست، نباید
 *  رویداد load صفحه را بلاک کند — همین باعث «this page couldn't load» موبایل شد. */
const ENAMAD_SEAL_HTML = `<a referrerpolicy='origin' target='_blank' href='https://trustseal.enamad.ir/?id=9276354&Code=hxNPClec47FNR7Xarzn6L1a5F7vCyYFv'><img referrerpolicy='origin' src='https://trustseal.enamad.ir/logo.aspx?id=9276354&Code=hxNPClec47FNR7Xarzn6L1a5F7vCyYFv' alt='' style='cursor:pointer' code='hxNPClec47FNR7Xarzn6L1a5F7vCyYFv' loading='lazy' decoding='async' width='94' height='110'></a>`;

/** فوتر — همان ساختار پاسکال: سه هدف، ستون‌های لینک، توضیح سئویی، تماس و کپی‌رایت */
const goals = [
  [UserRoundCheck, 'ارتباط مستقیم فروشنده و خریدار'],
  [Headphones, 'پشتیبانی آنلاین و تلفنی'],
  [Megaphone, 'بازاریابی محصولات شما'],
] as const;

const footerCols = [
  {
    title: 'درباره ما',
    links: [
      { label: 'درباره آیمچ', href: '/help/about' },
      { label: 'آیمچ چگونه کار می کند؟', href: '/help' },
      { label: 'تماس با ما و پشتیبانی', href: '/panel/support' },
      { label: 'قوانین و مقررات', href: '/help/rules' },
      { label: 'پرداخت امن آیمچ', href: '/help/secure-payment' },
    ],
  },
  {
    title: 'فروشندگان',
    links: [
      { label: 'نحوه ثبت محصول', href: '/help/post-product' },
      { label: 'بسته های اشتراک ویژه و نردبان', href: '/help/charge-package' },
      { label: 'احراز هویت حقیقی و حقوقی', href: '/help/verify-account' },
      { label: 'چگونه بفروشیم', href: '/help/become-seller' },
      // همکاران فروش (خواستهٔ مالک ۲۷-۱۲) — ویترین و مسیر ثبت‌نام همکاری
      { label: 'همکاران فروش (ویزیتور آنلاین)', href: '/sales-partners' },
    ],
  },
  {
    title: 'خریداران',
    links: [
      { label: 'نحوه احراز هویت', href: '/help/verify-account' },
      { label: 'نحوه ثبت درخواست', href: '/help/post-rfq' },
      { label: 'چگونه بخریم', href: '/help/become-buyer' },
      { label: 'نمایش درخواست‌های خرید', href: '/buyAd-requests' },
    ],
  },
  {
    // پنل بازاریابی (افلیت) — «بازاریابی/زیرمجموعه» منتقل شد به پنل بازاریابی
    // کارشناسان فروش (خواستهٔ مالک ۱-۱۲)؛ فقط مدیریت ادمین افلیت اینجا می‌ماند
    title: 'همکاری با ما',
    links: [
      { label: 'مدیریت بازاریابی (ادمین)', href: '/panel/affiliate/admin' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-auto border-t bg-card">
      {/* سه هدف — عین پاسکال */}
      <div className="border-b bg-secondary/40">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 py-6 text-sm sm:grid-cols-3 lg:px-6">
          {goals.map(([Icon, title]) => (
            <div key={title} className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                <Icon size={19} strokeWidth={1.9} />
              </span>
              <p className="font-bold leading-6">{title}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-5 lg:px-6">
        <div className="space-y-4">
          <BrandLogo size="md" />
          <p className="max-w-xs text-xs leading-6 text-muted-foreground">
            آیمچ، بازار عمده خرید و فروش عمده کالا در ایران؛ فضایی برای دسترسی مستقیم به تولیدکنندگان و عرضه‌کنندگان انواع کالای ایرانی.
          </p>
          {/* (۲۸-۱۲ خواستهٔ مالک) فقط دو شمارهٔ پشتیبانی — شمارهٔ قبلی ۰۲۱ و ایمیل حذف شد */}
          <div className="space-y-1.5 text-xs text-muted-foreground">
            <a href="tel:08134339099" dir="ltr" className="flex items-center gap-2 transition-colors hover:text-primary">
              <Phone size={13} className="text-primary" /> 08134339099
            </a>
            <a href="tel:09196421264" dir="ltr" className="flex items-center gap-2 transition-colors hover:text-primary">
              <Phone size={13} className="text-primary" /> 09196421264
            </a>
          </div>
        </div>
        {footerCols.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h3 className="mb-3 text-sm font-bold">{col.title}</h3>
            <ul className="space-y-2 text-sm">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="text-xs text-muted-foreground transition-colors hover:text-primary">{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      {/* ورودی‌های گوگل — عبارت‌هایی که کاربران در گوگل سرچ کردند و به آیمچ رسیدند؛
          هر عنوان به صفحه اختصاصی همان کالا می‌رود (کلمات عمده/خرید/شهر از مسیر حذف
          شده‌اند تا نتیجه جستجو پُر باشد) و ورودی‌هایش در /searches شمرده می‌شود */}
      <div className="border-t">
        <div className="mx-auto max-w-7xl px-4 py-5 lg:px-6">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
            <Link2 size={12} /> کاربران گوگل چه سرچ کردند و به آیمچ رسیدند؟
          </p>
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            {GOOGLE_ENTRIES.map((e) => (
              <li key={e.title}>
                <Link href={searchPath(e.q)} className="hover:text-primary">{e.title}</Link>
              </li>
            ))}
            {/* ادامه — آمار ورودی هر لینک ثبت‌شده در گوگل */}
            <li className="font-bold">
              <Link
                href="/searches"
                className="inline-flex items-center gap-0.5 text-primary hover:underline"
              >
                مشاهده همه ورودی‌های گوگل
                <ChevronLeft size={13} aria-hidden />
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t bg-secondary/40">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-4 text-xs text-muted-foreground sm:flex-row lg:px-6">
          <p>تمام حقوق مادی و معنوی سایت متعلق به آیمچ است.</p>
          {/* نماد اعتماد اینماد — کد رسمی؛ img داخل HTML خام lazy است (↑توضیح) */}
          <div
            className="shrink-0 rounded-md bg-white px-2 py-1.5 [&_a]:inline-block [&_img]:h-20 [&_img]:w-auto"
            dangerouslySetInnerHTML={{ __html: ENAMAD_SEAL_HTML }}
          />
          <p>آیمچ — بازار خرید و فروش عمده</p>
        </div>
      </div>
    </footer>
  );
}
