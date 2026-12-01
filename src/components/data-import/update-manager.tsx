'use client';

/**
 * آپدیت قیمت‌ها + «کاربران در انتظار ایمپورت» — صفحهٔ «دیتا ایمپورت → آپدیت»
 * (خواستهٔ مالک ۲۱-۱۱: «یک تیر برای دو نشان»؛ نوسازی ۲۲-۱۱: لیست ماندگار).
 *
 * یک دکمه = یک پاس کامل روی N هزار آگهی آخرِ پاسکال (بدون کوکی، sort_by=RD):
 *   • هر بچ ۱۰۰۰تایی با یک فراخوانی به بک‌اند می‌رود (سرورلس‌پسند — هر تکه
 *     ≪ تایم‌اوت ۶۰ث) و همان‌جا: قیمت/موجودی/حداقل‌سفارش آگهی‌های موجود در
 *     ایمچ مقایسه و فقط متفاوت‌ها آپدیت می‌شوند + کاربران تازه‌ثبت‌نامِ غایب
 *     «همان‌جا در دیتابیس ثبت می‌شوند» (خواستهٔ مالک ۲۲-۱۱: یک بار که پیدا
 *     شدیم دیگر توی دیتابیس داریمش — بدون موبایل).
 *   • بین بچ‌ها ۵ ثانیه وقفه (خواستهٔ مالک: «پاسکال تشخیص ندهد ماشین هست») —
 *     شمارش معکوس روی دکمه + گارد سرور؛ حتی دابل‌کلیک/دو تب فاصله را نمی‌شکند.
 *   • گزارش زندهٔ هر بچ: گرفته‌شده / در ایمچ / آپدیت‌شده / بدون تغییر / آگهی
 *     جدید + جمع کل.
 *
 * «کاربران در انتظار ایمپورت» (۲۲-۱۱):
 *   • جدول از دیتابیس خوانده می‌شود (اندپوینت pending) — ماندگار بین
 *     جلسه‌ها/ریفرش‌ها؛ رکوردهای ایمپورت‌شدهٔ کامل موقع خواندن خودکار از
 *     لیست خارج می‌شوند (خودترمیمی).
 *   • دکمهٔ «گرفتن موبایل»: فقط شماره را از پاسکال می‌گیرد (کوکی — هر کوکی
 *     روزی ۳۰ شماره؛ شمارندهٔ سهمیه روی صفحه) و روی رکورد همان کاربر ذخیره
 *     می‌کند.
 *   • دکمهٔ «ایمپورت»: اول رکورد کاربر را نگاه می‌کند — موبایل گرفته شده →
 *     مستقیم ایمپورت کامل (دادهٔ کاربر، آگهی‌ها، کامنت‌ها و بقیه)؛ نگرفته →
 *     اول موبایل از پاسکال گرفته و ذخیره می‌شود و بلافاصله ایمپورت کامل
 *     شروع می‌شود. با موفقیت، کاربر از لیست خارج می‌شود.
 *
 * نوسازی ۲۴-۱۱ (خواستهٔ مالک — «به هر دلیل»): اگر رکورد موبایل ندارد و
 * گرفتن خودکار از پاسکال هم نشد (کوکی/سهمیه/قفل/خطا — هر چه)، «مودال ورود
 * دستی شماره» باز می‌شود؛ مالک شماره را خودش از باسکول می‌گیرد و وارد
 * می‌کند؛ شماره اول در دیتابیس (رکورد انتظار) ذخیره می‌شود و بعد بلافاصله
 * ایمپورت شروع می‌شود — بدون مصرف سهمیهٔ کوکی. مسیر رفع کوکی هم داخل
 * همان مودال دکمهٔ جداگانه دارد.
 *
 * نوسازی ۲۳-۱۱ (خواستهٔ مالک): لیست «در انتظار ایمپورت» صفحه‌بندی ۵۰تایی +
 * فیلتر روزِ ثبت‌نام (امروز / دیروز / ۲ و ۳ روز پیش / «سایر» با عدد دلخواه /
 * همه) دارد؛ ریشه‌یابی خطای «کوکی لاگین نیست» هم انجام شد — ظرف کوکی زنده:
 * Set-Cookie پاسخ‌های پاسکال پذیرفته و ارسال می‌شود (مثل مرورگر) تا سشنِ
 * ۲ساعتهٔ laravel_session زنده بماند.
 *
 *   • «استخراج تک‌کاربر»: یوزرنیم پاسکال → موجود = توست با یوزرنیم آیمچ بدون
 *     تماس با پاسکال؛ غایب = شماره + ایمپورت کامل.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Database,
  Globe,
  KeyRound,
  Loader2,
  Phone,
  Play,
  Plus,
  RefreshCw,
  Search,
  Square,
  Trash2,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { JobPanel } from '@/components/importer/job-panel';
import {
  ADMIN_PHONE,
  importerApi,
  phoneFetchErrorClass,
  updateApi,
  isPascalCookieError,
  type ImportJob,
  type PendingImportUser,
  type ScanResult,
  type SetPascalCookieResult,
} from '@/lib/importer/client';
import { dateFa, timeAgoFa, toFa } from '@/lib/format';
import { cn } from '@/lib/utils';

/** اندازهٔ هر بچ — همان سقف سرویس */
const BATCH = 1000;
/** فاصلهٔ بین بچ‌ها (میلی‌ثانیه) — خواستهٔ مالک */
const GAP_MS = 5_000;
/** سقف ایمنی تعداد بچ در یک پاس */
const MAX_BATCHES = 30;
/** تعداد ردیف هر صفحهٔ لیست «در انتظار ایمپورت» — خواستهٔ مالک ۲۳-۱۱ */
const PENDING_PAGE_SIZE = 50;

// ── گرفتن گروهی موبایل — نسخهٔ ۱-۱۲ (خواستهٔ مالک) ─────────────────────────────
/** باسکول به هر کوکی ۳۰ شماره می‌دهد (پیش‌تر ۲۰ تصور می‌شد)؛ با N کوکی در
 *  لیست، روزی N×۳۰ شماره می‌گیریم */
const PHONE_PER_COOKIE = 30;

/** سقف گرفتن گروهی در یک دکمه — بدون لیست کوکی: ۳۰ (کوکی فعالِ بک‌اند)؛
 *  با N کوکی در لیست: N×۳۰ */
function bulkTakeCount(cookieCount: number): number {
  return Math.max(1, cookieCount) * PHONE_PER_COOKIE;
}
/** لیست کوکی‌ها در localStorage — لازم نیست در env باشد (خواستهٔ مالک) */
const LS_COOKIES = 'imach:bascol:cookies:v1';
/** شمارهٔ کوکی فعال (همان کلید لیست + پسوند) */
const LS_ACTIVE_COOKIE = 'imach:bascol:active-cookie:v1';
/** دفتر IP↔کوکی در localStorage: باسکول اگر یک IP را با دو کوکی ببیند، همهٔ
 *  شماره‌ها را بلاک می‌کند — قبل از هر کوکی جدید، تازه‌بودن IP همین‌جا چک می‌شود */
const LS_IP_LEDGER = 'imach:bascol:ip-ledger:v1';

/** رکورد دفتر IP: کوکی idx در این روز از ip استفاده کرده */
interface IpLedgerEntry {
  idx: number;
  ip: string;
  at: string;
}
type IpLedger = { day: string; entries: IpLedgerEntry[] };

/** تاریخ محلی YYYY-MM-DD — دفتر IP روزانه است (سهمیه‌ها هم روزانه ریست می‌شوند) */
function localDay(): string {
  return new Date().toLocaleDateString('sv');
}

function loadCookieList(): string[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(LS_COOKIES) ?? '[]');
    return Array.isArray(raw) ? raw.filter((c) => typeof c === 'string' && c.trim()) : [];
  } catch {
    return [];
  }
}

function saveCookieList(cookies: string[]): void {
  try {
    window.localStorage.setItem(LS_COOKIES, JSON.stringify(cookies));
  } catch {
    /* پرشدن حافظه — مهم نیست؛ در حافظهٔ صفحه می‌مانیم */
  }
}

function loadActiveCookieIdx(): number {
  try {
    const raw = JSON.parse(window.localStorage.getItem(LS_ACTIVE_COOKIE) ?? 'null') as {
      day: string;
      idx: number;
    } | null;
    if (raw && raw.day === localDay() && Number.isInteger(raw.idx)) return Math.max(0, raw.idx);
  } catch {
    /* خوانده نشد — از کوکی اول */
  }
  return 0;
}

/** ذخیرهٔ کوکی فعال — با روز؛ سهمیه‌ها روزانه‌اند و با روز تازه از کوکی اول شروع می‌کنیم */
function saveActiveCookieIdx(idx: number): void {
  try {
    window.localStorage.setItem(LS_ACTIVE_COOKIE, JSON.stringify({ day: localDay(), idx }));
  } catch {
    /* همان وضعیتِ saveCookieList */
  }
}

function loadIpLedger(): IpLedger {
  try {
    const raw = JSON.parse(window.localStorage.getItem(LS_IP_LEDGER) ?? 'null') as IpLedger | null;
    if (raw && raw.day === localDay() && Array.isArray(raw.entries)) {
      return { day: raw.day, entries: raw.entries.filter((e) => e && typeof e.ip === 'string') };
    }
  } catch {
    /* دفتر قدیمی/خراب — روز تازه */
  }
  return { day: localDay(), entries: [] };
}

function saveIpLedger(ledger: IpLedger): void {
  try {
    window.localStorage.setItem(LS_IP_LEDGER, JSON.stringify(ledger));
  } catch {
    /* همان بالا */
  }
}

/** هویت کوکی برای جلوگیری از دوبار ذخیرهٔ یک کوکی — جفت user_phone */
function cookieIdentity(cookie: string): string {
  return cookie.match(/user_phone=([^;]+)/i)?.[1] ?? cookie;
}

/** برچسب کوتاه یک کوکی برای نمایش — پیشوند user_phone برای تشخیص چشمی */
function cookieLabel(cookie: string): string {
  return `${cookieIdentity(cookie).slice(0, 10)}…`;
}

/** تقسیم متن پیست‌شده به چند کوکی — هر بلوک جدا با خط خالی (یک کوکی چندخطی
 *  کپی‌شده از پنل Cookies همچنان یک بلوک می‌ماند) */
