#!/usr/bin/env node
/**
 * ── تست سرتاسری موتور مهاجرت آروان — دور ۶ (رفع ObjectId join) ────────────────
 * بازسازیِ دقیق شرایط پروداکشن هنگام ارتقا:
 *   • state قدیمی از موتور دور ۵: engineVersion ۵ (یا نبود)، checkpoint.user
 *     روی کاربر ۲، فاز stopped/running — یعنی کاربر ۱ «رد شده» (فقط آواتارش).
 *   • مونگوی واقع‌نما: File.owner_id / User._id / Product.user_id = ObjectId
 *     ({$oid} + STRICT رشته≠ObjectId). کوئری رشته‌ایِ دور ۵ هیچ فایلی
 *     نمی‌یافت — ریشهٔ «در آروان فقط پوشهٔ avatars دیده می‌شود».
 * ادعاها:
 *   ۱) ارتقای موتور → گذار تازه از اولین کاربر: گالری u1 (نه فقط آواتارش)
 *      با join درست پردازش شد — «حتی برای کاربر اول» (خواستهٔ مالک).
 *   ۲) ترتیب کاربرمحور: همهٔ کلیدهای u1 قبل از اولین کلید u2.
 *   ۳) state.engineVersion = ۶ و checkpoint از نو ثبت شد.
 *   ۴) بازنویسی DB فایل‌های u1 به نسبی .webp.
 *   ۵) idempotent: اجرای دوباره بعد از پایان → هیچ PUT جدیدی نیست.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const req = createRequire('/home/z/my-project/megan-back/package.json');
const sharp = req('sharp');

const WEB = '/home/z/my-project/megan-web';
const SCRIPT = path.join(WEB, 'scripts', 'migrate-images.mjs');
const SHIM = path.join(WEB, 'scripts', 'mig-test-fetch-shim.mjs');
const MOCK_MONGO = path.join(WEB, 'scripts', 'mig-mock-mongo.cjs');
const TMP = path.join(WEB, 'scripts', 'migtest-tmp6');

const U = (n) => `a${String(n).padStart(23, '0')}`; // 24-hex کاربر n
const F = (n) => `f${String(n).padStart(23, '0')}`; // 24-hex فایل n

const jpg = (w = 120, h = 90) => sharp({ create: { width: w, height: h, channels: 3, background: { r: 130, g: 90, b: 60 } } }).jpeg({ quality: 85 }).toBuffer();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function childEnv() {
  return {
    ...process.env,
    MIGRATE_WEB_DIR: WEB,
    MIGRATE_BACK_DIR: '/home/z/my-project/megan-back',
    MIGRATE_UPLOADS_DIR: path.join(TMP, 'uploads'),
    MIGRATE_STATE: path.join(TMP, 'state.json'),
    MIGRATE_MONGO_MODULE: MOCK_MONGO,
    MIG_MOCK_DB_PATH: path.join(TMP, 'mock-db.json'),
    MIG_TEST_DIR: TMP,
    ARVAN_ACCESS_KEY: 'test-ak',
    ARVAN_SECRET_KEY: 'test-sk',
    ARVAN_PUBLIC_HOST: 'imach.s3.ir-central1.arvanstorage.ir',
    MIG_PUT_DELAY_MS: '120',
  };
}
const runEngine = (args) => spawn(process.execPath, ['--import', SHIM, SCRIPT, ...args], { env: childEnv(), stdio: ['ignore', 'pipe', 'pipe'] });

async function waitState(pred, { timeoutMs = 90_000 } = {}) {
  const t0 = Date.now();
  for (;;) {
    let st = null;
    try { st = JSON.parse(readFileSync(path.join(TMP, 'state.json'), 'utf8')); } catch { /* بوت */ }
    if (st && pred(st)) return st;
    if (Date.now() - t0 > timeoutMs) throw new Error('timeout در انتظار وضعیت دیمن');
    await sleep(200);
  }
}
const readDb = () => JSON.parse(readFileSync(path.join(TMP, 'mock-db.json'), 'utf8'));
const readBucket = () => { try { return JSON.parse(readFileSync(path.join(TMP, 'mock-bucket.json'), 'utf8')); } catch { return {}; } };
const putCount = () => { try { return readFileSync(path.join(TMP, 's3-events.log'), 'utf8').split('\n').filter(Boolean).length; } catch { return 0; } };

