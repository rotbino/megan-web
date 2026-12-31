'use client';

/**
 * مودال «ارسال پیشنهاد همکاری» (۳۱-۱۲) — فروشنده → همکار فروش.
 * موضوع و پورسانت اختیاری‌اند؛ متن پیشنهاد الزامی (بک‌اند ≥۱۰ نویسه).
 * مهمان → مودال ورود باز می‌شود (requireAuth) و بعد از ورود دوباره همین
 * دکمه پیشنهاد را باز می‌کند. خطای ۴۰۹ (پیشنهاد در انتظار تکراری) با
 * پیام خود بک‌اند نشان داده می‌شود.
 */

import { useEffect, useState } from 'react';
import { Handshake, Loader2, Send } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/lib/mock/auth';
import { useSendPartnerProposal } from '@/lib/mock/hooks';
import { ApiError } from '@/lib/api/client';
import { toFa } from '@/lib/format';

export function PartnerProposalDialog({
  open,
  onOpenChange,
  partnerUserName,
  partnerName,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  partnerUserName: string;
  partnerName: string;
}) {
  const { user, requireAuth } = useAuth();
  const { toast } = useToast();
  const send = useSendPartnerProposal();

  const [subject, setSubject] = useState('');
  const [commission, setCommission] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // هر بار باز شدن، فرم تمیز شروع شود
  useEffect(() => {
    if (open) {
      setSubject('');
      setCommission('');
      setMessage('');
      setError('');
    }
  }, [open]);

  const submit = () => {
    if (!user) {
      requireAuth('login');
      return;
    }
    const msg = message.trim();
    if (msg.length < 10) {
      setError('متن پیشنهاد کوتاه است؛ شرایط همکاری (کالاها و پورسانت) را بنویسید.');
      return;
    }
    const commissionNum = commission.trim() ? Math.round(Number(commission)) : null;
    if (commissionNum != null && (Number.isNaN(commissionNum) || commissionNum < 1 || commissionNum > 100)) {
      setError('پورسانت عددی بین ۱ تا ۱۰۰ است.');
      return;
    }
    setError('');
    send.mutate(
      {
        partnerUserName,
        message: msg,
        subject: subject.trim() || null,
        commission: commissionNum,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          toast({
            description: `پیشنهاد همکاری برای ${partnerName} ارسال شد؛ پاسخ را در پنل «همکار فروش» می‌بینید.`,
          });
        },
        onError: (err) => {
          setError(err instanceof ApiError ? err.message : 'ارسال پیشنهاد ناموفق بود؛ دوباره تلاش کنید.');
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Handshake size={18} className="text-primary" aria-hidden />
            پیشنهاد همکاری با {partnerName}
          </DialogTitle>
          <DialogDescription className="text-xs leading-6">
            پیشنهاد شما با پورسانت مشخص به این همکار فروش می‌رسد؛ پس از پذیرش، کالاهای شما در
            کاتالوگ او به شبکهٔ خریدارانش عرضه می‌شود.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pp-subject">کالا یا دسته (اختیاری)</Label>
              <Input
                id="pp-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="مثلاً: لوازم آرایشی"
                maxLength={80}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pp-commission">پورسانت پیشنهادی — درصد (اختیاری)</Label>
              <Input
                id="pp-commission"
                value={commission}
                onChange={(e) => setCommission(e.target.value.replace(/[^\d]/g, ''))}
                inputMode="numeric"
                placeholder="مثلاً: ۸"
                dir="ltr"
                className="font-num text-center"
                maxLength={3}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pp-message">متن پیشنهاد همکاری</Label>
            <Textarea
              id="pp-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="کالاها، شرایط فروش، نحوهٔ ارسال و پورسانتی که پیشنهاد می‌دهید…"
              rows={5}
              maxLength={2000}
            />
            <p className="text-[10.5px] text-muted-foreground">
              {toFa(message.trim().length)} از {toFa(2000)} نویسه
            </p>
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={send.isPending}>
            انصراف
          </Button>
          <Button type="button" onClick={submit} disabled={send.isPending} className="gap-1.5">
            {send.isPending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} aria-hidden />}
            {send.isPending ? 'در حال ارسال…' : 'ارسال پیشنهاد'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
