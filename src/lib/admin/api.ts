/**
 * کلاینت API پنل ادمین — کاملاً جدا از کلاینت کاربران (lib/api/client):
 *  • توکن جدا در `imach:admin-token` (JWT ادمین با scope='admin' — ۱۲ ساعت)
 *  • همه مسیرها زیر /admin/* بک‌اند
 *  • 401 → توکن پاک و خطا با کد ADMIN_AUTH_* — پوسته به /admin/login می‌برد
 *
 * پنل ادمین SEO ندارد — همه درخواست‌ها client-side و no-store هستند.
 */

import { ApiError } from '@/lib/api/client';
import { resolveBackendUrl } from '@/lib/backend-url';

const ADMIN_TOKEN_KEY = 'imach:admin-token';

export interface AdminProfile {
  id: string;
  username: string;
  name: string;
  role: string; // SUPER_ADMIN | ADMIN
  lastLoginAt: string | null;
}

export interface AdminStats {
  users: { total: number; sellers: number; verified: number };
  products: { total: number; pending: number; confirmed: number; rejected: number };
  buyRequests: number;
  chatThreads: number;
  wallet: { totalBalance: number };
  queues: { pendingVerifications: number; pendingCharges: number; ladderOrders: number };
}

// ─── فاز A2 — اطلاعات پایه ───────────────────────────────────────────────────

/** نود درخت دسته (ادمین) — عین AdminCategoryNode بک‌اند.
 *  نوع کالا (Good) دیگر نود درخت نیست — AdminGood جداگانه است. */
export interface AdminCategoryNode {
  id: number;
  categoryName: string;
  slug: string;
  unit: string;
  min: number;
  example: string | null;
  parentId: number | null;
  parentName: string | null;
  score: number;
  childCount: number;
  productCount: number;
  requestCount: number;
  children: AdminCategoryNode[];
}

/** نوع کالا (Good) — ورودی آزاد کاربران، جداشده از درخت دسته (خواسته مالک ۳۰-۱۰) */
export interface AdminGood {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  /** مسیر دسته مثل «کشاورزی ← خشکبار ← پسته» */
  categoryPath: string;
  usageCount: number;
  requestCount: number;
  createdAt: string;
}

export interface AdminGoodsPage {
  items: AdminGood[];
  total: number;
  page: number;
  pageCount: number;
}

export interface AdminCategoryInput {
  id?: number;
  categoryName: string;
  parentId?: number | null;
  unit?: string;
  min?: number;
  example?: string;
  score?: number;
}

/** استان/شهر (ادمین) — id = buskolId عددی */
export interface AdminProvince {
  id: number;
  name: string;
  enName: string | null;
  isActive: boolean;
  cityCount: number;
}

export interface AdminCity {
  id: number;
  name: string;
  enName: string | null;
  isActive: boolean;
  provinceId: number;
  userCount: number;
  productCount: number;
}

export interface AdminLocationInput {
  buskolId?: number;
  type: 'province' | 'city';
  name: string;
  enName?: string;
  parentId?: number; // برای شهر: buskolId استان
}

// ─── توکن ────────────────────────────────────────────────────────────────────

function isServer(): boolean {
  return typeof window === 'undefined';
}

export function getAdminToken(): string | null {
  if (isServer()) return null;
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token: string): void {
  if (isServer()) return;
  try {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
  } catch {
    /* حافظه پر است — فقط نشست جاری */
  }
}

export function clearAdminToken(): void {
  if (isServer()) return;
  try {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    /* noop */
  }
}

// ─── فراخوانی ────────────────────────────────────────────────────────────────

function apiBase(): string {
  // منطق محیط‌آگاه مشترک (src/lib/backend-url.ts): ورسل همیشه بک ابری،
  // لوکال پیش‌فرض 127.0.0.1:4000 و override دستی با BACKEND_URL در .env
  return isServer()
    ? `${resolveBackendUrl()}/api/v1`
    : '/api';
}