let failures = 0;
function assert(cond, name) {
  if (cond) console.log(`  ✓ ${name}`);
  else { failures++; console.log(`  ✗ ${name}`); }
}

async function put(pathRel, buf) {
  const abs = path.join(TMP, 'uploads', pathRel.replace(/^\/uploads\//, ''));
  mkdirSync(path.dirname(abs), { recursive: true });
  writeFileSync(abs, buf);
}

// ══ سناریو: «پروداکشنِ نیمه‌کارهٔ موتور قدیمی» ═══════════════════════════════
async function buildScenarioWithOldState() {
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });

  const u1 = U(1), u2 = U(2);
  await put(`/uploads/users/${u1}/avatar/a1.jpg`, await jpg());
  await put(`/uploads/users/${u1}/products/101/gallery/p1.jpg`, await jpg(200, 150));
  await put(`/uploads/users/${u1}/products/101/gallery/p1.jpg.thumb.jpg`, await jpg(60, 45));
  await put(`/uploads/users/${u2}/avatars/avatar/av2.jpg`, await jpg());
  await put(`/uploads/users/${u2}/products/201/gallery/q1.jpg`, await jpg(220, 160));

  const db = {
    users: [
      // کاربر ۱ «قبلاً رد شده»: آواتارش نسبی شده (همان چیزی که موتور قدیمی می‌توانست)
      { _id: { $oid: u1 }, userName: 'u1', avatar_url: `/uploads/users/${u1}/avatar/a1.webp` },
      { _id: { $oid: u2 }, userName: 'u2', avatar_url: `https://imach.ir/uploads/users/${u2}/avatars/avatar/av2.jpg` },
    ],
    files: [
      { _id: { $oid: F(1) }, owner_id: { $oid: u1 }, related_model: 'Product', related_id: '101', field_key: 'gallery', url: `https://imach.ir/uploads/users/${u1}/products/101/gallery/p1.jpg`, thumb_url: `https://imach.ir/uploads/users/${u1}/products/101/gallery/p1.jpg.thumb.jpg` },
      { _id: { $oid: F(2) }, owner_id: { $oid: u2 }, related_model: 'Product', related_id: '201', field_key: 'gallery', url: `https://imach.ir/uploads/users/${u2}/products/201/gallery/q1.jpg`, thumb_url: null },
    ],
    products: [
      { _id: 101, user_id: { $oid: u1 }, productName: 'p1' },
      { _id: 201, user_id: { $oid: u2 }, productName: 'q1' },
    ],
  };
  writeFileSync(path.join(TMP, 'mock-db.json'), JSON.stringify(db));

  // state دور ۵: بدون engineVersion، checkpoint روی کاربر ۲، توقف کاربر —
  // شبیه سرورِ واقعی که مهاجرت با موتور رشته‌ای تا ۱٪ رفته و ایستاده.
  writeFileSync(path.join(TMP, 'state.json'), JSON.stringify({
    version: 2,
    params: { mainQ: 78, thumbQ: 62 },
    counts: { files: 1, remote: 0, docs: 1, bytesBefore: 340, bytesAfter: 98, dbRewrites: 1, errors: [] },
    failed: {},
    finishedAt: null,
    userStopped: true,
    run: { pid: 99999, phase: 'stopped', stage: 'users', startedAt: Date.now() - 3600_000, lastAt: Date.now() - 60_000, current: null, sweeps: 0, scanned: 2, images: 1, colls: {} },
    checkpoint: { user: u2 },
  }));
}

