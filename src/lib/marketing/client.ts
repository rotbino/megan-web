/**
 * کلاینت API پنل بازاریابی — بخش بازاریابی اپ (پشت بک‌اند megan-back).
 *
 *  • همان نشست پنل مدیریت (توکن imach:admin-token) — مدیر ارشد و کارشناسان فروش
 *  • مدیر می‌تواند با هدر x-marketing-supporter به‌جای یک کارشناس فروش خاص بازی کند
 *    (انتخاب در localStorage «marketing:acting-supporter» ذخیره می‌شود)
 *  • قرارداد پاسخ: { status: true, data } — مثل بقیهٔ اپ
 */

import { resolveBackendUrl } from '@/lib/backend-url';

const ADMIN_TOKEN_KEY = 'imach:admin-token';
/** هدر بازیِ مدیر به‌جای کارشناس فروش — مقدار: id کارشناس فروش یا «none» برای دید مدیر */
const ACTING_KEY = 'marketing:acting-supporter';

export const MARKETING_API_BASE = `${resolveBackendUrl().replace(/\/+$/, '')}/api/v1/marketing`;

export function actingSupporterId(): string | null {
  try {
    return localStorage.getItem(ACTING_KEY) || null;
  } catch {
    return null;
  }
}

export function setActingSupporterId(id: string | null): void {
  try {
    if (id) localStorage.setItem(ACTING_KEY, id);
    else localStorage.removeItem(ACTING_KEY);
  } catch {
    /* حالت خصوصی */
  }
}

async function marketingFetch(path: string, body?: unknown, method?: string): Promise<Response> {
  let token = '';
  let acting: string | null = null;
  try {
    token = localStorage.getItem(ADMIN_TOKEN_KEY) ?? '';
    acting = localStorage.getItem(ACTING_KEY);
  } catch {
    /* SSR */
  }
  const m = method ?? (body !== undefined ? 'POST' : 'GET');
  return fetch(`${MARKETING_API_BASE}${path}`, {
    method: m,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(acting ? { 'x-marketing-supporter': acting } : {}),
    },
    ...(m === 'GET' || m === 'HEAD' ? {} : { body: body === undefined ? '{}' : JSON.stringify(body) }),
    cache: 'no-store',
  });
}

async function json<T>(res: Response): Promise<T> {
  const j = (await res.json().catch(() => ({}))) as { status?: boolean; data?: T; message?: string };
  if (j.status !== true) throw new Error(j.message ?? 'خطای ارتباط با سرور');
  return j.data as T;
}

/* ─────────────────── تایپ‌ها (آینهٔ بک‌اند) ─────────────────── */

export interface MarketingMe {
  role: 'MANAGER' | 'SUPPORTER';
  supporterId: string | null;
  name: string;
  categoryIds: number[];
  categoryNames: string[];
  dailyTarget: number;
  referral: { code: string | null; link: string | null };
  supporters?: { id: string; name: string; phone: string; referralLink: string | null }[];
}

export interface PoolRow {
  id: string;
  phone: string;
  name: string;
  userName: string;
  bUserName: string | null;
  avatarUrl: string | null;
  provinceId: number | null;
  cityId: number | null;
  provinceName: string | null;
  cityName: string | null;
  adsCount: number;
  lastPriceUpdateAt: string | null;
  lastLoginAt: string | null;
  isPremium: boolean;
  categoryId: number | null;
  score: number;
}

export interface PoolResult {
  rows: PoolRow[];
  total: number;
  page: number;
  pageSize: number;
  scoped: boolean;
}