export async function adminFetch<T>(path: string, body?: unknown, opts: { auth?: boolean } = {}): Promise<T> {
  const needAuth = opts.auth !== false;
  const token = getAdminToken();

  const res = await fetch(`${apiBase()}${path.startsWith('/') ? path : `/${path}`}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(needAuth && token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body ?? {}),
    cache: 'no-store',
  });

  const json = (await res.json().catch(() => null)) as
    | { status: true; data: T; message?: string }
    | { status: false; message: string; code?: string }
    | null;

  if (!json) throw new ApiError('ارتباط با سرور برقرار نشد.', res.status, 'NETWORK');
  if (json.status === false) {
    // نشست ادمین تمام شده — توکن خراب فوراً پاک شود
    if (res.status === 401) clearAdminToken();
    throw new ApiError(json.message, res.status, json.code);
  }
  return json.data;
}

// ─── API ─────────────────────────────────────────────────────────────────────

/** ورود مدیریت — نام کاربری + رمز → پروفایل ادمین (توکن ذخیره می‌شود) */
export async function adminLogin(username: string, password: string): Promise<AdminProfile> {
  const data = await adminFetch<{ token: string; admin: AdminProfile }>(
    '/admin/auth/login',
    { username, password },
    { auth: false },
  );
  setAdminToken(data.token);
  return data.admin;
}

/** خروج — توکن stateless؛ ابطال سمت کلاینت (فراخوانی best-effort) */
export async function adminLogout(): Promise<void> {
  try {
    await adminFetch('/admin/auth/logout', {});
  } catch {
    /* حتی با خطا، توکن محلی پاک می‌شود */
  }
  clearAdminToken();
}

/** ادمین جاری — null یعنی لاگین نیست */
export async function fetchAdminMe(): Promise<AdminProfile | null> {
  if (!getAdminToken()) return null;
  try {
    return await adminFetch<AdminProfile>('/admin/auth/me', {});
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return null;
    throw err;
  }
}

/** تغییر رمز خودم (با رمز فعلی) */
export async function adminChangePassword(currentPassword: string, newPassword: string): Promise<void> {
  await adminFetch('/admin/auth/changePassword', { currentPassword, newPassword });
}

/** آمار داشبورد */
export async function fetchAdminStats(): Promise<AdminStats> {
  return adminFetch<AdminStats>('/admin/dashboard/getStats', {});
}

// ─── فاز A2 — اطلاعات پایه ───────────────────────────────────────────────────

/** درخت دسته‌ها با شمارش فرزند/آگهی/درخواست */
export async function fetchAdminCategoryTree(): Promise<AdminCategoryNode[]> {
  return adminFetch<AdminCategoryNode[]>('/admin/base-data/getCategoryTree', {});
}

/** ایجاد/ویرایش دسته */
export async function upsertCategory(input: AdminCategoryInput): Promise<AdminCategoryNode> {
  return adminFetch<AdminCategoryNode>('/admin/base-data/upsertCategory', input as unknown as Record<string, unknown>);
}

/** حذف دسته — فقط بدون فرزند و بدون ارجاع */
export async function deleteAdminCategory(id: number): Promise<{ id: number; deleted: boolean }> {
  return adminFetch<{ id: number; deleted: boolean }>('/admin/base-data/deleteCategory', { id });
}

/** انواع کالا (Good) — فهرست + حذف (تب «انواع کالا») */
export async function fetchAdminGoods(params: {
  categoryId?: number;
  q?: string;
  page?: number;
  perPage?: number;
} = {}): Promise<AdminGoodsPage> {
  return adminFetch<AdminGoodsPage>('/admin/base-data/getGoods', params as Record<string, unknown>);
}

export async function deleteAdminGood(id: number): Promise<{ id: number; deleted: boolean }> {
  return adminFetch<{ id: number; deleted: boolean }>('/admin/base-data/deleteGood', { id });
}

/** استان‌ها + شهرها (provinceId داده شود فقط آن استان) */
export async function fetchAdminLocations(provinceId?: number): Promise<{ provinces: AdminProvince[]; cities: AdminCity[] }> {
  return adminFetch<{ provinces: AdminProvince[]; cities: AdminCity[] }>('/admin/base-data/getLocations', {
    ...(provinceId != null ? { provinceId } : {}),
  });
}

/** ایجاد/ویرایش استان یا شهر */
export async function upsertLocation(input: AdminLocationInput): Promise<{ id: number; type: string; name: string; isActive: boolean }> {
  return adminFetch('/admin/base-data/upsertLocation', input as unknown as Record<string, unknown>);
}

/** فعال/غیرفعال کردن مکان */
export async function setLocationActive(buskolId: number, type: 'province' | 'city', active: boolean): Promise<{ id: number; isActive: boolean }> {
  return adminFetch('/admin/base-data/setLocationActive', { buskolId, type, active });
}

// ─── فاز A3 — مدیریت کاربران ─────────────────────────────────────────────────

/** ردیف جدول کاربران (ادمین) — عین AdminUserRow بک‌اند */
export interface AdminUserRow {
  id: string;
  phone: string;
  user_name: string;
  first_name: string;
  last_name: string;
  sex: string | null;
  role: string;
  is_verified: boolean;
  is_buyer: boolean;
  is_seller: boolean;
  is_active: boolean;
  has_password: boolean;
  /** «عدم نمایش محصولات» (خواستهٔ مالک ۱-۱۲) — محصولات از جستجو/دسته کنارند */
  products_hidden: boolean;
  wallet_balance: number;
  province_id: number | null;
  city_id: number | null;
  product_count: number;
  request_count: number;
  /** کاربر ویژه — بسته اشتراک فعال دارد (خواسته مالک ۳۱-۱۰) */
  is_special: boolean;
  /** انقضای بسته فعال — null یعنی هیچ/منقضی */
  package_expires_at: string | null;
  verification: 'pending' | 'verified' | 'none';
  last_login_at: string | null;
  /** آنلاین — نبض تازه‌تر از پنجره ۹۰ ثانیه */
  online: boolean;
  last_seen_at: string | null;
  created_at: string;
}

export interface AdminUserList {
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  /** شمار کاربران آنلاین (پنجره ۹۰s) — مستقل از فیلتر جاری */
  onlineCount: number;
  items: AdminUserRow[];
}

export interface AdminUserListFilters {
  search?: string;
  role?: 'USER' | 'ADMIN';
  active?: boolean;
  verified?: boolean;
  seller?: boolean;
  /** فقط کاربران ویژه (بسته فعال) — خواسته مالک ۳۱-۱۰ */
  special?: boolean;
  /** فقط آنلاین‌ها / فقط آفلاین‌ها */
  online?: boolean;
  page?: number;
  perPage?: number;
}

/** تراکنش کیف پول در جزئیات کاربر — فقط اقلام قطعی‌شده (در انتظار/ردشده در صف شارژها دیده می‌شوند) */
export interface AdminWalletTx {
  id: string;
  title: string;
  amount: number;
  incoming: boolean;
  /** card = شارژ کارت‌به‌کارت تأییدشده؛ ladder = نردبان؛ adjust = اصلاح ادمین */
  type: 'card' | 'ladder' | 'adjust';
  at: string;
}

/** مدرک احراز در جزئیات کاربر */
export interface AdminVerificationDoc {
  id: string;
  fieldKey: string;
  url: string;
  thumbUrl: string | null;
  createdAt: string;
}

export interface AdminUserDetail {
  user: {
    id: string;
    phone: string;
    user_name: string;
    first_name: string;
    last_name: string;
    sex: string | null;
    role: string;
    is_verified: boolean;
    is_buyer: boolean;
    is_seller: boolean;
    is_active: boolean;
    has_password: boolean;
    wallet_balance: number;
    /** ویژه — بسته فعال + سطح/انقضای آن (خواسته مالک ۳۱-۱۰) */
    active_pakage_type: number;
    package_expires_at: string | null;
    package_started_at: string | null;
    is_special: boolean;
    avatar_url: string | null;
    business_desc: string | null;
    province_id: number | null;
    city_id: number | null;
    province: string | null;
    city: string | null;
    profile: Record<string, unknown>;
    last_login_at: string | null;
    online: boolean;
    last_seen_at: string | null;
    created_at: string;
  };
  stats: {
    products: { confirmed: number; pending: number; rejected: number; deleted: number };
    buy_requests: number;
    charges: { pending: number; approved: number; rejected: number };
    ladder_orders: number;
  };
  products: Array<{
    id: number;
    productName: string;
    status: string;
    stock: number;
    minSaleAmount: number;
    minSalePrice: number;
    unit: string;
    viewCount: number;
    isLadder: boolean;
    updatedAt: string;
  }>;
  transactions: AdminWalletTx[];
  verification: {
    orderId?: string | null;
    status: string;
    /** personal | legal */
    accountType?: string;
    submittedAt?: string;
    reviewedAt?: string | null;
    rejectionReason?: string | null;
    docs: Partial<
      Record<
        'nationalCardFront' | 'nationalCardBack' | 'selfieWithCard' | 'registrationNotice',
        AdminVerificationDoc | null
      >
    >;
  };
}

/** لیست کاربران — جستجو/فیلتر/صفحه‌بندی */
export async function fetchAdminUsers(filters: AdminUserListFilters = {}): Promise<AdminUserList> {
  return adminFetch<AdminUserList>('/admin/users/getUserList', filters as unknown as Record<string, unknown>);
}

/** جزئیات کامل کاربر */
export async function fetchAdminUserDetail(id: string): Promise<AdminUserDetail> {
  return adminFetch<AdminUserDetail>('/admin/users/getUserDetail', { id });
}

/** فعال/غیرفعال — غیرفعال: ورود مسدود + نشست‌ها باطل + محتوا پنهان */
export async function setAdminUserActive(id: string, active: boolean): Promise<{ id: string; is_active: boolean }> {
  return adminFetch('/admin/users/setUserActive', { id, active });
}

/** نقش خریدار/فروشنده */
export async function setAdminUserRoles(id: string, input: { isBuyer?: boolean; isSeller?: boolean }): Promise<{ id: string; is_buyer: boolean; is_seller: boolean }> {
  return adminFetch('/admin/users/setUserRoles', { id, ...input });
}

/** شارژ/کسر دستی کیف پول با دلیل */
export async function creditAdminUserWallet(id: string, amount: number, reason: string): Promise<{ id: string; balance: number }> {
  return adminFetch('/admin/users/creditWallet', { id, amount, reason });
}

/** بازبینی مدارک احراز — تأیید/رد با دلیل */
export async function reviewAdminVerification(orderId: string, approve: boolean, rejectionReason?: string): Promise<{ id: string; status: string }> {
  return adminFetch('/admin/users/reviewVerification', {
    orderId,
    approve,
    ...(approve ? {} : { rejectionReason }),
  });
}

// ─── پیام مستقیم ادمین → کاربر («پشتیبانی آیمچ») ───────────────────────────

/** ردیف تاریخچه پیام‌های پشتیبانی یک کاربر — snake_case عین بک‌اند */
export interface AdminDirectMessageRow {
  id: string;
  user_id: string;
  admin_username: string;
  text: string;
  read_at: string | null;
  created_at: string;
}

export interface AdminUserMessagesList {
  total: number;
  unread: number;
  page: number;
  perPage: number;
  pageCount: number;
  items: AdminDirectMessageRow[];
}

/** مخاطب ارسال انبوه — همان فیلترهای لیست کاربران */
export type AdminBroadcastAudience = 'all' | 'active' | 'sellers' | 'buyers' | 'verified';

/** ارسال پیام به یک کاربر (ردیف لیست / صفحه جزئیات) */
export async function adminSendUserMessage(userId: string, text: string): Promise<{ sent: number }> {
  return adminFetch('/admin/messages/sendToUser', { userId, text });
}

/** ارسال پیام به چند کاربر انتخابی (چک‌باکس‌های لیست) */
export async function adminSendUsersMessage(userIds: string[], text: string): Promise<{ sent: number; skipped: number }> {
  return adminFetch('/admin/messages/sendToUsers', { userIds, text });
}

/** ارسال پیام به همه کاربران — با مخاطب اختیاری */
export async function adminSendAllUsersMessage(
  text: string,
  audience: AdminBroadcastAudience = 'all',
): Promise<{ sent: number; audience: string }> {
  return adminFetch('/admin/messages/sendToAll', { text, audience });
}

/** تاریخچه پیام‌های پشتیبانی یک کاربر — تب «پیام‌ها» صفحه جزئیات */
export async function fetchAdminUserMessages(id: string, page = 1, perPage = 20): Promise<AdminUserMessagesList> {
  return adminFetch('/admin/messages/getUserMessages', { userId: id, page, perPage });
}

// ─── پیام به کاربران (خواستهٔ مالک ۸-۱۱ دور ۲۴) ─────────────────────────────

/** گیرندهٔ یک دستهٔ ارسال — کارت کاربر بک‌اند */
export interface AdminSendRecipient {
  id: string;
  firstName: string;
  lastName: string;
  userName: string;
  phone: string;
  displayName: string;
  isActive: boolean;
  isVerified: boolean;
}

/** دستهٔ ارسال در «آخرین ارسال‌ها» — عین AdminSendBatch بک‌اند */
export interface AdminSendBatch {
  batchId: string;
  text: string;
  adminUsername: string;
  at: string;
  total: number;
  read: number;
  /** حداکثر ۶ گیرندهٔ اول — بقیه با «+N دیگر» */
  recipients: AdminSendRecipient[];
}

/** آخرین دسته‌های ارسال «پیام به کاربران» — جدیدترین اول */
export async function fetchAdminRecentSends(): Promise<{ items: AdminSendBatch[] }> {
  return adminFetch('/admin/messages/getRecentSends', {});
}

// ─── فاز A4 — مدیریت آگهی‌ها و درخواست‌های خرید ───────────────────────────────

/** وضعیت آگهی/درخواست — تب‌های ادمین (عین پنل کاربر) */
export type AdminItemStatus = 'pending' | 'confirmed' | 'rejected' | 'deleted';

/** ردیف جدول آگهی‌ها (ادمین) — عین AdminProductRow بک‌اند */
export interface AdminProductRow {
  id: number;
  product_name: string;
  status: AdminItemStatus;
  category_name: string;
  sub_category_name: string;
  province_name: string;
  city_name: string;
  seller: { id: string; user_name: string; full_name?: string; phone: string; is_verified: boolean };
  stock: number;
  min_sale_amount: number;
  min_sale_price: number;
  unit: string;
  is_ladder: boolean;
  ladder_expires_at: string | null;
  view_count: number;
  photo: string | null;
  rejection_reasons: string[];
  created_at: string;
  updated_at: string;
}

export interface AdminProductList {
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  counts: Record<'pending' | 'confirmed' | 'rejected' | 'deleted' | 'all', number>;
  items: AdminProductRow[];
}

export interface AdminProductListFilters {
  search?: string;
  status?: AdminItemStatus;
  categoryId?: number;
  provinceId?: number;
  cityId?: number;
  sellerId?: string;
  ladder?: boolean;
  page?: number;
  perPage?: number;
}

/** سفارش نردبان در جزئیات آگهی — فقط خواندنی */
export interface AdminLadderOrder {
  id: string;
  amount: number;
  starts_at: string;
  expires_at: string;
  created_at: string;
  by_admin_gift: boolean;
}

/** فروشنده در جزئیات آگهی — کامل‌تر از ردیف لیست */
export interface AdminProductSellerDetail {
  id: string;
  user_name: string;
  phone: string;
  is_verified: boolean;
  first_name: string;
  last_name: string;
  is_active: boolean;
  wallet_balance: number;
}

export interface AdminProductDetail extends Omit<AdminProductRow, 'seller'> {
  description: string;
  features: Array<{ key: string; value: string }>;
  photos: string[];
  seller: AdminProductSellerDetail | null;
  ladder_orders: AdminLadderOrder[];
  /** تاریخچهٔ تغییرات قیمت/موجودی/حداقل سفارش (خواسته مالک ۳-۱۱) — رجوع در اختلاف‌ها */
  edit_history: AdminProductEditHistory[];
}

/** یک رخداد تاریخچهٔ آگهی — create | edit | delete با اسنپ‌شات قبل/بعد */
export interface AdminProductEditHistory {
  id: string;
  action: 'create' | 'edit' | 'delete' | string;
  before: { productName?: string; stock?: number; minSaleAmount?: number; minSalePrice?: number } | null;
  after: { productName?: string; stock?: number; minSaleAmount?: number; minSalePrice?: number } | null;
  created_at: string;
}

/** لیست آگهی‌ها — جستجو/فیلتر/صفحه‌بندی + شمارنده تب‌ها */
export async function fetchAdminProducts(filters: AdminProductListFilters = {}): Promise<AdminProductList> {
  return adminFetch<AdminProductList>('/admin/products/getProductList', filters as unknown as Record<string, unknown>);
}

/** جزئیات کامل آگهی — گالری + فروشنده + سفارش‌های نردبان (فقط خواندنی) */
export async function fetchAdminProductDetail(id: number): Promise<AdminProductDetail> {
  return adminFetch<AdminProductDetail>('/admin/products/getProductDetail', { id });
}

/** بازبینی آگهی در انتظار — تأیید یا رد با دلایل (عین جعبه پاسکال) */
export async function reviewAdminProduct(id: number, approve: boolean, rejectionReasons?: string[]): Promise<{ id: number; status: string }> {
  return adminFetch('/admin/products/reviewProduct', {
    id,
    approve,
    ...(approve ? {} : { rejectionReasons }),
  });
}

/** تغییر مستقیم وضعیت — تأیید/رد/حذف نرم (حذف فایل‌ها را هم پاک می‌کند) */
export async function setAdminProductStatus(id: number, status: AdminItemStatus, rejectionReasons?: string[]): Promise<{ id: number; status: string; files_removed: number }> {
  return adminFetch('/admin/products/setProductStatus', {
    id,
    status,
    ...(status === 'rejected' ? { rejectionReasons } : {}),
  });
}

/** حذف نرم آگهی + پاک‌سازی فایل‌های گالری */
export async function deleteAdminProduct(id: number): Promise<{ id: number; status: string; files_removed: number }> {
  return adminFetch('/admin/products/deleteProduct', { id });
}

/** نردبان روشن (هدیه ۳۰ روزه با سفارش مبلغ صفر) / خاموش (برچیدن) */
export async function setAdminLadder(id: number, active: boolean): Promise<{ id: number; is_ladder: boolean; ladder_expires_at: string | null }> {
  return adminFetch('/admin/products/setLadder', { id, active });
}

/** ردیف جدول درخواست‌های خرید (ادمین) — عین AdminBuyRequestRow بک‌اند */
export interface AdminBuyRequestRow {
  id: number;
  name: string;
  description: string | null;
  status: AdminItemStatus;
  category_name: string;
  province_name: string | null;
  city_name: string | null;
  buyer: { id: string; user_name: string; full_name?: string; phone: string; is_verified: boolean };
  requirement_amount: number;
  unit: string;
  goal: string;
  has_history: boolean;
  created_at: string;
  updated_at: string;
}

export interface AdminBuyRequestList {
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  counts: Record<'pending' | 'confirmed' | 'rejected' | 'deleted' | 'all', number>;
  items: AdminBuyRequestRow[];
}

export interface AdminBuyRequestListFilters {
  search?: string;
  status?: AdminItemStatus;
  categoryId?: number;
  provinceId?: number;
  userId?: string;
  page?: number;
  perPage?: number;
}

/** لیست درخواست‌های خرید — جستجو/فیلتر + شمارنده تب‌ها */
export async function fetchAdminBuyRequests(filters: AdminBuyRequestListFilters = {}): Promise<AdminBuyRequestList> {
  return adminFetch<AdminBuyRequestList>('/admin/buy-requests/getBuyRequestList', filters as unknown as Record<string, unknown>);
}

/** بازبینی درخواست در انتظار — تأیید یا رد با دلیل */
export async function reviewAdminBuyRequest(id: number, approve: boolean, rejectionReason?: string): Promise<{ id: number; status: string }> {
  return adminFetch('/admin/buy-requests/reviewBuyRequest', {
    id,
    approve,
    ...(approve ? {} : { rejectionReason }),
  });
}

/** حذف نرم درخواست خرید */
export async function deleteAdminBuyRequest(id: number): Promise<{ id: number; status: string }> {
  return adminFetch('/admin/buy-requests/deleteBuyRequest', { id });
}

// ─── دفتر خرید (درخواست‌های خرید دوره‌ای) — admin/buyer-book ────────────────

/** ردیف کالای دفتر خرید — join‌شده با خریدار و مسیر دسته */
export interface AdminBookRow {
  id: string;
  user: { id: string; userName: string; firstName: string; lastName: string; phone: string };
  category: { id: number; name: string; rootName: string; parentName: string };
  minAmount: number;
  period: string; // daily | weekly | monthly | yearly | occasional
  unit: string;
  /** «نوع کالا» اختیاری — «سیب از نوع قرمز» (خواستهٔ مالک ۹-۱۱) */
  productType: string | null;
  status: AdminItemStatus;
  rejectionReasons: string[];
  createdAt: string;
}

export interface AdminBookList {
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  counts: Record<'pending' | 'confirmed' | 'rejected' | 'all', number>;
  items: AdminBookRow[];
}

export interface AdminBookListFilters {
  search?: string;
  status?: AdminItemStatus;
  page?: number;
  perPage?: number;
}

/** لیست کالاهای دفتر خرید خریداران — جستجو/فیلتر وضعیت + شمارنده تب‌ها */
export async function fetchAdminBuyerBook(filters: AdminBookListFilters = {}): Promise<AdminBookList> {
  return adminFetch<AdminBookList>('/admin/buyer-book/getList', filters as unknown as Record<string, unknown>);
}

/** بازبینی کالای دفتر خرید — تأیید یا رد با دلیل */
export async function reviewAdminBookItem(id: string, approve: boolean, rejectionReason?: string): Promise<{ id: string; status: string }> {
  return adminFetch('/admin/buyer-book/review', {
    id,
    approve,
    ...(approve ? {} : { rejectionReason }),
  });
}

/** حذف کالای دفتر خرید */
export async function deleteAdminBookItem(id: string): Promise<{ id: string }> {
  return adminFetch('/admin/buyer-book/delete', { id });
}

// ─── فاز A5 — داشبورد عملیاتی، لاگ، ادمین‌ها، شارژها ─────────────────────────

/** نقطه روند ۳۰ روزه — هر روز یک نقطه */
export interface AdminTrendPoint {
  date: string; // YYYY-MM-DD (UTC)
  registrations: number;
  products: number;
  buyRequests: number;
  ladderRevenue: number;
  chargeRevenue: number;
}

export interface AdminRecentAction {
  id: string;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  message?: string | null;
  createdAt: string;
  admin: { id: string; name: string; username: string; role: string };
}

export interface AdminRecentUser {
  id: string;
  phone: string;
  userName: string;
  firstName: string;
  lastName: string;
  isSeller: boolean;
  createdAt: string;
}

/** آمار داشبورد عملیاتی (A5) — کلیدهای A1 حفظ شده‌اند */
export interface AdminStatsV2 extends AdminStats {
  queues: {
    pendingProducts: number;
    pendingBuyRequests: number;
    pendingVerifications: number;
    pendingCharges: number;
    /** فیش‌های خرید بسته در صف بررسی — نشان قرمز سایدبار + بنر هدایت شارژها */
    pendingPackages: number;
    ladderOrders: number;
  };
  revenue: {
    ladderTotal: number;
    chargeTotal: number;
    last30Days: { ladder: number; charge: number };
  };
  trends: AdminTrendPoint[];
  /** چت‌ها (A6) — سنجه‌های روزانه ادمین */
  chats?: {
    threads: number;
    withUnread: number;
    awaitingSellerReply: number;
    messagesTotal: number;
    messagesToday: number;
  };
  /** تماس‌ها (A6) — سنجه‌های روزانه ادمین */
  calls?: {
    total: number;
    today: number;
    last7Days: number;
  };
  /** پشتیبانی — صف انتظار داشبورد (گفتگوهای نیازمند پاسخ) */
  support?: {
    threads: number;
    unreadMessages: number;
    awaitingReply: number;
    messagesTotal: number;
    messagesToday: number;
  };
}

/** getRecentActivity — فید زنده داشبورد */
export async function fetchAdminRecentActivity(): Promise<{ recentActions: AdminRecentAction[]; recentUsers: AdminRecentUser[] }> {
  return adminFetch('/admin/dashboard/getRecentActivity', {});
}

/** آمار داشبورد عملیاتی (روند + درآمد + صف‌ها) */
export async function fetchAdminStatsV2(): Promise<AdminStatsV2> {
  return adminFetch<AdminStatsV2>('/admin/dashboard/getStats', {});
}

/** صف‌های در انتظار — سبک؛ برای نشان‌های قرمز سایدبار پنل ادمین */
export interface AdminQueues {
  pendingProducts: number;
  pendingBuyRequests: number;
  pendingVerifications: number;
  pendingCharges: number;
  /** فیش‌های خرید بسته — صفحهٔ «بسته‌ها و کمپین‌ها» */
  pendingPackages: number;
  /** نظرات در انتظار تحقیق و تأیید (قانون انتشار مالک ۲-۱۱) */
  pendingReviews: number;
  /** پیام‌های پشتیبانی خوانده‌نشده — بج منوی «تیکت کاربران» */
  unreadSupportMessages: number;
}

export async function fetchAdminQueues(): Promise<AdminQueues> {
  return adminFetch<AdminQueues>('/admin/dashboard/getQueues', {});
}

// ─── لاگ عملیات ادمین ────────────────────────────────────────────────────────

export interface AdminActionRow {
  id: string;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  payload?: Record<string, unknown> | null;
  message?: string | null;
  createdAt: string;
  admin: { id: string; username: string; name: string; role: string };
}

export interface AdminActionList {
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  items: AdminActionRow[];
}

export interface AdminActionFilters {
  adminId?: string;
  action?: string;
  targetType?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  perPage?: number;
}

/** لاگ عملیات ادمین‌ها — فیلتر ادمین/مسیر/نوع هدف/تاریخ */
export async function fetchAdminActions(filters: AdminActionFilters = {}): Promise<AdminActionList> {
  return adminFetch<AdminActionList>('/admin/actions/getAdminActions', filters as unknown as Record<string, unknown>);
}

// ─── مدیریت ادمین‌ها (SUPER_ADMIN) ───────────────────────────────────────────

export interface AdminRow {
  id: string;
  username: string;
  name: string;
  role: string; // SUPER_ADMIN | ADMIN
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  actionCount: number;
}

export interface AdminList {
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  items: AdminRow[];
}

export async function fetchAdminAdmins(page = 1, perPage = 20): Promise<AdminList> {
  return adminFetch<AdminList>('/admin/admins/getAdminList', { page, perPage });
}

export async function createAdminAdmin(input: {
  username: string;
  name: string;
  role: 'ADMIN' | 'SUPER_ADMIN';
  password: string;
}): Promise<AdminRow> {
  return adminFetch('/admin/admins/createAdmin', input);
}

export async function setAdminAdminActive(adminId: string, active: boolean): Promise<AdminRow> {
  return adminFetch('/admin/admins/setAdminActive', { adminId, active });
}

export async function resetAdminAdminPassword(adminId: string, newPassword: string): Promise<{ id: string; username: string }> {
  return adminFetch('/admin/admins/resetAdminPassword', { adminId, newPassword });
}

// ─── صف شارژهای کارت‌به‌کارت (A5) ────────────────────────────────────────────

export interface AdminChargeOrderRow {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  packageKey: string;
  amount: number;
  bonusPercent: number;
  charge: number;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
  user: {
    id: string;
    phone: string;
    user_name: string;
    first_name: string;
    last_name: string;
    wallet_balance: number;
  };
  receipt: { id: string; url: string; thumbUrl?: string } | null;
}

export interface AdminChargeOrderList {
  total: number;
  page: number;
  perPage: number;
  items: AdminChargeOrderRow[];
}

export async function fetchAdminChargeOrders(status?: 'pending' | 'approved' | 'rejected', page = 1, perPage = 20): Promise<AdminChargeOrderList> {
  return adminFetch<AdminChargeOrderList>('/admin/wallet/getChargeOrders', { ...(status ? { status } : {}), page, perPage });
}

export async function reviewAdminChargeOrder(orderId: string, approve: boolean, rejectionReason?: string): Promise<{ id: string; status: string; charged?: number }> {
  return adminFetch('/admin/wallet/reviewChargeOrder', {
    orderId,
    approve,
    ...(approve ? {} : { rejectionReason }),
  });
}

// ─── صف سفارش‌های بسته اشتراک ────────────────────────────────────────────────

export interface AdminPackageOrderRow {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  planKey: string;
  months: number;
  amount: number;
  /** قیمت پایه قبل از تخفیف (snapshot — خواسته مالک ۳۱-۱۰) */
  baseAmount?: number;
  /** درصد تخفیف کمپین لحظه خرید */
  discountPercent?: number;
  /** عنوان کمپین لحظه خرید */
  campaignTitle?: string | null;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  user: {
    id: string;
    phone: string;
    user_name: string;
    first_name: string;
    last_name: string;
  };
  receipt: { id: string; url: string; thumbUrl?: string } | null;
}

export interface AdminPackageOrderList {
  total: number;
  page: number;
  perPage: number;
  items: AdminPackageOrderRow[];
}

export async function fetchAdminPackageOrders(status?: 'pending' | 'approved' | 'rejected', page = 1, perPage = 20): Promise<AdminPackageOrderList> {
  return adminFetch<AdminPackageOrderList>('/admin/packages/getPackageOrders', { ...(status ? { status } : {}), page, perPage });
}

export async function reviewAdminPackageOrder(orderId: string, approve: boolean, rejectionReason?: string): Promise<{ id: string; status: string; expiresAt?: string }> {
  return adminFetch('/admin/packages/reviewPackageOrder', {
    orderId,
    approve,
    ...(approve ? {} : { rejectionReason }),
  });
}

// ─── مدیریت بسته‌ها و کمپین‌ها (خواسته مالک ۳۱-۱۰) ──────────────────────────

/** بستهٔ اشتراک (۲۸-۱۲) — ساختار از کدِ بک‌اند؛ ادمین فقط اعداد را ویرایش می‌کند */
export interface AdminPlanRow {
  key: string;
  title: string;
  months: number;
  pakageType: number;
  bestSeller: boolean;
  /** ردیف‌های کارت قیمت — فقط خواندنی (از کد) */
  features: string[];
  /** اعدادِ قابل ویرایش */
  amount: number;
  ladderQuota: number;
  dailyContactLimit: number;
  /** آمار جذب */
  soldCount: number;
  orderCount: number;
  updatedAt: string;
}

/** ورودی ویرایش اعداد یک بسته — چیزی جز این سه عدد تغییر نمی‌کند */
export interface AdminPlanNumbersInput {
  key: string;
  amount: number;
  /** سهمیهٔ نردبان رایگان در هر ماه اشتراک (آگهی/ماه) */
  ladderQuota: number;
  /** سقف روزانهٔ آشکارسازی شمارهٔ کاربران متمایز */
  dailyContactLimit: number;
}

/** کمپین فروش — زمانی/تعدادی (خواسته مالک ۳۱-۱۰) */
export interface AdminCampaignTierReport {
  from: number;
  to: number | null;
  percent: number;
  boughtInTier: number;
  /** جاهای باقی‌مانده همین پله — null = بی‌پایان (تا پایان کمپین) */
  spotsLeft: number | null;
}

export interface AdminCampaignRow {
  id: string;
  title: string;
  description: string | null;
  type: 'time' | 'quantity' | 'new_user';
  discountPercent: number;
  manualDiscountPercent: number | null;
  /** درصد عمومی پس از اتمام پله‌های محدود — تا پایان کمپین */
  finalPercent: number | null;
  /** شمار دستی/نمایشی خریداران — مؤثر = max(واقعی، دستی) */
  manualPurchaseCount: number | null;
  /** نوع کاربران جدید — طول پنجرهٔ ساعتی پس از ثبت‌نام (خواسته مالک ۹-۱۱).
   *  این نوع به‌جای تاریخ شروع/پایان فقط همین یک فیلد ساعت می‌گیرد. */
  newUserHours: number | null;
  /** نوع کاربران جدید — سقف خرید بسته با تخفیف برای هر کاربر */
  newUserMaxPurchases: number | null;
  startsAt: string;
  endsAt: string | null;
  isActive: boolean;
  expired: boolean;
  running: boolean;
  /** درصد جاری مؤثر (روی صفحه بسته‌ها همین اعمال می‌شود) */
  currentPercent: number;
  /** شمار واقعی خریدهای ثبت‌شده */
  purchaseCount: number;
  /** شمار مؤثر = بیشینهٔ واقعی/دستی — عدد نمایشی صفحه بسته‌ها */
  effectiveCount: number;
  /** گزارش پله جاری — عین چیزی که کاربر می‌بیند */
  currentTier: AdminCampaignTierReport | null;
  tiers: Array<{ from: number; to: number | null; percent: number }>;
  createdAt: string;
}

export interface AdminCampaignInput {
  id?: string;
  title: string;
  description?: string;
  type: 'time' | 'quantity' | 'new_user';
  discountPercent: number;
  manualDiscountPercent?: number | null;
  /** درصد عمومی پس از اتمام پله‌های محدود — تا پایان کمپین */
  finalPercent?: number | null;
  /** شمار دستی/نمایشی خریداران */
  manualPurchaseCount?: number | null;
  /** نوع کاربران جدید — پنجرهٔ ساعتی پس از ثبت‌نام و سقف خرید (خواسته مالک ۹-۱۱).
   *  تاریخ شروع/پایان برای این نوع ارسال نمی‌شود (سرور نادیده می‌گیرد). */
  newUserHours?: number;
  newUserMaxPurchases?: number;
  startsAt?: string;
  endsAt?: string | null;
  isActive: boolean;
  tiers?: Array<{ from: number; to: number | null; percent: number }>;
}

/** بسته‌های ثابت + اعداد زنده و آمار جذب — ساخت/حذف وجود ندارد (۲۸-۱۲) */
export async function fetchAdminPlans(): Promise<{ items: AdminPlanRow[] }> {
  return adminFetch('/admin/packages/getPlans', {});
}

/** ویرایش فقط اعداد یک بسته — قیمت پایه، سهمیهٔ نردبان، سقف روزانهٔ خریداران */
export async function updateAdminPlanNumbers(
  input: AdminPlanNumbersInput,
): Promise<{ id: string; key: string; amount: number; ladderQuota: number; dailyContactLimit: number }> {
  return adminFetch('/admin/packages/updatePlanNumbers', input as unknown as Record<string, unknown>);
}

/** لیست کمپین‌ها + وضعیت جاری + شمار خرید */
export async function fetchAdminCampaigns(): Promise<{ items: AdminCampaignRow[] }> {
  return adminFetch('/admin/packages/getCampaigns', {});
}

/** ساخت/ویرایش کمپین (id خالی = ساخت) */
export async function upsertAdminCampaign(input: AdminCampaignInput): Promise<{ id: string; created: boolean }> {
  return adminFetch('/admin/packages/upsertCampaign', input as unknown as Record<string, unknown>);
}

/** حذف کمپین */
export async function deleteAdminCampaign(id: string): Promise<{ id: string }> {
  return adminFetch('/admin/packages/deleteCampaign', { id });
}

/** تغییر سریع درصد تخفیف جاری کمپین (null = خودکار پله‌ای) */
export async function setAdminCampaignDiscount(id: string, manualDiscountPercent: number | null): Promise<{ id: string; manualDiscountPercent: number | null; currentPercent: number }> {
  return adminFetch('/admin/packages/setCampaignDiscount', { id, manualDiscountPercent });
}

/** تغییر سریع شمار دستی/نمایشی خریداران (null = فقط شمار واقعی) —
 *  خواسته مالک ۳۱-۱۰: «الکی ست کنم چند نفر خریدن تا فوریت بسازم». */
export async function setAdminCampaignPurchaseCount(
  id: string,
  manualPurchaseCount: number | null,
): Promise<{
  id: string;
  manualPurchaseCount: number | null;
  purchaseCount: number;
  effectiveCount: number;
  currentPercent: number;
  currentTier: AdminCampaignTierReport | null;
}> {
  return adminFetch('/admin/packages/setCampaignPurchaseCount', { id, manualPurchaseCount });
}

// ─── صف احراز هویت (A5 — نمای صف) ───────────────────────────────────────────

export interface AdminVerificationOrderRow {
  id: string;
  status: 'pending' | 'approved' | 'rejected';
  /** personal | legal */
  accountType?: string;
  createdAt: string;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  user?: { id: string; phone: string; userName?: string; firstName?: string; lastName?: string };
  docs?: Record<string, { url: string } | undefined>;
}

export async function fetchAdminVerificationOrders(status?: 'pending' | 'approved' | 'rejected', page = 1, perPage = 20): Promise<{ total: number; page: number; items: AdminVerificationOrderRow[] }> {
  return adminFetch('/admin/users/getVerificationOrders', { ...(status ? { status } : {}), page, perPage });
}

// ─── فاز A6 — چت‌های کاربران + گزارش تماس‌ها ─────────────────────────────────

/** طرف مکالمه/تماس (ادمین) — عین UserCard بک‌اند */
export interface AdminUserCard {
  id: string;
  firstName: string;
  lastName: string;
  userName: string;
  phone: string;
  displayName: string;
  isActive: boolean;
  isVerified: boolean;
  lastLoginAt: string | null;
}

/** ردیف مکالمه (ادمین) — عین AdminThreadRow بک‌اند */
export interface AdminChatRow {
  id: string;
  /** آگهی زمینه — null یعنی گفتگوی مستقیم از پروفایل فروشنده */
  product: { id: number; name: string } | null;
  buyer: AdminUserCard;
  seller: AdminUserCard;
  lastMessage: {
    text: string;
    at: string;
    senderId: string;
    senderRole: 'buyer' | 'seller';
    senderName: string;
    readAt: string | null;
  } | null;
  messageCount: number;
  /** پیام‌هایی که گیرنده واقعی هنوز نخوانده — نمایش ادمین، تغییردهنده نیست */
  unreadCount: number;
  /** آخرین پیام از خریدار است و فروشنده هنوز نخوانده — «زنگ بزنید به فروشنده» */
  awaitingSellerReply: boolean;
  lastMessageAt: string | null;
  createdAt: string;
}

export interface AdminChatList {
  total: number;
  page: number;
  perPage: number;
  items: AdminChatRow[];
}

export interface AdminChatListFilters {
  search?: string;
  filter?: 'all' | 'unread' | 'awaiting';
  page?: number;
  perPage?: number;
}

/** پیام یک مکالمه در نمای ادمین — با نقش خریدار/فروشنده */
export interface AdminChatMessage {
  id: string;
  senderId: string;
  senderRole: 'buyer' | 'seller';
  senderName: string;
  text: string;
  readAt: string | null;
  createdAt: string;
}

export interface AdminChatThreadDetail {
  thread: Omit<AdminChatRow, 'lastMessage'> & {
    product: { id: number; name: string; status: string } | null;
  };
  messages: AdminChatMessage[];
}

export interface AdminChatStats {
  threads: number;
  withUnread: number;
  awaitingSellerReply: number;
  messagesTotal: number;
  messagesToday: number;
}

/** لیست مکالمات کاربران — تازه‌ترین بالا + badge خوانده‌نشده */
export async function fetchAdminChats(filters: AdminChatListFilters = {}): Promise<AdminChatList> {
  return adminFetch<AdminChatList>('/admin/chats/getThreadList', filters as unknown as Record<string, unknown>);
}

/** کل پیام‌های یک مکالمه — فقط خواندنی؛ خوانده‌شده علامت نمی‌خورد */
export async function fetchAdminChatMessages(threadId: string): Promise<AdminChatThreadDetail> {
  return adminFetch<AdminChatThreadDetail>('/admin/chats/getThreadMessages', { threadId });
}

/** آمار چت‌ها */
export async function fetchAdminChatStats(): Promise<AdminChatStats> {
  return adminFetch<AdminChatStats>('/admin/chats/getChatStats', {});
}

// ─── تیکت کاربران (پاسخ‌دهی) ────────────────────────────────────────────────

/** ردیف گفتگوی پشتیبانی (ادمین) — عین AdminSupportThreadRow بک‌اند */
export interface AdminSupportThreadRow {
  /** شناسه کاربر — کلید گفتگو (هر کاربر یک گفتگوی پیوسته) */
  userId: string;
  user: AdminUserCard;
  lastMessage: {
    text: string;
    at: string;
    senderRole: 'user' | 'admin';
    adminUsername: string | null;
  } | null;
  messageCount: number;
  /** پیام‌های کاربر که پشتیبان هنوز ندیده — باز کردن گفتگو صفر می‌کند */
  unreadCount: number;
  /** آخرین پیام از کاربر است — گفتگو نیازمند پاسخ پشتیبان */
  awaitingReply: boolean;
  lastMessageAt: string | null;
}

export interface AdminSupportThreadList {
  total: number;
  page: number;
  perPage: number;
  items: AdminSupportThreadRow[];
}

export interface AdminSupportThreadListFilters {
  search?: string;
  filter?: 'all' | 'unread' | 'awaiting';
  page?: number;
  perPage?: number;
}

export interface AdminSupportMessage {
  id: string;
  senderRole: 'user' | 'admin';
  adminUsername: string | null;
  /** متن یا کپشن — با پیوست می‌تواند خالی باشد (خواسته مالک ۸-۱۱) */
  text: string;
  /** نوع پیام — متن | تصویر | ویدئو | فایل */
  kind: 'text' | 'image' | 'video' | 'file';
  /** فایل پیوست — null برای پیام متنی */
  file: { url: string; key: string; name: string; size: number; mime: string } | null;
  readAt: string | null;
  createdAt: string;
}

/** متادیتای فایل آپلودشده — خروجی آپلود ادمین */
export interface AdminSupportFileMeta {
  url: string;
  key: string;
  name: string;
  size: number;
  mime: string;
  kind: 'image' | 'video' | 'file';
}

export interface AdminSupportThreadDetail {
  user: AdminUserCard;
  messages: AdminSupportMessage[];
}

export interface AdminSupportStats {
  /** کاربران دارای گفتگو */
  threads: number;
  /** پیام‌های کاربر که پشتیبان ندیده — بج منو */
  unreadMessages: number;
  /** گفتگوهای نیازمند پاسخ — صف انتظار داشبورد */
  awaitingReply: number;
  messagesTotal: number;
  messagesToday: number;
}

/** لیست گفتگوهای پشتیبانی — تازه‌ترین بالا + بج خوانده‌نشده */
export async function fetchAdminSupportThreads(
  filters: AdminSupportThreadListFilters = {},
): Promise<AdminSupportThreadList> {
  return adminFetch<AdminSupportThreadList>(
    '/admin/support/getThreadList',
    filters as unknown as Record<string, unknown>,
  );
}

/** کل گفتگوی یک کاربر — باز کردن = خواندن پیام‌های کاربر */
export async function fetchAdminSupportMessages(userId: string): Promise<AdminSupportThreadDetail> {
  return adminFetch<AdminSupportThreadDetail>('/admin/support/getThreadMessages', { userId });
}

/** پاسخ پشتیبان به کاربر — متن، یا فایل + کپشن (خواستهٔ مالک ۸-۱۱) */
export async function sendAdminSupportMessage(
  userId: string,
  text: string,
  file?: AdminSupportFileMeta | null,
): Promise<AdminSupportMessage> {
  return adminFetch<AdminSupportMessage>('/admin/support/sendMessage', {
    userId,
    text,
    ...(file
      ? {
          kind: file.kind,
          fileUrl: file.url,
          fileKey: file.key,
          fileName: file.name,
          fileSize: file.size,
          fileMime: file.mime,
        }
      : {}),
  });
}

/** آپلود پیوست پاسخ پشتیبان — تصویر/ویدئو/سند تا ۵MB */
export async function uploadAdminSupportFile(file: File): Promise<AdminSupportFileMeta> {
  const token = getAdminToken();
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${apiBase()}/admin/support/uploadFile`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  const json = (await res.json().catch(() => null)) as
    | { status: true; data: AdminSupportFileMeta; message?: string }
    | { status: false; message: string; code?: string }
    | null;
  if (!json) throw new ApiError('آپلود ناموفق بود.', res.status, 'NETWORK');
  if (json.status === false) {
    if (res.status === 401) clearAdminToken();
    throw new ApiError(json.message, res.status, json.code);
  }
  return json.data;
}

/** آمار پشتیبانی — بج منو + صف انتظار داشبورد */
export async function fetchAdminSupportStats(): Promise<AdminSupportStats> {
  return adminFetch<AdminSupportStats>('/admin/support/getStats', {});
}

// ─── گزارش تماس‌ها ────────────────────────────────────────────────────────────

/** ردیف تماس (ادمین) — عین AdminCallRow بک‌اند */
export interface AdminCallRow {
  id: string;
  caller: AdminUserCard;
  callee: AdminUserCard;
  product: { id: number; name: string } | null;
  source: string;
  createdAt: string;
}

export interface AdminCallStats {
  total: number;
  today: number;
  last7Days: number;
  last30Days: number;
  uniqueCallers: number;
  uniqueCallees: number;
}

export interface AdminCallReport {
  total: number;
  page: number;
  perPage: number;
  items: AdminCallRow[];
  stats: AdminCallStats;
}

export interface AdminCallReportFilters {
  search?: string;
  range?: 'all' | 'today' | 'd7' | 'd30';
  page?: number;
  perPage?: number;
}

/** گزارش تماس‌های کاربران — «کی به کی زنگ زده» + آمار */
export async function fetchAdminCallReport(filters: AdminCallReportFilters = {}): Promise<AdminCallReport> {
  return adminFetch<AdminCallReport>('/admin/calls/getCallReport', filters as unknown as Record<string, unknown>);
}

// ─── بازخوردهای نظرسنجی کاربران (admin/surveys) ────────────────────────────

export interface AdminSurveyRow {
  id: string;
  category: 'bug' | 'critique' | 'improvement' | 'feature';
  body: string;
  isStaff: boolean;
  upvoteCount: number;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    userName: string;
    firstName: string;
    lastName: string;
    phone: string;
    avatarUrl: string | null;
  };
}

