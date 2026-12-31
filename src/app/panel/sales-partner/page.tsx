'use client';

/**
 * پنل «همکار فروش» (۳۱-۱۲) — نقش سوم آیمچ در همان پنل مشترک (خواستهٔ مالک:
 * پنل جدا نه؛ خریداران و فروشندگان هم جذب نقش شوند).
 *
 * سه حالت:
 *  ۱) ثبت‌نشده → توضیح مفهوم + «درخواست فعالیت به‌عنوان همکار فروش» + فرم
 *     (حوزه‌های تخصصی و شهرها: تایپی ساده با دکمهٔ + — خواستهٔ مالک)
 *  ۲) ثبت‌شده و شبکه < ۱۰ → نوار پیشرفت + دعوت خریداران به ذخیرهٔ کاتالوگ
 *  ۳) درج‌شده در لیست → وضعیت سبز + لینک پروفایل عمومی + پیشنهادهای همکاری
 *     (دریافتی: قبول/رد — پذیرفته: کاتالوگ و گفتگو با فروشنده)
 */

import { useState } from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  BookOpenText,
  Check,
  Copy,
  ExternalLink,
  Handshake,
  Loader2,
  MapPin,
  MessageSquareText,
  PencilLine,
  Plus,
  Send,
  Store,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { absoluteUrl } from '@/lib/use-origin';
import { toFa } from '@/lib/format';
import { useAuth } from '@/lib/mock/auth';
import {
  useMyPartnerProposals,
  useMySalesPartnerProfile,
  useRespondPartnerProposal,
  useSaveSalesPartnerProfile,
} from '@/lib/mock/hooks';
import { ApiError } from '@/lib/api/client';
import type { PartnerProposalRow } from '@/lib/types';

/* ─── ورودی چیپی — تایپ + دکمهٔ + (خواستهٔ مالک: «خیلی ساده بصورت متنی») ─── */
function ChipInput({
  id,
  label,
  hint,
  placeholder,
  chips,
  onChange,
  max,
}: {
  id: string;
  label: string;
  hint?: string;
  placeholder: string;
  chips: string[];
  onChange: (next: string[]) => void;
  max: number;
}) {
  const [text, setText] = useState('');
  const full = chips.length >= max;

  const add = () => {
    const v = text.trim().replace(/\s+/g, ' ');
    if (!v || full) return;
    if (chips.some((c) => c === v)) {
      setText('');
      return;
    }
    onChange([...chips, v]);
    setText('');
  };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={full ? `حداکثر ${toFa(max)} مورد` : placeholder}
          disabled={full}
          maxLength={60}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={add}
          disabled={!text.trim() || full}
          aria-label="افزودن"
          className="h-10 w-10 shrink-0"
        >
          <Plus size={17} />
        </Button>
      </div>
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {chips.map((c) => (
            <span
              key={c}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary"
            >
              {c}
              <button
                type="button"
                onClick={() => onChange(chips.filter((x) => x !== c))}
                aria-label={`حذف ${c}`}
                className="rounded-full p-0.5 transition-colors hover:bg-primary/15"
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}
      {hint && <p className="text-[10.5px] leading-5 text-muted-foreground">{hint}</p>}
    </div>
  );
}

/* ─── فرم ثبت/ویرایش پروفایل همکار فروش ─── */
function ProfileForm({
  initial,
  onDone,
  onCancel,
}: {
  initial?: { specialties: string[]; cities: string[]; description: string | null };
  onDone: () => void;
  onCancel?: () => void;
}) {
  const { toast } = useToast();
  const save = useSaveSalesPartnerProfile();
  const [specialties, setSpecialties] = useState(initial?.specialties ?? []);
  const [cities, setCities] = useState(initial?.cities ?? []);
  const [description, setDescription] = useState(initial?.description ?? '');
  const [error, setError] = useState('');

  const submit = () => {
    if (specialties.length === 0) {
      setError('حداقل یک حوزهٔ تخصصی (صنف) وارد کنید.');
      return;
    }
    setError('');
    save.mutate(
      { specialties, cities, description: description.trim() || null },
      {
        onSuccess: () => {
          toast({ description: 'اطلاعات همکار فروش شما ذخیره شد.' });
          onDone();
        },
        onError: (err) =>
          setError(err instanceof ApiError ? err.message : 'ذخیره ناموفق بود؛ دوباره تلاش کنید.'),
      },
    );
  };

  return (
    <div className="space-y-4">
      <ChipInput
        id="sp-specialties"
        label="حوزه‌های تخصصی — صنف‌هایی که شبکه‌تان را پوشش می‌دهند"
        placeholder="مثلاً: لوازم آرایشی"
        chips={specialties}
        onChange={setSpecialties}
        max={6}
      />
      <ChipInput
        id="sp-cities"
        label="در کدام شهر(ها) فعالیت می‌کنید؟"
        placeholder="مثلاً: همدان"
        hint="اگر در سراسر کشور فعالیت می‌کنید، خالی بگذارید."
        chips={cities}
        onChange={setCities}
        max={10}
      />
      <div className="space-y-1.5">
        <Label htmlFor="sp-desc">درباره شبکه و سابقهٔ خود بنویسید (اختیاری)</Label>
        <Textarea
          id="sp-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="مثلاً: سه سال سابقهٔ پخش لوازم آرایشی در همدان؛ شبکهٔ خرده‌فروشان شهر و حومه."
          rows={4}
          maxLength={1000}
        />
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" onClick={submit} disabled={save.isPending} className="gap-1.5">
          {save.isPending ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} aria-hidden />}
          {save.isPending ? 'در حال ذخیره…' : initial ? 'ذخیرهٔ تغییرات' : 'ثبت درخواست'}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={save.isPending}>
            انصراف
          </Button>
        )}
      </div>
    </div>
  );
}

