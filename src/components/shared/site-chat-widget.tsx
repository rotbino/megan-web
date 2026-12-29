'use client';

/**
 * ویجت چت عمومی سایت (۲۴-۱۲ — خواستهٔ مالک):
 * «چت عمومی مثل رایچت ولی با چت خودمون — آیکون در تمام صفحات عمومی؛ بهتره
 * توی صفحهٔ محصول و صفحه‌های خصوصی کاربر نباشه. گوشهٔ پایین، بالاتر از فوتر
 * موبایل، توی چشم، مینیمال و تمیز.»
 *
 *  • دکمهٔ گرد برند (MessageCircle) گوشهٔ پایین-چپِ RTL (سمت راستِ دید) —
 *    fixed، بالاتر از bottom-nav موبایل
 *  • کاربر واردشده: گفتگوی SupportMessage خودش؛ مهمان: فرم شماره+نام+پیام
 *    اول (guestStart) — بدون ثبت‌نام
 *  • ادمین خاموش کرده باشد (جمعه‌ها) → ویجت کلاً رندر نمی‌شود
 *  • اپراتور چت (role=CHAT_OPERATOR) به‌جای پنجرهٔ گفتگو، بجِ منتظران را
 *    روی همین آیکون می‌بیند و لینک مستقیم به /site-chat دارد
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2, MessageCircle, Send, X } from 'lucide-react';
import { useAuth } from '@/lib/mock/auth';
import {
  getMyChatRole,
  getMySiteChat,
  getOperatorBadge,
  getSiteChatStatus,
  sendSiteChat,
  startGuestSiteChat,
  type SiteChatMessage,
} from '@/lib/mock/api';

const POLL_MS = 4_000;

/** (۳۰-۱۲ خواستهٔ مالک) ویجت چت پشتیبانی فقط در صفحهٔ اول سایت رندر می‌شود —
 *  «کلا برش دار و یا فقط در صفحه اول» → گزینهٔ دوم: کانال پشتیبانی زنده می‌ماند
 *  ولی در بقیهٔ صفحات (بازار/کاتالوگ/جزئیات و…) دیگر مزاحم نیست. مسیرهای
 *  خصوصی که قبلاً حذف می‌شدند حالا خودبه‌خود پوشش داده می‌شوند. */
const HOME_PATH = '/';