export interface AdminSurveyStats {
  total: number;
  byCategory: Array<{ category: string; count: number }>;
  totalUpvotes: number;
  last7Days: number;
}

export interface AdminSurveyList {
  items: AdminSurveyRow[];
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  stats: AdminSurveyStats;
}

export interface AdminSurveyListFilters {
  search?: string;
  category?: string;
  page?: number;
  perPage?: number;
}

/** فهرست بازخوردها/نیازهای کاربران + آمار دسته‌ای و مجموع موافقت‌ها */
export async function fetchAdminSurveyList(filters: AdminSurveyListFilters = {}): Promise<AdminSurveyList> {
  return adminFetch<AdminSurveyList>('/admin/surveys/getSurveyList', filters as unknown as Record<string, unknown>);
}

/** حذف یک بازخورد (توهین‌آمیز/نامعتبر) */
export async function deleteAdminSurveyResponse(id: string): Promise<{ id: string }> {
  return adminFetch<{ id: string }>('/admin/surveys/deleteSurveyResponse', { id });
}

// ─── نظرات فروشندگان (admin/reviews) ────────────────────────────────────────

export type AdminReviewStatus = 'pending' | 'approved' | 'rejected';

export interface AdminReviewRow {
  id: string;
  rating: number;
  text: string;
  /** قانون انتشار (مالک ۲-۱۱): نظر فقط با تأیید ادمین عمومی می‌شود */
  status: AdminReviewStatus;
  createdAt: string;
  updatedAt: string;
  author: { userName: string; firstName: string; lastName: string; avatarUrl: string | null };
  seller: { userName: string; firstName: string; lastName: string; avatarUrl: string | null };
}

