'use client';

/**
 * کنسول اپراتور چت عمومی (۲۴-۱۲ — خواستهٔ مالک):
 * «جایی که اپراتور جواب چت کاربران را بدهد — صفحهٔ جدا از پنل ادمین، مثل
 * imach.ir/site-chat. کاربر اپراتور بدون رفتن به این صفحه هم متوجه شود —
 * بج عددی روی آیکون چت خودش (در ویجت عمومی).»
 *
 * ساده و مینیمال: دو ستون — لیست گفتگوها (جستجو) + پنجرهٔ پیام/پاسخ.
 * ورود: همان لاگین سایت (شماره)؛ فقط role=CHAT_OPERATOR/ADMIN دسترسی دارد.
 * نظرسنجی سبک هر ۵ ثانیه — بدون websocket پیچیده (حجم کم است).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, MessageCircle, Search, Send } from 'lucide-react';
import { useAuth } from '@/lib/mock/auth';
import {
  getMyChatRole,
  getOperatorBadge,
  getOperatorMessages,
  getOperatorThreads,
  operatorReply,
  type SiteChatMessage,
  type SiteChatThread,
} from '@/lib/mock/api';
import { timeAgoFa } from '@/lib/format';

const POLL_THREADS_MS = 8_000;
const POLL_MESSAGES_MS = 4_000;

export default function SiteChatConsolePage() {
  const { user, loading } = useAuth();
  const [isOperator, setIsOperator] = useState<boolean | null>(null);
  const [threads, setThreads] = useState<SiteChatThread[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SiteChatMessage[]>([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState('');
  const [badge, setBadge] = useState(0);
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      setIsOperator(false);
      return;
    }
    getMyChatRole()
      .then((r) => setIsOperator(r.isOperator))
      .catch(() => setIsOperator(false));
  }, [user, loading]);

  const refreshThreads = useCallback(() => {
    getOperatorThreads()
      .then(setThreads)
      .catch(() => {});
    getOperatorBadge()
      .then((b) => setBadge(b.awaiting))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isOperator !== true) return;
    refreshThreads();
    const t = setInterval(refreshThreads, POLL_THREADS_MS);
    return () => clearInterval(t);
  }, [isOperator, refreshThreads]);

  // پیام‌های گفتگوی فعال — باز کردن = خواندن (سمت سرور)
  useEffect(() => {
    if (isOperator !== true || !activeId) return;
    getOperatorMessages(activeId)
      .then(setMessages)
      .catch(() => {});
    const t = setInterval(() => {
      getOperatorMessages(activeId)
        .then(setMessages)
        .catch(() => {});
    }, POLL_MESSAGES_MS);
    return () => clearInterval(t);
  }, [isOperator, activeId]);

  useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight;
  }, [messages]);

  const filtered = useMemo(() => {
    const q = search.trim();
    if (!q) return threads;
    return threads.filter(
      (t) => t.phone.includes(q) || t.name.includes(q) || t.lastText.includes(q),
    );
  }, [threads, search]);

  const active = threads.find((t) => t.userId === activeId) ?? null;

  const send = () => {
    const t = reply.trim();
    if (!t || !activeId || sending) return;
    setSending(true);
    operatorReply(activeId, t)
      .then((m) => {
        setMessages((prev) => [...prev, m]);
        setReply('');
        void refreshThreads();
      })
      .catch(() => {})
      .finally(() => setSending(false));
  };

  if (loading || isOperator === null) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="grid min-h-screen place-items-center px-4">
        <div className="rounded-lg border bg-card p-6 text-center shadow-sm">
          <MessageCircle className="mx-auto size-8 text-primary" />
          <h1 className="mt-2 text-sm font-extrabold">کنسول چت پشتیبانی</h1>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            برای پاسخ‌دهی به چت کاربران، با شمارهٔ اپراتور خود وارد شوید.
          </p>
          <LoginHint />
        </div>
      </div>
    );
  }

  if (isOperator === false) {
    return (
      <div className="grid min-h-screen place-items-center px-4">
        <div className="rounded-lg border bg-card p-6 text-center shadow-sm">
          <h1 className="text-sm font-extrabold">دسترسی ندارید</h1>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            این صفحه ویژهٔ اپراتورهای چت پشتیبانی است. برای دریافت نقش اپراتور با
            مدیر سایت تماس بگیرید.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-secondary/30">
      {/* سربرگ */}
      <header className="flex items-center justify-between border-b bg-card px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-md bg-primary/10 text-primary">
            <MessageCircle size={16} />
          </span>
          <div>
            <h1 className="text-[13px] font-extrabold">کنسول چت پشتیبانی</h1>
            <p className="text-[10px] text-muted-foreground">
              پاسخ به چت عمومی کاربران سایت
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          {badge > 0 ? (
            <span className="rounded-full bg-destructive/10 px-2 py-0.5 font-bold text-destructive">
              {badge.toLocaleString('fa-IR')} گفتگو منتظر پاسخ
            </span>
          ) : (
            <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 font-bold text-emerald-700">
              همه پاسخ داده شد
            </span>
          )}
        </div>
      </header>

      {/* بدنه: لیست + پنجره */}
      <div className="grid min-h-0 flex-1 md:grid-cols-[20rem_1fr]">
        {/* لیست گفتگوها */}
        <aside className="flex min-h-0 flex-col border-l bg-card md:border-l-0">
          <div className="border-b p-2">
            <div className="relative">
              <Search size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو شماره/نام…"
                className="h-8 w-full rounded-md border bg-background pr-8 pl-2 text-[12px]"
              />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {filtered.length === 0 && (
              <p className="p-4 text-center text-[11px] text-muted-foreground">
                گفتگویی نیست — پیام کاربران در ویجت چت سایت این‌جا می‌آید.
              </p>
            )}
            {filtered.map((t) => (
              <button
                key={t.userId}
                type="button"
                onClick={() => setActiveId(t.userId)}
                className={`flex w-full items-start gap-2 border-b px-3 py-2.5 text-start transition-colors hover:bg-secondary/40 ${
                  activeId === t.userId ? 'bg-primary/5' : ''
                }`}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-[11px] font-extrabold text-secondary-foreground">
                  {(t.name || t.phone.slice(-2)).slice(0, 2)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12px] font-bold">{t.name || 'بی‌نام'}</span>
                    <span className="shrink-0 text-[9.5px] text-muted-foreground">
                      {timeAgoFa(t.lastAt)}
                    </span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5">
                    <span className="truncate text-[10.5px] text-muted-foreground" dir="ltr">
                      {t.phone}
                    </span>
                    {t.unread > 0 && (
                      <span className="grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[9px] font-extrabold text-white">
                        {t.unread.toLocaleString('fa-IR')}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] leading-4 text-muted-foreground">
                    {t.lastFrom === 'admin' ? 'شما: ' : ''}
                    {t.lastText}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </aside>

        {/* پنجرهٔ گفتگو */}
        <main className="flex min-h-0 flex-col">
          {active ? (
            <>
              <div className="border-b bg-card px-4 py-2">
                <p className="text-[12.5px] font-extrabold">{active.name || 'کاربر'}</p>
                <p className="text-[10.5px] text-muted-foreground" dir="ltr">
                  {active.phone}
                </p>
              </div>
              <div ref={scrollerRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4" dir="rtl">
                {messages.map((m) => (
                  <div key={m.id} className={m.from === 'me' ? 'flex justify-start' : 'flex justify-end'}>
                    <div
                      className={
                        m.from === 'me'
                          ? 'max-w-[70%] rounded-xl rounded-br-sm bg-primary px-3 py-1.5 text-[12px] leading-5 text-primary-foreground'
                          : 'max-w-[70%] rounded-xl rounded-bl-sm bg-card px-3 py-1.5 text-[12px] leading-5 shadow-sm'
                      }
                    >
                      {m.text}
                      <span className="mt-0.5 block text-[9px] opacity-60">
                        {timeAgoFa(m.at)}
                      </span>
                    </div>
                  </div>
                ))}
                {messages.length === 0 && (
                  <p className="mt-8 text-center text-[11px] text-muted-foreground">
                    پیامی در این گفتگو نیست.
                  </p>
                )}
              </div>
              <div className="flex items-end gap-2 border-t bg-card p-2.5">
                <textarea
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  placeholder="پاسخ شما…"
                  rows={1}
                  className="max-h-24 min-h-9 flex-1 resize-none rounded-md border bg-background p-2 text-[12px]"
                />
                <button
                  type="button"
                  onClick={send}
                  disabled={sending || !reply.trim()}
                  aria-label="ارسال پاسخ"
                  className="grid size-9 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground disabled:opacity-50"
                >
                  {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                </button>
              </div>
            </>
          ) : (
            <div className="grid flex-1 place-items-center">
              <p className="text-[12px] text-muted-foreground">
                یک گفتگو را از لیست انتخاب کنید
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

/** نکتهٔ ورود — شمارهٔ اپراتور و مسیر همان لاگین سایت است */
function LoginHint() {
  return (
    <p className="mt-3 text-[10.5px] leading-5 text-muted-foreground">
      ورود با شمارهٔ موبایل در فرم ورود سایت انجام می‌شود — بعد از ورود دوباره
      این صفحه را باز کنید.
    </p>
  );
}
