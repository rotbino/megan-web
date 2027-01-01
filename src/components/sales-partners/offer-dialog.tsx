'use client';

/**
 * دیالوگ «ارسال پیشنهاد همکاری» — فروشنده ← همکار فروش (مالک ۲۷-۱۲).
 * فرم کوتاه: زمینهٔ همکاری + پیام + پورسانت پیشنهادی (اختیاری، فقط نقطهٔ
 * شروع گفتگو — توافق نهایی مستقیم و خارج از آیمچ). نیازمند ورود.
 * فاز ماک: اگر همکار مقصد روی همین مرورگر پروفایل دارد، پیشنهاد در
 * صندوق «پیشنهادهای همکاری» او می‌نشیند (lib/sales-partner.ts).
 */

import { useState } from 'react';
import { Handshake, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCategoryTree, usePanelProfile } from '@/lib/mock/hooks';
import { useAuth } from '@/lib/mock/auth';
import { useSendPartnerOffer } from '@/lib/sales-partner-hooks';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export function OfferDialog({
  open,
  onClose,
  partner,
}: {
  open: boolean;
  onClose: () => void;
  partner: { code: string; name: string; categoryName: string };
}) {
  const { user, requireAuth } = useAuth();
  const { data: profile } = usePanelProfile();
  const { data: tree } = useCategoryTree();
  const sendQ = useSendPartnerOffer();
  const { toast } = useToast();

  const [categoryName, setCategoryName] = useState(partner.categoryName);
  const [message, setMessage] = useState('');
  const [commissionNote, setCommissionNote] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const submit = () => {
    if (!requireAuth('register')) return;
    if (message.trim().length < 10) {
      setError('پیام شما کوتاه است — بگویید چه کالایی و با چه شرایطی می‌خواهید همکاری کنید.');
      return;
    }
    setError('');
    sendQ.mutate(
      {
        partnerCode: partner.code,
        seller: {
          userName: user?.userName ?? '',
          name: profile ? `${profile.userInfo.firstName} ${profile.userInfo.lastName}`.trim() : 'فروشندهٔ آیمچ',
          avatarUrl: profile?.userInfo.avatarUrl ?? null,
          cityName: profile?.userInfo.city || null,
        },
        categoryName,
        message,
        commissionNote: commissionNote.trim() || null,
      },
      {
        onSuccess: () => {
          toast({ description: `پیشنهاد همکاری برای «${partner.name}» ارسال شد.` });
          setMessage('');
          setCommissionNote('');
          onClose();
        },
        onError: () => toast({ description: 'ارسال موقتاً ممکن نشد؛ دوباره تلاش کنید.', variant: 'destructive' }),
      },
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`ارسال پیشنهاد همکاری به ${partner.name}`}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-md rounded-lg border bg-card p-5 shadow-xl">
        <div className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-md bg-primary/10 text-primary">
            <Handshake size={19} />
          </span>
          <div>
            <p className="text-sm font-extrabold">پیشنهاد همکاری</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">برای {partner.name} — {partner.categoryName}</p>
          </div>
        </div>

        <div className="mt-4 space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="od-cat">زمینهٔ همکاری</Label>
            <select
              id="od-cat"
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              className="h-11 w-full rounded-md border border-border bg-card px-3 text-sm"
            >
              {(tree ?? []).map((c) => (
                <option key={c.id} value={c.categoryName}>{c.categoryName}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="od-msg">پیام شما</Label>
            <Textarea
              id="od-msg"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="مثلاً: تولیدکنندهٔ … هستیم و دنبال همکار فروش در منطقهٔ شما هستیم؛ کدام کالاها را می‌توانید بفروشید؟"
              className="min-h-24 rounded-md text-sm leading-6"
              maxLength={800}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="od-com">پورسانت پیشنهادی (اختیاری)</Label>
            <Input
              id="od-com"
              value={commissionNote}
              onChange={(e) => setCommissionNote(e.target.value)}
              placeholder="مثلاً: ۲۰٪ از هر فاکتور"
              className="h-11 rounded-md"
              maxLength={120}
            />
            <p className="text-[11px] leading-5 text-muted-foreground">
              فقط نقطهٔ شروع گفتگوست — توافق نهایی مستقیماً بین شما و همکار انجام می‌شود.
            </p>
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <div className="flex items-center gap-2 pt-1">
            <Button className="flex-1 rounded-md" disabled={sendQ.isPending} onClick={submit}>
              {sendQ.isPending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
              {sendQ.isPending ? 'در حال ارسال…' : 'ارسال پیشنهاد'}
            </Button>
            <Button variant="outline" className="rounded-md" onClick={onClose}>
              انصراف
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