export interface AdminReviewList {
  items: AdminReviewRow[];
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  stats: {
    total: number;
    /** صف کاری ادمین — نظرات در انتظار تحقیق و تأیید */
    pending: number;
    avg: number;
    distribution: Array<{ rating: number; count: number }>;
    last7Days: number;
  };
}

export interface AdminReviewListFilters {
  search?: string;
  rating?: number;
  status?: AdminReviewStatus;
  page?: number;
  perPage?: number;
}

/** فهرست نظرات فروشندگان + آمار امتیاز (فیلتر وضعیت انتشار) */
export async function fetchAdminReviewList(filters: AdminReviewListFilters = {}): Promise<AdminReviewList> {
  return adminFetch<AdminReviewList>('/admin/reviews/getReviewList', filters as unknown as Record<string, unknown>);
}

/** تأیید (approved) یا رد (rejected) نظر — تأیید، تنها راه عمومی شدن است */
export async function setAdminReviewStatus(id: string, status: AdminReviewStatus): Promise<{ id: string; status: AdminReviewStatus }> {
  return adminFetch<{ id: string; status: AdminReviewStatus }>('/admin/reviews/setReviewStatus', { id, status });
}

/** حذف یک نظر (کش پروفایل فروشنده همان لحظه می‌شکند) */
export async function deleteAdminReview(id: string): Promise<{ id: string }> {
  return adminFetch<{ id: string }>('/admin/reviews/deleteReview', { id });
}

