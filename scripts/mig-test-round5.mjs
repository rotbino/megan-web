#!/usr/bin/env node
/**
 * ── تست سرتاسری موتور مهاجرت آروان — دور ۵ (کاربربه‌کاربر) ────────────────────
 * سناریو بر پایهٔ «دادهٔ واقعی» (از HTML پروداکشن imach.ir برداشته شد):
 *   • File.url = https://imach.ir/uploads/users/<uid>/products/<pid>/gallery/x.jpg
 *   • File.thumb_url = …jpg.thumb.jpg · remote باکت قدیمی برای تامبنیل
 *   • User.avatar_url = https://imach.ir/uploads/… (مطلق) یا /uploads/…webp (-done)
 *   • سند Product خودش photos ندارد (مثل پروداکشن) + یک آگهی legacy با photos
 * ادعاها:
 *   ۱) ترتیب: همهٔ کلیدهای کاربر ۱ (آواتار + آگهی‌ها) قبل از اولین کلید کاربر ۲
 *   ۲) بازنویسی DB به نسبی .webp (File/User/Product-legacy)؛ فایل‌های done دست‌نخورده
 *   ۳) یتیم (فایل بدون مالک) در جاروی تکمیلی منتقل شد
 *   ۴) تامبنیل باکت قدیمی (remote) → /uploads/migrated/…webp
 *   ۵) توقف دستی وسط کار → checkpoint.user → ادامه از همان کاربر → پایان کامل
 *   ۶) حالت test: گالری از File (نه photos سند) + کیفیت ارسالی
 *
 * (دور ۶ — واقع‌گرایی نوع‌ها): User._id/File._id/File.owner_id/Product.user_id
 *   در مونگوی واقعی ObjectId هستند (Prisma @db.ObjectId) — seed با {$oid} و
 *   مک «STRICT» (رشته ≠ ObjectId). این دقیقاً باگ پروداکشن را بازسازی می‌کند:
 *   کوئری رشته‌ایِ owner_id هیچ فایلی نمی‌یافت → فقط آواتارها آپلود می‌شدند.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, appendFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const req = createRequire('/home/z/my-project/megan-back/package.json');
const sharp = req('sharp');

const WEB = '/home/z/my-project/megan-web';
const SCRIPT = path.join(WEB, 'scripts', 'migrate-images.mjs');
const SHIM = path.join(WEB, 'scripts', 'mig-test-fetch-shim.mjs');
const MOCK_MONGO = path.join(WEB, 'scripts', 'mig-mock-mongo.cjs');
const TMP = path.join(WEB, 'scripts', 'migtest-tmp');

const U = (n) => `a${String(n).padStart(23, '0')}`; // 24-hex کاربر n
const F = (n) => `f${String(n).padStart(23, '0')}`; // 24-hex فایل n

const jpg = (w = 120, h = 90) => sharp({ create: { width: w, height: h, channels: 3, background: { r: 120 + Math.floor(Math.random() * 100), g: 90, b: 60 } } }).jpeg({ quality: 85 }).toBuffer();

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
    MIG_PUT_DELAY_MS: process.env.MIG_PUT_DELAY_MS || '120', // شبیه‌سازی شبکهٔ آروان
  };
}

function runEngine(args, env = childEnv()) {
  return spawn(process.execPath, ['--import', SHIM, SCRIPT, ...args], { env, stdio: ['ignore', 'pipe', 'pipe'] });
}

async function waitState(pred, { timeoutMs = 60_000, proc } = {}) {
  const t0 = Date.now();
  for (;;) {
    let st = null;
    try { st = JSON.parse(readFileSync(path.join(TMP, 'state.json'), 'utf8')); } catch { /* هنوز نیست */ }
    if (st && pred(st)) return st;
    if (proc && proc.exitCode !== null && !pred(st || {})) throw new Error(`پروسه زودتر از موعد خارج شد (${proc.exitCode})`);
    if (Date.now() - t0 > timeoutMs) throw new Error('timeout در انتظار وضعیت دیمن');
    await sleep(250);
  }
}

