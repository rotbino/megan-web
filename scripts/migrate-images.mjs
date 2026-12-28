#!/usr/bin/env node
/**
 * ── موتور مهاجرت تصاویر به آروان + تبدیل WebP + بازنویسی نسبی DB ──────────────
 * (۲۹-۱۲ — خواستهٔ مالک؛ اجرا از پنل دیتا ایمپورت → «مهاجرت تصاویر آروان»)
 *
 * کاری که برای «هر» آیتم انجام می‌دهد (همهٔ مراحل idempotent → قابلیت resume):
 *   ۱) فایل jpg/jpeg/png لوکال → تبدیل WebP با sharp (کیفیت از state.params)
 *      و نوشتن .webp کنار نسخهٔ اصلی (اصل هرگز پاک نمی‌شود — ذخیرهٔ دوگانه).
 *   ۲) آپلود نسخهٔ .webp به باکت imach آروان با SigV4 دستی (بدون وابستگی؛
 *      کلیدها فقط از env سرور می‌آیند — هرگز در git).
 *   ۳) بازنویسی ارجاع‌های DB: URL مطلق (https://imach.ir/uploads/…) → مسیر
 *      نسبی /uploads/…webp — تا رزالور فرانت (src/lib/image-host.ts) بتواند
 *      بین «آروان» و «لوکال» سوییچ کند.
 *   تامبنیل‌ها: URLهای باکت‌های قدیمی آروان (product-thumbnails / daymatfilles)
 *   دانلود → تبدیل (کیفیت تامبنیل) → ذخیرهٔ لوکال + آپلود باکت جدید + بازنویسی.
 *
 * اجرا: فقط روی سرور (در همان ماشین megan-back؛ mongodb و sharp از
 * node_modules بک‌اند قرض گرفته می‌شوند). حالت‌ها:
 *   status | test | params --main-q N --thumb-q N | batch --limit N | sync --path /uploads/…
 * خروجی: یک JSON در آخرین خط stdout (بقیهٔ لاگ‌ها → stderr).
 */

import { createRequire } from 'node:module';
import { createHmac, createHash } from 'node:crypto';
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

// ── پیکربندی محیط ───────────────────────────────────────────────────────────
const WEB_DIR = process.env.MIGRATE_WEB_DIR || process.cwd();
const BACK_DIR = process.env.MIGRATE_BACK_DIR || path.resolve(WEB_DIR, '..', 'megan-back');
const UPLOADS_DIR = process.env.MIGRATE_UPLOADS_DIR || path.join(BACK_DIR, 'uploads');
const STATE_PATH = process.env.MIGRATE_STATE || path.join(WEB_DIR, '.imach-image-migrate-state.json');
const ARVAN_AK = process.env.ARVAN_ACCESS_KEY || '';
const ARVAN_SK = process.env.ARVAN_SECRET_KEY || '';
const ARVAN_HOST = process.env.ARVAN_PUBLIC_HOST || 'imach.s3.ir-central1.arvanstorage.ir';
const ARVAN_REGION = 'ir-central1'; // تست زندهٔ ۲۹-۱۲ ✓
const CACHE_HDR = 'public, max-age=31536000, immutable';

const log = (...a) => process.stderr.write(a.map(String).join(' ') + '\n');
const out = (obj) => process.stdout.write(JSON.stringify(obj) + '\n');
const fail = (code, message) => { out({ ok: false, code, message }); process.exit(0); };