// ─── فعالیت کاربران (خواسته مالک ۳۰-۱۰) ─────────────────────────────────────

export type AdminActivityType = 'search' | 'category_view' | 'page_view';

/** یک رویداد فعالیت — عین DTO بک‌اند */
export interface AdminActivityItem {
  id: string;
  type: AdminActivityType;
  q: string | null;
  categoryId: number | null;
  categoryName: string | null;
  path: string | null;
  isGuest: boolean;
  sessionId: string | null;
  user: { id: string; firstName: string; lastName: string; userName: string; phone: string } | null;
  createdAt: string;
}

export interface AdminActivityList {
  items: AdminActivityItem[];
  total: number;
  page: number;
  pageCount: number;
}

export interface AdminActivityStats {
  total: number;
  today: number;
  uniqueToday: number;
  types: { search: number; category_view: number; page_view: number };
  topSearches: Array<{ q: string; count: number }>;
  topCategories: Array<{ categoryName: string; count: number }>;
  topPages: Array<{ path: string; count: number }>;
}

export interface AdminActivityFilters {
  type?: AdminActivityType;
  q?: string;
  userId?: string;
  page?: number;
  perPage?: number;
}

/** فهرست فعالیت‌ها با فیلتر نوع/متن + صفحه‌بندی */
export async function fetchAdminActivities(filters: AdminActivityFilters = {}): Promise<AdminActivityList> {
  return adminFetch<AdminActivityList>('/admin/activities/list', filters as unknown as Record<string, unknown>);
}