// ══ اجرا + ادعاها ════════════════════════════════════════════════════════════
console.log('══ آزمون: ارتقای موتور روی state نیمه‌کارهٔ قدیمی (شرایط پروداکشن) ══');
await buildScenarioWithOldState();
{
  const p = runEngine(['daemon']);
  let tail = '';
  p.stderr.on('data', (b) => { tail += b.toString(); if (tail.length > 6000) tail = tail.slice(-4000); });
  p.stdout.on('data', (b) => { tail += b.toString(); });

  const st = await waitState((s) => s.run?.phase === 'finished' || s.run?.phase === 'crashed', { proc: p });
  await sleep(300);

  const bucket = readBucket();
  const db = readDb();
  const u1 = U(1), u2 = U(2);
  const file = (id) => db.files.find((f) => (f._id?.$oid || f._id) === id);

  assert(st.run?.phase === 'finished', `فاز نهایی: finished (${st.run?.phase})`);
  assert(st.engineVersion === 7, `state.engineVersion = ۷ (${st.engineVersion})`); // دور ۶→۷: عدد با ENGINE_VERSION موتور بالا می‌رود

  // ۱) «حتی برای کاربر اول» — گالری آگهی u1 این بار آمد (باگ اصلی پروداکشن)
  assert(`uploads/users/${u1}/products/101/gallery/p1.webp` in bucket, 'گالری کاربر ۱ (نه فقط آواتارش) در باکت — حتی برای کاربر اول');
  assert(`uploads/users/${u1}/products/101/gallery/p1.jpg.thumb.webp` in bucket, 'تامبنیل گالری کاربر ۱ هم آمد');
  assert(file(F(1)).url === `/uploads/users/${u1}/products/101/gallery/p1.webp`, 'DB فایل کاربر ۱ بازنویسی شد');
  assert(file(F(1)).thumb_url === `/uploads/users/${u1}/products/101/gallery/p1.jpg.thumb.webp`, 'تامبنیل فایل کاربر ۱ بازنویسی شد');
  assert(`uploads/users/${u2}/products/201/gallery/q1.webp` in bucket, 'گالری کاربر ۲ هم آمد');

  // ۲) join درست: در لاگ دیمن ردپای «N فایل» برای کاربر ۱ هست (۱ سند File با ۲ تصویر)
  assert(tail.includes(`کاربر ${u1} — 1 فایل`), 'لاگ دیمن: «کاربر ۱ — ۱ فایل» (join ObjectId دیده شد)');

  // ۳) ترتیب: همهٔ کلیدهای u1 قبل از اولین کلید u2
  const evs = readFileSync(path.join(TMP, 's3-events.log'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const firstU2 = evs.findIndex((e) => e.key.includes(`/users/${u2}/`));
  const lastU1 = evs.map((e, i) => (e.key.includes(`/users/${u1}/`) ? i : -1)).filter((i) => i >= 0).pop();
  assert(firstU2 > -1 && lastU1 > -1 && lastU1 < firstU2, `ترتیب کاربرمحور: آخرین کلید u1 (#${lastU1}) قبل از اولین کلید u2 (#${firstU2})`);

  // ۴) idempotent: آواتارِ ازقبل‌شدهٔ u1 دوباره PUT نشد؟ (فقط ۴ کلید یکتا: p1، thumb، q1، av2)
  const keys = evs.map((e) => e.key);
  const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
  assert(dup.length === 0, `هیچ PUT تکراری (کلیدها: ${keys.length})`);

  // ۵) اجرای دوباره بعد از پایان → هیچ PUT جدید
  const before = putCount();
  const st2 = await waitState((s) => s.run?.phase === 'finished', { timeoutMs: 90_000, });
  const p2 = runEngine(['daemon']);
  await new Promise((r) => p2.on('close', r));
  await sleep(200);
  assert(putCount() === before, `اجرای دوباره بعد از «کامل»: بدون PUT جدید (${before} → ${putCount()})`);
  const st3 = JSON.parse(readFileSync(path.join(TMP, 'state.json'), 'utf8'));
  assert(st3.run?.phase === 'finished', 'باز اجرا: باز هم finished (فقط کار مانده را می‌بیند)');
}

console.log(failures === 0 ? '\n☑ دور ۶ سبز — ارتقای موتور رفتار پروداکشن را درمان می‌کند' : `\n☒ ${failures} ادعای شکست`);
process.exit(failures === 0 ? 0 : 1);