export interface LeadRow {
  id: string;
  userId: string;
  phone: string;
  name: string;
  avatarUrl: string | null;
  stage: string;
  stageLabel: string;
  supporterId: string | null;
  supporterName: string | null;
  adsCount: number;
  score: number;
  lastLoginAt: string | null;
  lastPriceUpdateAt: string | null;
  lastEventAt: string | null;
  provinceId: number | null;
  cityId: number | null;
  provinceName: string | null;
  cityName: string | null;
  categoryId: number | null;
  nextTask: { id: string; type: string; title: string; dueAt: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeadsResult {
  rows: LeadRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface NoteRow {
  id: string;
  authorType: string;
  authorName: string | null;
  kind: string;
  text: string;
  meta: Record<string, unknown> | null;
  createdAt: string;
}

export interface TaskRow {
  id: string;
  leadId: string;
  type: string;
  typeLabel: string;
  title: string;
  dueAt: string;
  status: string;
  doneAt: string | null;
  result: string | null;
  leadPhone: string;
  leadName: string;
  leadStage: string;
  leadStageLabel: string;
  leadProvinceName: string | null;
  leadCityName: string | null;
}

/** ردیف «کاربران منتظر دعوت» — کاربر دعوت‌نشده یا سرنخِ جواب‌نداده */
export interface WaitingRow {
  id: string;
  leadId: string | null;
  phone: string;
  name: string;
  provinceName: string | null;
  cityName: string | null;
  adsCount: number;
  score: number;
  isPremium: boolean;
  /** آیدی عمومی کاتالوگ (آیدی سفارشی مثل 9jhkvx3d یا userName) — دکمهٔ کاتالوگ به /c/{این} در تب جدید */
  catalogPublicId: string | null;
  stage: 'WAITING' | 'NO_ANSWER';
}

export interface WaitingResult {
  rows: WaitingRow[];
  total: number;
  scoped: boolean;
  filtered: { provinceId: number | null; cityId: number | null };
}

export interface CatalogResult {
  user: { name: string; provinceName: string | null; cityName: string | null; adsCount: number; isPremium: boolean; bUserName: string | null };
  products: { id: number; name: string; price: number; unit: string; stock: number; minSale: number; categoryName: string | null; priceUpdatedAt: string | null; status: string }[];
  total: number;
}

/** نتیجهٔ ثبت تماس — برای توست/هدایت فرم */
export interface RecordCallResult {
  ok: true;
  leadId: string;
  followUpDue: string | null;
  stage: string;
  referralLink?: string;
  smsText?: string;
}

/** نتیجهٔ «ارسال لینک دعوت» (خواستهٔ مالک ۱-۱۲ عصر — ساده‌شده): لینک اصلی =
 * صفحهٔ اصلی سایت با کد رفرال (فروشنده اول بازار را ببیند و با «ورود» و
 * شمارهٔ خودش وارد شود — تایید پشت صحنه) + متن آمادهٔ پیامک/پیامرسان
 * (لینک در انتها)؛ «لینک‌های دیگر» = پنل محصولات و کاتالوگ، هر دو با کد دعوت */
export interface PanelLinkResult {
  ok: true;
  leadId: string;
  /** لینک اصلی دعوت — صفحهٔ اصلی سایت با کد رفرال */
  link: string;
  /** متن آمادهٔ ارسال — لینک در انتهای متن */
  smsText: string;
  /** لینک پنل محصولات با کد دعوت — «لینک‌های دیگر» */
  panelLink: string;
  /** لینک کاتالوگ عمومی فروشنده با کد دعوت — «لینک‌های دیگر» */
  catalogLink: string | null;
}

/** ردیف تب‌های «کاربران و دعوت» (خواستهٔ مالک ۱-۱۲-۴) —
 *  واردنشده/واردشده/فعال/بدون‌پکیج/ویژه */
export interface InviteTabRow {
  userId: string;
  leadId: string | null;
  phone: string;
  name: string;
  provinceName: string | null;
  cityName: string | null;
  adsCount: number;
  createdAt: string;
  lastLoginAt: string | null;
  /** تیک «لینک ورود به پنل را ارسال کردم» — null یعنی هنوز تیک نخورده */
  linkSentAt: string | null;
  /** مهر ارسال لینک (تیک یا مرحله) — برای «X روز پیش» */
  sentAt: string | null;
  /** آخرین فعالیت خود کاربر (آپدیت قیمت/ایمپورت) */
  activeAt: string | null;
  packageTitle: string | null;
  purchasesTotal: number;
  /** دید مدیر: نام کارشناسی که این کاربر مالِ اوست */
  supporterName: string | null;
  catalogPublicId: string | null;
}

/** نتیجهٔ GET /invite-tabs — شمارش‌ها + ۱۰۰ ردیف اخیر هر تب */
export interface InviteTabsResult {
  managerView: boolean;
  counts: { notLoggedIn: number; loggedIn: number; activated: number; noPackage: number; vip: number };
  notLoggedIn: InviteTabRow[];
  loggedIn: InviteTabRow[];
  activated: InviteTabRow[];
  noPackage: InviteTabRow[];
  vip: InviteTabRow[];
}

export interface NotificationRow {
  id: string;
  type: string;
  title: string;
  body: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface LeadDetail {
  lead: LeadRow & { userIsActive: boolean; messengers: string[] };
  user: {
    userName: string;
    bUserName: string | null;
    createdAt: string;
    lastSeenAt: string | null;
    isVerified: boolean;
    isPremium: boolean;
    packageTitle: string | null;
    bContactedAt: string | null;
  };
  products: { total: number; confirmed: number; lastPriceUpdateAt: string | null };
  notes: NoteRow[];
  tasks: TaskRow[];
  ownActions: { action: string; at: string; after: string }[];
  imports: { status: string; mode: string; finishedAt: string | null; createdAt: string }[];
}

export interface MarketingOverview {
  funnel: Record<string, number>;
  tasks: { overdue: number; today: number; upcoming: number };
  callsToday: number;
  notifications: { unread: number };
  recentActivity: { at: string; text: string; leadPhone: string; leadStage: string }[];
  team?: { id: string; name: string; phone: string; leads: number; active: number; callsToday: number; openTasks: number }[];
  pool?: { total: number };
}

export interface TasksResult {
  overdue: TaskRow[];
  today: TaskRow[];
  upcoming: TaskRow[];
  callsToday: number;
  suggestions: WaitingRow[];
}

export interface TaskCounts {
  open: number;
  overdue: number;
  today: number;
  upcoming: number;
}

export interface SupporterRow {
  id: string;
  name: string;
  phone: string;
  categoryIds: number[];
  categoryNames: string[];
  dailyTarget: number;
  isActive: boolean;
  note: string | null;
  referralCode: string | null;
  referralLink: string | null;
  adminUserId: string | null;
  createdAt: string;
  stats: { leads: number; active: number; openTasks: number; callsToday: number; callsTotal: number; referred: number };
}

export interface MarketingReport {
  generatedAt: string;
  scoped: boolean;
  funnel: { stage: string; label: string; count: number }[];
  totals: {
    leads: number; loggedIn: number; imported: number; active: number; optedOut: number;
    conversion: number; sms: number; calls: number; notes: number; tasksDone: number; tasksOverdue: number;
  };
  perSupporter: { id: string; name: string; phone: string; leads: number; loggedIn: number; imported: number; active: number; optedOut: number; callsToday: number; callsTotal: number; openTasks: number; referred: number }[];
  perCategory: { categoryId: number; label: string; leads: number; loggedIn: number; imported: number; active: number }[];
  daily: { day: string; started: number; calls: number; loggedIn: number; active: number }[];
}

export interface TaxonomyNode {
  id: number;
  name: string;
  children: { id: number; name: string; children?: { id: number; name: string }[] }[];
}

/** شمارش کاربر/آگهی زیردرخت هر گره — برای برنامه‌ریزی بار دعوت */
export interface TaxonomyCounts {
  nodes: { id: number; users: number; ads: number }[];
  total: { users: number; ads: number };
}

/** مجموع دقیق دامنهٔ انتخابی — اجتماع زیردرخت‌ها بدون دو-شمارش */
export interface ScopeSize {
  users: number;
  ads: number;
  nodes: number;
}


/** ردیف زیرمجموعه — کاربر ثبت‌نام‌شده با لینک دعوت کارشناس (۱-۱۲) */
export interface TeamMemberRow {
  id: string;
  phone: string;
  name: string;
  provinceName: string | null;
  cityName: string | null;
  createdAt: string;
  packageTitle: string | null;
  purchasesTotal: number;
  earnedFrom: number;
  /** آیدی عمومی کاتالوگ — لینک کاتالوگ با کد دعوت برای پیامک (۱-۱۲ شب) */
  catalogPublicId: string | null;
  /** «عدم نمایش محصولات» (خواستهٔ مالک ۱-۱۲) — کاربر موقتاً محصولاتش را پنهان کرده */
  productsHidden?: boolean;
  mobileVerified?: boolean;
}

export interface TeamResult {
  rows: TeamMemberRow[];
  commissionPercent: number;
  referral: { code: string | null; link: string };
}

/** ردیف تاریخچهٔ کیف پول — درآمد یا برداشت */
export interface WalletHistoryRow {
  id: string;
  kind: 'EARNING' | 'WITHDRAWAL';
  title: string;
  amount: number;
  incoming: boolean;
  status?: 'pending' | 'approved' | 'rejected';
  at: string;
}

export interface WalletResult {
  balance: number;
  available: number;
  pendingWithdrawals: number;
  commissionPercent: number;
  earnedTotal: number;
  history: WalletHistoryRow[];
}

/** درخواست برداشت مدیر — صف تأیید کارت‌به‌کارت */
export interface WithdrawalRow {
  id: string;
  amount: number;
  status: string;
  note: string | null;
  createdAt: string;
  reviewedAt: string | null;
  expert: { id: string; name: string; phone: string };
  balance: number;
}

export interface PoolFilters {
  q?: string;
  page?: number;
  pageSize?: number;
  provinceId?: number;
  cityId?: number;
  recencyDays?: number;
  adsMin?: number;
  premiumOnly?: boolean;
  contactableOnly?: boolean;
  loginStatus?: 'never' | 'logged';
  sort?: 'score' | 'recency' | 'ads';
}

/* ─────────────────── اندپوینت‌ها ─────────────────── */

function qs(params: Record<string, unknown>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v == null || v === '' || v === false) continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const marketingApi = {
  me: () => marketingFetch('/me').then((r) => json<MarketingMe>(r)),

  overview: () => marketingFetch('/overview').then((r) => json<MarketingOverview>(r)),

  pool: (f: PoolFilters) => marketingFetch(`/pool${qs(f as Record<string, unknown>)}`).then((r) => json<PoolResult>(r)),

  startLeads: (userIds: string[]) => marketingFetch('/leads/start', { userIds }).then((r) => json<{ started: number; skipped: number }>(r)),

  leads: (o: { stage?: string; supporter?: string; page?: number; pageSize?: number; sort?: string }) =>
    marketingFetch(`/leads${qs(o as Record<string, unknown>)}`).then((r) => json<LeadsResult>(r)),

  lead: (id: string) => marketingFetch(`/leads/${id}`).then((r) => json<LeadDetail>(r)),

  note: (id: string, text: string) => marketingFetch(`/leads/${id}/note`, { text }).then((r) => json<{ ok: true }>(r)),

  /** کاربران منتظر دعوت — حداکثر ۱۰ نفر با بالاترین امتیاز؛ فیلتر استان/شهر */
  waiting: (f: { provinceId?: number; cityId?: number } = {}) =>
    marketingFetch(`/waiting${qs(f as Record<string, unknown>)}`).then((r) => json<WaitingResult>(r)),

  /** ثبت نتیجهٔ تماس — جریان ساده: جواب نداد / جواب داد (+زمان بعدی) / موافقت (لینک) */
  recordCall: (body: { leadId?: string; userId?: string; outcome: 'NO_ANSWER' | 'ANSWERED' | 'AGREED' | 'REFUSED' | 'CALL_LATER' | 'OPT_OUT'; text?: string; days?: number; messengers?: string[] }) =>
    marketingFetch('/call', body).then((r) => json<RecordCallResult>(r)),

  /** ارسال لینک پنل — رمز موقت تولید می‌شود + متن آماده + لینک کاتالوگ با کد دعوت (۱-۱۲ شب) */
  panelLink: (target: { leadId?: string; userId?: string }) =>
    marketingFetch('/panel-link', target).then((r) => json<PanelLinkResult>(r)),

  /** تیک «لینک ورود به پنل را برای کاربر ارسال کردم» (۱-۱۲-۴) — مهر linkSentAt */
  linkSent: (leadId: string) =>
    marketingFetch(`/leads/${leadId}/link-sent`, {}).then((r) => json<{ ok: true; linkSentAt: string }>(r)),

  /** تب‌های «کاربران و دعوت» — واردنشده/واردشده/فعال/بدون‌پکیج/ویژه + شمارش‌ها (۱-۱۲-۴) */
  inviteTabs: () => marketingFetch('/invite-tabs').then((r) => json<InviteTabsResult>(r)),

  /** کاتالوگ فروشنده — پیش از تماس */
  catalog: (userId: string) => marketingFetch(`/catalog/${userId}`).then((r) => json<CatalogResult>(r)),

  smsLink: (id: string) => marketingFetch(`/leads/${id}/sms-link`).then((r) => json<{ ok: true; text: string }>(r)),

  account: (id: string, active: boolean) => marketingFetch(`/leads/${id}/account`, { active }).then((r) => json<{ ok: true; isActive: boolean }>(r)),

  tasks: (includeSuggestions = false) => marketingFetch(`/tasks${qs({ includeSuggestions })}`).then((r) => json<TasksResult>(r)),

  /** شمارش کارتابل — برای نشان قرمز منو */
  taskCounts: () => marketingFetch('/tasks/count').then((r) => json<TaskCounts>(r)),

  taskDone: (id: string, result?: string) => marketingFetch(`/tasks/${id}/done`, { result }).then((r) => json<{ ok: true }>(r)),

  taskCancel: (id: string) => marketingFetch(`/tasks/${id}/cancel`, undefined, 'POST').then((r) => json<{ ok: true }>(r)),

  notifications: () => marketingFetch('/notifications').then((r) => json<{ rows: NotificationRow[]; unread: number }>(r)),

  notificationsRead: (ids?: string[], all = false) => marketingFetch('/notifications/read', { ids, all }).then((r) => json<{ ok: true }>(r)),

  sync: () => marketingFetch('/sync', undefined, 'POST').then((r) => json<{ checked: number; advanced: number; notified: number }>(r)),

  reports: () => marketingFetch('/reports/overview').then((r) => json<MarketingReport>(r)),

  taxonomy: () => marketingFetch('/taxonomy').then((r) => json<TaxonomyNode[]>(r)),

  taxonomyCounts: () => marketingFetch('/taxonomy/counts').then((r) => json<TaxonomyCounts>(r)),

  scopeSize: (categoryIds: number[]) => marketingFetch('/taxonomy/scope-size', { categoryIds }).then((r) => json<ScopeSize>(r)),

  supporterScopes: () => marketingFetch('/supporters/scope-sizes').then((r) => json<Record<string, { users: number; ads: number }>>(r)),

  supporters: () => marketingFetch('/supporters').then((r) => json<SupporterRow[]>(r)),

  createSupporter: (body: { name: string; phone: string; password?: string; categoryIds?: number[]; dailyTarget?: number; note?: string }) =>
    marketingFetch('/supporters', body).then((r) => json<SupporterRow>(r)),

  updateSupporter: (id: string, body: { name?: string; phone?: string; password?: string; categoryIds?: number[]; dailyTarget?: number; isActive?: boolean; note?: string | null }) =>
    marketingFetch(`/supporters/${id}`, body, 'PATCH').then((r) => json<SupporterRow>(r)),

  removeSupporter: (id: string) => marketingFetch(`/supporters/${id}`, undefined, 'DELETE').then((r) => json<{ ok: true }>(r)),

  /* ─────────────── زیرمجموعه من + کیف پول (۱-۱۲) ─────────────── */

  myTeam: () => marketingFetch('/my-team').then((r) => json<TeamResult>(r)),

  myWallet: () => marketingFetch('/my-wallet').then((r) => json<WalletResult>(r)),

  withdraw: (amount: number) => marketingFetch('/my-wallet/withdraw', { amount }).then((r) => json<{ id: string; amount: number; status: string }>(r)),

  withdrawals: (status?: string) => marketingFetch(`/withdrawals${status ? `?status=${status}` : ''}`).then((r) => json<{ rows: WithdrawalRow[] }>(r)),

  reviewWithdrawal: (id: string, approve: boolean, note?: string) =>
    marketingFetch(`/withdrawals/${id}/review`, { approve, note }).then((r) => json<{ id: string; status: string }>(r)),

};

/* ─────────────────── ثابت‌های مشترک UI ─────────────────── */

export const STAGES = ['NEW', 'NO_ANSWER', 'CALLED', 'AGREED', 'LINK_SENT', 'LOGGED_IN', 'IMPORTED', 'ACTIVE', 'OPTED_OUT'] as const;

export const STAGE_LABEL: Record<string, string> = {
  NEW: 'شروع دعوت',
  NO_ANSWER: 'جواب نداد',
  CALLED: 'تماس اول',
  AGREED: 'موافق',
  LINK_SENT: 'لینک ارسال‌شده',
  LOGGED_IN: 'وارد شده',
  IMPORTED: 'ایمپورت کرد',
  ACTIVE: 'فعال',
  OPTED_OUT: 'انصراف',
};

export const STAGE_COLOR: Record<string, string> = {
  NEW: 'bg-slate-100 text-slate-600 border-slate-200',
  NO_ANSWER: 'bg-orange-50 text-orange-600 border-orange-200',
  CALLED: 'bg-amber-50 text-amber-700 border-amber-200',
  AGREED: 'bg-teal-50 text-teal-700 border-teal-200',
  LINK_SENT: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  LOGGED_IN: 'bg-sky-50 text-sky-700 border-sky-200',
  IMPORTED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  OPTED_OUT: 'bg-rose-50 text-rose-700 border-rose-200',
};

export const TASK_TYPE_LABEL: Record<string, string> = {
  FIRST_CALL: 'تماس اول',
  FOLLOWUP: 'پیگیری',
  TRAINING: 'آموزش ایمپورت',
  PRICE: 'پیگیری قیمت',
  OTHER: 'سایر',
};

/** زمان‌های تماس بعدی — انتخاب سادهٔ کارشناس فروش (خواستهٔ مالک ۳۰-۱۱) */
export const NEXT_CALL_OPTIONS = [
  { v: 0, label: 'امروز' },
  { v: 1, label: 'فردا' },
  { v: 2, label: 'پس‌فردا' },
  { v: -1, label: 'چند روز دیگر' },
] as const;

export function scoreColor(score: number): string {
  if (score >= 70) return 'text-emerald-600';
  if (score >= 40) return 'text-amber-600';
  return 'text-slate-500';
}