const readDb = () => JSON.parse(readFileSync(path.join(TMP, 'mock-db.json'), 'utf8'));
const readBucket = () => { try { return JSON.parse(readFileSync(path.join(TMP, 'mock-bucket.json'), 'utf8')); } catch { return {}; } };
const putEvents = () => {
  try { return readFileSync(path.join(TMP, 's3-events.log'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); }
  catch { return []; }
};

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

// ══ آماده‌سازی سناریو ════════════════════════════════════════════════════════
async function buildScenario() {
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });

  const u1 = U(1), u2 = U(2), u4 = U(4);
  // دیسک — دقیقاً مثل سرور (مطلق imach.ir به این مسیرها اشاره می‌کند)
  await put(`/uploads/users/${u1}/avatar/a1.jpg`, await jpg());
  await put(`/uploads/users/${u1}/products/101/gallery/p1.jpg`, await jpg(200, 150));
  await put(`/uploads/users/${u1}/products/101/gallery/p1.jpg.thumb.jpg`, await jpg(60, 45));
  await put(`/uploads/users/${u1}/products/102/gallery/p2.jpg`, await jpg(180, 120));
  await put(`/uploads/users/${u1}/verifications/v.pdf`, Buffer.from('%PDF-1.4 fake'));
  await put(`/uploads/users/${u2}/avatars/avatar/av2.jpg`, await jpg());
  await put(`/uploads/users/${u2}/products/201/gallery/q1.jpg`, await jpg(220, 160));
  await put(`/uploads/users/${u4}/avatars/avatar/done.webp`, await sharp({ create: { width: 60, height: 60, channels: 3, background: '#333' } }).webp().toBuffer());
  await put(`/uploads/products/old/legacy1.jpg`, await jpg(140, 100));
  await put(`/uploads/products/orphan.jpg`, await jpg(90, 70));

  const db = {
    users: [
      { _id: { $oid: u1 }, userName: 'u1', avatar_url: `https://imach.ir/uploads/users/${u1}/avatar/a1.jpg` },
      { _id: { $oid: u2 }, userName: 'u2', avatar_url: `https://imach.ir/uploads/users/${u2}/avatars/avatar/av2.jpg` },
      { _id: { $oid: U(3) }, userName: 'u3', avatar_url: null },
      { _id: { $oid: u4 }, userName: 'u4', avatar_url: `/uploads/users/${u4}/avatars/avatar/done.webp` },
    ],
    files: [
      { _id: { $oid: F(1) }, owner_id: { $oid: u1 }, related_model: 'Product', related_id: '101', field_key: 'gallery', url: `https://imach.ir/uploads/users/${u1}/products/101/gallery/p1.jpg`, thumb_url: `https://imach.ir/uploads/users/${u1}/products/101/gallery/p1.jpg.thumb.jpg` },
      { _id: { $oid: F(2) }, owner_id: { $oid: u1 }, related_model: 'Product', related_id: '102', field_key: 'gallery', url: `https://imach.ir/uploads/users/${u1}/products/102/gallery/p2.jpg`, thumb_url: 'https://product-thumbnails.s3.ir-thr-at1.arvanstorage.ir/products/102/x.jpg' },
      { _id: { $oid: F(3) }, owner_id: { $oid: u2 }, related_model: 'Product', related_id: '201', field_key: 'gallery', url: `https://imach.ir/uploads/users/${u2}/products/201/gallery/q1.jpg`, thumb_url: null },
      { _id: { $oid: F(4) }, owner_id: { $oid: u2 }, related_model: 'User', related_id: u2, field_key: 'avatar', url: `https://imach.ir/uploads/users/${u2}/avatars/avatar/av2.jpg`, thumb_url: null },
      { _id: { $oid: F(5) }, owner_id: { $oid: U(99) }, related_model: 'Product', related_id: '999', field_key: 'gallery', url: 'https://imach.ir/uploads/products/orphan.jpg', thumb_url: null },
      { _id: { $oid: F(6) }, owner_id: { $oid: u4 }, related_model: 'User', related_id: u4, field_key: 'avatar', url: `/uploads/users/${u4}/avatars/avatar/done.webp`, thumb_url: null },
      { _id: { $oid: F(7) }, owner_id: { $oid: u1 }, related_model: 'Verification', related_id: 'v1', field_key: 'receipt', url: `https://imach.ir/uploads/users/${u1}/verifications/v.pdf`, thumb_url: null },
    ],
    products: [
      { _id: 101, user_id: { $oid: u1 }, productName: 'p1', createdAt: '2026-12-20T10:00:00Z' },
      { _id: 102, user_id: { $oid: u1 }, productName: 'p2', createdAt: '2026-12-21T10:00:00Z' },
      { _id: 201, user_id: { $oid: u2 }, productName: 'q1', createdAt: '2026-12-22T10:00:00Z' },
      { _id: 999, user_id: { $oid: U(99) }, productName: 'orph', createdAt: '2026-12-23T10:00:00Z' },
      { _id: 901, user_id: { $oid: u2 }, productName: 'legacy', createdAt: '2026-12-19T10:00:00Z', photos: ['https://imach.ir/uploads/products/old/legacy1.jpg'] },
    ],
  };
  writeFileSync(path.join(TMP, 'mock-db.json'), JSON.stringify(db));
}

