/**
 * حافظه مرورگر برای وضعیت‌های کاربر (فاز ماک) — کیف پول، بسته‌ها،
 * دفتر خرید و تنظیمات ادمین. در فاز اتصال این لایه با API بک‌اند
 * (megan-back) جایگزین می‌شود و ساختار اشیاء همان می‌ماند.
 */

export function readLS<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeLS<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* حافظه پر است — فقط در state جاری */
  }
}

export const LS_KEYS = {
  wallet: 'imach:my-wallet',
  chargeSettings: 'imach:charge-settings',
  membershipPlans: 'imach:membership-plans',
  membership: 'imach:my-membership',
  campaign: 'imach:campaign',
  buyingBook: 'imach:my-buying-book',
  offerLog: 'imach:offer-log',
  adminOk: 'imach:admin-ok',
} as const;

/** تاریخ محلی 'YYYY-MM-DD' */
export function todayKey(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** تاریخ و ساعت محلی 'YYYY-MM-DD HH:mm' */
export function nowStamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${todayKey()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** شناسه یکتای ماک */
export function newId(): number {
  return Date.now() + Math.floor(Math.random() * 1000);
}
