'use client';

/**
 * لایه حضور (Presence) و پیام‌های ناخوانده — نسخه ماک با قرارداد عین بک‌اند آینده:
 *
 * presence:
 *  • «آنلاین» = آخرین فعالیت (lastSeenAt) جدیدتر از پنجره ۶۰ ثانیه — نه صرفِ لاگین بودن.
 *  • نشست منقضی/خارج‌شده → lastSeenAt دیگر تازه نمی‌شود → خودکار آفلاین.
 *  • ضربان فعالیت: هر تعامل کاربر (حرکت موس/اسکرول/کلیک/تایپ/فوکوس) مُهر زمانی را تازه می‌کند؛
 *    حداقل فاصله ثبت ۱۰ ثانیه است تا شبیه بک‌اند (heartbeat) رفتار کنیم.
 *  • در فاز اتصال واقعی: POST /api/v1/presence/heartbeat + GET /api/v1/presence/{userId}
 *
 * unread:
 *  • شمارنده پیام‌های ناخوانده کاربر جاری؛ با باز کردن پیام‌ها صفر می‌شود.
 *  • در فاز واقعی: GET /api/v1/messages/unread-count
 */

import { useEffect, useRef, useState } from 'react';
import { toFa } from '@/lib/format';

const ONLINE_WINDOW_MS = 60_000; // پنجره آنلاین: ۶۰ ثانیه از آخرین فعالیت
const HEARTBEAT_MIN_GAP_MS = 10_000; // حداقل فاصله ثبت فعالیت

const LS_LAST_SEEN = 'imach:presence:last-seen';
const LS_UNREAD = 'imach:messages:unread';

/* ─── حضور کاربر جاری ─────────────────────────────────────────────── */

function readLastSeen(): number {
  if (typeof window === 'undefined') return 0;
  const raw = window.localStorage.getItem(LS_LAST_SEEN);
  const n = raw ? Number(raw) : NaN;
  return Number.isFinite(n) ? n : 0;
}

function writeLastSeen(ts: number) {
  try {
    window.localStorage.setItem(LS_LAST_SEEN, String(ts));
  } catch {
    /* حافظه پر — فقط state */
  }
}

export function touchPresence() {
  const now = Date.now();
  const prev = readLastSeen();
  if (now - prev >= HEARTBEAT_MIN_GAP_MS) writeLastSeen(now);
}

export function isSelfOnline(): boolean {
  return Date.now() - readLastSeen() < ONLINE_WINDOW_MS;
}

/* ─── حضور سایر کاربران (ماک قطعی — عین پاسخ endpoint آینده) ─────── */

/**
 * الگوی قطعی بر اساس شناسه کاربر تا رفتار بین رفرش‌ها پایدار بماند؛
 * سه دسته: آنلاین (تازه)، تازه خارج‌شده (۳ تا ۲۰ دقینه)، غایب (ساعت/روز قبل).
 */
export function getPresence(userId: number): { online: boolean; lastSeenMs: number } {
  const bucket = userId % 3;
  if (bucket === 0) return { online: true, lastSeenMs: 0 };
  if (bucket === 1) return { online: false, lastSeenMs: (3 + (userId % 17)) * 60_000 };
  return { online: false, lastSeenMs: ((1 + (userId % 5)) * 3_600_000) };
}

/** «آخرین بازدید» فارسی — عین الگوی باسکول */
export function lastSeenFa(p: { online: boolean; lastSeenMs: number }): string {
  if (p.online) return 'آنلاین';
  const min = Math.max(1, Math.round(p.lastSeenMs / 60_000));
  if (min < 60) return `آخرین بازدید ${toFa(min)} دقیقه پیش`;
  const h = Math.round(min / 60);
  if (h < 24) return `آخرین بازدید ${toFa(h)} ساعت پیش`;
  return `آخرین بازدید ${toFa(Math.round(h / 24))} روز پیش`;
}

/* ─── پیام‌های ناخوانده ───────────────────────────────────────────── */

export function getUnreadCount(): number {
  if (typeof window === 'undefined') return 0;
  const raw = window.localStorage.getItem(LS_UNREAD);
  const n = raw ? Number(raw) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** ورود موفق — پیام‌های رسیده در غیبت کاربر (ماک: ۳) */
export function seedUnreadOnLogin() {
  if (getUnreadCount() === 0) {
    try {
      window.localStorage.setItem(LS_UNREAD, '3');
    } catch {
      /* noop */
    }
  }
}

/** تنظیم دستی شمارنده (تست/دمو) */
export function setUnreadCount(n: number) {
  try {
    window.localStorage.setItem(LS_UNREAD, String(Math.max(0, n)));
  } catch {
    /* noop */
  }
}

export function markAllRead() {
  try {
    window.localStorage.setItem(LS_UNREAD, '0');
  } catch {
    /* noop */
  }
}

/* ─── ضربان فعالیت در ریشه اپ ────────────────────────────────────── */

const ACTIVITY_EVENTS: (keyof WindowEventMap)[] = [
  'mousedown',
  'keydown',
  'touchstart',
  'scroll',
  'focus',
];

/** ضربان سراسری — یک‌بار در ریشه اپ نصب می‌شود */
export function usePresenceHeartbeat() {
  const installed = useRef(false);
  useEffect(() => {
    if (installed.current) return;
    installed.current = true;
    touchPresence();
    const handler = () => touchPresence();
    for (const ev of ACTIVITY_EVENTS) window.addEventListener(ev, handler, { passive: true });
    const tick = window.setInterval(touchPresence, 30_000);
    return () => {
      for (const ev of ACTIVITY_EVENTS) window.removeEventListener(ev, handler);
      window.clearInterval(tick);
    };
  }, []);
}

/* ─── هوک مشترک برای بج‌ها (بازبینی دوره‌ای ۱۵ ثانیه‌ای) ─────────────── */

export function useUnreadCount(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const refresh = () => setCount(getUnreadCount());
    refresh();
    const t = window.setInterval(refresh, 15_000);
    const onStorage = () => refresh();
    window.addEventListener('storage', onStorage);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return count;
}

/* ─── هوک حضور یک کاربر دیگر (بازبینی دوره‌ای ۲۰ ثانیه‌ای) ──────────── */

export function usePresence(userId: number | undefined): { online: boolean; lastSeen: string } {
  const [state, setState] = useState<{ online: boolean; lastSeen: string }>(() => ({
    online: false,
    lastSeen: '',
  }));
  useEffect(() => {
    if (!Number.isFinite(userId) || (userId ?? 0) <= 0) return;
    const refresh = () => {
      const p = getPresence(userId!);
      setState({ online: p.online, lastSeen: lastSeenFa(p) });
    };
    refresh();
    const t = window.setInterval(refresh, 20_000);
    return () => window.clearInterval(t);
  }, [userId]);
  return state;
}