function splitPastedCookies(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** برچسب روز برای فیلتر لیست «در انتظار ایمپورت» — N=0 امروز، ۱ دیروز، … */
function dayLabelFa(days: number): string {
  if (days === 0) return 'امروز';
  if (days === 1) return 'دیروز';
  return `${toFa(days)} روز پیش`;
}

/** شماره‌های دکمه‌های صفحه — تا ۷ صفحه همه؛ بیشتر: اول و آخر + همسایه‌های جاری */
function pageNumbers(current: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set<number>([1, 2, current - 1, current, current + 1, pages - 1, pages]);
  const nums = [...set].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out: (number | '…')[] = [];
  let prev = 0;
  for (const n of nums) {
    if (n - prev > 1) out.push('…');
    out.push(n);
    prev = n;
  }
  return out;
}

type RunStatus = 'idle' | 'running' | 'pausing' | 'done' | 'stopped' | 'error';

interface BatchRow {
  index: number;
  from: number;
  to: number;
  status: 'pending' | 'running' | 'done' | 'error' | 'skipped';
  res?: ScanResult;
  error?: string;
}

/** وضعیت هر کاربر در لیست (دکمه‌های موبایل/ایمپورت) */
type UserState =
  | { kind: 'idle' }
  | { kind: 'phone' }
  | { kind: 'importing'; jobId: string }
  | { kind: 'done' }
  | { kind: 'error'; message: string };

const runStatusLabel: Record<RunStatus, string> = {
  idle: 'آماده',
  running: 'در حال اجرا',
  pausing: 'وقفهٔ ۵ ثانیه‌ای…',
  done: 'تمام شد',
  stopped: 'متوقف شد',
  error: 'خطا',
};

// ═══════════════════════════ صفحه ═══════════════════════════

export function UpdateManager() {
  const { toast } = useToast();

  // ── پیکربندی پاس ──
  const [batchCount, setBatchCount] = useState(10);
  const [recentDays, setRecentDays] = useState(10);

  // ── مودال کوکی پاسکال (۲۳-۱۱ عصر) — خواستهٔ مالک: به‌جای ویرایش .env و
  // ری‌استارت، خطای کوکی خودش مودال «تنظیم کوکی» را باز می‌کند؛ بعد از ذخیرهٔ
  // موفق، همان دکمه‌ای که خطا داد خودکار دوباره اجرا می‌شود ──
  const [cookieDialog, setCookieDialog] = useState<{
    open: boolean;
    reason?: string;
    retry?: { kind: 'phone' | 'import'; user: PendingImportUser };
  }>({ open: false });

  // ── لیست کوکی‌های باسکول (۱-۱۲ — خواستهٔ مالک) + مودال تعویض IP: گرفتن
  // گروهی چندکوکیه — کوکی‌ها به‌ترتیب مصرف می‌شوند و قبل از هر کوکی بعدی،
  // IP باید عوض شده باشد (باسکول با یک IP و دو کوکی همهٔ شماره‌ها را بلاک می‌کند) ──
  const [cookieList, setCookieList] = useState<string[]>([]);
  const cookieListRef = useRef<string[]>([]);
  const [activeCookieIdx, setActiveCookieIdx] = useState(0);
  const activeCookieIdxRef = useRef(0);
  const [cookiesOpen, setCookiesOpen] = useState(false);
  /** مودال تعویض IP — {IP فعلی، کوکیِ صاحب IP تکراری، کوکی بعدیِ مقصد} */
  const [ipModal, setIpModal] = useState<{
    ip: string | null;
    usedByIdx?: number;
    targetIdx: number;
  } | null>(null);
  const ipModalResolveRef = useRef<((action: 'retry' | 'abort') => void) | null>(null);

  // ── مودال ورود دستی شمارهٔ موبایل (۲۴-۱۱ — خواستهٔ مالک): رکورد موبایل
  // ندارد و گرفتن خودکار از پاسکال هم به هر دلیلی نشد → این مودال باز
  // می‌شود؛ شمارهٔ دستی اول در دیتابیس ذخیره و بعد (در حالت ایمپورت)
  // بلافاصله ایمپورت شروع می‌شود ──
  const [manualPhone, setManualPhone] = useState<{
    open: boolean;
    mode: 'phone' | 'import';
    user: PendingImportUser | null;
    reason?: string;
  }>({ open: false, mode: 'phone', user: null });

  // ── وضعیت پاس ──
  const [status, setStatus] = useState<RunStatus>('idle');
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [countdown, setCountdown] = useState(0);
  const stopRef = useRef(false);
  /** آخرین مجموع برای توست پایان (state داخل حلقه کهنه می‌شود) */
  const batchesRef = useRef<BatchRow[]>([]);
  useEffect(() => {
    batchesRef.current = batches;
  }, [batches]);

  // ── کاربران در انتظار ایمپورت (لیست ماندگار از دیتابیس) ──
  const [pendingUsers, setPendingUsers] = useState<PendingImportUser[]>([]);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [userStates, setUserStates] = useState<Record<number, UserState>>({});
  const [budget, setBudget] = useState<{ limit: number; used: number; remaining: number } | null>(null);

  // ── فیلتر روز + صفحه‌بندی ۵۰تایی (خواستهٔ مالک ۲۳-۱۱) ──
  /** روزِ فیلتر ثبت‌نام — null یعنی همهٔ روزها؛ 0=امروز، ۱=دیروز، … */
  const [pendingDay, setPendingDay] = useState<number | null>(null);
  const [pendingPage, setPendingPage] = useState(1);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [pendingPages, setPendingPages] = useState(1);
  /** ورودی عددیِ فیلتر «سایر» (N روز پیش) */
  const [customDayOpen, setCustomDayOpen] = useState(false);
  const [customDayText, setCustomDayText] = useState('');

  // ── جاب ایمپورت در جریان (کاربر لیست یا تک‌کاربر) ──
  const [job, setJob] = useState<ImportJob | null>(null);

  // ── گرفتن گروهی موبایل — چندکوکیه (۱-۱۲ — خواستهٔ مالک): دکمهٔ «ایمپورت»
  // کاربرانِ اولِ لیستِ بدون‌شماره را یکی‌یکی با وقفهٔ ۵ ثانیه‌ای شماره می‌گیرد؛
  // کوکی‌ها از «کوکی‌ها» به‌ترتیب مصرف می‌شوند (هر کوکی روزی ۳۰) ──
  const [bulkPhone, setBulkPhone] = useState<{
    running: boolean;
    done: number;
    total: number;
    countdown: number;
    /** برچسب کوکی فعالِ گرفتن گروهی (۱-۱۲ — چندکوکیه) */
    cookieLabel?: string;
  }>({ running: false, done: 0, total: 0, countdown: 0 });
  const bulkStopRef = useRef(false);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** جاب در حال اجراست؟ — دکمه‌های ایمپورت دیگر ردیف‌ها قفل می‌شوند */
  const importBusy = job?.status === 'running';

  // شمارش معکوس وقفهٔ بین بچ‌ها
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1_000);
    return () => clearTimeout(t);
  }, [countdown]);

  // شمارش معکوس وقفهٔ ۵ ثانیه‌ای گرفتن گروهی موبایل (۲۶-۱۱)
  useEffect(() => {
    if (bulkPhone.countdown <= 0) return;
    const t = setTimeout(() => setBulkPhone((b) => ({ ...b, countdown: b.countdown - 1 })), 1_000);
    return () => clearTimeout(t);
  }, [bulkPhone.countdown]);

  useEffect(
    () => () => {
      if (pollTimer.current) clearTimeout(pollTimer.current);
    },
    [],
  );

  // ── لیست کوکی‌ها از localStorage (۱-۱۲) — فقط روی کلاینت ──
  useEffect(() => {
    const list = loadCookieList();
    cookieListRef.current = list;
    setCookieList(list);
    const idx = Math.min(loadActiveCookieIdx(), Math.max(0, list.length - 1));
    activeCookieIdxRef.current = idx;
    setActiveCookieIdx(idx);
  }, []);

  // ── لیست «در انتظار ایمپورت» — با فیلتر روز و صفحهٔ جاری (۲۳-۱۱) ──
  const loadPending = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setPendingLoading(true);
      try {
        const res = await updateApi.pending({
          adminPhone: ADMIN_PHONE,
          page: pendingPage,
          pageSize: PENDING_PAGE_SIZE,
          days: pendingDay,
        });
        setPendingUsers(res.users);
        setPendingTotal(res.total);
        setPendingPages(res.pages);
        // سرور صفحهٔ درخواستی را محدود می‌کند (مثلاً بعد از حذف ردیف‌ها) —
        // همان را روی UI هم بگذار تا «صفحهٔ خالی» نداشته باشیم
        if (res.page !== pendingPage) setPendingPage(res.page);
      } catch (err) {
        toast({
          title: 'خواندن لیست «در انتظار ایمپورت» ناموفق بود',
          description: err instanceof Error ? err.message : 'خطای نامشخص',
          variant: 'destructive',
        });
      } finally {
        setPendingLoading(false);
      }
    },
    [pendingDay, pendingPage, toast],
  );

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  // ── فیلتر «سایر»: عدد روز با تأخیر کوتاه اعمال می‌شود (تا حین تایپینگ عدد،
  // به‌ازای هر رقم درخواست نزنیم) ──
  useEffect(() => {
    if (!customDayOpen) return;
    const t = customDayText.trim();
    const n = Number(t);
    if (!t || !Number.isFinite(n) || n < 0 || n > 3650) return;
    const timer = setTimeout(() => {
      setPendingDay(Math.floor(n));
      setPendingPage(1);
    }, 600);
    return () => clearTimeout(timer);
  }, [customDayOpen, customDayText]);

  /** انتخاب فیلتر روز — همیشه به صفحهٔ ۱ برمی‌گردد */
  const pickDay = useCallback((days: number | null) => {
    setPendingDay(days);
    setPendingPage(1);
  }, []);

  // ── جمع کل پاس ──
  const totals = useMemo(() => {
    const t = { fetched: 0, kept: 0, inImach: 0, updated: 0, unchanged: 0, notInImach: 0, usersSeen: 0 };
    for (const b of batches) {
      if (!b.res) continue;
      t.fetched += b.res.fetched;
      t.kept += b.res.kept;
      t.inImach += b.res.inImach;
      t.updated += b.res.updated;
      t.unchanged += b.res.unchanged;
      t.notInImach += b.res.notInImach;
      t.usersSeen += b.res.usersSeen;
    }
    return t;
  }, [batches]);

  // ── حلقهٔ اصلی پاس — startFrom برای «تلاش مجدد از بچ خطاخورده» ──
  const runScan = useCallback(
    async (count: number, startFrom = 0) => {
      stopRef.current = false;
      setStatus('running');
      const rows: BatchRow[] = Array.from({ length: count }, (_, k) => {
        const i = startFrom + k;
        return { index: i, from: i * BATCH, to: (i + 1) * BATCH, status: 'pending' as const };
      });
      // بچ‌های قبلیِ موفق حفظ می‌شوند — بازپردازش فقط از بچ خطاخورده به بعد
      setBatches((prev) => [...prev.filter((b) => b.status === 'done'), ...rows]);

      for (let k = 0; k < count; k++) {
        const i = startFrom + k;
        if (stopRef.current) {
          setStatus('stopped');
          setBatches((bs) => bs.map((b) => (b.index >= i && b.status === 'pending' ? { ...b, status: 'skipped' } : b)));
          return;
        }
        setBatches((bs) => bs.map((b) => (b.index === i ? { ...b, status: 'running' } : b)));
        try {
          const res = await updateApi.scan({
            adminPhone: ADMIN_PHONE,
            from: i * BATCH,
            to: (i + 1) * BATCH,
            updatePrices: true,
            recentDays,
          });
          setBatches((bs) => bs.map((b) => (b.index === i ? { ...b, status: 'done', res } : b)));
          // کاربر جدیدی پیدا و در دیتابیس ثبت شد؟ لیست ماندگار را بی‌صدا تازه کن
          // (خودترمیمی هم همین‌جا انجام می‌شود: ایمپورت‌شده‌ها خارج می‌شوند)
          if (res.newUsers.length) void loadPending({ silent: true });
        } catch (err) {
          const message = err instanceof Error ? err.message : 'خطای نامشخص';
          setBatches((bs) => bs.map((b) => (b.index === i ? { ...b, status: 'error', error: message } : b)));
          setStatus('error');
          toast({
            title: `بچ ${toFa(i + 1)} خطا خورد`,
            description: message,
            variant: 'destructive',
          });
          return;
        }
        // وقفهٔ ۵ ثانیه‌ای بین بچ‌ها — به‌جز بعد از آخری
        if (k < count - 1 && !stopRef.current) {
          setStatus('pausing');
          setCountdown(Math.ceil(GAP_MS / 1_000));
          const until = Date.now() + GAP_MS;
          while (Date.now() < until && !stopRef.current) {
            await new Promise((r) => setTimeout(r, 250));
          }
          setCountdown(0);
          if (stopRef.current) {
            setStatus('stopped');
            setBatches((bs) => bs.map((b) => (b.index > i && b.status === 'pending' ? { ...b, status: 'skipped' } : b)));
            return;
          }
        }
      }
      setStatus('done');
      const t = totalsLabel(batchesRef.current);
      toast({
        title: 'پاس آپدیت تمام شد',
        description: `${toFa(t.updated)} آگهی قیمتش تازه شد`,
      });
    },
    [loadPending, recentDays, toast],
  );

  const stopScan = () => {
    stopRef.current = true;
    setCountdown(0);
  };

  // ── پول جاب ایمپورت ──
  const pollJob = useCallback((id: string) => {
    if (pollTimer.current) clearTimeout(pollTimer.current);
    const tick = async () => {
      try {
        const j = await importerApi.job(id);
        setJob(j);
        if (j.status === 'running') {
          pollTimer.current = setTimeout(tick, 1_500);
        } else {
          pollTimer.current = null;
        }
      } catch {
        pollTimer.current = setTimeout(tick, 4_000);
      }
    };
    void tick();
  }, []);

  /** شروع ایمپورت کامل یک کاربر پاسکالی — پول با فراخواننده */
  const startImport = useCallback(
    async (userName: string, phone?: string) => {
      const { jobId } = await importerApi.startSingle({ adminPhone: ADMIN_PHONE, userName, phone });
      return jobId;
    },
    [],
  );

  /** به‌روزرسانی موبایل یک ردیف پس از «گرفتن موبایل» (بدون تازه‌کردن کل لیست) */
  const patchPendingPhone = useCallback((bUserId: number, phone: string, phoneTakenAt: string) => {
    setPendingUsers((prev) =>
      prev.map((u) => (u.bUserId === bUserId ? { ...u, phone, phoneTakenAt } : u)),
    );
  }, []);

  // ── دکمهٔ «ایمپورت گروهی» (۲۶-۱۱ — خواستهٔ مالک): همهٔ «در انتظار»هایی
  // که موبایل دارند را در یک جاب پشت‌سرهم ایمپورت کامل می‌کند (دادهٔ کاربر،
  // آگهی‌ها، تصاویر، کامنت‌ها) — قدیمی‌ترین اول؛ پیشرفت در پنل جاب ──
  const startGroupImport = useCallback(async () => {
    try {
      const { jobId } = await importerApi.startPendingImport({ adminPhone: ADMIN_PHONE });
      pollJob(jobId);
      toast({
        title: 'ایمپورت گروهی شروع شد',
        description: 'کاربران «در انتظار» که موبایل دارند، قدیمی‌ترین اول، پشت‌سرهم کامل ایمپورت می‌شوند — پیشرفت در پنل زیر',
      });
    } catch (err) {
      toast({
        title: 'شروع ایمپورت گروهی ناموفق بود',
        description: err instanceof Error ? err.message : 'خطای نامشخص',
        variant: 'destructive',
      });
    }
  }, [pollJob, toast]);

  // ── گرفتن گروهی چندکوکیه (۱-۱۲ — خواستهٔ مالک): شمارهٔ موبایل کاربرانِ
  // اولِ لیستِ بدون‌شماره، یکی‌یکی با وقفهٔ ۵ ثانیه‌ای. کوکی‌ها از «کوکی‌ها»
  // (لیست localStorage) به‌ترتیب مصرف می‌شوند — هر کوکی روزی ۳۰ شماره؛
  // سهمیهٔ کوکی فعلی تمام شد → قبل از کوکی بعدی IP باید تازه باشد و مودال
  // تعویض IP گرفتن را تا تایید مالک نگه می‌دارد. خطای سهمیه فقط بعد از دو
  // بارِ پیاپی می‌ایستد؛ هر خطای دیگر فقط همان کاربر را رد می‌کند ──

  /** IP عام خروجی بک‌اند — همان IPای که باسکول می‌بیند؛ null = سنجش نشد */
  const fetchMyIpSafe = useCallback(async (): Promise<string | null> => {
    try {
      const r = await updateApi.myIp({ adminPhone: ADMIN_PHONE });
      return r.ip ?? null;
    } catch {
      return null;
    }
  }, []);

  /** مودال تعویض IP — گرفتن گروهی نگه داشته می‌شود تا مالک مودم/IP را عوض کند */
  const askUserChangeIp = useCallback(
    (info: { ip: string | null; usedByIdx?: number; targetIdx: number }) =>
      new Promise<'retry' | 'abort'>((resolve) => {
        ipModalResolveRef.current = resolve;
        setIpModal(info);
      }),
    [],
  );

  /** IP تازه برای کوکی idx — تکراری (مالِ کوکی دیگری) یا نامشخص → مودال تعویض
   *  IP؛ 'abort' یعنی مالک توقف زد. دفتر IP در localStorage روزانه است. */
  const obtainFreshIp = useCallback(
    async (idx: number): Promise<'ok' | 'abort'> => {
      for (;;) {
        if (bulkStopRef.current) return 'abort';
        const ip = await fetchMyIpSafe();
        const ledger = loadIpLedger();
        const clash = ip ? ledger.entries.find((e) => e.ip === ip && e.idx !== idx) : undefined;
        if (ip && !clash) {
          if (!ledger.entries.some((e) => e.idx === idx && e.ip === ip)) {
            ledger.entries.push({ idx, ip, at: new Date().toISOString() });
            saveIpLedger(ledger);
          }
          return 'ok';
        }
        const action = await askUserChangeIp({ ip, usedByIdx: clash?.idx, targetIdx: idx });
        if (action === 'abort') return 'abort';
        // 'retry' → مالک گفت IP عوض شد؛ دوباره می‌سنجیم
      }
    },
    [askUserChangeIp, fetchMyIpSafe],
  );

  /** ثبت IP فعلی برای کوکی فعال در دفتر روزانه — موقع شروع گرفتن گروهی؛
   *  اگر IP فعلی قبلاً با کوکی دیگری استفاده شده، قبل از هر گرفتن مودال تعویض باز می‌شود */
  const ensureCurrentIp = useCallback(
    async (idx: number): Promise<'ok' | 'abort'> => {
      const ip = await fetchMyIpSafe();
      if (!ip) {
        toast({
          title: 'سنجش IP ممکن نشد',
          description: 'دفتر IP امروز خالی می‌ماند — موقع تعویض کوکی بعدی دوباره سنجیده می‌شود',
        });
        return 'ok';
      }
      const ledger = loadIpLedger();
      const clash = ledger.entries.find((e) => e.ip === ip && e.idx !== idx);
      if (!clash) {
        if (!ledger.entries.some((e) => e.idx === idx && e.ip === ip)) {
          ledger.entries.push({ idx, ip, at: new Date().toISOString() });
          saveIpLedger(ledger);
        }
        return 'ok';
      }
      // IP فعلی قبلاً با کوکی دیگری استفاده شده — قبل از هر گرفتن باید عوض شود
      const action = await askUserChangeIp({ ip, usedByIdx: clash.idx, targetIdx: idx });
      if (action === 'abort') return 'abort';
      return ensureCurrentIp(idx);
    },
    [askUserChangeIp, fetchMyIpSafe, toast],
  );

  /** تعویض به کوکی بعدیِ لیست — فقط بعد از تاییدِ IP تازه؛ 'none' = کوکی دیگری نیست */
  const rotateToNextCookie = useCallback(
    async (curIdx: number): Promise<'rotated' | 'none' | 'abort'> => {
      const list = cookieListRef.current;
      const next = curIdx + 1;
      if (next >= list.length) return 'none';
      if ((await obtainFreshIp(next)) === 'abort') return 'abort';
      activeCookieIdxRef.current = next;
      setActiveCookieIdx(next);
      saveActiveCookieIdx(next);
      return 'rotated';
    },
    [obtainFreshIp],
  );

  const runBulkPhones = useCallback(async () => {
    const cookies = cookieListRef.current;
    const take = bulkTakeCount(cookies.length);
    const targets = pendingUsers.filter((u) => !u.phone).slice(0, take);
    if (!targets.length) {
      toast({
        title: 'کاربرِ بدون‌شماره‌ای در این لیست نیست',
        description: 'فیلتر روز را عوض کنید یا «همه» را ببینید',
      });
      return;
    }
    let ci = Math.min(Math.max(0, activeCookieIdxRef.current), Math.max(0, cookies.length - 1));
    // ثبت/چک IP کوکی فعال — فقط وقتی کوکی بعدی برای تعویض هست (یک کوکی، بدون ریسک است)
    if (cookies.length >= 2 && (await ensureCurrentIp(ci)) === 'abort') return;

    bulkStopRef.current = false;
    setBulkPhone({
      running: true,
      done: 0,
      total: targets.length,
      countdown: 0,
      cookieLabel: cookies.length ? cookieLabel(cookies[ci]) : undefined,
    });
    let ok = 0;
    let fail = 0;
    let quotaStreak = 0;
    let cookieStreak = 0;
    let stoppedReason: string | null = null;
    let pos = 0;
    while (pos < targets.length && !bulkStopRef.current) {
      const u = targets[pos];
      setUserStates((s) => ({ ...s, [u.bUserId]: { kind: 'phone' } }));
      let advance = true;
      try {
        const res = await updateApi.fetchPhone({
          adminPhone: ADMIN_PHONE,
          sId: u.bUserId,
          pId: u.sampleProductId,
          bUserName: u.bUserName,
          cookie: cookies.length ? cookies[ci] : undefined,
        });
        setBudget(res.budget);
        patchPendingPhone(u.bUserId, res.phone, new Date().toISOString());
        ok++;
        quotaStreak = 0;
        cookieStreak = 0;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'خطای نامشخص';
        const cls = phoneFetchErrorClass(err);
        if (cls === 'quota') {
          // خطای سهمیه — فقط بعد از دو بارِ پیاپی متوقف می‌شود (خواستهٔ مالک)
          quotaStreak++;
          if (quotaStreak >= 2) {
            stoppedReason = `دو خطای پیاپی سهمیه — ${msg}`;
            break;
          }
          const rot = await rotateToNextCookie(ci);
          if (rot === 'rotated') {
            ci++;
            setBulkPhone((b) => ({ ...b, cookieLabel: cookieLabel(cookies[ci]) }));
            advance = false;
            toast({
              title: `کوکی ${toFa(ci + 1)} فعال شد`,
              description: 'سهمیهٔ کوکی قبلی تمام شده بود — همین کاربر با کوکی تازه دوباره امتحان می‌شود',
            });
          } else if (rot === 'abort') {
            stoppedReason = 'تعویض IP لغو شد — گرفتن گروهی متوقف شد';
            break;
          } else {
            // کوکی دیگری نیست — این کاربر رد؛ خطای سهمیهٔ بعدی (دوم) متوقف می‌کند
            fail++;
            toast({
              title: `گرفتن شمارهٔ @${u.bUserName} رد شد`,
              description: msg,
              variant: 'destructive',
            });
          }
        } else if (cls === 'cookie') {
          // کوکی مرده/نامعتبر — بعد از سه بارِ پیاپی متوقف؛ وگرنه فقط همین کاربر رد
          cookieStreak++;
          if (cookieStreak >= 3) {
            stoppedReason = `سه خطای پیاپی کوکی مرده — ${msg}`;
            break;
          }
          fail++;
          toast({
            title: `گرفتن شمارهٔ @${u.bUserName} رد شد`,
            description: msg,
            variant: 'destructive',
          });
        } else {
          // هر خطای دیگر (شمارهٔ پنهان، قفل و…) — رد شدن و رفتن روی کاربر بعدی
          fail++;
          toast({
            title: `گرفتن شمارهٔ @${u.bUserName} رد شد`,
            description: msg,
            variant: 'destructive',
          });
        }
      } finally {
        setUserStates((s) => (s[u.bUserId]?.kind === 'phone' ? { ...s, [u.bUserId]: { kind: 'idle' } } : s));
      }
      if (advance) {
        pos++;
        setBulkPhone((b) => ({ ...b, done: b.done + 1 }));
      }
      // وقفهٔ ۵ ثانیه‌ای بین هر دو تلاش — به‌جز بعد از آخری
      if (pos < targets.length && !bulkStopRef.current) {
        setBulkPhone((b) => ({ ...b, countdown: Math.ceil(GAP_MS / 1_000) }));
        const until = Date.now() + GAP_MS;
        while (Date.now() < until && !bulkStopRef.current) {
          await new Promise((r) => setTimeout(r, 250));
        }
        setBulkPhone((b) => ({ ...b, countdown: 0 }));
      }
    }
    setBulkPhone((b) => ({ ...b, running: false, countdown: 0 }));
    void loadPending({ silent: true });
    if (ok > 0) {
      toast({
        title: 'گرفتن گروهی موبایل تمام شد',
        description: `${toFa(ok)} شماره گرفته و روی رکوردها ذخیره شد${fail ? ` — ${toFa(fail)} رد شده` : ''}؛ حالا «ایمپورت گروهی» را بزنید تا کامل ایمپورت شوند`,
      });
    }
    if (stoppedReason) {
      toast({
        title: 'گرفتن گروهی متوقف شد',
        description: stoppedReason,
        variant: 'destructive',
      });
    }
  }, [ensureCurrentIp, loadPending, patchPendingPhone, pendingUsers, rotateToNextCookie, toast]);

  const stopBulkPhones = () => {
    bulkStopRef.current = true;
    setBulkPhone((b) => ({ ...b, countdown: 0 }));
  };

  // ── مدیریت لیست کوکی‌ها (۱-۱۲): افزودن چندکوکیه (جدا با خط خالی)، حذف،
  // تعیین نقطهٔ شروع گرفتن گروهی — لیست در localStorage مرورگر ──
  const addCookiesToList = useCallback((text: string): number => {
    const parts = splitPastedCookies(text);
    if (!parts.length) return 0;
    const existing = new Set(cookieListRef.current.map(cookieIdentity));
    const fresh: string[] = [];
    for (const p of parts) {
      const id = cookieIdentity(p);
      if (existing.has(id)) continue;
      existing.add(id);
      fresh.push(p);
    }
    if (!fresh.length) return 0;
    const next = [...cookieListRef.current, ...fresh];
    cookieListRef.current = next;
    setCookieList(next);
    saveCookieList(next);
    return fresh.length;
  }, []);

  const removeCookieFromList = useCallback((idx: number): void => {
    const cur = cookieListRef.current;
    if (idx < 0 || idx >= cur.length) return;
    const next = cur.filter((_, i) => i !== idx);
    cookieListRef.current = next;
    setCookieList(next);
    saveCookieList(next);
    let ai = activeCookieIdxRef.current;
    if (idx < ai) ai -= 1;
    if (ai >= next.length) ai = Math.max(0, next.length - 1);
    activeCookieIdxRef.current = ai;
    setActiveCookieIdx(ai);
    saveActiveCookieIdx(ai);
  }, []);

  const setStartCookie = useCallback((idx: number): void => {
    activeCookieIdxRef.current = idx;
    setActiveCookieIdx(idx);
    saveActiveCookieIdx(idx);
  }, []);

  /** جواب مودال تعویض IP — گرفتنِ نگه‌داشته‌شده ادامه می‌گیرد یا متوقف می‌شود */
  const resolveIpModal = useCallback((action: 'retry' | 'abort') => {
    const r = ipModalResolveRef.current;
    ipModalResolveRef.current = null;
    setIpModal(null);
    if (action === 'abort') bulkStopRef.current = true;
    r?.(action);
  }, []);

  /** کاربرانِ بدون شماره در صفحهٔ جاری — دکمهٔ «ایمپورت» وقتی صفر است خاموش می‌ماند */
  const phonelessCount = useMemo(() => pendingUsers.filter((u) => !u.phone).length, [pendingUsers]);

  /** سقف گرفتن گروهی در یک دکمه — بدون لیست کوکی: ۳۰؛ با N کوکی: N×۳۰ */
  const bulkTake = bulkTakeCount(cookieList.length);

  // ── دکمهٔ «گرفتن موبایل»: فقط شماره می‌گیرد و روی رکورد ذخیره می‌کند ──
  const takePhone = useCallback(
    async (u: PendingImportUser) => {
      setUserStates((s) => ({ ...s, [u.bUserId]: { kind: 'phone' } }));
      try {
        const res = await updateApi.fetchPhone({
          adminPhone: ADMIN_PHONE,
          sId: u.bUserId,
          pId: u.sampleProductId,
          bUserName: u.bUserName,
        });
        setBudget(res.budget);
        patchPendingPhone(u.bUserId, res.phone, new Date().toISOString());
        setUserStates((s) => ({ ...s, [u.bUserId]: { kind: 'idle' } }));
        toast({
          title: `موبایل @${u.bUserName} گرفته شد`,
          description: `${res.phone} — روی رکوردش در دیتابیس ذخیره شد؛ دکمهٔ ایمپورت دیگر سهمیه نمی‌سوزاند`,
        });
      } catch (err) {
        // (۲۴-۱۱ — خواستهٔ مالک، «به هر دلیل»): گرفتن خودکار نشد → مودال ورود
        // دستی شماره؛ مسیر رفع کوکی هم داخل همان مودال دکمهٔ جداگانه دارد
        const msg = err instanceof Error ? err.message : 'خطای نامشخص';
        setUserStates((s) => ({ ...s, [u.bUserId]: { kind: 'idle' } }));
        setManualPhone({ open: true, mode: 'phone', user: u, reason: msg });
      }
    },
    [patchPendingPhone, toast],
  );

  // ── دکمهٔ «ایمپورت»: موبایل داشت → مستقیم؛ نداشت → موبایل + بلافاصله ایمپورت ──
  const importUser = useCallback(
    async (u: PendingImportUser) => {
      try {
        // ۱) موبایلِ قبلاً گرفته‌شده؟ — مستقیم سراغ ایمپورت کامل (بدون پاسکال‌زدن برای شماره)
        let phone = u.phone ?? undefined;
        if (!phone) {
          setUserStates((s) => ({ ...s, [u.bUserId]: { kind: 'phone' } }));
          try {
            const res = await updateApi.fetchPhone({
              adminPhone: ADMIN_PHONE,
              sId: u.bUserId,
              pId: u.sampleProductId,
              bUserName: u.bUserName,
            });
            setBudget(res.budget);
            patchPendingPhone(u.bUserId, res.phone, new Date().toISOString());
            phone = res.phone;
          } catch (err) {
            // (۲۴-۱۱ — خواستهٔ مالک، «به هر دلیل»): گرفتن خودکار نشد → مودال
            // ورود دستی؛ بعد از ثبت، شماره در دیتابیس ذخیره و ایمپورت
            // بلافاصله شروع می‌شود
            const msg = err instanceof Error ? err.message : 'خطای نامشخص';
            setUserStates((s) => ({ ...s, [u.bUserId]: { kind: 'idle' } }));
            setManualPhone({ open: true, mode: 'import', user: u, reason: msg });
            return;
          }
        }
        // ۲) ایمپورت کامل — دادهٔ کاربر، آگهی‌ها، کامنت‌ها و بقیه
        setUserStates((s) => ({ ...s, [u.bUserId]: { kind: 'importing', jobId: '' } }));
        const jobId = await startImport(u.bUserName, phone);
        pollJob(jobId);
        setUserStates((s) => ({ ...s, [u.bUserId]: { kind: 'importing', jobId } }));
      } catch (err) {
        // خطای خودِ ایمپورت (نه گوشی‌گیری) — روی ردیف
        const msg = err instanceof Error ? err.message : 'خطای نامشخص';
        setUserStates((s) => ({ ...s, [u.bUserId]: { kind: 'error', message: msg } }));
      }
    },
    [patchPendingPhone, pollJob, startImport, toast],
  );

  // ── (۲۴-۱۱) ثبت شمارهٔ دستی مودال: اول در دیتابیس (رکورد انتظار) ذخیره،
  // بعد — اگر حالت ایمپورت بود — بلافاصله شروع ایمپورت کامل ──
  const submitManualPhone = useCallback(
    async (u: PendingImportUser, phone: string, mode: 'phone' | 'import') => {
      const res = await updateApi.setPhone({
        adminPhone: ADMIN_PHONE,
        bUserName: u.bUserName,
        phone,
      });
      patchPendingPhone(u.bUserId, res.phone, res.at);
      if (mode === 'import') {
        setUserStates((s) => ({ ...s, [u.bUserId]: { kind: 'importing', jobId: '' } }));
        const jobId = await startImport(u.bUserName, res.phone);
        pollJob(jobId);
        setUserStates((s) => ({ ...s, [u.bUserId]: { kind: 'importing', jobId } }));
        toast({
          title: `موبایل @${u.bUserName} ثبت شد — ایمپورت شروع شد`,
          description: `${res.phone} — روی رکوردش در دیتابیس ذخیره شد؛ ایمپورت کامل در حال اجراست`,
        });
      } else {
        setUserStates((s) => ({ ...s, [u.bUserId]: { kind: 'idle' } }));
        toast({
          title: `موبایل @${u.bUserName} ثبت شد`,
          description: `${res.phone} — روی رکوردش در دیتابیس ذخیره شد (بدون مصرف سهمیهٔ کوکی)`,
        });
      }
    },
    [patchPendingPhone, pollJob, startImport, toast],
  );

  // وقتی جاب تمام شد، وضعیت کاربر مربوط را به‌روز کن و از لیست خارجش کن
  useEffect(() => {
    if (!job || job.status === 'running') return;
    // جاب گروهی «در انتظارها» (۲۶-۱۱): ردیفِ خاصی در حالت importing نیست —
    // پایانش فقط لیست را تازه می‌کند (رکوردهای ایمپورت‌شده خودشان خارج می‌شوند)
    if (job.kind === 'pending') {
      if (job.status === 'done') {
        toast({
          title: 'ایمپورت گروهی تمام شد',
          description: `${toFa(job.usersDone ?? 0)} کاربر موفق / ${toFa(job.usersFailed ?? 0)} خطا`,
        });
        void loadPending({ silent: true });
      }
      // خطا/توقف: پیام روی پنل جاب دیده می‌شود
      return;
    }
    const entry = Object.entries(userStates).find(([, v]) => v.kind === 'importing');
    if (!entry) return;
    const [uid] = entry;
    const id = Number(uid);
    if (job.status === 'done') {
      setUserStates((s) => ({ ...s, [id]: { kind: 'done' } }));
      setPendingUsers((prev) => prev.filter((u) => u.bUserId !== id));
      toast({ title: `@${job.userName} کامل ایمپورت شد`, description: 'از لیست «در انتظار ایمپورت» خارج شد' });
      // خودترمیمی: هر رکورد دیگری که در همین حین ایمپورت شده باشد هم خارج شود
      void loadPending({ silent: true });
    }
    // خطا/توقف: پیام روی پنل جاب دیده می‌شود — دکمه برای تلاش مجدد برمی‌گردد
    else setUserStates((s) => ({ ...s, [id]: { kind: 'idle' } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job?.status, loadPending]);

  /** بعد از ذخیرهٔ موفقِ کوکی: سهمیه تازه + تکرار خودکار همان دکمه‌ای که خطا داد */
  const onCookieSaved = useCallback(
    (r: SetPascalCookieResult) => {
      if (r.budget) setBudget(r.budget);
      const retry = cookieDialog.retry;
      setCookieDialog({ open: false });
      if (retry?.kind === 'phone') void takePhone(retry.user);
      else if (retry?.kind === 'import') void importUser(retry.user);
    },
    [cookieDialog.retry, takePhone, importUser],
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* ─── هدر ─── */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-extrabold">
            <span className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary">
              <RefreshCw size={19} />
            </span>
            آپدیت قیمت‌ها
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
            آپدیت قیمت/موجودی/حداقل‌سفارش آخرین آگهی‌های پاسکال در ایمچ + شناسایی و ثبت کاربران جدید — از
            همان یک لیست، بدون کوکی و با وقفهٔ ۵ ثانیه‌ای بین هر ۱٬۰۰۰تا
          </p>
        </div>
        {budget && (
          <div className="rounded-lg border bg-card px-3 py-2 text-center">
            <p className="text-[10px] text-muted-foreground">سهمیهٔ شماره‌های این کوکی</p>
            <p className="text-sm font-extrabold tabular-nums">
              {toFa(budget.remaining)} / {toFa(budget.limit)}
            </p>
            <p className="text-[10px] text-muted-foreground">{toFa(budget.used)} گرفته شده</p>
          </div>
        )}
      </header>

      {/* ─── کنترل پاس ─── */}
      <section className="rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            تعداد بچ (هر بچ ۱٬۰۰۰ آگهی)
            <Input
              type="number"
              min={1}
              max={MAX_BATCHES}
              value={batchCount}
              onChange={(e) =>
                setBatchCount(Math.min(MAX_BATCHES, Math.max(1, Number(e.target.value) || 1)))
              }
              disabled={status === 'running' || status === 'pausing'}
              className="h-9 w-32"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            فقط ثبت‌نام در N روز اخیر
            <Input
              type="number"
              min={0}
              max={365}
              value={recentDays}
              onChange={(e) => setRecentDays(Math.min(365, Math.max(0, Number(e.target.value) || 0)))}
              disabled={status === 'running' || status === 'pausing'}
              className="h-9 w-32"
            />
          </label>
          <p className="flex-1 text-[11px] leading-5 text-muted-foreground">
            {toFa(batchCount)} بچ = تا {(batchCount * BATCH).toLocaleString('fa-IR')} آگهی آخر پاسکال
            (جدیدترین‌ها اول) • {recentDays > 0 ? `فقط کاربرانِ ثبت‌نام‌شده در ${toFa(recentDays)} روز اخیر` : 'همهٔ کاربران غایب'} • وقفهٔ ۵ ثانیه بین بچ‌ها
          </p>
          {status === 'running' || status === 'pausing' ? (
            <Button variant="destructive" onClick={stopScan} className="gap-2">
              <Square size={14} />
              {countdown > 0 ? `ادامه در ${toFa(countdown)}…` : 'توقف'}
            </Button>
          ) : (
            <Button onClick={() => void runScan(batchCount)} className="gap-2">
              <Play size={15} />
              شروع آپدیت ({(batchCount * BATCH).toLocaleString('fa-IR')} آگهی)
            </Button>
          )}
        </div>

        {/* وضعیت پاس */}
        {batches.length > 0 && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={cn(
                  'rounded-full px-2.5 py-1 font-bold',
                  status === 'running' && 'bg-primary/10 text-primary',
                  status === 'pausing' && 'bg-amber-50 text-amber-700',
                  status === 'done' && 'bg-emerald-50 text-emerald-700',
                  status === 'stopped' && 'bg-muted text-muted-foreground',
                  status === 'error' && 'bg-red-50 text-red-700',
                  status === 'idle' && 'bg-muted text-muted-foreground',
                )}
              >
                {runStatusLabel[status]}
              </span>
              <span className="text-muted-foreground">
                گرفته‌شده: <b className="tabular-nums text-foreground">{toFa(totals.fetched)}</b>
              </span>
              <span className="text-muted-foreground">
                در ایمچ: <b className="tabular-nums text-foreground">{toFa(totals.inImach)}</b>
              </span>
              <span className="text-muted-foreground">
                آپدیت‌شده: <b className="tabular-nums text-emerald-700">{toFa(totals.updated)}</b>
              </span>
              <span className="text-muted-foreground">
                بدون تغییر: <b className="tabular-nums text-foreground">{toFa(totals.unchanged)}</b>
              </span>
              <span className="text-muted-foreground">
                آگهی جدید پاسکال: <b className="tabular-nums text-foreground">{toFa(totals.notInImach)}</b>
              </span>
            </div>
            {/* ردیف بچ‌ها */}
            <div className="flex flex-wrap gap-1.5">
              {batches.map((b) => (
                <span
                  key={b.index}
                  title={
                    b.res
                      ? `آگهی ${toFa(b.res.fetched)} • در ایمچ ${toFa(b.res.inImach)} • آپدیت ${toFa(b.res.updated)} • کاربر جدید ${toFa(b.res.newUsers.length)}`
                      : b.error ?? ''
                  }
                  className={cn(
                    'grid size-7 place-items-center rounded-md text-[10px] font-bold tabular-nums',
                    b.status === 'done' && 'bg-emerald-100 text-emerald-800',
                    b.status === 'running' && 'bg-primary/15 text-primary',
                    b.status === 'pending' && 'bg-muted text-muted-foreground/50',
                    b.status === 'skipped' && 'bg-muted/60 text-muted-foreground/40',
                    b.status === 'error' && 'bg-red-100 text-red-700',
                  )}
                >
                  {b.status === 'running' ? <Loader2 size={12} className="animate-spin" /> : toFa(b.index + 1)}
                </span>
              ))}
            </div>
            {batches.some((b) => b.status === 'error') && (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                <CircleAlert size={14} className="shrink-0" />
                <span className="flex-1">{batches.find((b) => b.status === 'error')?.error}</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1.5 rounded-md text-[11px]"
                  onClick={() => {
                    const failed = batches.find((b) => b.status === 'error');
                    if (failed) void runScan(batchCount - failed.index);
                  }}
                >
                  تلاش مجدد از بچ خطاخورده
                </Button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ─── جاب ایمپورت در جریان ─── */}
      {job && (
        <section className="rounded-lg border bg-card p-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold">
            <Database size={15} className="text-primary" />
            ایمپورت در جریان
            {job.userName ? ` — @${job.userName}` : job.kind === 'pending' ? ' — گروهی (در انتظارها)' : ''}
          </h3>
          <JobPanel
            job={job}
            onPause={(id) => void importerApi.pauseJob(id, ADMIN_PHONE).then(() => pollJob(id))}
            onResume={(id) => void importerApi.resumeJob(id, ADMIN_PHONE).then(() => pollJob(id))}
            onStop={(id) => void importerApi.stopJob(id, ADMIN_PHONE).then(() => pollJob(id))}
            onDismiss={() => setJob(null)}
          />
        </section>
      )}

      {/* ─── کاربران در انتظار ایمپورت ─── */}
      <section className="rounded-lg border bg-card p-4">
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-extrabold">
            <Users size={15} className="text-primary" />
            کاربران در انتظار ایمپورت
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary tabular-nums">
              {toFa(pendingTotal)}
            </span>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <p className="hidden xl:block text-[11px] text-muted-foreground">
              تازه‌ثبت‌نام‌های پاسکال — «بدون موبایل» ثبت و ماندگارند؛ «ایمپورت» شماره می‌گیرد، «ایمپورت گروهی» کامل ایمپورت می‌کند
            </p>
            {/* دکمهٔ «ایمپورت» (گرفتن گروهی چندکوکیه — ۱-۱۲): کاربرانِ اولِ
                لیستِ بدون‌شماره (بدون لیست کوکی: ۳۰تا؛ با N کوکی: N×۳۰)،
                یکی‌یکی با وقفهٔ ۵ ثانیه‌ای؛ کوکی‌ها به‌ترتیب مصرف می‌شوند */}
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1.5 rounded-md px-2 text-[11px]"
              onClick={() => void runBulkPhones()}
              disabled={bulkPhone.running || pendingLoading || phonelessCount === 0}
              title={`گرفتن شمارهٔ موبایل ${toFa(Math.min(bulkTake, phonelessCount))} کاربرِ اولِ این لیست که هنوز شماره ندارند — یکی‌یکی با وقفهٔ ۵ ثانیه‌ای (هر کوکی پاسکال روزی ۳۰ شماره${cookieList.length ? `؛ ${toFa(cookieList.length)} کوکی در لیست = تا ${toFa(bulkTake)} شماره` : ''})${pendingDay != null ? '؛ فیلتر روز فعالی است' : ''}`}
            >
              {bulkPhone.running ? (
                <>
                  <Loader2 size={12} className="animate-spin" />
                  {toFa(bulkPhone.done)}/{toFa(bulkPhone.total)}
                </>
              ) : (
                <>
                  <Phone size={12} />
                  ایمپورت{phonelessCount > 0 ? ` (${toFa(Math.min(bulkTake, phonelessCount))})` : ''}
                </>
              )}
            </Button>
            {/* دکمهٔ «ایمپورت گروهی» (۲۶-۱۱): همهٔ در انتظارهایی که موبایل
                دارند در یک جاب پشت‌سرهم کامل ایمپورت می‌شوند */}
            <Button
              size="sm"
              className="h-7 gap-1.5 rounded-md px-2 text-[11px]"
              onClick={() => void startGroupImport()}
              disabled={importBusy || bulkPhone.running || pendingLoading}
              title="ایمپورت کامل همهٔ «در انتظار»هایی که موبایل دارند — دادهٔ کاربر، آگهی‌ها، تصاویر و کامنت‌ها؛ قدیمی‌ترین اول؛ پیشرفت در پنل جاب"
            >
              <UserPlus size={12} />
              ایمپورت گروهی
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1.5 rounded-md px-2 text-[11px]"
              onClick={() => setCookieDialog({ open: true })}
              title="کوکی مرورگرِ لاگین‌شدهٔ باسکول را همین‌جا بچسبانید — ذخیره و تست، بدون ری‌استارت"
            >
              <KeyRound size={12} />
              تنظیم کوکی
            </Button>
            {/* لیست کوکی‌های باسکول (۱-۱۲) — گرفتن گروهی چندکوکیه: هر کوکی روزی ۳۰ شماره */}
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1.5 rounded-md px-2 text-[11px]"
              onClick={() => setCookiesOpen(true)}
              title="لیست کوکی‌های باسکول برای گرفتن گروهی — هر کوکی روزی ۳۰ شماره؛ به‌ترتیب مصرف می‌شوند و قبل از هر کوکی بعدی IP باید عوض شده باشد (مودال راهنمایی می‌کند)"
            >
              <Globe size={12} />
              کوکی‌ها{cookieList.length ? ` (${toFa(cookieList.length)})` : ''}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 gap-1 rounded-md px-2 text-[11px] text-muted-foreground"
              onClick={() => void loadPending()}
              disabled={pendingLoading}
            >
              {pendingLoading ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
              تازه‌سازی
            </Button>
          </div>
        </header>

        {/* ── نوار پیشرفت گرفتن گروهی موبایل (۲۶-۱۱) ── */}
        {bulkPhone.running && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-md border border-primary/30 bg-primary/5 p-2.5 text-xs">
            <Loader2 size={14} className="animate-spin text-primary" />
            <span className="font-bold">گرفتن گروهی موبایل</span>
            <span className="tabular-nums text-muted-foreground">
              {toFa(bulkPhone.done)} از {toFa(bulkPhone.total)}
            </span>
            {bulkPhone.cookieLabel && (
              <span className="text-muted-foreground">
                — کوکی فعال: <b dir="ltr" className="text-foreground">{bulkPhone.cookieLabel}</b>
              </span>
            )}
            {bulkPhone.countdown > 0 && (
              <span className="tabular-nums text-muted-foreground">— بعدی در {toFa(bulkPhone.countdown)} ثانیه</span>
            )}
            <Button
              size="sm"
              variant="destructive"
              className="mr-auto h-7 gap-1 rounded-md px-2 text-[11px]"
              onClick={stopBulkPhones}
            >
              <Square size={12} />
              توقف
            </Button>
          </div>
        )}

        {/* ── فیلتر روزِ ثبت‌نام (خواستهٔ مالک ۲۳-۱۱): امروز / دیروز / ۲ و ۳ روز
            پیش / سایر (عدد دلخواه) / همه ── */}
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <CalendarDays size={14} className="text-muted-foreground" />
          {([null, 0, 1, 2, 3] as (number | null)[]).map((d) => {
            const label = d === null ? 'همه' : dayLabelFa(d);
            return (
              <button
                key={String(d)}
                type="button"
                onClick={() => {
                  if (d !== null && d >= 4) return;
                  if (d === null) setCustomDayOpen(false);
                  pickDay(d);
                }}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors',
                  pendingDay === d
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
                )}
              >
                {label}
              </button>
            );
          })}
          {/* «سایر» — دکمه + اینپوت عدد (مثلا ۸ روز پیش) */}
          <button
            type="button"
            onClick={() => {
              setCustomDayOpen(true);
              if (pendingDay != null && pendingDay >= 4) setCustomDayText(String(pendingDay));
            }}
            className={cn(
              'rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors',
              customDayOpen || (pendingDay != null && pendingDay >= 4)
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
            )}
          >
            سایر{pendingDay != null && pendingDay >= 4 ? ` (${dayLabelFa(pendingDay)})` : ''}
          </button>
          {customDayOpen && (
            <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Input
                dir="ltr"
                type="number"
                min={0}
                max={3650}
                placeholder="مثلا ۸"
                value={customDayText}
                onChange={(e) => setCustomDayText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const n = Number(customDayText);
                    if (customDayText.trim() && Number.isFinite(n) && n >= 0 && n <= 3650) {
                      setPendingDay(Math.floor(n));
                      setPendingPage(1);
                    }
                  }
                }}
                className="h-7 w-24 rounded-md text-center text-left"
              />
              روز پیش
            </span>
          )}
        </div>

        {pendingLoading && pendingUsers.length === 0 ? (
          <div className="grid place-items-center rounded-md border border-dashed p-6 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : pendingUsers.length === 0 ? (
          <p className="rounded-md border border-dashed p-6 text-center text-xs leading-6 text-muted-foreground">
            {pendingDay != null
              ? `در «${dayLabelFa(pendingDay)}» کاربری در انتظار ایمپورت نیست — فیلتر روز را عوض کنید یا «همه» را ببینید.`
              : 'هنوز کاربری در انتظار ایمپورت نیست — «شروع آپدیت» را بزنید؛ کاربران تازه‌ثبت‌نامِ پاسکال که آگهی دارند و در ایمچ نیستند، همان‌جا در دیتابیس ثبت و همین‌جا فهرست می‌شوند.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b text-[10px] text-muted-foreground">
                  <th className="px-2 py-2 font-medium">کاربر پاسکال</th>
                  <th className="px-2 py-2 font-medium">نام</th>
                  <th className="px-2 py-2 font-medium">ثبت‌نام</th>
                  <th className="px-2 py-2 font-medium">موبایل</th>
                  <th className="px-2 py-2 font-medium">نمونه آگهی</th>
                  <th className="px-2 py-2 font-medium">آگهی‌ها</th>
                  <th className="px-2 py-2 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {pendingUsers.map((u) => {
                  const st = userStates[u.bUserId] ?? { kind: 'idle' };
                  return (
                    <tr key={u.bUserId} className="border-b last:border-0 hover:bg-secondary/40">
                      <td className="px-2 py-2.5">
                        <span className="font-bold" dir="ltr">
                          @{u.bUserName}
                        </span>
                        {u.isVerified && (
                          <span className="mr-1.5 inline-flex items-center gap-0.5 text-amber-600" title="احراز پاسکال — فقط دادهٔ رفتاری">
                            <BadgeCheck size={13} />
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-2.5">
                        {`${u.firstName} ${u.lastName}`.trim() || '—'}
                      </td>
                      <td className="px-2 py-2.5 text-muted-foreground">
                        {u.createdAt ? (
                          <>
                            {dateFa(u.createdAt)}
                            <span className="mr-1 text-[10px]">({timeAgoFa(u.createdAt)})</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-2 py-2.5">
                        {u.phone ? (
                          <span
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700"
                            dir="ltr"
                            title={
                              u.phoneTakenAt
                                ? `گرفته‌شده ${dateFa(u.phoneTakenAt)} (${timeAgoFa(u.phoneTakenAt)}) — روی رکورد ذخیره است`
                                : 'روی رکورد ذخیره است'
                            }
                          >
                            <Phone size={11} />
                            {u.phone}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="max-w-[200px] px-2 py-2.5">
                        <p className="truncate" title={u.sampleProductName}>
                          {u.sampleProductName}
                        </p>
                        <p className="text-[10px] text-muted-foreground">{u.sampleCategory ?? ''}</p>
                      </td>
                      <td className="px-2 py-2.5 tabular-nums text-muted-foreground">{toFa(u.adsSeen)}</td>
                      <td className="px-2 py-2.5">
                        <UserRowActions
                          user={u}
                          state={st}
                          importBusy={importBusy}
                          onTakePhone={() => void takePhone(u)}
                          onImport={() => void importUser(u)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* ── صفحه‌بندی ۵۰تایی (خواستهٔ مالک ۲۳-۱۱) ── */}
        {pendingPages > 1 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <p className="text-[11px] text-muted-foreground">
              {pendingDay != null ? `ثبت‌نام ${dayLabelFa(pendingDay)} — ` : ''}
              {toFa(pendingTotal)} کاربر • صفحهٔ {toFa(pendingPage)} از {toFa(pendingPages)}
            </p>
            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 rounded-md px-2 text-[11px]"
                onClick={() => setPendingPage((p) => Math.max(1, p - 1))}
                disabled={pendingLoading || pendingPage <= 1}
              >
                <ChevronRight size={13} />
                قبلی
              </Button>
              {pageNumbers(pendingPage, pendingPages).map((p, i) =>
                p === '…' ? (
                  <span key={`gap-${i}`} className="px-1 text-[10px] text-muted-foreground">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPendingPage(p)}
                    className={cn(
                      'grid size-7 place-items-center rounded-md text-[11px] font-bold tabular-nums',
                      p === pendingPage ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:bg-secondary',
                    )}
                  >
                    {toFa(p)}
                  </button>
                ),
              )}
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1 rounded-md px-2 text-[11px]"
                onClick={() => setPendingPage((p) => Math.min(pendingPages, p + 1))}
                disabled={pendingLoading || pendingPage >= pendingPages}
              >
                بعدی
                <ChevronLeft size={13} />
              </Button>
            </div>
          </div>
        )}
        {pendingPages === 1 && pendingTotal > 0 && (
          <p className="mt-3 border-t pt-3 text-[11px] text-muted-foreground">
            {pendingDay != null ? `ثبت‌نام ${dayLabelFa(pendingDay)} — ` : ''}
            {toFa(pendingTotal)} کاربر در یک صفحه
          </p>
        )}
        <p className="mt-3 text-[10px] leading-5 text-muted-foreground">
          «ایمپورت» (گروهی): کاربرانِ اولِ همین لیست که هنوز شماره ندارند (بدون «کوکی‌ها»: ۳۰تا؛ با N کوکی: N×۳۰تا)،
          یکی‌یکی با وقفهٔ ۵ ثانیه‌ای شماره‌شان گرفته و روی رکوردشان ذخیره می‌شود — هر کوکی پاسکال روزی ۳۰ شماره؛
          سهمیهٔ کوکی فعلی تمام شد → خودکار کوکی بعدیِ لیست فعال می‌شود، اما اول IP باید عوض شده باشد (مودال باز
          می‌شود و راهنمایی می‌کند — باسکول اگر یک IP را با دو کوکی ببیند همهٔ شماره‌ها را بلاک می‌کند). خطای سهمیه
          فقط بعد از دو بارِ پیاپی می‌ایستد؛ هر خطای دیگر (شمارهٔ پنهان و…) فقط همان کاربر را رد می‌کند و ادامه
          می‌دهد. «ایمپورت
          گروهی»: همهٔ «در انتظار»هایی که موبایل دارند در یک جاب پشت‌سرهم کامل ایمپورت می‌شوند (دادهٔ کاربر، آگهی‌ها،
          تصاویر، کامنت‌ها) — قدیمی‌ترین اول؛ با توقف/ادامه کنترل می‌شود و کاربر ایمپورت‌شده از این لیست خارج می‌شود.
          «گرفتن موبایل» هر ردیف فقط شمارهٔ همان کاربر را می‌گیرد و ذخیره می‌کند. «ایمپورت» هر ردیف اول رکورد را
          نگاه می‌کند: موبایل داشته باشد مستقیم ایمپورت کامل شروع می‌شود؛ نداشته باشد اول موبایل گرفته و ذخیره
          می‌شود و بلافاصله ایمپورت کامل انجام می‌شود. اگر گرفتن خودکار شماره به هر دلیل نشد (کوکی/سهمیه/قفل و…)،
          مودال «ورود دستی شماره» باز می‌شود — شماره را از پروفایل باسکول خودتان بگیرید و وارد کنید؛ اول در
          دیتابیس ذخیره می‌شود و بعد بلافاصله ایمپورت شروع می‌شود (بدون مصرف سهمیهٔ کوکی). رفع مشکل کوکی هم داخل
          همان مودال دکمهٔ جداگانه دارد.
        </p>
      </section>

      <SingleUserExtract
        onPhone={(b) => setBudget(b)}
        onStartImport={startImport}
        pollJob={pollJob}
        onCookieError={(msg) => setCookieDialog({ open: true, reason: msg })}
      />

      {/* مودال «ورود دستی شماره» (۲۴-۱۱) — گرفتن خودکار به هر دلیل نشد */}
      <ManualPhoneDialog
        open={manualPhone.open}
        mode={manualPhone.mode}
        user={manualPhone.user}
        reason={manualPhone.reason}
        onOpenChange={(o) => setManualPhone((d) => ({ ...d, open: o }))}
        onSubmit={(u, phone) => submitManualPhone(u, phone, manualPhone.mode)}
        onOpenCookie={(reason) => {
          // از داخل مودال دستی: رفع کوکی → بعد از ذخیرهٔ موفق، همان دکمه دوباره
          setManualPhone((d) => ({ ...d, open: false }));
          setCookieDialog({
            open: true,
            reason,
            retry: manualPhone.user
              ? { kind: manualPhone.mode, user: manualPhone.user }
              : undefined,
          });
        }}
      />

      {/* مودال «تنظیم کوکی» — با خطای کوکی خودکار باز می‌شود؛ دکمهٔ «تنظیم کوکی» هم دارد */}
      <PascalCookieDialog
        open={cookieDialog.open}
        onOpenChange={(o) => setCookieDialog((d) => ({ ...d, open: o }))}
        reason={cookieDialog.reason}
        retryLabel={
          cookieDialog.retry ? (cookieDialog.retry.kind === 'phone' ? 'گرفتن موبایل' : 'ایمپورت') : undefined
        }
        onSaved={onCookieSaved}
      />

      {/* مودال «کوکی‌های باسکول» (۱-۱۲) — لیست چندکوکیه گرفتن گروهی */}
      <BascolCookiesDialog
        open={cookiesOpen}
        onOpenChange={setCookiesOpen}
        list={cookieList}
        activeIdx={activeCookieIdx}
        onAdd={addCookiesToList}
        onRemove={removeCookieFromList}
        onActivate={setStartCookie}
      />

      {/* مودال تعویض IP (۱-۱۲) — قبل از کوکی بعدی؛ گرفتن گروهی تا تایید مالک نگه داشته می‌شود */}
      <IpChangeDialog info={ipModal} onRetry={() => resolveIpModal('retry')} onAbort={() => resolveIpModal('abort')} />
    </div>
  );
}

/** جمع کل برای توست پایان */
function totalsLabel(bs: BatchRow[]) {
  const t = { updated: 0 };
  for (const b of bs) if (b.res) t.updated += b.res.updated;
  return t;
}

// ═══════════════════ مودال «تنظیم کوکی پاسکال» (۲۳-۱۱ عصر) ═══════════════════

/**
 * خواستهٔ مالک: «اگر خطا داد یه مدال با تکست‌ایریا باز کن و از من بخوای
 * کوکی یا هر چیزی که لازمه رو اونجا پیست کنم. و اوکی کنم و خودت پشت صحنه
 * ست کنی. تا حد امکان کار منو راحت کن».
 *
 * • کوکی مرورگرِ لاگین‌شدهٔ باسکول همین‌جا بچسبد (هر سبک کپی: هدر کامل،
 *   خط‌به‌خط، با Cookie:، حتی رمزگشایی‌شده از پنل Cookies — بک‌اند همه را
 *   به یک شکل استاندارد می‌رساند).
 * • «ذخیره و آزمایش» → بک‌اند همان لحظه ست می‌کند (بدون ری‌استارت)، در
 *   .env ذخیره می‌کند و سنجش زندهٔ لاگین (/api/user) برمی‌گرداند.
 * • نتیجه همان‌جا نمایش داده می‌شود؛ اگر لاگین بود و این مودال به‌خاطر
 *   خطای «گرفتن موبایل / ایمپورت» باز شده باشد، همان کار «خودکار دوباره»
 *   امتحان می‌شود.
 */
function PascalCookieDialog({
  open,
  onOpenChange,
  reason,
  retryLabel,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** پیام خطایی که مودال را باز کرد (خواندنش لازم نیست — فقط برای مرور) */
  reason?: string;
  /** اگر مودال به‌خاطر خطای یک دکمه باز شده، نام همان کار — بعد از ذخیرهٔ
   *  موفق خودکار تکرار می‌شود */
  retryLabel?: string;
  /** loggedIn=true → فرانت عملِ شکست‌خورده را تکرار کند */
  onSaved?: (r: SetPascalCookieResult) => void;
}) {
  const { toast } = useToast();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<SetPascalCookieResult | null>(null);

  const save = useCallback(async () => {
    const cookie = text.trim();
    if (!cookie) return;
    setSaving(true);
    setResult(null);
    try {
      const r = await updateApi.setPascalCookie({ adminPhone: ADMIN_PHONE, cookie });
      setResult(r);
      if (r.loggedIn === true) {
        toast({
          title: 'کوکی پاسکال ذخیره شد',
          description: `${r.message}${r.persisted ? ' — در .env هم ذخیره شد؛ ری‌استارت لازم نیست' : ''}`,
        });
        onSaved?.(r);
        onOpenChange(false);
        setText('');
      } else {
        toast({
          title: 'کوکی ذخیره شد ولی هنوز مهمان شناخته می‌شود',
          description: r.message,
          variant: 'destructive',
        });
      }
    } catch (err) {
      toast({
        title: 'ذخیرهٔ کوکی نشد',
        description: err instanceof Error ? err.message : 'خطای نامشخص',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  }, [text, toast, onSaved, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound size={17} className="text-primary" />
            تنظیم کوکی پاسکال
          </DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-3 text-right">
              {reason && (
                <p className="rounded-md border border-red-200 bg-red-50 p-2.5 text-[11px] leading-5 text-red-700">
                  دلیل باز شدن: {reason.slice(0, 220)}
                  {reason.length > 220 ? '…' : ''}
                </p>
              )}
              <div className="rounded-md border bg-secondary/40 p-3 text-[11px] leading-6 text-muted-foreground">
                <b className="text-foreground">کوکی را این‌طور بگیرید:</b>
                <br />
                ۱. در باسکول لاگین هستید؟ همین مرورگر را باز نگه دارید
                <br />
                ۲. کلید <b>F12</b> → زبانهٔ <b>Network</b> → روی سایت هر درخواستی کلیک کنید
                <br />
                ۳. در <b>Request Headers</b> ردیف <b dir="ltr">cookie</b> را پیدا کنید → روی مقدارش
                راست‌کلیک → <b>Copy value</b> (کل مقدار؛ سه جفت: user_phone و user_password و
                laravel_session)
                <br />
                ۴. همین‌جا بچسبانید و «ذخیره و آزمایش» را بزنید — ذخیره می‌شود، همین‌جا تست
                می‌شود و {retryLabel ? <b className="text-foreground">«{retryLabel}» خودکار دوباره امتحان می‌شود</b> : 'نیازی به ری‌استارت نیست'}
                <br />
                <span className="text-[10px]">
                  ⚠️ از پنل Application→Cookies کپی نکنید (مقدارهایش رمزگشایی‌اند) — اگر باز کپی
                  کنید، خودکار اصلاح می‌شود. جفت‌های user_phone و user_password یادآورِ لاگین‌اند و
                  تا ماه‌ها کار می‌کنند؛ laravel_session فقط ۲ ساعت عمر دارد و خودش تمدید می‌شود.
                </span>
              </div>
              <Textarea
                dir="ltr"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="user_phone=eyJ…%3D%3D; user_password=eyJ…%3D%3D; laravel_session=…"
                className="min-h-[88px] rounded-md font-mono text-[11px] leading-5"
                spellCheck={false}
              />
              {result && (
                <div
                  className={cn(
                    'rounded-md border p-2.5 text-[11px] leading-6',
                    result.loggedIn === true
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800',
                  )}
                >
                  <b>{result.loggedIn === true ? '✓ سشن لاگین شناخته شد' : '✗ هنوز مهمان'}</b>
                  {' — '}
                  {result.message}
                  <br />
                  جفت‌ها: user_phone {result.hints.hasRemember ? '✓' : '✗'} · user_password{' '}
                  {result.hints.hasRemember ? '✓' : '✗'} · laravel_session{' '}
                  {result.hints.hasSession ? '✓' : '✗'}
                  {result.budget != null && (
                    <>
                      {' '}· سهمیهٔ شماره‌ها: {toFa(result.budget.remaining)} از {toFa(result.budget.limit)}
                    </>
                  )}
                </div>
              )}
            </div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button onClick={() => void save()} disabled={saving || !text.trim()} className="gap-2">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />}
            ذخیره و آزمایش
          </Button>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            بستن
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════ مودال «ورود دستی شمارهٔ موبایل» (۲۴-۱۱) ═══════════════════

/**
 * خواستهٔ مالک: «برای ایمپورت دیتای کاربران منتظر ایمپورت، به هر دلیل اگر
 * در رکورد کاربر شمارهٔ موبایلش نبود و با کد هم نتونستی شماره رو بگیری،
 * مودال باز کن و بگو شمارهٔ موبایل رو وارد کن؛ بعد من دستی از باسکول
 * می‌گیرم و وارد می‌کنم؛ بعد تو اول شماره رو اینزت کن توی دیتابیس و بعد
 * بلافاصله شروع کن به ایمپورت».
 *
 * • reason = همان خطای گرفتن خودکار (خواندنش لازم نیست — فقط برای مرور)
 * • mode=import → دکمهٔ «ذخیره و شروع ایمپورت»؛ mode=phone → «ذخیره شماره»
 * • شماره اول در دیتابیس (رکورد انتظار) ذخیره می‌شود بعد ایمپورت شروع
 * • مسیر رفع کوکی هم داخل همین مودال دکمهٔ جداگانه دارد
 */
function ManualPhoneDialog({
  open,
  onOpenChange,
  mode,
  user,
  reason,
  onSubmit,
  onOpenCookie,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** import = بعد از ذخیره بلافاصله ایمپورت شروع می‌شود؛ phone = فقط ذخیره */
  mode: 'phone' | 'import';
  user: PendingImportUser | null;
  /** پیام خطای گرفتن خودکار که مودال را باز کرد */
  reason?: string;
  /** ثبت شماره — resolve یعنی موفق (مودال بسته می‌شود)؛ reject داخل مودال نمایش داده می‌شود */
  onSubmit: (user: PendingImportUser, phone: string) => Promise<void>;
  /** باز کردن مودال «تنظیم کوکی» از داخل همین مودال */
  onOpenCookie: (reason: string) => void;
}) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // با هر بار باز شدن، کادر تمیز شروع می‌کند
  useEffect(() => {
    if (open) {
      setText('');
      setError(null);
      setBusy(false);
    }
  }, [open]);

  /** نرمال‌سازی ورودی: ارقام فارسی/عربی → لاتین؛ فقط ۱۱رقمیِ ۰۹… */
  const normalizeInput = (raw: string): string | null => {
    const s = raw
      .replace(/[\u06F0-\u06F9\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) & 0xf))
      .replace(/[\s\-()]/g, '');
    if (/^0098/.test(s)) return `0${s.slice(4)}`.length === 11 ? `0${s.slice(4)}` : null;
    if (/^98(9\d{9})$/.test(s)) return `0${s.slice(2)}`;
    if (/^9\d{9}$/.test(s)) return `0${s}`;
    return /^09\d{9}$/.test(s) ? s : null;
  };

  const save = async () => {
    if (!user || busy) return;
    setError(null);
    const phone = normalizeInput(text.trim());
    if (!phone) {
      setError('شماره را ۱۱ رقم و با ۰۹ وارد کنید (مثل ۰۹۱۲۳۴۵۶۷۸۹) — ارقام فارسی هم پذیرفته است');
      return;
    }
    setBusy(true);
    try {
      await onSubmit(user, phone);
      // موفق — والد خودش مودال را می‌بندد/وضعیت ردیف را به‌روز می‌کند
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت شماره ناموفق بود');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="max-w-lg" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Phone size={17} className="text-primary" />
            ورود دستی شمارهٔ موبایل
            {user && <span dir="ltr" className="font-bold">@{user.bUserName}</span>}
          </DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-3 text-right">
              {reason && (
                <p className="rounded-md border border-red-200 bg-red-50 p-2.5 text-[11px] leading-5 text-red-700">
                  گرفتن خودکار نشد: {reason.slice(0, 220)}
                  {reason.length > 220 ? '…' : ''}
                </p>
              )}
              <div className="rounded-md border bg-secondary/40 p-3 text-[11px] leading-6 text-muted-foreground">
                <b className="text-foreground">شماره را این‌طور بگیرید:</b>
                <br />
                در باسکول پروفایل همین فروشنده را باز کنید (@
                <span dir="ltr">{user?.bUserName ?? ''}</span>) → دکمهٔ «نمایش شمارهٔ تماس» را بزنید →
                شماره را کپی و همین‌جا وارد کنید.
                <br />
                ثبت شماره <b className="text-foreground">سهمیهٔ ۳۰تایی کوکی را مصرف نمی‌کند</b> و
                {mode === 'import' ? (
                  <>
                    {' '}
                    بعد از ذخیره در دیتابیس، <b className="text-foreground">ایمپورت کامل بلافاصله شروع می‌شود</b>
                  </>
                ) : (
                  ' روی رکورد ذخیره می‌شود'
                )}
                .
              </div>
              <Input
                dir="ltr"
                inputMode="numeric"
                placeholder="09123456789"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void save();
                }}
                disabled={busy}
                className="h-10 text-left font-bold tracking-wider"
                autoFocus
              />
              {error && (
                <p className="flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 p-2 text-[11px] leading-5 text-red-700">
                  <CircleAlert size={13} className="shrink-0" />
                  {error}
                </p>
              )}
            </div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button onClick={() => void save()} disabled={busy || !text.trim()} className="gap-2">
            {busy ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
            {mode === 'import' ? 'ذخیره و شروع ایمپورت' : 'ذخیره شماره'}
          </Button>
          <Button
            variant="outline"
            onClick={() => onOpenCookie(reason ?? 'گرفتن خودکار شماره از پاسکول ناموفق بود')}
            disabled={busy}
            className="gap-2"
            title="کوکی مرورگرِ لاگین‌شدهٔ باسکول را در مودال جداگانه تنظیم می‌کنید"
          >
            <KeyRound size={14} />
            رفع مشکل کوکی
          </Button>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
            بستن
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════ دکمه‌های هر ردیف ═══════════════════

/** پیام خطای ردیف — کوتاه در جدول، با کلیک دیالوگ کامل (پیام‌های خود-تشخیصِ
 *  گوشی‌گیری ۲۳-۱۱ بلندند: هر دو اندپوینت + وضعیت کوکی + سنجش زنده) */
function UserRowError({ message }: { message: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="max-w-[240px] truncate text-right text-[10px] text-red-600 underline decoration-dotted underline-offset-2"
        title="کلیک: جزئیات خطا"
        onClick={() => setOpen(true)}
      >
        {message}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700">
              <CircleAlert size={16} /> خطای گوشی‌گیری / ایمپورت
            </DialogTitle>
            <DialogDescription asChild>
              <p className="whitespace-pre-wrap break-words text-right text-[12px] leading-6 text-foreground">
                {message}
              </p>
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>
    </>
  );
}

function UserRowActions({
  user,
  state,
  importBusy,
  onTakePhone,
  onImport,
}: {
  user: PendingImportUser;
  state: UserState;
  importBusy: boolean;
  onTakePhone: () => void;
  onImport: () => void;
}) {
  switch (state.kind) {
    case 'phone':
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Loader2 size={13} className="animate-spin" /> گرفتن شماره…
        </span>
      );
    case 'importing':
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary">
          <Loader2 size={13} className="animate-spin" /> در حال ایمپورت…
        </span>
      );
    case 'done':
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
          <CheckCircle2 size={14} /> ایمپورت شد
        </span>
      );
    case 'error':
      return (
        <div className="flex flex-col items-end gap-1">
          <div className="flex gap-1.5">
            {!user.phone && (
              <Button
                size="sm"
                variant="outline"
                className="h-7 gap-1.5 rounded-md text-[11px]"
                onClick={onTakePhone}
              >
                <Phone size={13} /> گرفتن موبایل
              </Button>
            )}
            <Button size="sm" variant="outline" className="h-7 gap-1.5 rounded-md text-[11px]" onClick={onImport}>
              <UserPlus size={13} /> تلاش مجدد
            </Button>
          </div>
          <UserRowError message={state.message} />
        </div>
      );
    default:
      return (
        <div className="flex gap-1.5">
          {!user.phone && (
            <Button
              size="sm"
              variant="outline"
              className="h-7 gap-1.5 rounded-md text-[11px]"
              onClick={onTakePhone}
            >
              <Phone size={13} /> گرفتن موبایل
            </Button>
          )}
          <Button
            size="sm"
            className="h-7 gap-1.5 rounded-md text-[11px]"
            onClick={onImport}
            disabled={importBusy}
            title={importBusy ? 'یک جاب ایمپورت در حال اجراست' : undefined}
          >
            <UserPlus size={13} /> ایمپورت
          </Button>
        </div>
      );
  }
}

// ═══════════════════ استخراج تک‌کاربر ═══════════════════

function SingleUserExtract({
  onPhone,
  onStartImport,
  pollJob,
  onCookieError,
}: {
  onPhone: (b: { limit: number; used: number; remaining: number }) => void;
  onStartImport: (userName: string, phone?: string) => Promise<string>;
  pollJob: (id: string) => void;
  /** خطای کوکی → مودال «تنظیم کوکی» باز شود (کوکبک والد) */
  onCookieError?: (message: string) => void;
}) {
  const { toast } = useToast();
  const [userName, setUserName] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async () => {
    const name = userName.trim().replace(/^@/, '');
    if (!name) return;
    setBusy(true);
    try {
      const res = await updateApi.extractUser({ adminPhone: ADMIN_PHONE, userName: name });
      if (res.exists) {
        toast({
          title: 'از قبل در ایمچ است',
          description: res.imach ? `یوزرنیم آیمچ: @${res.imach.userName} — شماره‌اش هم گرفته نشد` : undefined,
        });
        return;
      }
      if (res.budget) onPhone(res.budget);
      const jobId = await onStartImport(name, res.phone);
      pollJob(jobId);
      toast({ title: `ایمپورت @${name} شروع شد`, description: 'پیشرفت در پنل بالا' });
      setUserName('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطای نامشخص';
      if (isPascalCookieError(err) && onCookieError) {
        // کوکی → مودال باز شود؛ یوزرنیم در کادر مانده و کاربر دوباره «استخراج» می‌زند
        onCookieError(msg);
        return;
      }
      toast({
        title: 'استخراج ناموفق بود',
        description: msg,
        variant: 'destructive',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-lg border bg-card p-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold">
          <Search size={15} className="text-primary" />
          استخراج تک‌کاربر
        </h3>
        <p className="text-[11px] text-muted-foreground">
          یوزرنیم پاسکال → چک دیتابیس → شمارهٔ موبایل → ایمپورت کامل
        </p>
      </header>
      <div className="flex flex-wrap gap-2">
        <Input
          dir="ltr"
          placeholder="یوزرنیم پاسکال (مثل sajjaddourbin)"
          value={userName}
          onChange={(e) => setUserName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !busy) void run();
          }}
          disabled={busy}
          className="h-9 max-w-xs flex-1 text-left"
        />
        <Button onClick={() => void run()} disabled={busy || !userName.trim()} className="gap-2">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Zap size={15} />}
          استخراج و ایمپورت
        </Button>
      </div>
      <p className="mt-2.5 text-[10px] leading-5 text-muted-foreground">
        قبل از هر تماس با پاسکال، یوزرنیم با کلید پاسکالی (bUserName) در دیتابیس چک می‌شود — کاربر موجود
        هیچ درخواستی به پاسکال نمی‌دهد و شماره‌اش هم گرفته نمی‌شود. شماره‌گیری موبایل با کوکی انجام
        می‌شود و هر کوکی روزی ۳۰ شماره می‌دهد. اگر خطای «کوکی لاگین نیست» آمد، مودال «تنظیم کوکی» خودش
        باز می‌شود — کل هدر cookie مرورگرِ لاگین‌شده (هر سه جفت user_phone و user_password و
        laravel_session) را همان‌جا بچسبانید؛ ذخیره و تست هم همان‌جا انجام می‌شود و ری‌استارت لازم نیست.
        سشنِ laravel_session فقط ۲ ساعت بی‌کار می‌ماند ولی بک‌اند مثل مرورگر هر تمدیدش را نگه می‌دارد
        و جفت‌های یادآور (user_phone/user_password) سشن مرده را خودشان ترمیم می‌کنند — برای همین
        برنامهٔ قدیمی با کوکی‌های ماه‌ها قدیمی هم کار می‌کرد.
      </p>
    </section>
  );
}

// ═══════════════════ مودال «کوکی‌های باسکول» — لیست چندکوکیه (۱-۱۲) ═══════════════════

/**
 * لیست کوکی‌های باسکول برای گرفتن گروهی چندکوکیه (خواستهٔ مالک ۱-۱۲):
 * • چند کوکی را با خط خالی از هم جدا بچسبانید → «افزودن به لیست» (تکراری‌ها
 *   خودکار رد می‌شوند — هویت = جفتِ user_password)
 * • هر کوکی روزی ۳۰ شماره — با N کوکی روزی N×۳۰؛ موقع گرفتن گروهی به‌ترتیب
 *   مصرف می‌شوند
 * • قبل از هر کوکی بعدی، IP باید عوض شده باشد — مودال تعویض IP خودش باز
 *   می‌شود و گرفتن تا تایید نگه داشته می‌شود
 * • «شروع از این» = نقطهٔ شروع گرفتن گروهی بعدی
 * لیست در localStorage مرورگر ذخیره می‌شود (خواستهٔ مالک: لازم نیست در env باشد).
 */
function BascolCookiesDialog({
  open,
  onOpenChange,
  list,
  activeIdx,
  onAdd,
  onRemove,
  onActivate,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  list: string[];
  activeIdx: number;
  /** متن پیست‌شده → تعداد کوکیِ تازه اضافه‌شده */
  onAdd: (text: string) => number;
  onRemove: (idx: number) => void;
  onActivate: (idx: number) => void;
}) {
  const { toast } = useToast();
  const [text, setText] = useState('');

  const add = () => {
    const n = onAdd(text);
    if (n > 0) {
      toast({
        title: `${toFa(n)} کوکی به لیست اضافه شد`,
        description: `با ${toFa(list.length + n)} کوکی، روزی تا ${toFa((list.length + n) * PHONE_PER_COOKIE)} شماره گرفته می‌شود`,
      });
      setText('');
    } else {
      toast({
        title: 'کوکی تازه‌ای اضافه نشد',
        description: 'متن خالی بود یا همهٔ کوکی‌ها از قبل در لیست بودند (تکراری رد شد)',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Globe size={17} className="text-primary" />
            کوکی‌های باسکول — گرفتن گروهی چندکوکیه
          </DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-3 text-right">
              <div className="rounded-md border bg-secondary/40 p-3 text-[11px] leading-6 text-muted-foreground">
                هر کوکی باسکول روزی <b className="text-foreground">۳۰ شماره</b> می‌دهد — با N کوکی در
                لیست، روزی <b className="text-foreground">N×۳۰</b> شماره. کوکی‌ها موقع گرفتن گروهی{' '}
                <b className="text-foreground">به‌ترتیب مصرف</b> می‌شوند و قبل از رفتن روی کوکی بعدی، IP
                باید عوض شده باشد (مودال راهنمایی خودش باز می‌شود — باسکول اگر یک IP را با دو کوکی
                ببیند، <b className="text-red-600">همهٔ شماره‌ها را بلاک می‌کند</b>). چند کوکی را با یک{' '}
                <b>خط خالی</b> از هم جدا کنید. لیست در همین مرورگر ذخیره می‌شود.
              </div>
              <Textarea
                dir="ltr"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={'user_phone=eyJ…; user_password=eyJ…; laravel_session=…\n\n(کوکی بعدی را با یک خط خالی جدا کنید)'}
                className="min-h-[96px] rounded-md font-mono text-[11px] leading-5"
                spellCheck={false}
              />
              <Button onClick={() => add()} disabled={!text.trim()} className="gap-2">
                <Plus size={14} />
                افزودن به لیست
              </Button>
              {list.length > 0 ? (
                <ul className="space-y-1.5">
                  {list.map((c, i) => (
                    <li
                      key={`${cookieIdentity(c)}-${i}`}
                      className="flex flex-wrap items-center gap-2 rounded-md border px-2.5 py-1.5 text-[11px]"
                    >
                      <span className="font-bold tabular-nums text-muted-foreground">کوکی {toFa(i + 1)}</span>
                      <span dir="ltr" className="font-mono">
                        {cookieLabel(c)}
                      </span>
                      {i === activeIdx && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                          شروع از این
                        </span>
                      )}
                      <span className="mr-auto flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 rounded-md px-2 text-[10px]"
                          onClick={() => onActivate(i)}
                          disabled={i === activeIdx}
                          title="گرفتن گروهی بعدی از همین کوکی شروع می‌شود"
                        >
                          شروع از این
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 rounded-md px-2 text-[10px] text-red-600 hover:text-red-700"
                          onClick={() => onRemove(i)}
                          title="حذف از لیست"
                        >
                          <Trash2 size={12} />
                        </Button>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-md border border-dashed p-3 text-center text-[11px] leading-6 text-muted-foreground">
                  لیست خالی است — بدون لیست، گرفتن گروهی با همان کوکی فعالِ بک‌اند (دکمهٔ «تنظیم کوکی»)
                  کار می‌کند و روزی ۳۰ شماره می‌گیرد.
                </p>
              )}
            </div>
          </DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}

// ═══════════════════ مودال «تعویض IP» — قبل از کوکی بعدی (۱-۱۲) ═══════════════════

/**
 * باسکول اگر یک IP را با دو کوکی ببیند، همهٔ شماره‌ها را بلاک می‌کند (همه
 * می‌سوزند) — پس قبل از رفتن روی کوکی بعدی، IP باید عوض شده باشد. این مودال
 * گرفتن گروهی را نگه می‌دارد تا مالک IP را عوض کند (مودم را چند دقیقه خاموش/روشن
 * یا با مودم/اتصال دیگری وصل شود) و بعد «بررسی مجدد» بزند — تا IP تازه سنجیده
 * و برای همین کوکی در دفتر ثبت شود. بستن مودال = توقف گرفتن (ایمنی).
 */
function IpChangeDialog({
  info,
  onRetry,
  onAbort,
}: {
  /** null = مودال بسته؛ ip=null یعنی سنجش IP ممکن نشد */
  info: { ip: string | null; usedByIdx?: number; targetIdx: number } | null;
  onRetry: () => void;
  onAbort: () => void;
}) {
  return (
    <Dialog
      open={!!info}
      onOpenChange={(o) => {
        if (!o) onAbort();
      }}
    >
      <DialogContent className="max-w-lg" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-amber-700">
            <Globe size={17} />
            تعویض IP لازم است — گرفتن گروهی نگه داشته شده
          </DialogTitle>
          <DialogDescription asChild>
            <div className="space-y-3 text-right">
              <p className="rounded-md border border-amber-300 bg-amber-50 p-2.5 text-[11px] leading-6 text-amber-800">
                باسکول اگر یک IP را با دو کوکی ببیند، همهٔ شماره‌ها را بلاک می‌کند — برای رفتن روی کوکی{' '}
                {info ? toFa(info.targetIdx + 1) : ''} اول IP را عوض کنید؛ گرفتن گروهی تا تایید شما
                نگه داشته شده است.
              </p>
              <div className="rounded-md border bg-secondary/40 p-3 text-[11px] leading-6 text-muted-foreground">
                IP فعلی شما:{' '}
                {info?.ip ? (
                  <b dir="ltr" className="text-foreground">
                    {info.ip}
                  </b>
                ) : (
                  <b className="text-foreground">سنجیده نشد</b>
                )}
                {info?.usedByIdx != null && (
                  <>
                    {' '}
                    — همین IP قبلاً برای <b className="text-foreground">کوکی {toFa(info.usedByIdx + 1)}</b>{' '}
                    استفاده شده؛ با همین IP به کوکی جدید درخواست ندهیم، همهٔ شماره‌ها خطر بلاک دارند.
                  </>
                )}
                <br />
                <b className="text-foreground">IP را این‌طور عوض کنید:</b>
                <br />
                ۱. مودم/روتر را چند دقیقه خاموش کنید و دوباره روشن (IP اکثر اپراتورها با ری‌استارت عوض
                می‌شود)
                <br />
                ۲. یا با مودم/اتصال دیگری وصل شوید (مثلا گوهمت تلفن)
                <br />
                ۳. بعد «بررسی مجدد» را بزنید — IP تازه سنجیده و در دفتر ثبت می‌شود
              </div>
            </div>
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button onClick={onRetry} className="gap-2">
            <RefreshCw size={14} />
            بررسی مجدد — IP را عوض کردم
          </Button>
          <Button variant="destructive" onClick={onAbort} className="gap-2">
            <Square size={14} />
            توقف گرفتن گروهی
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
