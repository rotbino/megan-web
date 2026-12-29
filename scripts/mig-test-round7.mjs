#!/usr/bin/env node
/**
 * ── تست سرتاسری موتور مهاجرت آروان — دور ۷ (آینهٔ کامل پوشهٔ کاربر) ──────────────
 * خواستهٔ صریح مالک: «از اولین کاربر شروع کن؛ فولدرش را پیدا کن؛ تمام تصاویرِ آن
 * فولدر — ارجاع‌دار یا نه — با همان ساختار، بعد از تبدیل WebP به آروان بفرست».
 *
 * سناریو = پروداکشنِ نیمه‌کارهٔ واقعی + شرایط جدید:
 *   • state دور ۵ (engineVersion ۵، checkpoint کاربر ۲، stopped) → ارتقای موتور
 *     باید از «کاربر اول» شروع کند — نه از checkpoint.
 *   • باکت از قبل دو گونه آبجکت دارد (شبیه باکت واقعی آروان):
 *       – a1.webp سالم با content-type image/webp → نباید دوباره PUT شود.
 *       – av2.webp «legacy» (octet-stream، فرمت خام) → باید با PUT تازه تعمیم شود.
 *   • فایل‌های بی‌ارجاع DB در فولدر کاربر: EXTRA.jpg (گالری) و relateds/r1.jpg →
 *     باید به آروان بروند (دیسک‌محور — باکت = آینهٔ کامل پوشه).
 *
 * ادعاها:
 *   ۱) finished + state.engineVersion = ۷ + شروع از کاربر اول (کلیدهای u1 اول).
 *   ۲) فایل بی‌ارجاع EXTRA و relateds/r1 هم در باکت‌اند (آینهٔ پوشه).
 *   ۳) بازنویسی DB: فایل‌های u1/u2 نسبی .webp؛ آواتار سالم u1 دست‌نخورده.
 *   ۴) تعمیر content-type: PUT تازهٔ av2.webp با ct=image/webp در رویدادها.
 *   ۵) آبجکت سالم (a1.webp) دوباره PUT نمی‌شود.
 *   ۶) idempotent: اجرای دوباره → هیچ PUT جدید.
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
const TMP = path.join(WEB, 'scripts', 'migtest-tmp7');

const U = (n) => `a${String(n).padStart(23, '0')}`;
const F = (n) => `f${String(n).padStart(23, '0')}`;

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
const events = () => { try { return readFileSync(path.join(TMP, 's3-events.log'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };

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

// ══ سناریو ═══════════════════════════════════════════════════════════════════
async function buildScenario() {
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });

  const u1 = U(1), u2 = U(2);
  // دیسک — فولدر کاربر ۱: آواتار + گالری (ارجاع‌دار) + EXTRA و relateds (بی‌ارجاع)
  await put(`/uploads/users/${u1}/avatars/avatar/a1.jpg`, await jpg());
  await put(`/uploads/users/${u1}/products/101/gallery/p1.jpg`, await jpg(200, 150));
  await put(`/uploads/users/${u1}/products/101/gallery/p1.jpg.thumb.jpg`, await jpg(60, 45));
  await put(`/uploads/users/${u1}/products/101/gallery/EXTRA.jpg`, await jpg(180, 130)); // بی‌ارجاع DB!
  await put(`/uploads/users/${u1}/relateds/r1.jpg`, await jpg(90, 70)); // زیرپوشهٔ دیگر، بی‌ارجاع!
  // دیسک — فولدر کاربر ۲
  await put(`/uploads/users/${u2}/avatars/avatar/av2.jpg`, await jpg());
  await put(`/uploads/users/${u2}/products/201/gallery/q1.jpg`, await jpg(220, 160));

  const db = {
    users: [
      // کاربر ۱ قبلاً «آواتارش» مهاجرت شده (موتور قدیمی) — نسبتش .webp است
      { _id: { $oid: u1 }, userName: 'u1', avatar_url: `/uploads/users/${u1}/avatars/avatar/a1.webp` },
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

  // باکت از قبل — شبیه باکت واقعی آروان امروز (۲۲۹۹ آواتار):
  //  • آواتار سالمٔ کاربر ۱ با content-type درست → نباید دوباره PUT شود.
  //  • آواتار کاربر ۲ «legacy» octet-stream (فرمت خام) → باید تعمیم شود.
  const healthyWebp = await jpg(64, 48);
  const legacyWebp = await jpg(64, 48);
  writeFileSync(path.join(TMP, 'mock-bucket.json'), JSON.stringify({
    [`uploads/users/${u1}/avatars/avatar/a1.webp`]: { b64: healthyWebp.toString('base64'), ct: 'image/webp' },
    [`uploads/users/${u2}/avatars/avatar/av2.webp`]: legacyWebp.toString('base64'), // legacy خام = octet-stream
  }));

  // state دور ۵ نیمه‌کاره — مثل سرور واقعی: checkpoint روی کاربر ۲ و ایستاده.
  writeFileSync(path.join(TMP, 'state.json'), JSON.stringify({
    version: 2,
    params: { mainQ: 78, thumbQ: 62 },
    counts: { files: 2, remote: 0, docs: 2, bytesBefore: 340, bytesAfter: 98, dbRewrites: 2, errors: [] },
    failed: {},
    finishedAt: null,
    userStopped: true,
    run: { pid: 99999, phase: 'stopped', stage: 'users', startedAt: Date.now() - 3600_000, lastAt: Date.now() - 60_000, current: null, sweeps: 0, scanned: 2, images: 2, colls: {} },
    checkpoint: { user: u2 },
  }));
}

// ══ اجرا + ادعاها ═══════════════════════════════════════════════════════════════
console.log('══ آزمون دور ۷: آینهٔ کامل پوشهٔ کاربر — از کاربر اول، دیسک‌محور ══');
await buildScenario();
{
  const p = runEngine(['daemon']);
  let tail = '';
  p.stderr.on('data', (b) => { tail += b.toString(); if (tail.length > 6000) tail = tail.slice(-4000); });
  p.stdout.on('data', (b) => { tail += b.toString(); });

  const st = await waitState((s) => s.run?.phase === 'finished' || s.run?.phase === 'crashed');
  await sleep(300);

  const bucket = readBucket();
  const db = readDb();
  const u1 = U(1), u2 = U(2);
  const file = (id) => db.files.find((f) => (f._id?.$oid || f._id) === id);
  const user = (id) => db.users.find((f) => (f._id?.$oid || f._id) === id);

  assert(st.run?.phase === 'finished', `فاز نهایی: finished (${st.run?.phase})`);
  assert(st.engineVersion === 7, `state.engineVersion = ۷ (${st.engineVersion})`);

  // ۱) آینهٔ پوشه: فایل‌های بی‌ارجاع هم در باکت‌اند — «تمام تصاویرِ فولدر»
  assert(`uploads/users/${u1}/products/101/gallery/EXTRA.webp` in bucket, 'فایل بی‌ارجاع EXTRA (گالری) هم به آروان رفت');
  assert(`uploads/users/${u1}/relateds/r1.webp` in bucket, 'زیرپوشهٔ بی‌ارجاع relateds/r1 هم رفت (ساختار فولدر عیناً حفظ شد)');
  // گالری ارجاع‌دار + تامبنیل
  assert(`uploads/users/${u1}/products/101/gallery/p1.webp` in bucket, 'گالری کاربر ۱ (ارجاع‌دار) در باکت');
  assert(`uploads/users/${u1}/products/101/gallery/p1.jpg.thumb.webp` in bucket, 'تامبنیل گالری کاربر ۱ در باکت');
  assert(`uploads/users/${u2}/products/201/gallery/q1.webp` in bucket, 'گالری کاربر ۲ در باکت');
  assert(`uploads/users/${u2}/avatars/avatar/av2.webp` in bucket, 'آواتار کاربر ۲ در باکت');

  // ۲) بازنویسی DB
  assert(file(F(1)).url === `/uploads/users/${u1}/products/101/gallery/p1.webp`, 'DB فایل کاربر ۱ بازنویسی شد');
  assert(file(F(1)).thumb_url === `/uploads/users/${u1}/products/101/gallery/p1.jpg.thumb.webp`, 'تامبنیل فایل کاربر ۱ بازنویسی شد');
  assert(user(u2).avatar_url === `/uploads/users/${u2}/avatars/avatar/av2.webp`, 'آواتار کاربر ۲ نسبی .webp شد');
  assert(user(u1).avatar_url === `/uploads/users/${u1}/avatars/avatar/a1.webp`, 'آواتار سالم کاربر ۱ دست‌نخورده ماند');

  // ۳) تعمیر content-type: av2.webp (legacy octet-stream) دوباره PUT شد با ct درست
  const evs = events();
  const repair = evs.find((e) => e.key === `uploads/users/${u2}/avatars/avatar/av2.webp`);
  assert(!!repair, 'PUT تعمیر برای av2.webp (legacy octet-stream) ثبت شد');
  assert(repair && repair.ct === 'image/webp', `PUT تعمیر با content-type image/webp (${repair?.ct})`);
  // ۴) آبجکت سالم (a1.webp) دوباره PUT نشد
  assert(!evs.some((e) => e.key === `uploads/users/${u1}/avatars/avatar/a1.webp`), 'آبجکت سالم a1.webp دوباره PUT نشد');

  // ۵) ترتیب: همهٔ کلیدهای u1 قبل از اولین کلید u2 (شروع از کاربر اول با وجود checkpoint قدیمی)
  const firstU2 = evs.findIndex((e) => e.key.includes(`/users/${u2}/`));
  const lastU1 = evs.map((e, i) => (e.key.includes(`/users/${u1}/`) ? i : -1)).filter((i) => i >= 0).pop();
  assert(firstU2 > -1 && lastU1 > -1 && lastU1 < firstU2, `ترتیب: آخرین کلید u1 (#${lastU1}) قبل از اولین کلید u2 (#${firstU2}) — شروع از کاربر اول`);

  // ۶) آینه در لاگ دیمن دیده می‌شود
  assert(tail.includes(`آینهٔ پوشه`), 'لاگ دیمن: «آینهٔ پوشه» دیده شد');

  // ۷) idempotent: اجرای دوباره بعد از پایان → هیچ PUT جدید
  const before = putCount();
  const p2 = runEngine(['daemon']);
  await new Promise((r) => p2.on('close', r));
  await sleep(200);
  assert(putCount() === before, `اجرای دوباره: بدون PUT جدید (${before} → ${putCount()})`);
  const st3 = JSON.parse(readFileSync(path.join(TMP, 'state.json'), 'utf8'));
  assert(st3.run?.phase === 'finished', 'باز اجرا: باز هم finished');
}
await new Promise((r) => setTimeout(r, 300));

console.log(failures === 0 ? '\n☑ دور ۷ سبز — آینهٔ کامل پوشهٔ کاربر، تعمیر content-type، idempotent' : `\n☒ ${failures} ادعای شکست`);
process.exit(failures === 0 ? 0 : 1);