export function SiteChatWidget({ hidden = false }: { hidden?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<SiteChatMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  // (۲۴-۱۲) نقش اپراتور از سرور — بجِ منتظران روی آیکونِ خودِ اپراتور
  const [isOperator, setIsOperator] = useState(false);
  const [opBadge, setOpBadge] = useState(0);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let alive = true;
    getSiteChatStatus()
      .then((s) => alive && setEnabled(s.enabled))
      .catch(() => alive && setEnabled(true));
    return () => {
      alive = false;
    };
  }, []);

  // نقش اپراتور — بعد از ورود کاربر
  useEffect(() => {
    if (!user) {
      setIsOperator(false);
      return;
    }
    let alive = true;
    getMyChatRole()
      .then((r) => alive && setIsOperator(r.isOperator))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user]);

  // بج اپراتور — هر ۳۰ ثانیه تازه می‌شود (بی‌خواب به صفحه)
  useEffect(() => {
    if (!isOperator) return;
    let alive = true;
    const tick = () =>
      getOperatorBadge()
        .then((b) => alive && setOpBadge(b.awaiting))
        .catch(() => {});
    tick();
    const t = setInterval(tick, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [isOperator]);

  // گفتگو — بارگیری اول + نظرسنجی فقط وقتی پنجره باز است
  const load = useCallback(
    (markRead: boolean) =>
      getMySiteChat(markRead)
        .then((r) => setMessages(r.messages))
        .catch(() => {}),
    [],
  );

  useEffect(() => {
    if (!open || !user || isOperator) return;
    void load(true);
    const t = setInterval(() => void load(false), POLL_MS);
    return () => clearInterval(t);
  }, [open, user, isOperator, load]);

  useEffect(() => {
    if (open && scrollerRef.current) {
      scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight;
    }
  }, [messages, open]);

  if (hidden || enabled === false) return null;
  // (۳۰-۱۲) فقط صفحهٔ اول — بقیهٔ صفحات بی‌ویجت؛ صفحهٔ کاتالوگ آیکون شناور
  // خودش را دارد که مستقیم به چت «فروشنده» وصل است (CatalogFloatingChat)
  if (pathname !== HOME_PATH) return null;

  const send = () => {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    setError('');
    if (user) {
      sendSiteChat(t)
        .then((m) => {
          setMessages((prev) => [...prev, m]);
          setText('');
        })
        .catch((e: Error) => setError(e.message))
        .finally(() => setSending(false));
    } else {
      // مهمان: شماره + نام از فرم داخل پنجره — ساده و یک‌مرحله‌ای
      const phone = (document.getElementById('sc-phone') as HTMLInputElement | null)?.value?.trim() ?? '';
      const name = (document.getElementById('sc-name') as HTMLInputElement | null)?.value?.trim() ?? '';
      if (!/^09\d{9}$/.test(phone.replace(/\D/g, ''))) {
        setError('شماره موبایل معتبر وارد کنید (۰۹xxxxxxxxx).');
        setSending(false);
        return;
      }
      startGuestSiteChat({ phone: phone.replace(/\D/g, ''), name, text: t })
        .then((r) => {
          setMessages((prev) => [...prev, r.message]);
          setText('');
        })
        .catch((e: Error) => setError(e.message))
        .finally(() => setSending(false));
    }
  };

  const toggle = () => {
    if (isOperator) {
      // اپراتور: کلیک = رفتن به کنسول جدا (خواستهٔ مالک — جدا از پنل ادمین)
      router.push('/site-chat');
      return;
    }
    setOpen((o) => !o);
  };

  return (
    <>
      {/* دکمهٔ شناور — گوشهٔ پایین سمت راستِ دید (خواستهٔ مالک)، بالاتر از
          bottom-nav موبایل؛ در RTL همین right-4 است */}
      <button
        type="button"
        onClick={toggle}
        aria-label={isOperator ? 'کنسول چت پشتیبانی' : 'چت با پشتیبانی آیمچ'}
        className="fixed bottom-20 right-4 z-40 grid size-13 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 active:scale-95 md:bottom-6 md:size-14"
      >
        <MessageCircle size={22} />
        {opBadge > 0 && (
          <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-extrabold tabular-nums text-white">
            {opBadge > 99 ? '۹۹+' : opBadge.toLocaleString('fa-IR')}
          </span>
        )}
      </button>

      {/* پنجرهٔ گفتگو — مینیمال: سربرگ + پیام‌ها + ورودی؛ زیر دکمه سمت راست */}
      {open && !isOperator && (
        <div className="fixed bottom-36 right-4 z-40 flex h-[26rem] w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border bg-card shadow-2xl md:bottom-24">
          <div className="flex items-center justify-between border-b bg-primary px-3 py-2.5 text-primary-foreground">
            <div className="min-w-0">
              <p className="text-[13px] font-extrabold">پشتیبانی آیمچ</p>
              <p className="text-[10px] text-primary-foreground/80">
                معمولاً کمتر از چند ساعت پاسخ می‌دهیم
              </p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="بستن چت">
              <X size={16} />
            </button>
          </div>

          {/* پیام‌ها */}
          <div ref={scrollerRef} className="flex-1 space-y-2 overflow-y-auto p-3" dir="rtl">
            {messages.length === 0 && (
              <p className="mt-6 text-center text-[11px] leading-5 text-muted-foreground">
                سلام 👋 سوال یا نیاز به راهنمایی دارید؟ پیامتان را بنویسید — اپراتور ما
                پاسخ می‌دهد.
              </p>
            )}
            {messages.map((m) => (
              <div key={m.id} className={m.from === 'me' ? 'flex justify-start' : 'flex justify-end'}>
                <div
                  className={
                    m.from === 'me'
                      ? 'max-w-[85%] rounded-xl rounded-br-sm bg-primary px-3 py-1.5 text-[12px] leading-5 text-primary-foreground'
                      : 'max-w-[85%] rounded-xl rounded-bl-sm bg-secondary px-3 py-1.5 text-[12px] leading-5 text-foreground'
                  }
                >
                  {m.text}
                </div>
              </div>
            ))}
          </div>

          {/* فرم مهمان (قبل از اولین پیام) یا ورودی ارسال */}
          {!user && messages.length === 0 ? (
            <div className="space-y-2 border-t p-3">
              <input
                id="sc-phone"
                inputMode="numeric"
                placeholder="شماره موبایل (۰۹…)"
                dir="ltr"
                className="h-9 w-full rounded-md border bg-background px-3 text-[12px]"
                autoComplete="tel"
              />
              <input
                id="sc-name"
                placeholder="نام شما (اختیاری)"
                className="h-9 w-full rounded-md border bg-background px-3 text-[12px]"
                autoComplete="name"
              />
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="پیام شما…"
                rows={2}
                className="w-full resize-none rounded-md border bg-background p-2 text-[12px]"
              />
              {error && <p className="text-[11px] font-bold text-destructive">{error}</p>}
              <button
                type="button"
                onClick={send}
                disabled={sending}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-primary text-[12px] font-bold text-primary-foreground disabled:opacity-60"
              >
                {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
                ارسال پیام
              </button>
              <p className="text-center text-[10px] text-muted-foreground">
                بعد از ارسال، پاسخ‌ها به همین شماره در همین چت می‌آید.
              </p>
            </div>
          ) : (
            <div className="flex items-end gap-2 border-t p-2.5">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="پیام شما…"
                rows={1}
                className="max-h-24 min-h-9 flex-1 resize-none rounded-md border bg-background p-2 text-[12px]"
              />
              <button
                type="button"
                onClick={send}
                disabled={sending || !text.trim()}
                aria-label="ارسال"
                className="grid size-9 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground disabled:opacity-50"
              >
                {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
              </button>
            </div>
          )}
          {error && messages.length > 0 && (
            <p className="px-3 pb-2 text-[11px] font-bold text-destructive">{error}</p>
          )}
        </div>
      )}
    </>
  );
}
