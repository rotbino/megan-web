'use client';

/**
 * راهنمای همکاری (/panel/partner/guide) — آموزش نقش همکار فروش (مالک ۲۷-۱۲):
 * چرخهٔ کامل (ساخت شبکه → فعال‌سازی → پیشنهادها → توافق پورسانت → درآمد)،
 * قواعد شفاف، نکات رشد شبکه و پاسخ به ترس‌های رایج خریداران.
 */

import Link from 'next/link';
import { BookOpen, Handshake, Info, Rocket, ShieldQuestion, Store, Users, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PanelCard } from '@/components/panel/panel-parts';
import { toFa } from '@/lib/format';

const CYCLE = [
  {
    icon: Users,
    title: '۱. شبکهٔ مشتریان بسازید',
    body: 'لینک دعوت را برای مغازه‌دارها و خریدارهایی که می‌شناسید بفرستید؛ ثبت‌نام آنها با لینک شما = عضویت خودکار در شبکه. یا از آنها بخواهید پروفایل شما را ذخیره کنند. از صفر هم می‌توانید شروع کنید — کم‌کم و متمرکز روی یک صنف و یک شهر.',
  },
  {
    icon: Rocket,
    title: '۲. پروفایل‌تان را فعال نگه دارید',
    body: 'پروفایل همکاری‌تان در «لیست همکاران فروش» آیمچ دیده می‌شود؛ فروشندگان شما را با شبکه، سابقه و تخصص‌هایتان می‌بینند. هرچه شبکهٔ مشتریان‌تان بزرگ‌تر و فعال‌تر شود، جای شما در لیست بالاتر می‌رود.',
  },
  {
    icon: Handshake,
    title: '۳. همکاری را شروع کنید',
    body: 'فروشندگان از پروفایل شما پیشنهاد همکاری می‌فرستند؛ شما هم می‌توانید از بازارِ صنف خود به آنها زنگ بزنید یا چت کنید. پیشنهادها را در «پیشنهادهای همکاری» می‌بینید و می‌پذیرید یا رد می‌کنید.',
  },
  {
    icon: Wallet,
    title: '۴. پورسانت بگیرید',
    body: 'میزان پورسانت روی هر کالا را مستقیماً با فروشنده توافق می‌کنید — آیمچ در آن دخالتی ندارد و از معاملهٔ شما درصدی نمی‌برد. هر فروش که از طریق شبکهٔ شما انجام شود، درآمد شماست.',
  },
];

const GROWTH_TIPS = [
  'روی یک صنف و یک شهر متمرکز بمانید تا سریع‌تر «اهل آن بازار» شناخته شوید.',
  'هفته‌ای یک روز رزرو کنید برای ویزیت حضوری مشتریان — رابطه چهره‌به‌چهره هنوز پادشاه فروش است.',
  'برای هر مشتری، دو سه فروشندهٔ متناسب نگه دارید تا همیشه جواب «دارم» را بدهید.',
  'کاتالوگ و لیست قیمت فروشنده‌های همکار‌تان را در گوشی داشته باشید تا همان لحظه بفرستید.',
  'پروفایل عمومی‌تان را همیشه تازه نگه دارید — تعداد مشتریان فعال، بهترین ویترین شماست.',
  'پس از هر فروش موفق، از فروشنده بخواهید به شما در پروفایل امتیاز بدهد.',
];

const OBJECTIONS = [
  { q: '«اعتماد نمی‌کنم، سایت نمی‌شناسم»', a: 'آیمچ بازار عمدهٔ آنلاین ایران است؛ لینک کاتالوگ فروشنده را نشانش بدهید — قیمت و مشخصات شفاف است و من خودم پیگیر سفارش‌تان هستم.' },
  { q: '«قیمت‌ها خوب نیست»', a: 'چند فروشندهٔ مختلف را مقایسه کنید؛ من از بین کاتالوگ‌های متناسب، بهترین قیمت را برایتان پیدا می‌کنم.' },
  { q: '«همین جای محله همداریم»', a: 'تنوع و قیمت عمدهٔ آیمچ معمولاً بهتر است؛ یک بار امتحان کنید — اولین سفارش را خودم هماهنگ می‌کنم.' },
];

export default function PartnerGuidePage() {
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <PanelCard>
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
            <BookOpen size={22} />
          </span>
          <div>
            <h1 className="text-base font-extrabold sm:text-lg">راهنمای همکاری در فروش</h1>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              شما کالایی ندارید؛ شبکهٔ مشتریان دارید. کالای فروشندگان آیمچ را به شبکه‌تان بفروشید و پورسانت بگیرید.
            </p>
          </div>
        </div>
      </PanelCard>

      {/* چرخهٔ کار */}
      <PanelCard>
        <p className="mb-4 text-sm font-bold">چرخهٔ کار شما</p>
        <div className="space-y-4">
          {CYCLE.map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                <Icon size={16} />
              </span>
              <div>
                <p className="text-xs font-bold">{title}</p>
                <p className="mt-1 text-[11px] leading-6 text-muted-foreground">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </PanelCard>

      {/* قواعد شفاف */}
      <PanelCard>
        <p className="mb-3 flex items-center gap-1.5 text-sm font-bold">
          <Info size={14} className="text-primary" />
          قواعد همکاری
        </p>
        <ul className="space-y-2 text-[11px] leading-6 text-foreground/90">
          <li>• پورسانت و شرایط همکاری، توافق مستقیم بین شما و فروشنده است؛ آیمچ دخالتی ندارد.</li>
          <li>• شروع فقط با یک شهر و یک صنف است؛ با موفقیت، ادمین شهرها و اصناف بیشتری اعطا می‌کند.</li>
          <li>• مشتریِ شما کسی است که پروفایل‌تان را ذخیره کرده یا با لینک شما ثبت‌نام کرده — هر دو طرف می‌توانند رابطه را قطع کنند.</li>
          <li>• در برخورد با مشتریان و فروشندگان، صادق باشید؛ ادعای نادرست به نام آیمچ باعث تعلیق می‌شود.</li>
        </ul>
      </PanelCard>

      {/* نکات رشد */}
      <PanelCard>
        <p className="mb-3 flex items-center gap-1.5 text-sm font-bold">
          <Store size={14} className="text-primary" />
          نکات رشد شبکه
        </p>
        <ul className="space-y-2">
          {GROWTH_TIPS.map((t, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[11px] leading-6 text-foreground/90">
              <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-[10px] font-extrabold text-primary">
                {toFa(i + 1)}
              </span>
              {t}
            </li>
          ))}
        </ul>
      </PanelCard>

      {/* پاسخ به ترس‌های رایج */}
      <PanelCard>
        <p className="mb-3 flex items-center gap-1.5 text-sm font-bold">
          <ShieldQuestion size={14} className="text-primary" />
          وقتی مشتری می‌گوید…
        </p>
        <div className="space-y-3">
          {OBJECTIONS.map(({ q, a }) => (
            <div key={q} className="rounded-md border bg-secondary/30 p-3">
              <p className="text-[11px] font-bold text-foreground">{q}</p>
              <p className="mt-1 text-[11px] leading-6 text-muted-foreground">{a}</p>
            </div>
          ))}
        </div>
      </PanelCard>

      <div className="flex flex-wrap gap-2 pb-2">
        <Button asChild size="sm" className="rounded-md text-xs">
          <Link href="/panel/partner/network">ساخت شبکهٔ مشتریان</Link>
        </Button>
        <Button asChild size="sm" variant="outline" className="rounded-md text-xs">
          <Link href="/sales-partners">لیست همکاران فروش</Link>
        </Button>
      </div>
    </div>
  );
}
