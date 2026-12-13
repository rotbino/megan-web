'use client';

/**
 * کیف پول کارشناس فروش (خواستهٔ مالک ۱-۱۲):
 *   · موجودی + درآمد کل + سهم درصدی از خرید بسته‌های زیرمجموعه‌ها
 *   · درخواست برداشت — فعلاً کارت‌به‌کارت دستی است: درخواست می‌زند، ما
 *     واریز می‌کنیم و فیش را برایش می‌فرستیم، تأیید می‌کنیم و از موجودیش کم می‌شود
 *   · تاریخچهٔ درآمدها + وضعیت برداشت‌ها (در انتظار/تأیید/رد)
 *   · نمای مدیر: صف درخواست‌های برداشت کارشناسان برای تأیید/رد
 */

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgeCheck, Ban, Check, Clock, Loader2, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { marketingApi } from '@/lib/marketing/client';
import { toFa, priceFa, dateFa } from '@/lib/format';
import { cn } from '@/lib/utils';

/* ─────────────────────── نمای کارشناس ─────────────────────── */

function ExpertWallet() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const wallet = useQuery({ queryKey: ['marketing', 'my-wallet'], queryFn: marketingApi.myWallet });
  const [amount, setAmount] = useState('');

  const withdraw = useMutation({
    mutationFn: () => marketingApi.withdraw(Math.round(Number(amount))),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['marketing'] });
      setAmount('');
      toast({ title: 'درخواست برداشت ثبت شد', description: 'پس از واریز کارت‌به‌کارت و ارسال فیش، تأیید می‌شود و از موجودی کم می‌شود.' });
    },
    onError: (e: Error) => toast({ title: 'خطا در ثبت درخواست', description: e.message, variant: 'destructive' }),
  });

  if (wallet.error) {
    return (
      <p className="rounded-lg border border-dashed bg-amber-50/60 p-4 text-xs text-amber-700">
        {String((wallet.error as Error)?.message ?? '')} — کیف پول برای کارشناسان فروش است؛ مدیر از فهرست بالا به‌جای کارشناسی بازی کند.
      </p>
    );
  }

  const w = wallet.data;
  const history = w?.history ?? [];

  return (
    <div className="space-y-3">
      {/* کارت موجودی */}
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-xl border bg-emerald-50/50 p-3">
          <p className="text-[11px] text-muted-foreground">موجودی کیف پول</p>
          <p className="mt-0.5 text-lg font-extrabold text-emerald-700">{wallet.isLoading ? '…' : priceFa(w?.balance ?? 0)}</p>
        </div>
        <div className="rounded-xl border p-3">
          <p className="text-[11px] text-muted-foreground">در دسترس برای برداشت</p>
          <p className="mt-0.5 text-lg font-extrabold">{wallet.isLoading ? '…' : priceFa(w?.available ?? 0)}</p>
        </div>
        <div className="rounded-xl border p-3">
          <p className="text-[11px] text-muted-foreground">درآمد کل از زیرمجموعه‌ها</p>
          <p className="mt-0.5 text-lg font-extrabold">{wallet.isLoading ? '…' : priceFa(w?.earnedTotal ?? 0)}</p>
          {w && <p className="mt-0.5 text-[10px] text-muted-foreground">سهم {toFa(w.commissionPercent)}٪ از خرید بسته‌های زیرمجموعه‌ها</p>}
        </div>
      </div>

      {/* درخواست برداشت */}
      <div className="rounded-xl border p-3">
        <p className="text-xs font-bold">درخواست برداشت (کارت‌به‌کارت)</p>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          مبلغ را وارد کنید و درخواست بدهید — ما کارت‌به‌کارت واریز می‌کنیم، فیش را برایتان می‌فرستیم و پس از تأیید، مبلغ از موجودی کم می‌شود. حداقل {priceFa(100_000)}.
        </p>
        <form
          className="mt-2 flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Math.round(Number(amount));
            if (Number.isFinite(n) && n >= 100_000) withdraw.mutate();
            else toast({ title: 'مبلغ نامعتبر', description: 'حداقل مبلغ برداشت ۱۰۰٫۰۰۰ تومان است.', variant: 'destructive' });
          }}
        >
          <div className="min-w-40 flex-1">
            <Label className="text-[11px] text-muted-foreground">مبلغ (تومان)</Label>
            <Input
              type="number"
              inputMode="numeric"
              min={100_000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="مثلاً ۵۰۰٫۰۰۰"
              dir="ltr"
              className="mt-1 h-9 text-center"
            />
          </div>
          <Button type="submit" className="h-9 gap-1 bg-emerald-600 text-xs hover:bg-emerald-700" disabled={withdraw.isPending || !amount}>
            {withdraw.isPending ? <Loader2 size={14} className="animate-spin" /> : <Wallet size={14} />} ثبت درخواست برداشت
          </Button>
        </form>
        {(w?.pendingWithdrawals ?? 0) > 0 && (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-amber-700">
            <Clock size={12} /> {priceFa(w!.pendingWithdrawals)} در انتظار بررسی مدیر
          </p>
        )}
      </div>

      {/* تاریخچه */}
      <div className="rounded-xl border p-0">
        <p className="border-b p-3 text-xs font-bold">تاریخچه — درآمدها و برداشت‌ها</p>
        {wallet.isLoading ? (
          <p className="p-4 text-center text-xs text-muted-foreground">…</p>
        ) : history.length === 0 ? (
          <p className="p-6 text-center text-xs text-muted-foreground">هنوز درآمد یا برداشتی نیست — با خرید بستهٔ اولین زیرمجموعه، سهمتان اینجا می‌آید.</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{h.title}</p>
                  <p className="text-[10px] text-muted-foreground">{dateFa(h.at)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <b className={cn('text-xs', h.incoming ? 'text-emerald-600' : 'text-foreground')}>
                    {h.incoming ? '+' : '−'}{priceFa(h.amount)}
                  </b>
                  {h.kind === 'WITHDRAWAL' && (
                    <span className={cn(
                      'rounded-full px-2 py-0.5 text-[10px] font-bold',
                      h.status === 'approved' ? 'bg-emerald-100 text-emerald-700' : h.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700',
                    )}>
                      {h.status === 'approved' ? 'تأییدشده' : h.status === 'rejected' ? 'ردشده' : 'در انتظار'}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────── نمای مدیر — صف برداشت‌ها ─────────────────────── */

function ManagerWithdrawals() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const queue = useQuery({
    queryKey: ['marketing', 'withdrawals', filter],
    queryFn: () => marketingApi.withdrawals(filter === 'all' ? undefined : filter),
  });
  const [note, setNote] = useState('');
  const [rejecting, setRejecting] = useState<string | null>(null);

  const review = useMutation({
    mutationFn: ({ id, approve, noteText }: { id: string; approve: boolean; noteText?: string }) =>
      marketingApi.reviewWithdrawal(id, approve, noteText),
    onSuccess: (d) => {
      void qc.invalidateQueries({ queryKey: ['marketing'] });
      toast({ title: d.status === 'approved' ? 'برداشت تأیید شد' : 'برداشت رد شد', description: 'به کارشناس اطلاع‌رسانی شد.' });
      setRejecting(null);
      setNote('');
    },
    onError: (e: Error) => toast({ title: 'خطا', description: e.message, variant: 'destructive' }),
  });

  const rows = queue.data?.rows ?? [];

  return (
    <div className="space-y-3">
      <div>
        <h1 className="flex items-center gap-2 text-lg font-extrabold">
          <Wallet size={19} className="text-emerald-600" /> درخواست‌های برداشت کارشناسان
        </h1>
        <p className="text-xs text-muted-foreground">
          کارشناس درخواست می‌زند → کارت‌به‌کارت واریز کنید و فیش را برایش بفرستید → «تأیید» بزنید تا از موجودی‌اش کم شود.
        </p>
      </div>

      {/* فیلتر وضعیت */}
      <div className="flex flex-wrap items-center gap-1.5">
        {([['pending', 'در انتظار'], ['approved', 'تأییدشده'], ['rejected', 'ردشده'], ['all', 'همه']] as const).map(([v, label]) => (
          <button
            key={v}
            className={cn(
              'h-8 rounded-md border px-2.5 text-[11px] font-bold transition-colors',
              filter === v ? 'border-emerald-400 bg-emerald-50 text-emerald-700' : 'text-muted-foreground hover:bg-secondary/60',
            )}
            onClick={() => setFilter(v)}
          >
            {label}
          </button>
        ))}
      </div>

      {queue.isLoading ? (
        <p className="p-4 text-center text-xs text-muted-foreground">…</p>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center text-xs text-muted-foreground">در این وضعیت درخواستی نیست</div>
      ) : (
        <div className="grid gap-2 lg:grid-cols-2">
          {rows.map((r) => (
            <div key={r.id} className="rounded-xl border p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{r.expert.name}</p>
                  <p className="text-[11px] text-muted-foreground" dir="ltr">{toFa(r.expert.phone)}</p>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    موجودی کیف پولش: {priceFa(r.balance)} · درخواست {dateFa(r.createdAt)}
                  </p>
                </div>
                <div className="shrink-0 text-left">
                  <p className="text-sm font-extrabold text-rose-700">{priceFa(r.amount)}</p>
                  {r.status === 'pending' && <Badge className="mt-1 h-5 bg-amber-100 text-amber-700 hover:bg-amber-100">در انتظار</Badge>}
                  {r.status === 'approved' && <Badge className="mt-1 h-5 bg-emerald-100 text-emerald-700 hover:bg-emerald-100"><Check size={11} /> تأییدشده</Badge>}
                  {r.status === 'rejected' && <Badge className="mt-1 h-5 bg-rose-100 text-rose-700 hover:bg-rose-100"><Ban size={11} /> ردشده</Badge>}
                </div>
              </div>

              {r.note && <p className="mt-1.5 rounded-md bg-secondary/50 px-2 py-1 text-[11px] text-muted-foreground">یاداشت: {r.note}</p>}

              {r.status === 'pending' && (
                <div className="mt-2 space-y-1.5">
                  {rejecting === r.id && (
                    <Textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="دلیل رد (برای کارشناس نمایش داده می‌شود)…"
                      className="min-h-16 text-xs"
                    />
                  )}
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      className="h-8 flex-1 gap-1 bg-emerald-600 text-[11px] hover:bg-emerald-700"
                      disabled={review.isPending}
                      onClick={() => review.mutate({ id: r.id, approve: true, noteText: 'واریز کارت‌به‌کارت انجام شد' })}
                    >
                      <BadgeCheck size={13} /> تأیید واریز (کم می‌شود)
                    </Button>
                    {rejecting === r.id ? (
                      <Button
                        size="sm"
                        variant="destructive"
                        className="h-8 gap-1 px-3 text-[11px]"
                        disabled={review.isPending || !note.trim()}
                        onClick={() => review.mutate({ id: r.id, approve: false, noteText: note.trim() })}
                      >
                        رد با دلیل
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1 px-3 text-[11px] text-rose-700"
                        onClick={() => setRejecting(r.id)}
                      >
                        <Ban size={12} /> رد
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────── صفحه: بر حسب نقش ─────────────────────── */

export function WalletPanel({ role }: { role: 'MANAGER' | 'SUPPORTER' }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-extrabold">
            <Wallet size={19} className="text-emerald-600" /> کیف پول
          </h1>
          <p className="text-xs text-muted-foreground">
            {role === 'MANAGER' ? 'نمای مدیر — صف برداشت‌های کارشناسان' : 'درآمد شما از خرید بسته‌های زیرمجموعه‌ها'}
          </p>
        </div>
      </div>
      {role === 'MANAGER' ? <ManagerWithdrawals /> : <ExpertWallet />}
    </div>
  );
}