/** آمار فعالیت‌ها — شمارنده‌ها + پربازدیدها */
export async function fetchAdminActivityStats(): Promise<AdminActivityStats> {
  return adminFetch<AdminActivityStats>('/admin/activities/stats', {});
}

// ─── تنظیمات کیف شارژ و مصرف شارژ (پویا — ۳۱-۱۰) ──────────────────────────

import type { BillingConfig } from '@/lib/types';

/** پیکربندی صورتحساب — برای فرم ادمین (با حداقل محاسبه‌شده شارژ دلخواه) */
export async function fetchAdminBilling(): Promise<BillingConfig> {
  return adminFetch<BillingConfig>('/admin/settings/getBilling', {});
}

/** ذخیره پیکربندی — نرمال‌سازی سمت سرور؛ لاگ عملیات خودکار ثبت می‌شود */
export async function updateAdminBilling(billing: BillingConfig): Promise<BillingConfig> {
  return adminFetch<BillingConfig>('/admin/settings/updateBilling', { billing });
}

// ─── ثبت‌نام سرویس‌های تخصصی (admin/service-signups — ۱۷-۱۱) ────────────────

export interface AdminServiceSignupRow {
  id: string;
  /** maidan-yar | factory-buy | pakhshyar | hamkharid */
  serviceId: string;
  /** نقش ثبت‌نام: خریدار | فروشنده | هر دو */
  role: 'buyer' | 'seller' | 'both';
  guild: string;
  businessName: string;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    userName: string;
    firstName: string;
    lastName: string;
    phone: string;
    avatarUrl: string | null;
    /** آیدی سفارشی کاتالوگ — null = پیش‌فرض (userName)؛ لینک: /c/{catalogId ?? userName} */
    catalogId: string | null;
  };
}

export interface AdminServiceSignupList {
  items: AdminServiceSignupRow[];
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  stats: {
    total: number;
    byService: Array<{ serviceId: string; count: number }>;
    /** به تفکیک نقش — خریداران = buyer + both، فروشندگان = seller + both */
    byRole: { buyer: number; seller: number; both: number };
    last7Days: number;
  };
}

export interface AdminServiceSignupFilters {
  search?: string;
  serviceId?: string;
  page?: number;
  perPage?: number;
}

/** فهرست ثبت‌نام‌کنندگان طرح‌های /services + آمار تفکیکی سرویس/نقش */
export async function fetchAdminServiceSignupList(
  filters: AdminServiceSignupFilters = {},
): Promise<AdminServiceSignupList> {
  return adminFetch<AdminServiceSignupList>(
    '/admin/service-signups/getSignupList',
    filters as unknown as Record<string, unknown>,
  );
}

// ─── گزارش آگهی‌ها — تاکسونومی v2 (گروه‌بندی جدید آیمچ) ───────────────────────

/** گزینهٔ اتریبیوت پایلوت — تطبیق با نام آزاد آگهی در بک‌اند */
export interface AdsReportAttrOption {
  label: string;
  match: string[];
}

export interface AdsReportAttr {
  key: string;
  label: string;
  hint?: string;
  options: AdsReportAttrOption[];
}

/** نود درخت v2 — با شمار آگهی زیر گره */
export interface AdsReportTreeNode {
  key: string;
  name: string;
  icon?: string;
  count: number;
  attrs?: AdsReportAttr[];
  children?: AdsReportTreeNode[];
}

export interface AdsReportTree {
  totalProducts: number;
  mapped: number;
  unmapped: number;
  roots: AdsReportTreeNode[];
}