// ── وابستگی‌ها از node_modules بک‌اند (megan-back) ─────────────────────────────
function backRequire(mod) {
  const req = createRequire(path.join(BACK_DIR, 'package.json'));
  return req(mod);
}
async function loadDeps() {
  let sharp, MongoClient;
  try { sharp = backRequire('sharp'); } catch { sharp = null; }
  if (!sharp) { try { sharp = createRequire(path.join(WEB_DIR, 'package.json'))('sharp'); } catch { sharp = null; } }
  if (!sharp) throw new Error('کتابخانهٔ sharp پیدا نشد (megan-back/megan-web)');
  try { MongoClient = backRequire('mongodb').MongoClient; } catch { MongoClient = null; }
  return { sharp, MongoClient };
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

// ── کلاینت S3 آروان — SigV4 با fetch و node:crypto (تست‌شدهٔ زنده) ─────────────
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

async function s3Put(key, body) {
  const h = s3AuthHeaders('PUT', key, { 'x-amz-acl': 'public-read', 'cache-control': CACHE_HDR });
  const res = await fetch(`https://${ARVAN_HOST}/${key}`, { method: 'PUT', headers: h, body });
  if (res.status !== 200 && res.status !== 201) {
    const txt = (await res.text().catch(() => '')).slice(0, 200);
    throw new Error(`آپلود آروان HTTP ${res.status}: ${txt}`);
  }
  return true;
}

async function s3Exists(key) {
  const h = s3AuthHeaders('HEAD', key);
  const res = await fetch(`https://${ARVAN_HOST}/${key}`, { method: 'HEAD', headers: h });
  return res.status === 200;
}

// ── دسته‌بندی URLها ─────────────────────────────────────────────────────────
const IMG_EXT = /\.(jpe?g|png|webp)$/i;
const OUR_HOSTS = /^(imach\.ir|www\.imach\.ir|45\.159\.150\.182|127\.0\.0\.1(:4000)?|localhost(:4000)?|imach-back\.vercel\.app)$/i;
const OLD_ARVAN = /\.(product-thumbnails|daymatfilles)\.s3\.ir-thr-at1\.arvanstorage\.ir$/i;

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

// ── state (فایل JSON با نوشتن اتمی) ─────────────────────────────────────────
async function loadState() {
  try { return JSON.parse(await fsp.readFile(STATE_PATH, 'utf8')); } catch { /* خالی */ }
  return {
    version: 1,
    params: { mainQ: 78, thumbQ: 62 },
    done: {},          // sourceKey → 1
    rewrites: {},      // oldVal → newRel (آمار)
    counts: { files: 0, remote: 0, bytesBefore: 0, bytesAfter: 0, dbRewrites: 0, errors: [] },
    inv: null,
    finishedAt: null,
  };
}
async function saveState(st) {
  const tmp = STATE_PATH + '.tmp';
  await fsp.writeFile(tmp, JSON.stringify(st));
  await fsp.rename(tmp, STATE_PATH);
}

// ── اتصال مونگو + کشفِ خودکار فیلدهای URL ───────────────────────────────────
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

/** فیلدهایی از هر کالکشن که مقدارشان URL تصویرِ ماست (کشف عمومی + fallback) */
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
    const present = names.includes(name);
    if (!present) { log(`  ⚠ کالکشن ${name} پیدا نشد`); continue; }
    const sample = await db.collection(name).find({}).limit(8).toArray();
    const fields = new Map(); // field → isArray
    const looks = (v) => classifyUrl(v).kind !== 'external';
    for (const doc of sample) {
      for (const [f, v] of Object.entries(doc)) {
        if (typeof v === 'string' && looks(v)) fields.set(f, false);
        else if (Array.isArray(v) && v.some((x) => typeof x === 'string' && looks(x))) fields.set(f, true);
      }
    }
    if (fields.size === 0) {
      for (const f of [...KNOWN[coll].arrays, ...KNOWN[coll].strings]) {
        if (sample.some((d) => f in d)) fields.set(f, KNOWN[coll].arrays.includes(f));
      }
    }
    for (const [f, arr] of fields) specs.push({ coll: name, field: f, arr });
  }
  return specs;
}

/** همهٔ مقادیر URL از DB — {value, fieldSpec, isThumb} */
async function readAllUrlValues(db, specs) {
  const outVals = [];
  for (const s of specs) {
    const isThumb = /thumb|تامب/i.test(s.field);
    const proj = { [s.field]: 1 };
    await db.collection(s.coll).find({}, { projection: proj }).forEach((doc) => {
      const v = doc[s.field];
      if (s.arr && Array.isArray(v)) {
        for (const x of v) if (typeof x === 'string' && x) outVals.push({ value: x, spec: s, isThumb });
      } else if (typeof v === 'string' && v) outVals.push({ value: v, spec: s, isThumb });
    });
  }
  return outVals;
}

