'use client';

/**
 * مدیریت پشتیبان‌ها — فقط مدیر ارشد.
 * ساخت پشتیبان: نام + شماره + رمز اولیه + دسته‌های سپرده‌شده (ترکیبی از
 * گروه‌های اصلی و زیرگروه‌ها — بدون محدودیت تعداد) + سهمیهٔ تماس.
 * روی هر گرهٔ درخت، شمار کاربرانِ همان گروه (زیردرخت) نمایش داده می‌شود تا
 * بار دعوت هر دسته پیش‌ از سپردن مشخص باشد؛ با انتخاب دسته‌ها، مجموع دقیق
 * کاربران دامنه + روزهای لازم با سهمیهٔ جاری به‌صورت زنده محاسبه می‌شود
 * (خواستهٔ مالک ۳۰-۱۱: «برای هر پشتیبان به میزان تواناییش تعداد تعیین کنم»).
 */

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronLeft, Copy, Loader2, Phone, Plus, UserCog, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { crmApi, type SupporterRow, type TaxonomyNode } from '@/lib/crm/client';
import { toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface NodeCount {
  users: number;
  ads: number;
}

/** چیپ شمار کاربران یک گره */
function CountChip({ c, size = 'md' }: { c: NodeCount | undefined; size?: 'md' | 'sm' }) {
  if (!c) return <span className="inline-block h-3 w-10 animate-pulse rounded bg-secondary" />;
  return (
    <span
      className={cn(
        'shrink-0 rounded-full bg-emerald-100/80 font-bold text-emerald-700',
        size === 'md' ? 'px-1.5 py-0.5 text-[10px]' : 'px-1 py-px text-[9px]',
      )}
      title={`${toFa(c.users)} کاربر · ${toFa(c.ads)} آگهی در زیردرخت این گروه`}
      dir="rtl"
    >
      {toFa(c.users)}
    </span>
  );
}

/** انتخاب‌گر دسته‌ها — درخت سه‌سطحی با شمار کاربران هر گره (کلی → جزئی) */
function CategoryPicker({
  tree,
  counts,
  selected,
  onChange,
}: {
  tree: TaxonomyNode[];
  counts: Map<number, NodeCount>;
  selected: Set<number>;
  onChange: (next: Set<number>) => void;
}) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const toggleNode = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  };
  const toggleOpen = (id: number) =>
    setOpen((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-lg border p-2">
      {tree.map((root) => (
        <div key={root.id} className="rounded-md">
          <div className="flex items-center gap-1.5">
            <button
              className={cn('flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-bold transition-colors', selected.has(root.id) ? 'border-emerald-400 bg-emerald-50 text-emerald-800' : 'hover:bg-secondary/60')}
              onClick={() => toggleNode(root.id)}
            >
              {root.name}
              <CountChip c={counts.get(root.id)} />
              <span className="text-[9px] font-normal text-muted-foreground">کل گروه</span>
            </button>
            {root.children.length > 0 && (
              <button className="text-muted-foreground hover:text-foreground" onClick={() => toggleOpen(root.id)} aria-label={`زیرگروه‌های ${root.name}`}>
                {open.has(root.id) ? <ChevronDown size={14} /> : <ChevronLeft size={14} />}
              </button>
            )}
          </div>
          {open.has(root.id) && (
            <div className="mt-1 grid grid-cols-2 gap-1 pr-3 sm:grid-cols-3">
              {root.children.map((c) => (
                <div key={c.id}>
                  <button
                    className={cn('flex w-full items-center gap-1 rounded-md border px-2 py-1 text-[11px] transition-colors', selected.has(c.id) ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'hover:bg-secondary/60')}
                    onClick={() => toggleNode(c.id)}
                    title={`${c.name} — ${toFa(counts.get(c.id)?.users ?? 0)} کاربر`}
                  >
                    <span className="truncate">{c.name}</span>
                    <CountChip c={counts.get(c.id)} size="sm" />
                  </button>
                  {(c.children ?? []).length > 0 && (
                    <div className="mt-0.5 flex flex-wrap gap-0.5 pr-2">
                      {(c.children ?? []).slice(0, 30).map((g) => (
                        <button
                          key={g.id}
                          className={cn('flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[9px] transition-colors', selected.has(g.id) ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 'text-muted-foreground hover:bg-secondary/60')}
                          onClick={() => toggleNode(g.id)}
                          title={`${g.name} — ${toFa(counts.get(g.id)?.users ?? 0)} کاربر`}
                        >
                          <span className="max-w-24 truncate">{g.name}</span>
                          <CountChip c={counts.get(g.id)} size="sm" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      {selected.size > 0 && (
        <p className="pt-1 text-[10px] text-muted-foreground">{toFa(selected.size)} گره انتخاب شد — دامنهٔ دید پشتیبان = اجتماع زیردرخت‌های این‌ها</p>
      )}
    </div>
  );
}

function SupporterDialog({
  open,
  onOpenChange,
  tree,
  counts,
  editing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  tree: TaxonomyNode[];
  counts: Map<number, NodeCount>;
  editing: SupporterRow | null;
  onSaved: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <UserCog size={16} /> {editing ? `ویرایش ${editing.name}` : 'پشتیبان جدید'}
          </DialogTitle>
        </DialogHeader>
        {open && <SupporterForm key={editing ? `edit-${editing.id}` : 'create'} tree={tree} counts={counts} editing={editing} onSaved={onSaved} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

/** فرم داخل دیالوگ — با key تازه نصب می‌شود تا مقادیر اولیه هر بار درست بیایند */
function SupporterForm({
  tree,
  counts,
  editing,
  onSaved,
  onDone,
}: {
  tree: TaxonomyNode[];
  counts: Map<number, NodeCount>;
  editing: SupporterRow | null;
  onSaved: () => void;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const [name, setName] = useState(editing?.name ?? '');
  const [phone, setPhone] = useState(editing?.phone ?? '');
  const [password, setPassword] = useState('');
  const [cats, setCats] = useState<Set<number>>(new Set(editing?.categoryIds ?? []));
  const [target, setTarget] = useState(editing?.dailyTarget ?? 30);
  const [note, setNote] = useState(editing?.note ?? '');
  const [active, setActive] = useState(editing?.isActive ?? true);

  /* مجموع دقیق دامنه — با تأخیر کوتاه تا کلیک‌های پیاپی سرور را بمباران نکند */
  const [debouncedCats, setDebouncedCats] = useState<number[]>([...(editing?.categoryIds ?? [])]);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedCats([...cats].sort((a, b) => a - b)), 450);
    return () => clearTimeout(t);
  }, [cats]);
  const scope = useQuery({
    queryKey: ['crm', 'scope-size', debouncedCats.join(',')],
    queryFn: () => crmApi.scopeSize(debouncedCats),
    enabled: debouncedCats.length > 0,
    staleTime: 5 * 60_000,
  });

  const save = useMutation({
    mutationFn: async () => {
      const body = { name, phone, ...(password ? { password } : {}), categoryIds: [...cats], dailyTarget: target, note, isActive: active };
      if (editing) return crmApi.updateSupporter(editing.id, body);
      return crmApi.createSupporter(body);
    },
    onSuccess: () => {
      toast({ title: editing ? 'پشتیبان به‌روز شد' : 'پشتیبان ثبت شد', description: 'حساب ورود (role=SUPPORTER) و کد رفرالش آماده است' });
      onSaved();
      onDone();
    },
    onError: (e: Error) => toast({ title: 'خطا در ذخیره', description: e.message, variant: 'destructive' }),
  });

  const days = scope.data ? Math.ceil(scope.data.users / Math.max(1, target)) : 0;
  return (
    <>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">نام پشتیبان</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 h-8 text-xs" placeholder="مثلاً: رضا محمدی" />
            </div>
            <div>
              <Label className="text-xs">شمارهٔ موبایل (username ورود)</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 h-8 text-xs" dir="ltr" placeholder="09xxxxxxxxx" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">{editing ? 'رمز جدید (خالی = دست‌نخورده)' : 'رمز اولیهٔ ورود'}</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 h-8 text-xs" dir="ltr" placeholder="حداقل ۶ نویسه" />
            </div>
            <div>
              <Label className="text-xs">سهمیهٔ تماس روزانه</Label>
              <Input type="number" min={1} max={200} value={target} onChange={(e) => setTarget(Number(e.target.value) || 30)} className="mt-1 h-8 text-xs" />
            </div>
          </div>
          <div>
            <Label className="text-xs">دسته‌های سپرده‌شده — گروه اصلی و/یا زیرگروه‌ها (ترکیبی، بدون محدودیت)</Label>
            <div className="mt-1.5">
              <CategoryPicker tree={tree} counts={counts} selected={cats} onChange={setCats} />
            </div>
          </div>

          {/* ─── محاسبهٔ زندهٔ بار دعوت دامنهٔ انتخابی ─── */}
          {cats.size > 0 && (
            <div className="space-y-1.5 rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5">
              {scope.isLoading || scope.isFetching ? (
                <p className="flex items-center gap-1.5 text-[11px] text-emerald-700">
                  <Loader2 size={12} className="animate-spin" /> محاسبهٔ مجموع کاربران دامنه…
                </p>
              ) : scope.data ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-800">مجموع کاربران این دامنه</span>
                    <span className="text-base font-extrabold text-emerald-700">{toFa(scope.data.users)} نفر</span>
                  </div>
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] leading-5 text-emerald-700/90">
                    <span>{toFa(scope.data.ads)} آگهی در این دسته‌ها</span>
                    <span className="text-emerald-300">|</span>
                    <span className="flex items-center gap-1">
                      <Phone size={11} /> با {toFa(target)} تماس در روز، فعال‌سازی کامل ≈ <b>{toFa(days)} روز کاری</b>
                    </span>
                  </p>
                  <p className="text-[9px] leading-4 text-emerald-600/80">
                    کاربرِ یکتا شمرده می‌شود حتی اگر در چند زیرگروه آگهی داشته باشد؛ سهمیه را به‌تناسب توان همین‌جا تنظیم کنید.
                  </p>
                </>
              ) : (
                <p className="text-[11px] text-destructive">محاسبهٔ مجموع نشد — {scope.error?.message ?? 'دوباره تلاش کنید'}</p>
              )}
            </div>
          )}

          <div>
            <Label className="text-xs">یاداشت (اختیاری)</Label>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 min-h-14 text-xs" placeholder="مثلاً: مسئول کشاورزی — شروع از میوه و حبوبات" />
          </div>
          {editing && (
            <div className="flex items-center justify-between rounded-lg border px-3 py-2">
              <span className="text-xs font-bold">فعال</span>
              <Switch checked={active} onCheckedChange={setActive} />
            </div>
          )}
          <p className="rounded-lg bg-secondary/50 p-2.5 text-[10px] leading-5 text-muted-foreground">
            با ثبت، حساب ورود با نقش SUPPORTER ساخته می‌شود (username = همین شماره؛ رمز را به خودش بدهید تا در /admin/login وارد شود و فقط همین CRM را ببیند)؛
            کد رفرال یکتا هم برای لینک دعوتش ساخته می‌شود.
          </p>
        </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="outline" onClick={onDone}>انصراف</Button>
        <Button className="bg-emerald-600 hover:bg-emerald-700" disabled={!name || !phone || save.isPending} onClick={() => save.mutate()}>
          {save.isPending && <Loader2 size={14} className="animate-spin" />} ذخیره
        </Button>
      </div>
    </>
  );
}

export function SupportersManager() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const supporters = useQuery({ queryKey: ['crm', 'supporters'], queryFn: crmApi.supporters });
  const taxonomy = useQuery({ queryKey: ['crm', 'taxonomy'], queryFn: crmApi.taxonomy, staleTime: 10 * 60_000 });
  const counts = useQuery({ queryKey: ['crm', 'taxonomy', 'counts'], queryFn: crmApi.taxonomyCounts, staleTime: 2 * 60_000 });
  /** دامنهٔ هر پشتیبان — جدا از لیست تا کارت‌ها فوری بیایند و شمارش‌ها بعد از حساب‌های سنگین برسند */
  const scopes = useQuery({ queryKey: ['crm', 'supporter-scopes'], queryFn: crmApi.supporterScopes, staleTime: 2 * 60_000, enabled: (supporters.data ?? []).length > 0 });

  const countsMap = useMemo(() => new Map((counts.data?.nodes ?? []).map((n) => [n.id, { users: n.users, ads: n.ads }])), [counts.data]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SupporterRow | null>(null);

  const deactivate = useMutation({
    mutationFn: (id: string) => crmApi.removeSupporter(id),
    onSuccess: () => {
      toast({ title: 'پشتیبان غیرفعال شد', description: 'سرنخ‌هایش به استخر برگشتند (تاریخچه محفوظ است)' });
      void qc.invalidateQueries({ queryKey: ['crm'] });
    },
    onError: (e: Error) => toast({ title: 'خطا', description: e.message, variant: 'destructive' }),
  });

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: 'کپی شد' });
    } catch {
      /* بدون https clipboard نداریم */
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-extrabold">پشتیبان‌ها</h1>
          <p className="text-xs text-muted-foreground">تیم دعوت — دامنهٔ دسته‌ها، سهمیهٔ تماس و کد رفرال هر کدام</p>
          {counts.data && (
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              کل استخر دعوت: <b className="text-emerald-700">{toFa(counts.data.total.users)} کاربر</b> فعالِ دارای آگهی در {toFa(counts.data.total.ads)} آگهی — تقسیمش را بین پشتیبان‌ها زیر می‌بینید
            </p>
          )}
        </div>
        <Button className="gap-1.5 bg-emerald-600 hover:bg-emerald-700" onClick={() => { setEditing(null); setDialogOpen(true); }}>
          <Plus size={15} /> پشتیبان جدید
        </Button>
      </div>

      {supporters.isLoading ? (
        <div className="grid min-h-40 place-items-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : supporters.data?.length === 0 ? (
        <Card>
          <CardContent className="grid place-items-center gap-2 p-10 text-center">
            <UserCog className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-bold">هنوز پشتیبانی ثبت نشده</p>
            <p className="text-xs text-muted-foreground">اولین هم‌تیمی‌تان را با دسته‌های مشخص ثبت کنید تا شروع کنیم.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {(supporters.data ?? []).map((s) => {
            const sc = scopes.data?.[s.id];
            const days = sc ? Math.ceil(sc.users / Math.max(1, s.dailyTarget)) : null;
            return (
              <Card key={s.id} className={!s.isActive ? 'opacity-60' : ''}>
                <CardContent className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate text-sm font-extrabold">
                        {s.name}
                        {!s.isActive && <Badge variant="destructive" className="text-[9px]">غیرفعال</Badge>}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground" dir="ltr">{s.phone}</p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button variant="outline" size="sm" className="h-7 px-2 text-[11px]" onClick={() => { setEditing(s); setDialogOpen(true); }}>
                        ویرایش
                      </Button>
                      {s.isActive && (
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px] text-rose-600" disabled={deactivate.isPending} onClick={() => deactivate.mutate(s.id)}>
                          <X size={12} /> غیرفعال
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {s.categoryNames.length === 0 ? (
                      <Badge variant="outline" className="border-amber-200 bg-amber-50 text-[10px] text-amber-700">بدون دسته — استخر خالی</Badge>
                    ) : (
                      s.categoryNames.map((c, i) => (
                        <Badge key={i} variant="secondary" className="text-[10px]">{c}</Badge>
                      ))
                    )}
                  </div>

                  {/* دامنهٔ دید این پشتیبان — برنامه‌ریزی بار دعوت */}
                  <div className={cn('flex items-center justify-between rounded-md border px-2.5 py-1.5 text-[11px]', sc ? 'border-emerald-200/70 bg-emerald-50/50' : 'bg-secondary/40')}>
                    <span className="text-muted-foreground">دامنهٔ دید</span>
                    {sc ? (
                      <span className="flex flex-wrap items-center justify-end gap-x-2 font-bold text-emerald-800">
                        <span>{toFa(sc.users)} کاربر · {toFa(sc.ads)} آگهی</span>
                        {days != null && <span className="font-normal text-emerald-600/90">· پوشش ≈ {toFa(days)} روز</span>}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-muted-foreground">
                        <Loader2 size={11} className="animate-spin" /> در شمارش…
                      </span>
                    )}
                  </div>

                  {s.referralLink && (
                    <button
                      className="flex w-full items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/60 px-2 py-1.5 text-[11px] text-emerald-800"
                      onClick={() => copy(s.referralLink!)}
                      title="کپی لینک دعوت"
                    >
                      <span dir="ltr" className="truncate">لینک دعوت: {s.referralLink}</span>
                      <Copy size={12} className="shrink-0" />
                    </button>
                  )}

                  <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                    <div className="rounded-md bg-secondary/50 p-1.5">
                      <p className="font-extrabold">{toFa(s.stats.leads)}</p>
                      <p className="text-muted-foreground">سرنخ</p>
                    </div>
                    <div className="rounded-md bg-secondary/50 p-1.5">
                      <p className="font-extrabold text-emerald-700">{toFa(s.stats.active)}</p>
                      <p className="text-muted-foreground">فعال‌شده</p>
                    </div>
                    <div className="rounded-md bg-secondary/50 p-1.5">
                      <p className={cn('font-extrabold', s.stats.callsToday >= s.dailyTarget ? 'text-emerald-600' : 'text-amber-600')}>
                        {toFa(s.stats.callsToday)}/{toFa(s.dailyTarget)}
                      </p>
                      <p className="text-muted-foreground">تماس امروز</p>
                    </div>
                    <div className="rounded-md bg-secondary/50 p-1.5">
                      <p className="font-extrabold">{toFa(s.stats.callsTotal)}</p>
                      <p className="text-muted-foreground">کل تماس‌ها</p>
                    </div>
                    <div className="rounded-md bg-secondary/50 p-1.5">
                      <p className="font-extrabold">{toFa(s.stats.openTasks)}</p>
                      <p className="text-muted-foreground">کارهای باز</p>
                    </div>
                    <div className="rounded-md bg-secondary/50 p-1.5">
                      <p className="font-extrabold">{toFa(s.stats.referred)}</p>
                      <p className="text-muted-foreground">زیرمجموعه</p>
                    </div>
                  </div>
                  {s.note && <p className="rounded-md bg-secondary/30 px-2 py-1.5 text-[10px] leading-5 text-muted-foreground">{s.note}</p>}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {taxonomy.data && (
        <SupporterDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          tree={taxonomy.data}
          counts={countsMap}
          editing={editing}
          onSaved={() => void qc.invalidateQueries({ queryKey: ['crm'] })}
        />
      )}
    </div>
  );
}