/* ─── وضعیت به فارسی ─── */
const statusChip = (status: string) => {
  if (status === 'accepted')
    return { label: 'پذیرفته شد', cls: 'bg-success-soft text-success-deep' };
  if (status === 'rejected')
    return { label: 'رد شد', cls: 'bg-secondary text-muted-foreground' };
  return { label: 'در انتظار پاسخ', cls: 'bg-ladder-soft text-ladder-foreground' };
};

/** یک پیشنهاد همکاری — دریافت‌شده (قابل پاسخ) یا ارسال‌شده */
function ProposalRow({ row, received }: { row: PartnerProposalRow; received: boolean }) {
  const { toast } = useToast();
  const respond = useRespondPartnerProposal();
  const st = statusChip(row.status);

  const act = (action: 'accept' | 'reject') => {
    respond.mutate(
      { id: row.id, action },
      {
        onSuccess: (res) =>
          toast({
            description:
              res.status === 'accepted'
                ? `همکاری با ${row.other.name} پذیرفته شد؛ کاتالوگ و گفتگوی او از همین‌جا در دسترس است.`
                : `پیشنهاد ${row.other.name} رد شد.`,
          }),
        onError: (err) =>
          toast({
            description: err instanceof ApiError ? err.message : 'ثبت پاسخ ناموفق بود؛ دوباره تلاش کنید.',
            variant: 'destructive',
          }),
      },
    );
  };

  return (
    <article className="rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <p className="min-w-0 flex-1 truncate text-sm font-extrabold">
          {received ? row.other.name : `به ${row.other.name}`}
          {row.other.companyName && (
            <span className="font-normal text-muted-foreground"> — {row.other.companyName}</span>
          )}
        </p>
        <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${st.cls}`}>{st.label}</span>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        {row.other.cityName && (
          <span className="inline-flex items-center gap-0.5">
            <MapPin size={11} className="text-primary/60" aria-hidden />
            {row.other.cityName}
          </span>
        )}
        {row.subject && (
          <span className="inline-flex items-center gap-0.5">
            <Store size={11} className="text-primary/60" aria-hidden />
            {row.subject}
          </span>
        )}
        {row.commission != null && (
          <span className="font-bold text-foreground">
            پورسانت: {toFa(row.commission)}٪
          </span>
        )}
      </div>
      <p className="mt-2 whitespace-pre-line text-xs leading-6 text-muted-foreground">{row.message}</p>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3">
        {row.status === 'sent' && received ? (
          <>
            <Button
              type="button"
              size="sm"
              onClick={() => act('accept')}
              disabled={respond.isPending}
              className="h-8 gap-1 rounded-md bg-success px-3.5 text-[11px] font-bold text-success-foreground hover:bg-success-deep"
            >
              <Check size={13} aria-hidden />
              پذیرش همکاری
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => act('reject')}
              disabled={respond.isPending}
              className="h-8 rounded-md px-3.5 text-[11px] font-bold"
            >
              رد
            </Button>
          </>
        ) : row.status === 'accepted' ? (
          <>
            <Link
              href={`/c/${row.other.userName}`}
              target="_blank"
              className="inline-flex h-8 items-center gap-1 rounded-md border bg-card px-3.5 text-[11px] font-bold transition-colors hover:bg-secondary"
            >
              <BookOpenText size={13} className="text-primary" aria-hidden />
              کاتالوگ {received ? 'فروشنده' : 'همکار'}
              <ExternalLink size={11} className="text-muted-foreground/60" aria-hidden />
            </Link>
            <Link
              href="/panel/messages"
              className="inline-flex h-8 items-center gap-1 rounded-md border bg-card px-3.5 text-[11px] font-bold transition-colors hover:bg-secondary"
            >
              <MessageSquareText size={13} className="text-primary" aria-hidden />
              گفتگو
            </Link>
          </>
        ) : (
          <span className="text-[10.5px] text-muted-foreground">
            {row.status === 'rejected' ? 'پاسخ داده شد' : 'در انتظار پاسخ طرف مقابل'}
          </span>
        )}
      </div>
    </article>
  );
}

export default function SalesPartnerPanelPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: me, isPending } = useMySalesPartnerProfile(!!user);
  const { data: proposals } = useMyPartnerProposals(!!me?.registered);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(false);

  if (isPending || !me) {
    return (
      <div className="grid h-64 place-items-center text-sm text-muted-foreground">
        <Loader2 className="animate-spin" size={22} />
      </div>
    );
  }

  const catalogPath = `/c/${me.userName}`;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(absoluteUrl(catalogPath));
      toast({ description: 'لینک کاتالوگ شما کپی شد؛ برای خریداران بفرستید تا کاتالوگ‌تان را ذخیره کنند.' });
    } catch {
      toast({ description: 'کپی نشد؛ لینک را از نوار آدرس کپی کنید.', variant: 'destructive' });
    }
  };

  const pct = Math.min(100, Math.round((me.followers / me.minToList) * 100));

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      {/* سرصفحه — همیشه؛ مسیر کشف عمومی کنار صفحه */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-base font-black">
          <Handshake size={19} className="text-primary" aria-hidden />
          همکار فروش
        </h1>
        <Link
          href="/partners"
          className="inline-flex items-center gap-1 text-xs font-bold text-primary transition-colors hover:text-primary-deep"
        >
          <Users size={14} aria-hidden />
          لیست همکاران فروش
        </Link>
      </div>

      {/* ─── حالت ۱: ثبت‌نشده — معرفی مفهوم + درخواست (متن خواستهٔ مالک) ─── */}
      {!me.registered && (
        <div className="rounded-lg border bg-card p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          {showForm ? (
            <ProfileForm onDone={() => setShowForm(false)} onCancel={() => setShowForm(false)} />
          ) : (
            <>
              <p className="flex items-center gap-2 text-sm font-extrabold">
                <UserRound size={16} className="text-primary" aria-hidden />
                همکار فروش یعنی صاحب شبکهٔ خریداران
              </p>
              <p className="mt-2 text-xs leading-7 text-muted-foreground">
                اگر شبکه‌ای از خریداران دارید — یا تصمیم گرفته‌اید به‌صورت جدی بسازید — می‌توانید
                کالاهای فروشندگان آیمچ را با پیشنهاد پورسانت به شبکهٔ خود عرضه کنید و درآمد کسب
                کنید. مثلاً خرده‌فروشان لوازم آرایشی یا هر صنف دلخواه شهر خودتان را به آیمچ دعوت
                کنید؛ هر خریداری که کاتالوگ شما را ذخیره کند، عضو شبکهٔ شما می‌شود.
              </p>
              <p className="mt-2 rounded-md bg-secondary/70 px-3.5 py-2.5 text-[11px] leading-6 text-muted-foreground">
                با رسیدن شبکهٔ شما به حداقل {toFa(me.minToList)} خریدار، پروفایل شما در لیست
                «همکاران فروش» قرار می‌گیرد و فروشندگان می‌توانند به شما پیشنهاد همکاری بدهند.
              </p>
              <Button type="button" onClick={() => setShowForm(true)} className="mt-4 gap-1.5">
                <Handshake size={15} aria-hidden />
                درخواست فعالیت به‌عنوان همکار فروش
              </Button>
            </>
          )}
        </div>
      )}

      {/* ─── حالت ۲ و ۳: ثبت‌شده — وضعیت شبکه ─── */}
      {me.registered && (
        <div className="rounded-lg border bg-card p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          {me.listed ? (
            /* درج‌شده — وضعیت سبز */
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-success-soft text-success-deep">
                <BadgeCheck size={22} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-extrabold">پروفایل شما در لیست همکاران فروش فعال است</p>
                <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
                  {toFa(me.followers)} عضو شبکه ({toFa(me.activeMembers)} فعال) — فروشندگان می‌توانند
                  پیشنهاد همکاری بفرستند.
                </p>
              </div>
              <Link
                href={`/partners/${me.userName}`}
                target="_blank"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-card px-3.5 text-xs font-bold transition-colors hover:bg-secondary"
              >
                مشاهدهٔ پروفایل عمومی
                <ExternalLink size={12} className="text-muted-foreground/60" aria-hidden />
              </Link>
            </div>
          ) : (
            /* در حال ساخت شبکه — نوار پیشرفت (آستانهٔ ۱۰ عضو — خواستهٔ مالک) */
            <>
              <p className="text-sm font-extrabold">
                شبکهٔ خریداران شما: {toFa(me.followers)} از {toFa(me.minToList)} عضو
              </p>
              <div
                className="mt-3 h-2.5 overflow-hidden rounded-full bg-secondary"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={me.minToList}
                aria-valuenow={Math.min(me.followers, me.minToList)}
                aria-label="پیشرفت شبکهٔ خریداران"
              >
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="mt-3 text-[11px] leading-6 text-muted-foreground">
                برای رسیدن به حداقل {toFa(me.minToList)} عضو، لینک کاتالوگ خود را برای خریداران
                بفرستید؛ هر خریداری که کاتالوگ شما را ذخیره کند، عضو شبکهٔ شما می‌شود.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={copyLink} className="h-9 gap-1.5">
                  <Copy size={14} aria-hidden />
                  کپی لینک کاتالوگ
                </Button>
                <Link
                  href={catalogPath}
                  target="_blank"
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-card px-3.5 text-xs font-bold transition-colors hover:bg-secondary"
                >
                  <BookOpenText size={14} className="text-primary" aria-hidden />
                  مشاهدهٔ کاتالوگ من
                </Link>
              </div>
            </>
          )}

          {/* ویرایش اطلاعات — فرم فقط با درخواست باز می‌شود (مینیمال) */}
          <div className="mt-4 border-t pt-4">
            {editing ? (
              <ProfileForm
                initial={me.profile ?? undefined}
                onDone={() => setEditing(false)}
                onCancel={() => setEditing(false)}
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground transition-colors hover:text-foreground"
              >
                <PencilLine size={14} aria-hidden />
                ویرایش اطلاعات همکار فروش
              </button>
            )}
          </div>
        </div>
      )}

      {/* ─── پیشنهادهای همکاری (همکارِ ثبت‌شده) ─── */}
      {me.registered && (
        <div className="space-y-3">
          {proposals && proposals.received.length > 0 && (
            <section>
              <h2 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold">
                <Send size={14} className="text-primary" aria-hidden />
                پیشنهادهای همکاری دریافتی
                {me.pendingProposals > 0 && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-black text-primary-foreground">
                    {toFa(me.pendingProposals)} جدید
                  </span>
                )}
              </h2>
              <div className="space-y-2.5">
                {proposals.received.map((row) => (
                  <ProposalRow key={row.id} row={row} received />
                ))}
              </div>
            </section>
          )}

          {proposals && proposals.sent.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-extrabold">پیشنهادهای ارسالی من</h2>
              <div className="space-y-2.5">
                {proposals.sent.map((row) => (
                  <ProposalRow key={row.id} row={row} received={false} />
                ))}
              </div>
            </section>
          )}

          {proposals && proposals.received.length === 0 && proposals.sent.length === 0 && (
            <p className="rounded-lg border border-dashed bg-secondary/40 px-4 py-6 text-center text-xs leading-6 text-muted-foreground">
              هنوز پیشنهاد همکاری‌ای ندارید. فروشندگان از لیست «همکاران فروش» و پروفایل شما پیشنهاد
              پورسانتی می‌فرستند؛ شبکهٔ بزرگ‌تر یعنی پیشنهادهای بیشتر.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