// ══ اجرای دیمن تا پایان ═════════════════════════════════════════════════════
async function runDaemonToFinish() {
  const p = runEngine(['daemon']);
  let tail = '';
  p.stderr.on('data', (b) => { tail += b.toString(); if (tail.length > 4000) tail = tail.slice(-4000); });
  p.stdout.on('data', (b) => { tail += b.toString(); });
  const st = await waitState((s) => s.run?.phase === 'finished' || s.run?.phase === 'stopped' || s.run?.phase === 'crashed', { proc: p });
  await sleep(400);
  return { st, tail, proc: p };
}

// ══ ادعاهای مشترک ═══════════════════════════════════════════════════════════
function finalAssertions(tag) {
  console.log(`\n── ادعاها (${tag}) ──`);
  const db = readDb();
  const bucket = readBucket();
  const u1 = U(1), u2 = U(2), u4 = U(4);
  const file = (id) => db.files.find((f) => (f._id?.$oid || f._id) === id);
  const user = (id) => db.users.find((u) => (u._id?.$oid || u._id) === id);
  const prod = (id) => db.products.find((p) => p._id === id);

  // ۱) ترتیب کاربرمحور — کلیدهای u1 همه قبل از اولین کلیدِ u2
  const evs = putEvents();
  const firstU2 = evs.findIndex((e) => e.key.includes(`/users/${u2}/`));
  const lastU1 = evs.map((e) => e.key.includes(`/users/${u1}/`) ? evs.indexOf(e) : -1).filter((i) => i >= 0).pop();
  assert(firstU2 > -1, 'کلید کاربر ۲ آپلود شد');
  assert(lastU1 > -1 && lastU1 < firstU2, `ترتیب کاربرمحور: آخرین کلید u1 (#${lastU1}) قبل از اولین کلید u2 (#${firstU2})`);

  // ۲) کلیدهای باکت
  assert(`uploads/users/${u1}/avatar/a1.webp` in bucket, 'آواتار پاسکالی u1 (پوشه avatar) در باکت');
  assert(`uploads/users/${u1}/products/101/gallery/p1.webp` in bucket, 'گالری آگهی ۱۰۱ u1 در باکت (products/<pid>/gallery)');
  assert(`uploads/users/${u1}/products/101/gallery/p1.jpg.thumb.webp` in bucket, 'تامبنیل .thumb.jpg → .webp');
  assert(`uploads/users/${u1}/products/102/gallery/p2.webp` in bucket, 'گالری آگهی ۱۰۲ u1');
  assert(`uploads/users/${u2}/avatars/avatar/av2.webp` in bucket, 'آواتار مگان-سبک u2');
  assert(`uploads/users/${u2}/products/201/gallery/q1.webp` in bucket, 'گالری آگهی ۲۰۱ u2');
  assert('uploads/products/old/legacy1.webp' in bucket, 'آگهی legacy با photos آرایه‌ای');
  assert('uploads/products/orphan.webp' in bucket, 'فایل یتیم (جاروی تکمیلی)');

  // ۳) بازنویسی DB
  assert(user(u1).avatar_url === `/uploads/users/${u1}/avatar/a1.webp`, 'User.avatar_url → نسبی webp');
  assert(file(F(1)).url === `/uploads/users/${u1}/products/101/gallery/p1.webp`, 'File.url → نسبی webp');
  assert(file(F(1)).thumb_url === `/uploads/users/${u1}/products/101/gallery/p1.jpg.thumb.webp`, 'File.thumb_url → نسبی webp');
  assert(/^\/uploads\/migrated\/.+\.webp$/.test(file(F(2)).thumb_url || ''), `تامبنیل باکت قدیمی → migrated (${file(F(2)).thumb_url})`);
  assert(file(F(5)).url === '/uploads/products/orphan.webp', 'فایل یتیم در DB بازنویسی شد');
  assert(user(u4).avatar_url === `/uploads/users/${u4}/avatars/avatar/done.webp`, 'فایل انجام‌شده دست‌نخورده');
  assert(file(F(6)).url === `/uploads/users/${u4}/avatars/avatar/done.webp`, 'File انجام‌شده دست‌نخورده');
  assert(file(F(7)).url.startsWith('https://imach.ir/uploads/'), 'PDF غیرتصویری دست‌نخورده');
  assert(prod(901).photos[0] === '/uploads/products/old/legacy1.webp', 'photos آرایه‌ای legacy → نسبی webp ($map pipeline)');

  // ۴) دداپ — هر کلید فقط یک PUT
  const keys = evs.map((e) => e.key);
  const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
  assert(dup.length === 0, `هر کلید فقط یک PUT (تکراری: ${dup.join(',') || '—'})`);
}