// ── پیاده‌سازی تبدیل + آپلود + بازنویسی برای یک آیتم ────────────────────────
function webpTargetFor(rel) {
  return rel.replace(IMG_EXT, '.webp');
}

async function convertLocal(sharp, srcAbs, dstAbs, quality) {
  await sharp(srcAbs).webp({ quality }).toFile(dstAbs);
}

async function convertBuffer(sharp, buf, quality) {
  return sharp(buf).webp({ quality }).toBuffer();
}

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

/** پردازش یک فایل لوکال (rel مثل /uploads/products/1/abc.jpg) */
async function processFileItem(ctx, rel, isThumb, oldVals, limitBytes = 25 * 1024 * 1024) {
  const { sharp, db, specs, st } = ctx;
  const srcAbs = path.join(UPLOADS_DIR, rel.replace(/^\//, ''));
  const targetRel = webpTargetFor(rel);
  const targetAbs = path.join(UPLOADS_DIR, targetRel.replace(/^\//, ''));
  const quality = isThumb ? st.params.thumbQ : st.params.mainQ;
  const arvanKey = targetRel.replace(/^\//, '');

  let before, after;
  if (targetRel === rel) {
    // خودش webp است — فقط آپلود و بازنویسی
    before = after = (await fsp.stat(srcAbs)).size;
  } else {
    before = (await fsp.stat(srcAbs)).size;
    if (before > limitBytes) throw new Error('فایل غیرعادی بزرگ — رد شد');
    let need = false;
    try { await fsp.access(targetAbs); after = (await fsp.stat(targetAbs)).size; } catch { need = true; }
    if (need) { await convertLocal(sharp, srcAbs, targetAbs, quality); after = (await fsp.stat(targetAbs)).size; }
  }

  if (!(await s3Exists(arvanKey))) await s3Put(arvanKey, await fsp.readFile(targetAbs));
  st.counts.bytesBefore += before;
  st.counts.bytesAfter += after;

  let rew = 0;
  for (const old of oldVals) {
    if (old !== targetRel) rew += await rewriteRefs(db, specs, old, targetRel);
  }
  st.counts.dbRewrites += rew;
  st.counts.files += 1;
  return { rel: targetRel, before, after, rewrote: rew };
}

async function markFailed(st, key, e) {
  st.failed = st.failed || {};
  st.failed[key] = e.message.slice(0, 160);
  st.counts.errors = [...st.counts.errors.slice(-49), `${key}: ${e.message}`.slice(0, 200)];
}

/** پردازش یک URL ریموت (باکت قدیمی آروان) */
async function processRemoteItem(ctx, url, isThumb) {
  const { sharp, db, specs, st } = ctx;
  const u = new URL(url);
  const safe = decodeURIComponent(u.pathname).replace(/^\/+/, '').replace(/[^a-zA-Z0-9/._-]/g, '_');
  const stem = safe.replace(IMG_EXT, '');
  const targetRel = `/uploads/migrated/${stem}.webp`;
  const targetAbs = path.join(UPLOADS_DIR, targetRel.replace(/^\//, ''));
  const quality = isThumb ? st.params.thumbQ : st.params.mainQ;
  const arvanKey = targetRel.replace(/^\//, '');

  let after, before = 0;
  const head = await fetch(url, { method: 'HEAD' }).catch(() => null);
  if (head && head.ok) before = Number(head.headers.get('content-length') || 0);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`دانلود HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  before = before || buf.length;
  const webp = await convertBuffer(sharp, buf, quality);
  await fsp.mkdir(path.dirname(targetAbs), { recursive: true });
  await fsp.writeFile(targetAbs, webp);
  after = webp.length;
  if (!(await s3Exists(arvanKey))) await s3Put(arvanKey, webp);
  st.counts.bytesBefore += before;
  st.counts.bytesAfter += after;
  const rew = await rewriteRefs(db, specs, url, targetRel);
  st.counts.dbRewrites += rew;
  st.counts.remote += 1;
  return { rel: targetRel, before, after, rewrote: rew };
}

// ── ساخت اینونتوری (دیسک + DB) ─────────────────────────────────────────────
async function walkImages(dir, base = '') {
  const found = [];
  let entries = [];
  try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return found; }
  for (const e of entries) {
    if (e.name.startsWith('.') || e.name === 'migrated') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) found.push(...(await walkImages(p, '/uploads' + base + '/' + e.name)));
    else if (IMG_EXT.test(e.name)) found.push(('/uploads' + base + '/' + e.name));
  }
  return found;
}

async function buildInventory(ctx) {
  const { db } = ctx;
  const specs = await detectFields(db);
  ctx.specs = specs;
  const vals = await readAllUrlValues(db, specs);
  // نگاشت rel فایل → مجموعهٔ URLهای مطلقی که به آن اشاره می‌کنند
  const relToOlds = new Map();
  const remoteUrls = new Set();
  const relIsThumb = new Map();
  for (const { value, spec, isThumb } of vals) {
    const c = classifyUrl(value);
    if (c.kind === 'file') {
      if (!relToOlds.has(c.rel)) relToOlds.set(c.rel, new Set());
      if (value !== c.rel) relToOlds.get(c.rel).add(value);
      if (isThumb) relIsThumb.set(c.rel, true);
    } else if (c.kind === 'remote') {
      remoteUrls.add(value);
      if (isThumb) relIsThumb.set(value, true);
    }
  }
  const diskFiles = (await walkImages(UPLOADS_DIR)).filter((r) => !r.startsWith('/uploads/.test'));
  const files = [...new Set([...diskFiles, ...relToOlds.keys()])];
  ctx.inv = {
    files,
    relToOlds: Object.fromEntries([...relToOlds].map(([r, s]) => [r, [...s]])),
    relIsThumb: [...relIsThumb.keys()],
    remoteUrls: [...remoteUrls],
    builtAt: Date.now(),
  };
  ctx.st.inv = ctx.inv;
  return ctx.inv;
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
  const { sharp, MongoClient } = await loadDeps();
  if (!MongoClient) return fail('MONGO_MISSING', 'درایور mongodb در node_modules بک‌اند نیست.');
  const st = await loadState();
  const ctx = { sharp, st, db: null, specs: null, inv: st.inv };

  if (args.mode === 'params') {
    if (args.mainQ) st.params.mainQ = Math.max(10, Math.min(100, args.mainQ));
    if (args.thumbQ) st.params.thumbQ = Math.max(10, Math.min(100, args.thumbQ));
    await saveState(st);
    return out({ ok: true, params: st.params });
  }

  const { client, db } = await connectMongo(MongoClient);
  ctx.db = db;
  try {
    if (args.mode === 'status') {
      if (!ctx.inv || Date.now() - (ctx.inv.builtAt || 0) > 120_000) await buildInventory(ctx);
      const doneFiles = ctx.inv.files.filter((r) => st.done[r]).length;
      const doneRemote = ctx.inv.remoteUrls.filter((u) => st.done[u]).length;
      return out({
        ok: true,
        params: st.params,
        counts: st.counts,
        collections: (ctx.specs || []).map((s) => `${s.coll}.${s.field}${s.arr ? '[]' : ''}`),
        totalFiles: ctx.inv.files.length,
        doneFiles,
        totalRemote: ctx.inv.remoteUrls.length,
        doneRemote,
        finishedAt: st.finishedAt,
      });
    }

    if (args.mode === 'test') {
      // آخرین آگهی دیتابیس — تبدیل بدون تغییر DB؛ فقط آپلود تست به آروان
      const coll = db.collection('Product');
      let last = await coll.find({}).sort({ createdAt: -1 }).limit(1).next();
      if (!last) last = await coll.find({}).sort({ _id: -1 }).limit(1).next();
      if (!last) return fail('NO_PRODUCT', 'هیچ آگهی در دیتابیس نیست.');
      const photos = Array.isArray(last.photos) ? last.photos : [];
      const thumbs = Array.isArray(last.photoThumbs ?? last.photo_thumbs) ? (last.photoThumbs ?? last.photo_thumbs) : [];
      async function testOne(url, quality) {
        const c = classifyUrl(url);
        if (c.kind === 'external') return null;
        let buf, before;
        if (c.kind === 'file') {
          const abs = path.join(UPLOADS_DIR, c.rel.replace(/^\//, ''));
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
          reductionPct: Math.round((1 - webp.length / before) * 100),
          quality,
        };
      }
      const main = photos[0] ? await testOne(photos[0], st.params.mainQ) : null;
      const thumb = thumbs[0] ? await testOne(thumbs[0], st.params.thumbQ) : null;
      return out({
        ok: true,
        product: { id: String(last._id), title: last.title || last.name || '' },
        params: st.params,
        main,
        thumb,
      });
    }

    if (args.mode === 'sync' && args.path) {
      if (!/^\/uploads\/[\w\-./]+\.(webp|jpe?g|png)$/i.test(args.path) || args.path.includes('..')) {
        return fail('BAD_PATH', 'مسیر فایل نامعتبر است.');
      }
      await buildInventory(ctx);
      const rel = args.path;
      const oldVals = [rel, `https://imach.ir${rel}`, `http://imach.ir${rel}`, `https://www.imach.ir${rel}`];
      const r = await processFileItem(ctx, rel, false, oldVals);
      await saveState(st);
      return out({ ok: true, result: r });
    }

    if (args.mode === 'batch') {
      if (!ctx.inv) await buildInventory(ctx);
      const processed = [];
      let idx = 0;
      outer:
      for (const rel of ctx.inv.files) {
        if (st.done[rel] || (st.failed && st.failed[rel])) continue;
        if (processed.length >= args.limit) break;
        try {
          const oldVals = [rel, ...(ctx.inv.relToOlds[rel] || [])];
          const isThumb = ctx.inv.relIsThumb.includes(rel);
          const r = await processFileItem(ctx, rel, isThumb, oldVals);
          processed.push({ rel: r.rel, before: r.before, after: r.after, reduction: r.before ? Math.round((1 - r.after / r.before) * 100) : 0 });
          st.done[rel] = 1;
          await saveState(st);
        } catch (e) {
          await markFailed(st, rel, e);
          await saveState(st);
        }
      }
      for (const u of ctx.inv.remoteUrls) {
        if (st.done[u] || (st.failed && st.failed[u])) continue;
        if (processed.length >= args.limit) break;
        try {
          const r = await processRemoteItem(ctx, u, ctx.inv.relIsThumb.includes(u));
          processed.push({ rel: r.rel, before: r.before, after: r.after, reduction: Math.round((1 - r.after / r.before) * 100) });
          st.done[u] = 1;
          await saveState(st);
        } catch (e) {
          await markFailed(st, u, e);
          await saveState(st);
        }
      }

      // همه پردازش شد؟ اینونتوری تازه بگیر (فایل‌های جدید ایمپورت/آپلود)
      let finished = false;
      const remaining = ctx.inv.files.filter((r) => !st.done[r] && !(st.failed && st.failed[r])).length
        + ctx.inv.remoteUrls.filter((u) => !st.done[u] && !(st.failed && st.failed[u])).length;
      if (remaining === 0 && processed.length === 0) {
        await buildInventory(ctx);
        const rem2 = ctx.inv.files.filter((r) => !st.done[r] && !(st.failed && st.failed[r])).length
          + ctx.inv.remoteUrls.filter((u) => !st.done[u] && !(st.failed && st.failed[u])).length;
        if (rem2 === 0) { finished = true; st.finishedAt = Date.now(); await saveState(st); }
      }
      const failedCount = Object.keys(st.failed || {}).length;
      const total = ctx.inv.files.length + ctx.inv.remoteUrls.length;
      const doneCount = ctx.inv.files.filter((r) => st.done[r]).length + ctx.inv.remoteUrls.filter((u) => st.done[u]).length;
      return out({
        ok: true,
        processed,
        processedCount: processed.length,
        doneCount,
        total,
        failedCount,
        remaining: total - doneCount - failedCount,
        finished,
        errors: st.counts.errors.slice(-8),
        counts: st.counts,
      });
    }

    return fail('BAD_MODE', `حالت ناشناخته: ${args.mode}`);
  } finally {
    await client.close().catch(() => {});
  }
}

main().catch((e) => fail('CRASH', e?.message || String(e)));
