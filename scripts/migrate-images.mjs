#!/usr/bin/env node
/**
 * ── موتور مهاجرت تصاویر به آروان + تبدیل WebP + بازنویسی نسبی DB ──────────────
 * (۲۹-۱۲ دور ۴ — بازطراحی سند-محور به خواستهٔ مالک؛ اجرا از پنل دیتا ایمپورت)
 *
 * منطق جدید (رفع «فهرست‌برداری گیرکرده»):
 *   هیچ فهرست‌برداری دیسک/DB وجود ندارد — موتور مستقیم از مونگو سندبه‌سند
 *   پیش می‌رود: کاربر → آگهی → فایل. برای «هر» سند فقط فیلدهای تصویری‌اش را
 *   می‌بیند، تصاویر جامانده (JPEG/PNG/ریموت) را WebP می‌کند، به آروان
 *   می‌فرستد و ارجاع را «در همان سند» بازنویسی می‌کند (updateOne با _id —
 *   بدون اسکن کل کالکشن). جای آخرین سندِ هر کالکشن در state «checkpoint»
 *   یادداشت می‌شود؛ قطعی/کرش → دوباره بالا بیاید از همان سند ادامه می‌یابد.
 *
 * (۲۹-۱۲ دور ۵ — «چرا فقط avatar در آروان می‌آمد؟»):
 *   ترتیب دور ۴ کالکشنی بود: اول «همهٔ» کاربران (تنها آواتارها)، بعد
 *   کالکشن File (تصاویر آگهی‌ها). مالک که پوشهٔ آروان را نگاه می‌کرد برای
 *   کاربرِ مهاجرت‌شده فقط avatar می‌دید و تصاویر آگهی‌هایش را نمی‌دید.
 *   دور ۵ دقیقاً همان خواستهٔ اولیهٔ مالک را پیاده می‌کند — «کاربربه‌کاربر»:
 *   برای هر کاربر، آواتار (سند User) + همهٔ Fileهای همان کاربر (گالری
 *   آگهی‌هایش، relateds، …) با هم منتقل می‌شوند (کوئری owner_id با
 *   ایندکس). checkpoint = شماره آخرین کاربر؛ سپس «جاروی تکمیلی» کالکشنی
 *   یتیم‌ها/باقی‌مانده‌ها را می‌گیرد تا هیچ فایلی جا نماند.
 *
 * (۲۹-۱۲ دور ۶ — باگ واقعی پروداکشن «فقط آواتار»):
 *   کوئری join دور ۵ رشته بود: find({owner_id: "<hex>"}) — ولی
 *   File.owner_id در مونگو «ObjectId» است (Prisma @db.ObjectId) و مونگو
 *   type-strict است → رشته با ObjectId برابری نمی‌کند → کوئری هرگز
 *   هیچ فایلی نمی‌یافت → فایل‌های آگهی هرگز به مرحلهٔ کاربرمحور نمی‌رسیدند
 *   و فقط آواتارها (از خود سند User) می‌آمدند؛ آگهی‌ها یا در جاروی پایانی
 *   می‌آمدند یا (پروداکشنِ نیم‌کاره) اصلاً نمی‌آمدند. رفع: کوئری با
 *   $in [رشته, ObjectId] هر دو گونه را می‌گیرد (سازگار با دادهٔ legacy
 *   رشته‌ای هم هست). Product.user_id هم همینطور. برای اینکه کاربرانی که با
 *   کوئری قدیمی رد شده‌اند فایل‌هایشان کاربربه‌کاربر برسد، ENGINE_VERSION
 *   ارتقا می‌یابد → یک گذار تازه از اولین کاربر (idempotent — انجام‌شده‌ها
 *   در چند میلی‌ثانیه رد می‌شوند).
 *
 * (۲۹-۱۲ دور ۷ — «کل پوشهٔ کاربر، مستقل از ارجاع‌های DB» — خواستهٔ صریح مالک):
 *   «اولین کاربر را از دیتابیس بخوان؛ فولدرش را پیدا کن؛ تمام تصاویر آن فولدر
 *   را — ارجاع‌دار یا نه — دقیقاً با همان ساختارِ فولدربندی، بعد از تبدیل به
 *   WebP به آروان بفرست». مرحلهٔ کاربرمحور حالا با «آینهٔ کامل پوشهٔ کاربر»
 *   شروع می‌شود (دیسک‌محور): هر فایل تصویریِ uploads/users/<uid>/… می‌رود؛
 *   سپس سند User/File/Product همان کاربر فقط ارجاع‌ها را بازنویسی می‌کند.
 *   فایلِ بی‌ارجاع هم در باکت هست → باکت = آینهٔ کامل پوشهٔ کاربر.
 *   تعمیر content-type: آپلودهای قدیمیِ octet-stream با HEAD بررسی و در صورت
 *   نیاز دوباره PUT می‌شوند (برای اسکرپرهای og:image و پنل‌های پیش‌نمایش).
 *
 * کاری که برای «هر» تصویر انجام می‌دهد (idempotent → resumeپذیر):
 *   ۱) فایل jpg/jpeg/png لوکال → تبدیل WebP (کیفیت از state.params) و نوشتن
 *      کنار نسخهٔ اصلی (اصل هرگز پاک نمی‌شود — ذخیرهٔ دوگانه = بک‌آپ پارس‌پک).
 *   ۲) آپلود .webp به باکت imach آروان با SigV4 دستی (کلیدها فقط از env).
 *   ۳) بازنویسی ارجاع DB: URL مطلق (https://imach.ir/uploads/…) → مسیر نسبی
 *      /uploads/…webp — رزالور فرانت (src/lib/image-host.ts) سوییچ arvan/local.
 *   تامبنیل‌های باکت قدیمی آروان (product-thumbnails/daymatfilles): دانلود →
 *   تبدیل → ذخیرهٔ لوکال + آپلود باکت جدید + بازنویسی همان سند.
 *   سنک امن: سند مهاجرت‌شده (همهٔ URLهایش نسبی .webp) در چند میلی‌ثانیه
 *   رد می‌شود؛ URL مطلق = کار مانده، URL نسبی .webp = انجام‌شده. برای همین
 *   دیمن «همیشه از ابتدای دیتابیس» می‌تواند ادامه بدهد و فقط کارِ مانده را ببیند.
 *
 * حالت daemon — چرخهٔ بی‌وقفهٔ افزایشی در پس‌زمینهٔ سرور:
 *   • بی‌وابسته به مرورگر/HTTP — بستن تب یا قطعی اینترنتِ کاربر بسته نمی‌شود.
 *   • پیشرفت زنده در state.run (سند جاری، شمارش اسناد/تصاویر، لاگ ۱۵تایی) که
 *     روت status بی‌سروصدا می‌خواند.
 *   • توقف فقط با فلگ STOP_PATH (دکمهٔ «توقف») — چک «قبل از هر تصویر و هر
 *     سند» → در حد یک تصویر (≤چند ثانیه) تمیز می‌ایستد.
 *   • خطاهای گذرا هر کلید تا ۳ جارو؛ بعد از آن نهایی با گزارش — تا «انتقال
 *     کامل» واقعاً حاصل شود.
 *   • heartbeat (.hb) هر سند/تصویر — واتچ‌داگ روت دیمنِ قفل‌شده را kill+respawn
 *     می‌کند؛ state نسخهٔ ۲ کوچک می‌ماند (نقشهٔ done/inv حذف شد — خود URLها
 *     وضعیت را می‌گویند).
 * جاروها: وقتی همهٔ سندها اسکن شد و کاری نمانده → «کامل». بعد از ایمپورت‌های
 * تازه، شروعِ دوباره فقط کارِ جدید را می‌بیند (بقیه سریع رد می‌شوند).
 *
 * اجرا: فقط روی سرور (کنار megan-back؛ mongodb/sharp از node_modules بک‌اند).
 *   status | test [--main-q N --thumb-q N] | params --main-q N --thumb-q N
 *   | sync --path /uploads/… | batch --limit N | daemon
 * خروجی: JSON در آخرین خط stdout (لاگ‌ها → stderr).
 */