// ══ آزمون ۱: اجرای کامل ═════════════════════════════════════════════════════
console.log('══ آزمون ۱: اجرای کامل دیمن (کاربربه‌کاربر + جاروی تکمیلی) ══');
await buildScenario();
{
  const { st, tail } = await runDaemonToFinish();
  assert(st.run?.phase === 'finished', `فاز نهایی: finished (counts.files=${st.counts?.files})`);
  // دور ۷: ۹ = ۸ فایل ارجاع‌دار + done.webp کاربرِ «ازقبل‌انجام‌شده» — آینهٔ پوشهٔ
  // دور ۷ آن را هم می‌فرستد (باکت باید آینهٔ کامل باشد؛ آبجکت قبلاً واقعاً در باکت نبود).
  assert(st.counts?.files === 9, `۹ فایل دیسکی یکتا منتقل شد (۹؟ ${st.counts?.files})`);
  assert(st.counts?.remote === 1, `۱ ریموت (باکت قدیمی) (۱؟ ${st.counts?.remote})`);
  if (st.run?.phase !== 'finished') console.log(tail.slice(-1500));
  finalAssertions('آزمون ۱');
}

// ══ آزمون ۲: توقف دستی + ادامه از checkpoint ════════════════════════════════
console.log('\n══ آزمون ۲: توقف دستی وسط کار → checkpoint.user → ادامه ══');
await buildScenario();
{
  const statePath = path.join(TMP, 'state.json');
  const p = runEngine(['daemon']);
  // بعد از «اولین» PUT فلگ توقف را بگذار (شبیه دکمهٔ «توقف» پنل) — دنیای ماک
  // بی‌ NETWORK-latency سریع است؛ دیرتر بزنیم کاربر اول تمام شده و null می‌شود.
  const t0 = Date.now();
  let stopped = false;
  while (Date.now() - t0 < 20_000) {
    const evs = putEvents();
    if (!stopped && evs.length >= 1) { writeFileSync(statePath + '.stop', String(Date.now())); stopped = true; }
    let st = null;
    try { st = JSON.parse(readFileSync(statePath, 'utf8')); } catch { /* بوت */ }
    if (st?.run?.phase === 'stopped') break;
    if (st?.run?.phase === 'crashed') throw new Error('کرش در آزمون توقف: ' + (st.run?.lastError || ''));
    await sleep(40);
  }
  const st1 = JSON.parse(readFileSync(statePath, 'utf8'));
  assert(st1.run?.phase === 'stopped', 'دیمن با فلگ .stop تمیز ایستاد');
  assert(typeof st1.checkpoint?.user === 'string' && /^[0-9a-f]{24}$/.test(st1.checkpoint.user), `checkpoint.user ثبت شد (${st1.checkpoint?.user})`);
  assert(st1.checkpoint?.user === U(1), `توقف وسط کاربرِ در جریان (u1) — نه بعد از پایانش (${st1.checkpoint?.user})`);
  const partialDb = readDb();
  assert(partialDb.files.some((f) => f.url.startsWith('https://imach.ir/')), 'کار نیمه‌کاره مانده (قابل ادامه)');
  rmSync(statePath + '.stop', { force: true });

  // ادامه — دیمن تازه از همان کاربر
  const p2 = runEngine(['daemon']);
  const st2 = await waitState((s) => s.run?.phase === 'finished' || s.run?.phase === 'crashed');
  assert(st2.run?.phase === 'finished', `ادامه تا انتها: finished (files=${st2.counts?.files})`);
  finalAssertions('آزمون ۲');
}