/** ردیف گزارش — عین AdminProductRow + مسیر v2 + اتریبیوت‌های استخراج‌شده */
export interface AdsReportRow {
  id: number;
  product_name: string;
  status: 'pending' | 'confirmed' | 'rejected' | 'deleted';
  v2_path: string[] | null;
  v2_key: string | null;
  buskol_path: string;
  province_name: string;
  city_name: string;
  seller: {
    id: string;
    user_name: string;
    full_name: string;
    phone: string;
    is_verified: boolean;
  };
  stock: number;
  min_sale_amount: number;
  min_sale_price: number;
  unit: string;
  is_ladder: boolean;
  view_count: number;
  photo: string | null;
  created_at: string;
  updated_at: string;
  resolved_attrs?: Record<string, string>;
}

export interface AdsReportFilters {
  /** 'all' | 'unmapped' | کلید v2 مثل agri.pulses.chickpea */
  nodeKey?: string;
  provinceId?: number;
  cityId?: number;
  status?: 'pending' | 'confirmed' | 'rejected' | 'deleted';
  search?: string;
  attrs?: Record<string, string[]>;
  page?: number;
  perPage?: number;
}

export interface AdsReportList {
  total: number;
  page: number;
  perPage: number;
  pageCount: number;
  counts: Record<string, number>;
  attrs: AdsReportAttr[];
  items: AdsReportRow[];
}

/** درخت ۱۵-ریشه‌ای v2 + شمار آگهی هر گره + پوشش نگاشت */
export async function fetchAdsReportTree(): Promise<AdsReportTree> {
  return adminFetch<AdsReportTree>('/admin/ads-report/getTree', {});
}

/** لیست آگهی‌ها روی دستهٔ جدید — فیلتر گره/شهر/وضعیت/جستجو/اتریبیوت */
export async function fetchAdsReport(filters: AdsReportFilters = {}): Promise<AdsReportList> {
  return adminFetch<AdsReportList>('/admin/ads-report/getReport', {
    ...filters,
    attrs: filters.attrs && Object.keys(filters.attrs).length ? filters.attrs : undefined,
  });
}

// ─── بک‌آپ دیتابیس (تسک ۳۳ — ۲۱-۱۱) ─────────────────────────────────────────

export interface BackupCollectionInfo {
  name: string;
  type: 'collection' | 'view';
  count: number | null;
}

export interface BackupDatabaseInfo {
  name: string;
  dataBytes: number;
  storageBytes: number;
  collections: BackupCollectionInfo[];
}

export interface BackupInfo {
  server: { isVercel: boolean; platform: string; node: string; profile: string };
  source: { url: string; ok: boolean; error: string | null };
  local: { url: string; ok: boolean; error: string | null };
  databases: BackupDatabaseInfo[];
  localDatabases: BackupDatabaseInfo[];
  currentJobId: string | null;
}

export interface BackupCollectionProgress {
  name: string;
  type: 'collection' | 'view';
  status: 'pending' | 'copying' | 'indexes' | 'done' | 'error';
  sourceCount: number;
  copied: number;
  destCount: number | null;
  verified: boolean | null;
  indexesCreated: number;
  error?: string;
}

export interface BackupJob {
  id: string;
  database: string;
  targetDatabase: string;
  status: 'running' | 'done' | 'done_with_errors' | 'error';
  startedAt: string;
  finishedAt: string | null;
  totalCopied: number;
  collections: BackupCollectionProgress[];
  error?: string;
}

/** دیتابیس‌های سرور ابری و لوکال + وضعیت اتصال هر دو */
export function fetchBackupInfo(): Promise<BackupInfo> {
  return adminFetch<BackupInfo>('/admin/backup/getInfo', {});
}

/** شروع انتقال کامل یک دیتابیس ابری به دیتابیس هم‌نام در مونگوی لوکال */
export function startBackupTransfer(database: string): Promise<{ jobId: string }> {
  return adminFetch<{ jobId: string }>('/admin/backup/transfer', { database });
}

/** وضعیت لحظه‌ای جاب انتقال — پیشرفت کالکشن‌به‌کالکشن */
export function fetchBackupJob(jobId: string): Promise<BackupJob> {
  return adminFetch<BackupJob>('/admin/backup/getJob', { jobId });
}

// ─── انتقال تدریجی اطلس → مونگوی پارس‌پک (۱۹-۱۲) ─────────────────────────────

export interface AtlasTransferInfo {
  server: { isVercel: boolean; platform: string; node: string; profile: string; uploadPath: string };
  source: { url: string; ok: boolean; error: string | null; users: number };
  destination: {
    url: string;
    ok: boolean;
    error: string | null;
    database: string;
    transferred: number;
  };
  progress: {
    transferred: number;
    failed: number;
    /** کاربرانی که اسنادشان آمده ولی تصویر ناکام/مرده دارند */
    partialImages: number;
    remaining: number;
    /** (۲۴-۱۲) خودثبت‌نام‌های آیمچ در مبدأ — آخرین کاربرانِ فهرست؛ با جاب‌های بعدی می‌آیند */
    selfRegistered?: number;
    /** (۲۱-۱۲) کل آگهی‌های مقصد — مهم‌ترین عدد گزارش؛ هم‌ارز چیزی که سایت نشان می‌دهد */
    products: number;
    imagesDone: number;
    imagesFailed: number;
    /** تصاویر «مرده» — سرچشمه پس از ۳ تلاش جواب نمی‌دهد؛ آگهی بدون تصویر می‌ماند */
    imagesDead: number;
  };
  /** کاربران شکست‌خوردهٔ اخیر — با start بعدی دوباره تلاش می‌شوند */
  failedList?: { userId: string; userName: string; error: string }[];
  currentJobId: string | null;
  /** (۲۴-۱۲) وضعیت مهاجرت دیمت — شمارش منبع/مقصد */
  daymat?: {
    ok: boolean;
    error?: string | null;
    users: number;
    ads: number;
    migratedUsers: number;
    migratedProducts: number;
  } | null;
}

export interface AtlasTransferJob {
  id: string;
  status: 'running' | 'done' | 'failed' | 'stopped';
  startedAt: string;
  finishedAt?: string | null;
  limit: number;
  offset: number;
  usersDone: number;
  usersFailed: number;
  usersSkipped: number;
  docsCopied: number;
  /** (۲۱-۱۲) آگهی‌های همین جاب — شمارندهٔ زنده */
  productsDone: number;
  imagesDone: number;
  imagesFailed: number;
  imagesSkipped: number;
  /** تصاویر مردهٔ سرچشمه — بعد از ۳ تلاش رها شده‌اند */
  imagesDead: number;
  /** بازتلاش ناقص‌ها — جدا از سهمیهٔ limit */
  retriedUsers: number;
  /** «در انتظار شبکه» — قطعی اینترنت؛ خودکار با وصل شدن ادامه می‌یابد */
  waitingForNet: boolean;
  netWaitSince: string | null;
  error?: string | null;
  log: { t: number; msg: string; level: 'info' | 'warn' | 'success' | 'error' }[];
}

/** وضعیت مبدأ (اطلس) و مقصد (مونگوی پارس‌پک) + پیشرفت کلی انتقال */
export function fetchAtlasTransferInfo(): Promise<AtlasTransferInfo> {
  return adminFetch<AtlasTransferInfo>('/admin/atlas-transfer/getInfo', {});
}

/** شروع/ادامهٔ انتقال per-user — limit کاربر از offset؛ تصاویر با حذف واترمارک باسکول */
export function startAtlasTransfer(input: {
  limit?: number;
  offset?: number;
  images?: boolean;
}): Promise<{ jobId: string }> {
  return adminFetch<{ jobId: string }>('/admin/atlas-transfer/start', input);
}

/** وضعیت لحظه‌ای جاب انتقال — لاگ/شمارنده‌های زنده */
export function fetchAtlasTransferJob(jobId: string): Promise<AtlasTransferJob | null> {
  return adminFetch<AtlasTransferJob | null>('/admin/atlas-transfer/getJob', { jobId });
}

/** توقف جاب — پیشرفت ذخیره؛ ادامه با start بعدی از همان‌جا */
export function stopAtlasTransfer(jobId: string): Promise<{ stopped: boolean; status: string }> {
  return adminFetch<{ stopped: boolean; status: string }>('/admin/atlas-transfer/stop', { jobId });
}

/** توقف موقت جاب — نگه‌داشتن همان جاب در حافظهٔ پروسه */
export function pauseAtlasTransfer(jobId: string): Promise<{ paused: boolean; status: string }> {
  return adminFetch<{ paused: boolean; status: string }>('/admin/atlas-transfer/pause', { jobId });
}

/** ادامهٔ جاب بعد از توقف موقت */
export function resumeAtlasTransfer(jobId: string): Promise<{ resumed: boolean; status: string }> {
  return adminFetch<{ resumed: boolean; status: string }>('/admin/atlas-transfer/resume', { jobId });
}

/** (۲۴-۱۲) مهاجرت دیمت — کاربران و آگهی‌هایشان «بدون تصویر» به مقصد (عکس‌های دیمت مرده‌اند) */
export function startDaymatTransfer(): Promise<{ jobId: string }> {
  return adminFetch<{ jobId: string }>('/admin/atlas-transfer/startDaymat', {});
}

/* (۲۸-۱۲ برندبوک v8) انتخاب رنگ برند از پنل ادمین حذف شد — رنگ برند سایت
 * ثابت «قرمز دیواری» در کد است (src/lib/theme.ts)؛ اندپوینت‌های
 * getBrandTheme/setBrandTheme نیز از بک‌اند حذف شدند. */

// ─── بک‌آپ و همگام‌سازی افزایشی (۲۸-۱۲ عصر — خواستهٔ مالک) ─────────────────────

/** وضعیت دیتابیس/کالکشن‌ها/فایل‌ها + چک‌پوینت — صفحهٔ بک‌آپ */
export interface AdminBackupSyncInfo {
  server: { platform: string; node: string; backupDir: string };
  source: { database: string; ok: boolean; error: string | null; dataBytes: number; objects: number };
  collections: { name: string; type: 'collection' | 'view'; count: number | null; hasUpdatedAt: boolean | null }[];
  files: { count: number; totalBytes: number; error: string | null };
  checkpoint: { at: string; bundleId: string; docs: number } | null;
  runningJobId: string | null;
}