import { createRequire } from 'node:module';
import { createHmac, createHash } from 'node:crypto';
import { promises as fsp, existsSync, rmSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

// ── پیکربندی محیط ───────────────────────────────────────────────────────────
const WEB_DIR = process.env.MIGRATE_WEB_DIR || process.cwd();
const BACK_DIR = process.env.MIGRATE_BACK_DIR || path.resolve(WEB_DIR, '..', 'megan-back');
const UPLOADS_DIR = process.env.MIGRATE_UPLOADS_DIR || path.join(BACK_DIR, 'uploads');
const STATE_PATH = process.env.MIGRATE_STATE || path.join(WEB_DIR, '.imach-image-migrate-state.json');
const STOP_PATH = STATE_PATH + '.stop'; // «توقف توسط کاربر» — فقط روت می‌نویسد
const HB_PATH = STATE_PATH + '.hb';    // heartbeat زنده بودن دیمن (واتچ‌داگِ روت)
const ARVAN_AK = process.env.ARVAN_ACCESS_KEY || '';
const ARVAN_SK = process.env.ARVAN_SECRET_KEY || '';
const ARVAN_HOST = process.env.ARVAN_PUBLIC_HOST || 'imach.s3.ir-central1.arvanstorage.ir';
const ARVAN_REGION = 'ir-central1';
const CACHE_HDR = 'public, max-age=31536000, immutable';
const T = { s3head: 12_000, s3put: 120_000, download: 120_000, downloadHead: 15_000 };
const ENGINE_VERSION = 7; // ارتقا → گذار تازه از اولین کاربر (دور ۷: آینهٔ کامل پوشهٔ کاربر)
const DOC_BATCH = 64;             // اسناد هر فَچ از مونگو
const FILE_PER_USER_CAP = 2000;   // سقف فایل‌های هر کاربر در مرحلهٔ کاربرمحور (بیشترِ آن → جاروی تکمیلی)
const MIRROR_PER_USER_CAP = 5000; // (دور ۷) سقف ایمنی فایل‌های آینهٔ پوشهٔ هر کاربر در هر جارو
const FAILED_CAP = 400;           // سقف دفترچهٔ خطاها (کلیدهای نهایی)

const log = (...a) => process.stderr.write(a.map(String).join(' ') + '\n');
const out = (obj) => process.stdout.write(JSON.stringify(obj) + '\n');
const fail = (code, message) => { out({ ok: false, code, message }); process.exit(0); };
async function hb() { try { await fsp.writeFile(HB_PATH, String(Date.now())); } catch { /* best-effort */ } }

// ── وابستگی‌ها از node_modules بک‌اند (megan-back) ─────────────────────────────
function backRequire(mod) {
  const req = createRequire(path.join(BACK_DIR, 'package.json'));
  return req(mod);
}
async function loadDeps() {
  let sharp = null;
  try { sharp = backRequire('sharp'); } catch { sharp = null; }
  if (!sharp) { try { sharp = createRequire(path.join(WEB_DIR, 'package.json'))('sharp'); } catch { sharp = null; } }
  let MongoClient = null;
  let ObjectId = null;
  try {
    // هوک تست‌پذیری: MIGRATE_MONGO_MODULE ماژول مونگوی آزمایشی (in-memory)
    // را جایگزین درایور واقعی می‌کند — فقط برای تست موتور، بیرون از پروداکشن.
    const mongo = process.env.MIGRATE_MONGO_MODULE
      ? backRequire(process.env.MIGRATE_MONGO_MODULE)
      : backRequire('mongodb');
    MongoClient = mongo.MongoClient || null;
    ObjectId = mongo.ObjectId || null;
  } catch { /* در ادامه MONGO_MISSING */ }
  return { sharp, MongoClient, ObjectId };
}

// ── خواندن .env بک‌اند بدون وابستگی (همان قرارداد STEP21) ─────────────────────
async function backEnv() {
  const kv = {};
  try {
    const txt = await fsp.readFile(path.join(BACK_DIR, '.env'), 'utf8');
    for (const line of txt.split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) kv[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch { /* .env نبود — پیش‌فرض‌ها */ }
  return {
    url: kv.PARS_MONGO_URL || 'mongodb://127.0.0.1:27017',
    db: kv.PARS_MONGO_DB || 'megan_online_db',
  };
}

// ── کلاینت S3 آروان — SigV4 با fetch و node:crypto ───────────────────────────
const enc = (s) => encodeURIComponent(s);
const hmacb = (key, s) => createHmac('sha256', key).update(s).digest();
const sha256hex = (s) => createHash('sha256').update(s).digest('hex');

function s3AuthHeaders(method, key, extraHeaders = {}) {
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const headers = {
    host: ARVAN_HOST,
    'x-amz-content-sha256': 'UNSIGNED-PAYLOAD',
    'x-amz-date': amzDate,
    ...extraHeaders,
  };
  const sorted = Object.keys(headers).map((k) => k.toLowerCase()).sort();
  const canonHeaders = sorted.map((k) => `${k}:${headers[k]}\n`).join('');
  const signedHeaders = sorted.join(';');
  const canonical = [method, `/${key.split('/').map(enc).join('/')}`, '', canonHeaders, signedHeaders, 'UNSIGNED-PAYLOAD'].join('\n');
  const scope = `${dateStamp}/${ARVAN_REGION}/s3/aws4_request`;
  const strToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256hex(canonical)].join('\n');
  let k = hmacb(`AWS4${ARVAN_SK}`, dateStamp);
  k = hmacb(k, ARVAN_REGION); k = hmacb(k, 's3'); k = hmacb(k, 'aws4_request');
  const sig = createHmac('sha256', k).update(strToSign).digest('hex');
  return {
    Authorization: `AWS4-HMAC-SHA256 Credential=${ARVAN_AK}/${scope}, SignedHeaders=${signedHeaders}, Signature=${sig}`,
    ...headers,
  };
}

async function s3Put(key, body, contentType = 'image/webp') {
  // content-type تصویری → اسکرپرهای og:image و پیش‌نمایش‌ها فایل را «تصویر» می‌بینند
  // (آپلودهای قدیمی octet-stream بودند — s3Healthy آن‌ها را تشخیص و تعمیم می‌کند)
  const h = s3AuthHeaders('PUT', key, {
    'x-amz-acl': 'public-read',
    'cache-control': CACHE_HDR,
    'content-type': contentType,
  });
  const res = await fetch(`https://${ARVAN_HOST}/${key}`, { method: 'PUT', headers: h, body, signal: AbortSignal.timeout(T.s3put) });
  if (res.status !== 200 && res.status !== 201) {
    const txt = (await res.text().catch(() => '')).slice(0, 200);
    throw new Error(`آپلود آروان HTTP ${res.status}: ${txt}`);
  }
  return true;
}

async function s3Stat(key) {
  const h = s3AuthHeaders('HEAD', key);
  const res = await fetch(`https://${ARVAN_HOST}/${key}`, { method: 'HEAD', headers: h, signal: AbortSignal.timeout(T.s3head) });
  if (res.status !== 200) return { ok: false, contentType: '' };
  return { ok: true, contentType: (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() };
}

/** در باکت هست و content-type‌اش تصویری است؟ — آپلودهای قدیمی octet-stream تعمیم می‌شوند */
async function s3Healthy(key) {
  const s = await s3Stat(key);
  return s.ok && /^image\//.test(s.contentType);
}

// ── دسته‌بندی URLها ─────────────────────────────────────────────────────────
const IMG_EXT = /\.(jpe?g|png|webp)$/i;
const OUR_HOSTS = /^(imach\.ir|www\.imach\.ir|45\.159\.150\.182|127\.0\.0\.1(:4000)?|localhost(:4000)?|imach-back\.vercel\.app)$/i;
const OLD_ARVAN = /(^|\.)(product-thumbnails|daymatfilles)\.s3\.ir-thr-at1\.arvanstorage\.ir$/i;

/** طبقه‌بندی یک URL DB: {kind:'file',rel} | {kind:'remote',url} | {kind:'external'} */
function classifyUrl(u) {
  if (!u || typeof u !== 'string') return { kind: 'external' };
  if (/^\/uploads\//i.test(u)) return { kind: 'file', rel: u };
  let host = '', p = u;
  const m = u.match(/^https?:\/\/([^/]+)(\/.*)?$/i);
  if (m) { host = m[1].toLowerCase(); p = m[2] || '/'; }
  else return { kind: 'external' };
  if (!/^\/uploads\//i.test(p)) {
    if (OLD_ARVAN.test(host)) return { kind: 'remote', url: u };
    return { kind: 'external' };
  }
  if (OUR_HOSTS.test(host)) return { kind: 'file', rel: p };
  return { kind: 'external' };
}

// ── state نسخهٔ ۲ — کوچک و بدون اینونتوری ────────────────────────────────────
// نکتهٔ همزمانی: در حین اجرای دیمن، «دیمن» تنها نویسندهٔ state است (روت فقط
// STOP_PATH می‌نویسد) — params/test فقط وقتی دیمن پایین است اجرا می‌شوند.
async function loadState() {
  let raw = null;
  try { raw = JSON.parse(await fsp.readFile(STATE_PATH, 'utf8')); } catch { /* خالی */ }
  const params = raw?.params && Number.isFinite(raw.params.mainQ) && Number.isFinite(raw.params.thumbQ)
    ? { mainQ: raw.params.mainQ, thumbQ: raw.params.thumbQ }
    : { mainQ: 78, thumbQ: 62 };
  if (raw?.version === 2) return raw;
  if (raw) log('state نسخهٔ قدیمی/۱ — بازنشانی به نسخهٔ ۲ (پارامترهای کیفیت حفظ شد؛ نقشهٔ بزرگ done/inv حذف شد)');
  return {
    version: 2,
    params,
    counts: { files: 0, remote: 0, docs: 0, bytesBefore: 0, bytesAfter: 0, dbRewrites: 0, errors: [] },
    failed: {},       // key → {msg, tries} — سقف FAILED_CAP
    finishedAt: null,
    userStopped: false,
    run: null,
    checkpoint: {},  // کالکشن → آخرین _id (string) — خالی بین جاروها
  };
}
async function saveState(st) {
  const tmp = STATE_PATH + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(st));
  await fsp.rename(tmp, STATE_PATH);
}

// ── اتصال مونگو + کشفِ سبکِ فیلدهای URL (فقط ۸ سند نمونه — بدون اسکن) ─────────
const KNOWN = {
  Product: { arrays: ['photos', 'photoThumbs', 'photo_thumbs', 'thumbs'], strings: [] },
  User: { arrays: [], strings: ['avatar_url', 'avatarUrl'] },
  File: { arrays: [], strings: ['url', 'thumbUrl', 'thumb_url'] },
};

async function connectMongo(MongoClient) {
  const env = await backEnv();
  const client = new MongoClient(env.url, { serverSelectionTimeoutMS: 6000 });
  await client.connect();
  return { client, db: client.db(env.db) };
}

/** فیلدهای تصویری هر کالکشن از ۸ سندِ نمونه (سریع) + اتحاد با جدول KNOWN —
 *  KNOWN حتی وقتی نمونه‌ها تصویری نداشتند هم اضافه می‌شود (فیلد بدون URL →
 *  بی‌ضرر رد می‌شود) تا هیچ کالکشنی به‌خاطر نمونهٔ غلیظ از پنجره بیرون نماند. */
async function detectFields(db) {
  const names = (await db.listCollections().toArray()).map((c) => c.name);
  const pick = (pred) => names.find(pred);
  const cName = {
    Product: pick((n) => /^product(s)?$/i.test(n)) || 'Product',
    User: pick((n) => /^user(s)?$/i.test(n)) || 'User',
    File: pick((n) => /^file(s)?$/i.test(n)) || 'File',
  };
  const specs = [];
  for (const [coll, name] of Object.entries(cName)) {
    if (!names.includes(name)) { log(`  ⚠ کالکشن ${name} پیدا نشد`); continue; }
    const sample = await db.collection(name).find({}).limit(8).toArray();
    const fields = new Map(); // field → isArray
    const looks = (v) => classifyUrl(v).kind !== 'external';
    for (const doc of sample) {
      for (const [f, v] of Object.entries(doc)) {
        if (typeof v === 'string' && looks(v)) fields.set(f, false);
        else if (Array.isArray(v) && v.some((x) => typeof x === 'string' && looks(x))) fields.set(f, true);
      }
    }
    for (const f of [...KNOWN[coll].arrays, ...KNOWN[coll].strings]) {
      if (sample.some((d) => f in d) && !fields.has(f)) {
        fields.set(f, KNOWN[coll].arrays.includes(f));
      }
    }
    for (const [f, arr] of fields) specs.push({ coll: name, field: f, arr });
  }
  return specs;
}

/** متادیتای «مرحلهٔ کاربرمحور» (دور ۵) — نام کالکشن‌ها + فیلدِ join:
 *  File.owner_id (= User._id) با ایندکس، همان معماری per-user بک‌اند:
 *  users/{ownerId}/products/{pid}/gallery/… و users/{ownerId}/avatars/…
 *  Product.user_id هم برای آگهی‌های همان کاربر (فقط اگر فیلد تصویری داشته باشد). */
async function detectMeta(db, specs) {
  const names = (await db.listCollections().toArray()).map((c) => c.name);
  const userColl = names.find((n) => /^user(s)?$/i.test(n)) || null;
  const fileColl = names.find((n) => /^file(s)?$/i.test(n)) || null;
  const productColl = names.find((n) => /^product(s)?$/i.test(n)) || null;
  const specd = (c) => !!c && specs.some((s) => s.coll === c);
  const joinField = async (coll, candidates) => {
    if (!coll) return null;
    const doc = await db.collection(coll).find({}).limit(1).next().catch(() => null);
    if (!doc) return null;
    return candidates.find((f) => f in doc) || null;
  };
  return {
    userColl,
    fileColl,
    fileOwnerField: await joinField(fileColl, ['owner_id', 'ownerId']),
    productColl: specd(productColl) ? productColl : null,
    productUserField: productColl ? await joinField(productColl, ['user_id', 'userId']) : null,
  };
}

// ── کمکی‌های تبدیل/آپلود ─────────────────────────────────────────────────────
const uploadsAbs = (rel) => path.join(UPLOADS_DIR, rel.replace(/^\/uploads\//i, '').replace(/^\//, ''));

function webpTargetFor(rel) {
  return rel.replace(IMG_EXT, '.webp');
}

async function convertLocal(sharp, srcAbs, dstAbs, quality) {
  // نوشتن با .part + rename → کرش وسط کار فایلِ نصفه نمی‌گذارد
  const part = `${dstAbs}.part`;
  await sharp(srcAbs).webp({ quality }).toFile(part);
  await fsp.rename(part, dstAbs);
}

async function convertBuffer(sharp, buf, quality) {
  return sharp(buf).webp({ quality }).toBuffer();
}

/** تبدیل + آپلود یک فایل لوکال — بدون بازنویسی DB (بازنویسی حین سند انجام می‌شود) */
async function convertAndUploadFile(ctx, rel, isThumb) {
  const { sharp, st } = ctx;
  const srcAbs = uploadsAbs(rel);
  const targetRel = webpTargetFor(rel);
  const targetAbs = uploadsAbs(targetRel);
  const quality = isThumb ? st.params.thumbQ : st.params.mainQ;
  const arvanKey = targetRel.replace(/^\//, '');
  let before, after;
  if (targetRel === rel) {
    // خودش webp است — فقط اطمینان از حضور در باکت
    before = after = (await fsp.stat(srcAbs)).size;
  } else {
    before = (await fsp.stat(srcAbs)).size;
    if (before > 25 * 1024 * 1024) throw new Error('فایل غیرعادی بزرگ — رد شد');
    let need = false;
    try { await fsp.access(targetAbs); after = (await fsp.stat(targetAbs)).size; } catch { need = true; }
    if (need) {
      await convertLocal(sharp, srcAbs, targetAbs, quality);
      after = (await fsp.stat(targetAbs)).size;
    }
  }
  if (!(await s3Healthy(arvanKey))) await s3Put(arvanKey, await fsp.readFile(targetAbs), 'image/webp');
  // آمار فقط یک بار برای هر فایل یکتا (رجوع‌های تکراری از File/عدم آن حساب نمی‌شوند)
  if (!ctx.counted || !ctx.counted.has(arvanKey)) {
    st.counts.bytesBefore += before;
    st.counts.bytesAfter += after;
    st.counts.files += 1;
    if (ctx.counted) ctx.counted.add(arvanKey);
  }
  return { targetRel, before, after };
}

/** دانلود/تبدیل/آپلود یک URL ریموت (باکت قدیمی آروان) → /uploads/migrated/…webp */
async function processRemoteImage(ctx, url, isThumb) {
  const { sharp, st } = ctx;
  const u = new URL(url);
  const safe = decodeURIComponent(u.pathname).replace(/^\/+/, '').replace(/[^a-zA-Z0-9/._-]/g, '_');
  const stem = safe.replace(IMG_EXT, '');
  const targetRel = `/uploads/migrated/${stem}.webp`;
  const targetAbs = uploadsAbs(targetRel);
  const quality = isThumb ? st.params.thumbQ : st.params.mainQ;
  const arvanKey = targetRel.replace(/^\//, '');

  let before = 0;
  let after = 0;
  let webp = null;
  try { webp = await fsp.readFile(targetAbs); after = webp.length; } catch { webp = null; }
  if (!webp) {
    const head = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(T.downloadHead) }).catch(() => null);
    if (head && head.ok) before = Number(head.headers.get('content-length') || 0);
    const res = await fetch(url, { signal: AbortSignal.timeout(T.download) });
    if (!res.ok) throw new Error(`دانلود HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    before = before || buf.length;
    webp = await convertBuffer(sharp, buf, quality);
    await fsp.mkdir(path.dirname(targetAbs), { recursive: true });
    const part = `${targetAbs}.part`;
    await fsp.writeFile(part, webp);
    await fsp.rename(part, targetAbs);
    after = webp.length;
  }
  if (!(await s3Healthy(arvanKey))) await s3Put(arvanKey, webp, 'image/webp');
  // آمار فقط یک بار برای هر URL یکتا
  if (!ctx.counted || !ctx.counted.has(url)) {
    st.counts.bytesBefore += before;
    st.counts.bytesAfter += after;
    st.counts.remote += 1;
    if (ctx.counted) ctx.counted.add(url);
  }
  return { targetRel, before, after };
}

/** ثبت خطا با شمارش تلاش‌های پایدار (بين جاروها می‌ماند) */
async function markFailed(st, key, e) {
  st.failed = st.failed || {};
  const prev = st.failed[key];
  const tries = ((prev && typeof prev === 'object' ? prev.tries : 0) || 0) + 1;
  st.failed[key] = { msg: String(e?.message || e).slice(0, 160), tries };
  const keys = Object.keys(st.failed);
  if (keys.length > FAILED_CAP) {
    st.failed = Object.fromEntries(keys.slice(-Math.floor(FAILED_CAP * 0.75)).map((k) => [k, st.failed[k]]));
  }
  st.counts.errors = [...(st.counts.errors || []).slice(-49), `${key}: ${e?.message}`.slice(0, 200)];
}

/** بازنویسی سراسری (فقط حالت sync تک‌فایلی — اسکن کل کالکشن را می‌طلبد) */
async function rewriteRefs(db, specs, oldVal, newVal) {
  let n = 0;
  for (const s of specs) {
    if (s.arr) {
      const r = await db.collection(s.coll).updateMany(
        { [s.field]: oldVal },
        { $set: { [`${s.field}.$[e]`]: newVal } },
        { arrayFilters: [{ e: oldVal }] },
      );
      n += r.modifiedCount;
    } else {
      const r = await db.collection(s.coll).updateMany({ [s.field]: oldVal }, { $set: { [s.field]: newVal } });
      n += r.modifiedCount;
    }
  }
  return n;
}

// ── پردازش یک سند: تصاویر جامانده → WebP → آروان → بازنویسی همین سند ─────────
function docImageEntries(doc, collSpecs) {
  const entries = [];
  for (const s of collSpecs) {
    const v = doc[s.field];
    const isThumb = /thumb|تامب/i.test(s.field);
    if (s.arr && Array.isArray(v)) {
      for (const x of v) {
        if (typeof x === 'string' && x) entries.push({ field: s.field, arr: true, value: x, isThumb });
      }
    } else if (typeof v === 'string' && v) {
      entries.push({ field: s.field, arr: false, value: v, isThumb });
    }
  }
  return entries;
}

/** اعمال جایگزینی‌ها روی همان سند — updateOne با _id ایندکس‌دار (بدون اسکن) */
async function applySubstitutions(db, coll, docId, byField) {
  let n = 0;
  for (const [field, info] of byField) {
    for (const p of info.pairs) {
      if (!info.arr) {
        const r = await db.collection(coll).updateOne({ _id: docId }, { $set: { [field]: p.new } });
        n += r.modifiedCount ?? 0;
      } else {
        // pipeline $map: همهٔ عناصر آرایهٔ field که برابر old هستند → new
        const r = await db.collection(coll).updateOne(
          { _id: docId },
          [{
            $set: {
              [field]: {
                $map: {
                  input: `$${field}`,
                  in: { $cond: [{ $eq: ['$$this', p.old] }, p.new, '$$this'] },
                },
              },
            },
          }],
        );
        n += r.modifiedCount ?? 0;
      }
    }
  }
  return n;
}

/**
 * پردازش یک سند → تعداد تصاویر پردازش‌شده (work)؛ -1 یعنی «توقف درخواستی وسط سند»
 * (checkpoint همین سند پیش نمی‌رود → resume دوباره همان سند را می‌بیند — idempotent)
 */
async function processDoc(ctx, coll, collSpecs, doc) {
  const st = ctx.st;
  const entries = docImageEntries(doc, collSpecs);
  const byField = new Map();
  const seen = new Set();
  let work = 0;

  for (const e of entries) {
    if (ctx.stop && ctx.stop()) return -1;
    const { value } = e;
    if (seen.has(value)) continue;
    seen.add(value);
    const c = classifyUrl(value);
    if (c.kind === 'external') continue;
    if (c.kind === 'file') {
      if (!IMG_EXT.test(c.rel)) continue; // فایل غیرتصویری (pdf/ویدئو) — دست نمی‌زنیم
      if (c.rel === value && /\.webp$/i.test(c.rel)) continue; // نسبیِ webp = مهاجرت‌شده
      const fin = st.failed[c.rel];
      if (fin && (fin.tries || 1) >= 3) continue; // خطای نهایی — رد
    } else if (c.kind === 'remote') {
      const fin = st.failed[value];
      if (fin && (fin.tries || 1) >= 3) continue;
    }
    // خطای هر تصویر با «کلید خودش» ثبت می‌شود — تا ۳ جارو تلاش، بعد نهایی؛
    // بقیهٔ تصاویر همین سند بدون وقفه ادامه می‌یابند.
    try {
      const r = c.kind === 'file'
        ? await convertAndUploadFile(ctx, c.rel, e.isThumb)
        : await processRemoteImage(ctx, value, e.isThumb);
      const info = byField.get(e.field) || { arr: e.arr, pairs: [] };
      info.pairs.push({ old: value, new: r.targetRel });
      byField.set(e.field, info);
      work++;
      // لاگ زندهٔ پنل — ۱۵ مورد آخر
      if (st.run) {
        st.run.recent = [...(st.run.recent || []).slice(-14), { rel: r.targetRel, before: r.before, after: r.after, at: Date.now() }];
      }
    } catch (err) {
      await markFailed(st, c.kind === 'file' ? c.rel : value, err);
    }
  }

  if (work > 0 && byField.size > 0) {
    const rew = await applySubstitutions(ctx.db, coll, doc._id, byField);
    st.counts.dbRewrites += rew;
    st.counts.docs += 1;
  }
  return work;
}

// ── (دور ۷) آینهٔ کامل پوشهٔ کاربر — دیسک‌محور، مستقل از ارجاع‌های DB ─────────────
// خواستهٔ صریح مالک: «فولدر کاربر را پیدا کن؛ تمام تصاویر آن فولدر را — ارجاع‌دار یا نه —
// دقیقاً با همان ساختارِ فولدربندی، بعد از تبدیل WebP به آروان بفرست». فایل بدون مرجع
// DB هم می‌رود → باکت = آینهٔ کامل پوشهٔ کاربر؛ مرحلهٔ DB بعد از آن فقط ارجاع‌ها را
// بازنویسی می‌کند و برای فایل‌های آینه‌شده در چند میلی‌ثانیه رد می‌شود (idempotent).
async function mirrorUserFolder(ctx, uid) {
  const { st } = ctx;
  const dir = path.join(UPLOADS_DIR, 'users', String(uid));
  const files = [];
  const walk = async (d, prefix) => {
    let ents;
    try { ents = await fsp.readdir(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const rel = prefix ? `${prefix}/${e.name}` : e.name;
      if (e.isDirectory()) await walk(path.join(d, e.name), rel);
      else if (e.isFile() && IMG_EXT.test(e.name)) files.push(rel);
    }
  };
  await walk(dir, '');
  const result = { found: files.length, done: 0, failed: 0 };
  if (files.length > MIRROR_PER_USER_CAP) {
    log(`  ⚠ کاربر ${uid}: ${files.length} فایل در پوشه — سقف ${MIRROR_PER_USER_CAP}؛ باقی در جاروی بعد`);
    files.length = MIRROR_PER_USER_CAP;
  }
  for (const rel of files) {
    if (ctx.stop && ctx.stop()) break;
    const relPath = `/uploads/users/${uid}/${rel}`;
    try {
      await convertAndUploadFile(ctx, relPath, false); // کیفیت اصلی (mainQ) — «کیفیت انتخابی روی همهٔ تصاویر»
      result.done++;
    } catch (e) {
      result.failed++;
      await markFailed(st, relPath, e);
    }
    if (st.run) {
      st.run.lastAt = Date.now();
      st.run.current = relPath;
      await saveState(st);
    }
    await hb(); // پوشه‌های بزرگ → واتچ‌داگ دیمن را نکشد
  }
  return result;
}

// ── دیمن مهاجرت (کاربرمحور — دور ۵: کاربربه‌کاربر + جاروی تکمیلی) ──────────────
async function runDaemon(ctx) {
  const st = ctx.st;
  const stopRequested = () => existsSync(STOP_PATH);
  const touchRun = (patch) => { st.run = { ...(st.run || {}), lastAt: Date.now(), ...patch }; };

  const gracefulStop = async () => {
    try { rmSync(STOP_PATH); } catch { /* حذف best-effort */ }
    touchRun({ phase: 'stopped', current: null, activeColl: null });
    st.userStopped = true;
    await saveState(st);
    log('توقف به درخواست کاربر — خروج تمیز.');
    process.exit(0);
  };

  // (دور ۶) ارتقای موتور → گذار تازه از اولین کاربر: کاربرانی که با کوئری
  // رشته‌ایِ قدیمی رد شده بودند (فقط آواتار، بدون فایل‌ها) این‌بار فایل‌هایشان
  // را کاربربه‌کاربر می‌گیرند. idempotent — انجام‌شده‌ها سریع رد می‌شوند.
  if ((st.engineVersion || 0) < ENGINE_VERSION) {
    st.engineVersion = ENGINE_VERSION;
    st.checkpoint = {};
    log(`ارتقای موتور (دور ${ENGINE_VERSION} — رفع ObjectId join) — شروع از اولین کاربر`);
  }

  // resume (دور ۵): جاروی/کاربرِ نیمه‌کاره از همان نقطه — «توقف کاربر» هم شامل
  // است: دکمهٔ «ادامه» دقیقاً از کاربرِ توقف‌شده پیش می‌رود (checkpoint ماندگار).
  // start تازهٔ کامل (بعد از «کامل شد») → از ابتدای دیتابیس (سندهای انجام‌شده
  // در چند میلی‌ثانیه رد می‌شوند — فقط ایمپورت‌های جدید دیده می‌شوند).
  const resume = !st.finishedAt && Object.keys(st.checkpoint || {}).length > 0
    && (st.run?.phase === 'running' || st.run?.phase === 'starting' || st.run?.phase === 'crashed' || st.run?.phase === 'stopped');

  st.userStopped = false;
  st.finishedAt = null;
  st.run = {
    pid: process.pid,
    phase: 'starting',
    stage: 'users', // دور ۵: 'users' = کاربربه‌کاربر | 'sweep' = جاروی تکمیلی
    startedAt: Date.now(),
    lastAt: Date.now(),
    current: null,
    activeColl: null,
    sweeps: resume ? (st.run?.sweeps ?? 0) : 0,
    scanned: resume ? (st.run?.scanned ?? 0) : 0,
    totalDocs: 0,
    images: resume ? (st.run?.images ?? 0) : 0,
    workThisSweep: 0,
    recent: resume ? (st.run?.recent ?? []) : [],
    colls: resume ? (st.run?.colls ?? {}) : {},
    lastError: undefined,
  };
  if (!resume) st.checkpoint = {}; // user=undefined → مرحلهٔ کاربرها از ابتدای دیتابیس
  ctx.counted = new Set(); // آمار یکتا برای این اجرا
  ctx.stop = stopRequested; // توقف بینِ تصاویر (پاسخ فوری دکمهٔ توقف)
  await saveState(st);
  await hb();
  log(`دیمن مهاجرت کاربرمحور آمد بالا (pid ${process.pid})${resume ? ' — ادامه از checkpoint' : ''}`);

  try {
    // کشف فیلدها فقط با ۸ نمونهٔ هر کالکشن — ثانیه‌ای، بدون اسکن
    const specs = await detectFields(ctx.db);
    ctx.specs = specs;
    if (specs.length === 0) {
      touchRun({ phase: 'finished' });
      st.finishedAt = Date.now();
      await saveState(st);
      log('هیچ فیلد تصویری پیدا نشد — کاری نیست.');
      process.exit(0);
    }
    const colls = [...new Set(specs.map((s) => s.coll))];
    const specsByColl = Object.fromEntries(colls.map((c) => [c, specs.filter((s) => s.coll === c)]));
    const meta = await detectMeta(ctx.db, specs);

    st.run.totalDocs = 0;
    for (const c of colls) {
      let total = 0;
      try { total = await ctx.db.collection(c).countDocuments({}); } catch { total = 0; }
      const prev = st.run.colls[c] || { scanned: 0 };
      st.run.colls[c] = { scanned: prev.scanned, total };
      st.run.totalDocs += total;
    }
    touchRun({ phase: 'running', stage: 'users' });
    await saveState(st);
    await hb();
    log(`کالکشن‌ها: ${colls.join('، ')} — ${st.run.totalDocs} سند در صف`);

    // ── مرحلهٔ ۱ (دور ۵): کاربربه‌کاربر — آواتار + همهٔ فایل‌های همان کاربر ──
    // خواستهٔ مالک: «از اولین کاربر شروع کن؛ تصاویر پروفایل و آگهی‌هایش را با هم
    // منتقل کن و شمارهٔ آخرین کاربر/آگهی را یادداشت کن». Fileهای هر کاربر با
    // کوئری owner_id (ایندکس‌دار) — گالری آگهی‌ها، آواتار و relateds — کنار
    // سند خودِ کاربر (avatar_url) پردازش می‌شوند؛ در آروان پوشهٔ هر کاربر
    // avatar و products را با هم می‌گیرد. سندهای انجام‌شده در چند ms رد می‌شوند.
    const userStage = async () => {
      if (!meta.userColl || !meta.fileColl || !meta.fileOwnerField) {
        log('  ⚠ join کاربر↔File ممکن نشد (کالکشن/فیلد نبود) — جاروی کالکشنی همه را می‌گیرد');
        st.checkpoint.user = null;
        return 0;
      }
      if (st.checkpoint.user === null) return 0; // مرحلهٔ کاربرها در این نشست تمام شد
      const userSpecs = specsByColl[meta.userColl] || [];
      const fileSpecs = specsByColl[meta.fileColl] || [];
      const productSpecs = meta.productColl ? (specsByColl[meta.productColl] || []) : [];
      const proj = (ss) => Object.fromEntries(ss.map((s) => [s.field, 1]));
      const userProj = proj(userSpecs);
      const fileProj = proj(fileSpecs);
      const productProj = proj(productSpecs);
      let stageWork = 0;

      // (دور ۶) join کاربر: owner_id/user_id در مونگو ObjectId است (Prisma
      // @db.ObjectId) و مونگو type-strict است — کوئری رشته‌ای هیچ سندی
      // نمی‌یافت (باگ «فقط آواتار» پروداکشن). $in هر دو گونه (رشته + ObjectId)
      // می‌گیرد؛ گونهٔ رشته‌ای دادهٔ legacy را هم پوشش می‌دهد.
      const joinVals = (uid) => {
        const vals = [uid];
        if (ctx.ObjectId && /^[0-9a-f]{24}$/i.test(uid)) vals.push(new ctx.ObjectId(uid));
        return vals;
      };

      const doDoc = async (coll, collSpecs, doc) => {
        try { return await processDoc(ctx, coll, collSpecs, doc); }
        catch (e) {
          await markFailed(st, `doc:${coll}:${String(doc._id)}`, e);
          log(`✗ سند ${coll}#${String(doc._id)}: ${e.message}`);
          return 0;
        }
      };

      let firstFetch = true; // فچ اول $gte (کاربرِ نیمه‌کاره دوباره دیده می‌شود)؛ فچ‌های بعدی $gt
      for (;;) {
        if (stopRequested()) return gracefulStop();
        // $gte فقط در فچ اول: توقف/کرش وسط کاربر → resume «همان کاربر» (idempotent —
        // فقط تصاویر جامانده‌اش کار می‌شوند)؛ فچ‌های بعدی $gt که تکرار نشود.
        const lastId = st.checkpoint.user;
        const filter = lastId ? { _id: idResumeFilter(lastId, ctx.ObjectId, firstFetch ? '$gte' : '$gt') } : {};
        const users = await ctx.db.collection(meta.userColl).find(filter, { projection: userProj }).sort({ _id: 1 }).limit(DOC_BATCH).toArray();
        if (users.length === 0) { st.checkpoint.user = null; break; }
        firstFetch = false;

        for (const u of users) {
          if (stopRequested()) return gracefulStop();
          const uid = String(u._id);
          // checkpoint در «شروع» کاربر ثبت می‌شود (نه پایانش) — شمارهٔ کاربرِ
          // جاری همیشه یادداشت است؛ هر وقفه‌ای → دقیقاً از همین کاربر ادامه.
          st.checkpoint.user = uid;
          touchRun({ stage: 'users', activeColl: meta.userColl, current: `user#${uid}` });
          await saveState(st);

          // (دور ۷) آینهٔ کامل پوشهٔ همین کاربر — «همهٔ» تصاویر فولدرش (ارجاع‌دار یا نه)
          const mir = await mirrorUserFolder(ctx, uid);
          if (mir.found > 0) log(`  کاربر ${uid} — آینهٔ پوشه: ${mir.done}/${mir.found}${mir.failed ? ` (${mir.failed} خطا)` : ''}`);

          const userWork = await doDoc(meta.userColl, userSpecs, u); // آواتار/فیلدهای خود سند
          if (userWork === -1) return gracefulStop();
          let work = mir.done + userWork;
          let docsDone = 1;
          const uc = st.run.colls[meta.userColl];
          if (uc) uc.scanned += 1;

          // فایل‌های همین کاربر — users/{uid}/… روی دیسک/آروان
          const files = await ctx.db.collection(meta.fileColl)
            .find({ [meta.fileOwnerField]: { $in: joinVals(uid) } }, { projection: fileProj })
            .sort({ _id: 1 }).limit(FILE_PER_USER_CAP).toArray();
          if (files.length) log(`  کاربر ${uid} — ${files.length} فایل (join ObjectId ✓)`); // دید مستقیم در لاگ دیمن
          for (const f of files) {
            if (stopRequested()) return gracefulStop();
            const w = await doDoc(meta.fileColl, fileSpecs, f);
            if (w === -1) return gracefulStop();
            work += w;
          }
          docsDone += files.length;
          const fc = st.run.colls[meta.fileColl];
          if (fc) fc.scanned += files.length;

          // آگهی‌های همین کاربر — فقط اگر Product فیلد تصویری داشت (پوشش کامل)
          if (meta.productColl && meta.productUserField && productSpecs.length) {
            const prods = await ctx.db.collection(meta.productColl)
              .find({ [meta.productUserField]: { $in: joinVals(uid) } }, { projection: productProj })
              .sort({ _id: 1 }).limit(2000).toArray();
            for (const p of prods) {
              if (stopRequested()) return gracefulStop();
              const w = await doDoc(meta.productColl, productSpecs, p);
              if (w === -1) return gracefulStop();
              work += w;
            }
            docsDone += prods.length;
            const pc = st.run.colls[meta.productColl];
            if (pc) pc.scanned += prods.length;
          }

          // کار این کاربر تمام شد — شمارش اسناد و شمارنده‌ها؛ checkpoint.user از
          // قبل روی همین کاربر است و در تایر بعدی روی کاربر بعدی می‌نشیند.
          st.run.scanned += docsDone;
          if (work > 0) {
            stageWork += work;
            st.run.images = (st.run.images || 0) + work;
            touchRun({ workThisSweep: (st.run.workThisSweep || 0) + work });
          }
          touchRun({ current: null });
          await saveState(st);
          await hb();
        }
      }
      return stageWork;
    };

    for (;;) {
      if (stopRequested()) return gracefulStop();

      // ── یک جارو: (۱) کاربربه‌کاربر → (۲) جاروی تکمیلی کالکشنی ──────────
      let sweepWork = 0;
      sweepWork += await userStage();

      // ── جاروی تکمیلی: همهٔ کالکشن‌ها سندبه‌سند (یتم‌ها + هرچه مرحلهٔ ۱
      // ندید: فایل بدون مالک، باقی‌ماندهٔ قطعی وسط کاربر، کالکشن‌های دیگر) ──
      touchRun({ stage: 'sweep' });
      for (const coll of colls) {
        if (st.checkpoint[coll] === null) continue; // این کالکشن در این جارو تمام شد
        const collSpecs = specsByColl[coll];
        const projection = Object.fromEntries(collSpecs.map((s) => [s.field, 1]));
        touchRun({ activeColl: coll, current: null });

        for (;;) {
          if (stopRequested()) return gracefulStop();
          const lastId = st.checkpoint[coll];
          const filter = lastId ? { _id: idResumeFilter(lastId, ctx.ObjectId) } : {};
          const docs = await ctx.db.collection(coll).find(filter, { projection }).sort({ _id: 1 }).limit(DOC_BATCH).toArray();
          if (docs.length === 0) { st.checkpoint[coll] = null; break; }

          for (const doc of docs) {
            if (stopRequested()) return gracefulStop();
            touchRun({ current: `${coll}#${String(doc._id)}` });
            let work = 0;
            try {
              work = await processDoc(ctx, coll, collSpecs, doc);
            } catch (e) {
              // خطای سطح سند (بازنویسی/اتصال) — ثبت و ادامهٔ سند بعدی
              await markFailed(st, `doc:${coll}:${String(doc._id)}`, e);
              log(`✗ سند ${coll}#${String(doc._id)}: ${e.message}`);
            }
            if (work === -1) return gracefulStop();
            st.checkpoint[coll] = String(doc._id);
            st.run.scanned += 1;
            const cc = st.run.colls[coll];
            if (cc) cc.scanned += 1;
            if (work > 0) {
              sweepWork += work;
              st.run.images = (st.run.images || 0) + work;
              touchRun({ workThisSweep: (st.run.workThisSweep || 0) + work });
            }
            touchRun({ current: null });
            await saveState(st);
            await hb();
          }
        }
      }

      // ── پایان جارو ─────────────────────────────────────────────────────────
      st.run.sweeps += 1;
      st.run.workThisSweep = sweepWork;
      // کالکشن‌ها از ابتدای جاروی بعدی — سِنتینلِ «کاربرها تمام شد» می‌ماند تا
      // جاروی دوم بی‌دلیل ۶هزار کوئری owner_id تکرار نکند؛ start تازه آن را
      // ریست می‌کند و کاربران/ایمپورتهای جدید را کاربرمحور می‌بیند.
      st.checkpoint = { user: st.checkpoint.user === undefined ? undefined : (st.checkpoint.user ?? null) };
      touchRun({ current: null, activeColl: null });
      await saveState(st);
      await hb();
      log(`جاروی ${st.run.sweeps} تمام — ${sweepWork} تصویر این جارو`);

      const retriableLeft = () =>
        Object.values(st.failed || {}).filter((f) => (f && typeof f === 'object' ? f.tries || 1 : 1) < 3).length;

      if (sweepWork === 0 && retriableLeft() === 0) {
        touchRun({ phase: 'finished' });
        st.finishedAt = Date.now();
        await saveState(st);
        log(`✓ مهاجرت کامل شد — ${st.counts.files} فایل + ${st.counts.remote} ریموت؛ خطای نهایی: ${Object.keys(st.failed || {}).length}`);
        process.exit(0);
      }

      await sleep(1500);
      await hb();
    }
  } catch (e) {
    touchRun({ phase: 'crashed', current: null, lastError: String(e?.message || e).slice(0, 300) });
    await saveState(st).catch(() => {});
    log(`✗✗ کرش دیمن: ${e?.message || e}`);
    process.exit(1);
  }
}

/** فیلتر ادامه از checkpoint — پشتیبانی ObjectId / عددی / رشته‌ای
 *  (مرحلهٔ کاربرها با $gte: توقف وسط کاربر → همان کاربر دوباره دیده می‌شود —
 *   idempotent؛ فقط جامانده‌اش کار می‌شود. سند-محورِ جاروی تکمیلی با $gt.) */
function idResumeFilter(lastId, ObjectId, op = '$gt') {
  const s = String(lastId);
  let v = s;
  if (/^[0-9a-f]{24}$/i.test(s) && ObjectId) v = new ObjectId(s);
  else if (/^-?\d+$/.test(s)) v = Number(s);
  return { [op]: v };
}

// ── حالت‌های اجرا ───────────────────────────────────────────────────────────
function parseArgs() {
  const a = { mode: process.argv[2] || 'status', limit: 6, mainQ: null, thumbQ: null, path: null };
  for (let i = 3; i < process.argv.length; i++) {
    const v = process.argv[i + 1];
    if (process.argv[i] === '--limit' && v) { a.limit = Number(v) || 6; i++; }
    else if (process.argv[i] === '--main-q' && v) { a.mainQ = Number(v); i++; }
    else if (process.argv[i] === '--thumb-q' && v) { a.thumbQ = Number(v); i++; }
    else if (process.argv[i] === '--path' && v) { a.path = v; i++; }
  }
  return a;
}

async function main() {
  const args = parseArgs();
  if (!ARVAN_AK || !ARVAN_SK) return fail('ARVAN_KEYS_MISSING', 'کلیدهای آروان (ARVAN_ACCESS_KEY/ARVAN_SECRET_KEY) در .env فرانت تنظیم نشده‌اند.');
  try { await fsp.access(path.join(BACK_DIR, 'package.json')); } catch {
    return fail('BACK_NOT_FOUND', `پوشهٔ بک‌اند پیدا نشد (${BACK_DIR}) — این ابزار فقط روی سرور (کنار megan-back) اجرا می‌شود.`);
  }
  const { sharp, MongoClient, ObjectId } = await loadDeps();
  if (!sharp) return fail('SHARP_MISSING', 'کتابخانهٔ sharp پیدا نشد (megan-back/megan-web).');
  const st = await loadState();
  const ctx = { sharp, st, db: null, specs: null, ObjectId };

  // حالت‌های بدون مونگو — سریع و بدون اتصال
  if (args.mode === 'params') {
    if (args.mainQ) st.params.mainQ = Math.max(10, Math.min(100, args.mainQ));
    if (args.thumbQ) st.params.thumbQ = Math.max(10, Math.min(100, args.thumbQ));
    await saveState(st);
    return out({ ok: true, params: st.params });
  }
  if (args.mode === 'status') {
    return out({
      ok: true,
      params: st.params,
      counts: st.counts,
      failedCount: Object.keys(st.failed || {}).length,
      finishedAt: st.finishedAt,
      userStopped: st.userStopped,
      run: st.run,
    });
  }

  if (!MongoClient) return fail('MONGO_MISSING', 'درایور mongodb در node_modules بک‌اند نیست.');
  const { client, db } = await connectMongo(MongoClient);
  ctx.db = db;
  try {
    if (args.mode === 'daemon') {
      await runDaemon(ctx);
      return; // runDaemon همیشه با process.exit تمام می‌شود
    }

    if (args.mode === 'test') {
      // آخرین آگهی — گالری‌اش از کالکشن File (همان join API واقعی؛
      // سند Product خودش فیلد photos ندارد — دور ۵ رفع شد)؛ تبدیل «با
      // کیفیت ارسالی» بدون تغییر DB و بدون ذخیرهٔ state.
      const qMain = args.mainQ != null ? Math.max(10, Math.min(100, args.mainQ)) : st.params.mainQ;
      const qThumb = args.thumbQ != null ? Math.max(10, Math.min(100, args.thumbQ)) : st.params.thumbQ;
      const names = (await ctx.db.listCollections().toArray()).map((c) => c.name);
      const productColl = names.find((n) => /^product(s)?$/i.test(n)) || 'Product';
      const fileColl = names.find((n) => /^file(s)?$/i.test(n)) || null;
      const coll = db.collection(productColl);
      let last = await coll.find({}).sort({ createdAt: -1 }).limit(1).next();
      if (!last) last = await coll.find({}).sort({ _id: -1 }).limit(1).next();
      if (!last) return fail('NO_PRODUCT', 'هیچ آگهی در دیتابیس نیست.');
      // گالری: Fileهای relatedModel=Product/related_id=pid — مثل products.service
      let photos = [];
      let thumbs = [];
      if (fileColl) {
        const fDoc = await db.collection(fileColl).find({}).limit(1).next().catch(() => null);
        const fModel = fDoc && 'related_model' in fDoc ? 'related_model' : 'relatedModel';
        const fRid = fDoc && 'related_id' in fDoc ? 'related_id' : 'relatedId';
        const fUrl = fDoc && 'url' in fDoc ? 'url' : null;
        const fThumb = fDoc && 'thumb_url' in fDoc ? 'thumb_url' : (fDoc && 'thumbUrl' in fDoc ? 'thumbUrl' : null);
        const gallery = await db.collection(fileColl)
          .find({ [fModel]: 'Product', [fRid]: String(last._id) }, { projection: { [fUrl]: 1, [fThumb]: 1 } })
          .limit(4).toArray().catch(() => []);
        photos = gallery.map((g) => g[fUrl]).filter((x) => typeof x === 'string' && x);
        thumbs = gallery.map((g) => (typeof g[fThumb] === 'string' && g[fThumb]) || g[fUrl]).filter((x) => typeof x === 'string' && x);
      }
      // فال‌بک قدیمی: خودِ سند photos/photoThumbs (داده‌های پیشین)
      if (!photos.length && Array.isArray(last.photos)) photos = last.photos;
      if (!thumbs.length && Array.isArray(last.photoThumbs ?? last.photo_thumbs)) thumbs = last.photoThumbs ?? last.photo_thumbs;
      async function testOne(url, quality) {
        const c = classifyUrl(url);
        if (c.kind === 'external') return null;
        let buf, before;
        if (c.kind === 'file') {
          const abs = uploadsAbs(c.rel);
          buf = await fsp.readFile(abs);
          before = buf.length;
        } else {
          const r = await fetch(url);
          if (!r.ok) return null;
          buf = Buffer.from(await r.arrayBuffer());
          before = buf.length;
        }
        const webp = await convertBuffer(sharp, buf, quality);
        const name = (c.kind === 'file' ? path.basename(c.rel) : 'remote').replace(IMG_EXT, '');
        const key = `uploads/.test/${name || 'img'}.webp`;
        await s3Put(key, webp);
        return {
          origUrl: url,
          origBytes: before,
          webpUrl: `https://${ARVAN_HOST}/${key}`,
          webpBytes: webp.length,
          reductionPct: before ? Math.round((1 - webp.length / before) * 100) : 0,
          quality,
        };
      }
      const main = photos[0] ? await testOne(photos[0], qMain) : null;
      const thumb = thumbs[0] ? await testOne(thumbs[0], qThumb) : null;
      return out({
        ok: true,
        product: { id: String(last._id), title: last.title || last.name || last.productName || '' },
        quality: { mainQ: qMain, thumbQ: qThumb },
        main,
        thumb,
      });
    }

    if (args.mode === 'sync' && args.path) {
      if (!/^\/uploads\/[\w\-./]+\.(webp|jpe?g|png)$/i.test(args.path) || args.path.includes('..')) {
        return fail('BAD_PATH', 'مسیر فایل نامعتبر است.');
      }
      ctx.specs = await detectFields(db);
      const rel = args.path;
      const r = await convertAndUploadFile(ctx, rel, false);
      const oldVals = [rel, `https://imach.ir${rel}`, `http://imach.ir${rel}`, `https://www.imach.ir${rel}`];
      let rew = 0;
      for (const old of oldVals) {
        if (old !== r.targetRel) rew += await rewriteRefs(db, ctx.specs, old, r.targetRel);
      }
      await saveState(st);
      return out({ ok: true, result: { ...r, rewrote: rew } });
    }

    if (args.mode === 'batch') {
      // گامِ N-تایی (سازگاری قدیمی) — یک پاسِ سند-محور با سقف کار
      ctx.specs = await detectFields(db);
      const specs = ctx.specs;
      const colls = [...new Set(specs.map((s) => s.coll))];
      const processed = [];
      let budget = Math.max(1, Math.min(200, args.limit));
      let scannedAll = 0;
      outer:
      for (const coll of colls) {
        const collSpecs = specs.filter((s) => s.coll === coll);
        const projection = Object.fromEntries(collSpecs.map((s) => [s.field, 1]));
        let lastId = null;
        for (;;) {
          const filter = lastId ? { _id: idResumeFilter(lastId, ctx.ObjectId) } : {};
          const docs = await db.collection(coll).find(filter, { projection }).sort({ _id: 1 }).limit(DOC_BATCH).toArray();
          if (docs.length === 0) break;
          for (const doc of docs) {
            lastId = String(doc._id);
            scannedAll++;
            let work = 0;
            try { work = await processDoc(ctx, coll, collSpecs, doc); } catch (e) { await markFailed(st, `doc:${coll}:${String(doc._id)}`, e); }
            if (work > 0) {
              budget -= work;
              processed.push({ coll, id: String(doc._id), images: work });
              await saveState(st);
              if (budget <= 0) break outer;
            }
          }
        }
      }
      const failedCount = Object.keys(st.failed || {}).length;
      return out({
        ok: true,
        processed,
        processedCount: processed.reduce((a, p) => a + p.images, 0),
        scanned: scannedAll,
        failedCount,
        counts: st.counts,
        errors: (st.counts.errors || []).slice(-8),
      });
    }

    return fail('BAD_MODE', `حالت ناشناخته: ${args.mode}`);
  } finally {
    await client.close().catch(() => {});
  }
}

main().catch((e) => fail('CRASH', e?.message || String(e)));