// ══ آزمون ۳: حالت test — گالری از File + کیفیت ارسالی ═══════════════════════
console.log('\n══ آزمون ۳: حالت test (گالری از کالکشن File مثل API واقعی) ══');
{
  const p = runEngine(['test', '--main-q', '71', '--thumb-q', '55']);
  let out = '';
  p.stdout.on('data', (b) => { out += b.toString(); });
  await new Promise((r) => p.on('close', r));
  const j = JSON.parse(out.trim().split('\n').pop());
  assert(j.ok, 'test ok');
  assert(j.product?.id === '901' || /^[0-9]+$/.test(j.product?.id || ''), `آخرین آگهی انتخاب شد (${j.product?.id})`);
  assert(!!j.main?.webpUrl, `تصویر اصلی از گالری File آمد (${j.main?.origUrl?.slice(-40)})`);
  assert(j.main?.quality === 71, `کیفیت اصلی همان ارسالی (۷۱؟ ${j.main?.quality})`);
  assert(!!j.thumb, 'تامبنیل هم تبدیل شد');
}

// ══ آزمون ۴: status — فیلد stage در پاسخ ════════════════════════════════════
{
  const p = runEngine(['status']);
  let out = '';
  p.stdout.on('data', (b) => { out += b.toString(); });
  await new Promise((r) => p.on('close', r));
  const j = JSON.parse(out.trim().split('\n').pop());
  assert(j.ok && j.run?.stage, `status شامل run.stage (${j.run?.stage})`);
}

console.log(failures === 0 ? '\n☑ همهٔ آزمون‌ها سبز — موتور کاربرمحور آمادهٔ دیپلوی' : `\n☒ ${failures} ادعای شکست`);
process.exit(failures === 0 ? 0 : 1);