/** پیشرفت ساخت باندل */
export interface AdminBackupPrepareJob {
  id: string;
  status: 'running' | 'done' | 'error';
  phase: 'connecting' | 'scanning' | 'collecting' | 'packaging' | 'done';
  since: string | null;
  snapshotAt: string | null;
  startedAt: string;
  finishedAt: string | null;
  collectionsTotal: number;
  collectionsDone: number;
  currentCollection: string | null;
  docsFound: number;
  bundleId: string | null;
  bundleBytes: number | null;
  error: string | null;
}

/** ردیف باندل آماده */
export interface AdminBackupBundle {
  id: string;
  file: string;
  bytes: number;
  since: string | null;
  snapshotAt: string;
  docs: number;
  createdAt: string;
}

export function fetchAdminBackupInfo(): Promise<AdminBackupSyncInfo> {
  return adminFetch<AdminBackupSyncInfo>('/admin/backup/getSyncInfo', {});
}

/** ساخت باندل افزایشی — since=null یعنی کامل (بار اول) */
export function prepareAdminBackup(since: string | null): Promise<{ jobId: string }> {
  return adminFetch<{ jobId: string }>('/admin/backup/prepare', { since });
}

export function fetchAdminBackupJob(jobId: string): Promise<AdminBackupPrepareJob> {
  return adminFetch<AdminBackupPrepareJob>('/admin/backup/getPrepareJob', { jobId });
}

export function fetchAdminBackupBundles(): Promise<{ items: AdminBackupBundle[] }> {
  return adminFetch<{ items: AdminBackupBundle[] }>('/admin/backup/listBundles', {});
}

export function fetchAdminBackupToken(): Promise<{ token: string | null; createdAt: string | null }> {
  return adminFetch<{ token: string | null; createdAt: string | null }>('/admin/backup/getToken', {});
}

export function rotateAdminBackupToken(): Promise<{ token: string; createdAt: string }> {
  return adminFetch<{ token: string; createdAt: string }>('/admin/backup/rotateToken', {});
}

/** دانلود باندل — پاسخ باینری؛ blob می‌سازد و همان‌جا لینک دانلود می‌زند */
export async function downloadAdminBackupBundle(id: string, fileName: string): Promise<void> {
  const token = getAdminToken();
  const res = await fetch(`${apiBase()}/admin/backup/downloadBundle`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ id }),
    cache: 'no-store',
  });
  if (!res.ok) {
    const j = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(j?.message || 'دانلود باندل ناموفق بود.', res.status, 'BACKUP_DOWNLOAD');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

// ─── ری‌استور لوکال (۲۹-۱۲) — صفحهٔ /admin/backup-restore ─────────────────────
// بک‌آپ از پنل سایت، ری‌استور روی «سیستم لوکال» با دکمه. توکن بک‌آپ (از پنل
// سایت ← بک‌آپ و همگام‌سازی) جدا از لاگین ادمین در همین مرورگر نگه داشته
// می‌شود؛ اگر نشست ادمین لوکال باز باشد JWT خودش کافی است.

const BACKUP_TOKEN_KEY = 'imch:backup-token';

export function getLocalBackupToken(): string | null {
  if (isServer()) return null;
  try {
    return localStorage.getItem(BACKUP_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setLocalBackupToken(token: string): void {
  if (isServer()) return;
  try {
    localStorage.setItem(BACKUP_TOKEN_KEY, token);
  } catch {
    /* noop */
  }
}

export function clearLocalBackupToken(): void {
  if (isServer()) return;
  try {
    localStorage.removeItem(BACKUP_TOKEN_KEY);
  } catch {
    /* noop */
  }
}

export interface AdminRestoreStatus {
  enabled: boolean;
  message: string | null;
  api: { url: string | null; tokenConfigured: boolean };
}

export interface AdminRestoreBundleSummary {
  since: string | null;
  snapshotAt: string;
  full: boolean;
  collections: number;
  docs: number;
}

export interface AdminRestoreInfo extends AdminRestoreStatus {
  local: {
    database: string;
    ok: boolean;
    error: string | null;
    objects: number;
    dataBytes: number;
    files: { count: number; totalBytes: number };
    uploadsDir: string;
  };
  lastSync: { snapshotAt: string; appliedAt: string; upserted: number; healed: number } | null;
  bundles: AdminBackupBundle[];
  bootstrap: boolean;
}

export interface AdminRestoreJob {
  id: string;
  kind: 'restore' | 'files' | 'pull';
  status: 'running' | 'done' | 'error';
  phase: string;
  startedAt: string;
  finishedAt: string | null;
  error: string | null;
  bundle: { id: string; file: string; full: boolean; snapshotAt: string | null; since: string | null } | null;
  options: { wipe: boolean; skipFiles: boolean; pruneFiles: boolean; fullPull: boolean } | null;
  progress: {
    collectionsDone: number;
    collectionsTotal: number;
    currentCollection: string | null;
    filesDone: number;
    filesTotal: number;
    filesErrors: number;
    remote: {
      phase: string;
      currentCollection: string | null;
      collectionsDone: number;
      collectionsTotal: number;
      docsFound: number;
    } | null;
    report: Array<{ coll: string; server: number; local: number; upsert: number; dead: number }>;
  };
  log: string[];
  result: { ok: boolean; upserted: number; healed: number; filesDone: number; filesErr: number; wiped: boolean } | null;
}

/** فراخوانی مسیرهای ری‌استور — JWT ادمین (اگر نشست باز است) + توکن بک‌آپ لوکال */
export async function restoreFetch<T>(path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const admin = getAdminToken();
  if (admin) headers.Authorization = `Bearer ${admin}`;
  const backup = getLocalBackupToken();
  if (backup) headers['x-backup-token'] = backup;
  const res = await fetch(`${apiBase()}${path.startsWith('/') ? path : `/${path}`}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body ?? {}),
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => null)) as
    | { status: true; data: T }
    | { status: false; message: string; code?: string }
    | null;
  // پاسخ خارج از قرارداد (خطای خودِ فستیفای/nginx مثل 413 بدون پاکت status)
  if (!json || json.status !== true) {
    const msg = (json as { message?: string } | null)?.message ?? `خطای سرور (${res.status}).`;
    throw new ApiError(msg, res.status, (json as { code?: string } | null)?.code ?? 'RESTORE_ERROR');
  }
  return json.data;
}

/** وضعیت فعال/غیرفعال — بدون نیاز به لاگین و توکن (بدون دادهٔ حساس) */
export async function fetchAdminRestoreStatus(): Promise<AdminRestoreStatus> {
  const res = await fetch(`${apiBase()}/admin/backup/restore/getStatus`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
    cache: 'no-store',
  });
  const json2 = (await res.json().catch(() => null)) as
    | { status: true; data: AdminRestoreStatus }
    | { status: false; message: string }
    | null;
  if (!json2 || json2.status !== true) {
    const msg = (json2 as { message?: string } | null)?.message ?? `خطای سرور (${res.status}).`;
    throw new ApiError(msg, res.status, 'RESTORE_STATUS');
  }
  return json2.data;
}

export function fetchAdminRestoreInfo(): Promise<AdminRestoreInfo> {
  return restoreFetch<AdminRestoreInfo>('/admin/backup/restore/getInfo', {});
}

/** آپلود باندل tar.gz با پیشرفت واقعی آپلود (XHR — fetch پیشرفت نمی‌دهد) */
export function uploadAdminRestoreBundle(
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<{ bundle: AdminBackupBundle; manifest: AdminRestoreBundleSummary }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(
      'POST',
      `${apiBase()}/admin/backup/restore/uploadBundle?name=${encodeURIComponent(file.name)}`,
    );
    const admin = getAdminToken();
    if (admin) xhr.setRequestHeader('Authorization', `Bearer ${admin}`);
    const backup = getLocalBackupToken();
    if (backup) xhr.setRequestHeader('x-backup-token', backup);
    xhr.setRequestHeader('content-type', 'application/gzip');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      let json: { status: true; data: { bundle: AdminBackupBundle; manifest: AdminRestoreBundleSummary } } | { status: false; message: string } | { message?: string } | null = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        json = null;
      }
      // پاکت استاندارد یا خطای خود سرور (مثل 413 حجم) — هر دو باید پیام فارسی بدهند
      if (xhr.status >= 200 && xhr.status < 300 && json && (json as { status?: true }).status === true) {
        return resolve((json as { data: { bundle: AdminBackupBundle; manifest: AdminRestoreBundleSummary } }).data);
      }
      const msg = (json as { message?: string } | null)?.message ?? `آپلود ناموفق بود (HTTP ${xhr.status}).`;
      reject(new ApiError(msg, xhr.status, 'RESTORE_UPLOAD'));
    };
    xhr.onerror = () => reject(new ApiError('ارتباط با سرور برقرار نشد.', 0, 'NETWORK'));
    xhr.send(file);
  });
}

export function startAdminRestore(
  id: string,
  opts: { wipe?: boolean; skipFiles?: boolean; pruneFiles?: boolean } = {},
): Promise<{ jobId: string }> {
  return restoreFetch<{ jobId: string }>('/admin/backup/restore/start', { id, ...opts });
}

export function startAdminRestoreFilesSync(pruneFiles = false): Promise<{ jobId: string }> {
  return restoreFetch<{ jobId: string }>('/admin/backup/restore/startFilesSync', { pruneFiles });
}

export function startAdminRestorePull(full = false): Promise<{ jobId: string }> {
  return restoreFetch<{ jobId: string }>('/admin/backup/restore/startPull', { full });
}

export function fetchAdminRestoreJob(jobId: string): Promise<AdminRestoreJob> {
  return restoreFetch<AdminRestoreJob>('/admin/backup/restore/getJob', { jobId });
}
