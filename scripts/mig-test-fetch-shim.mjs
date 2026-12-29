/**
 * ── شیم fetch برای تست موتور مهاجرت (دور ۵) ────────────────────────────────────
 * با `node --import` قبل از موتور لود می‌شود و globalThis.fetch را می‌پوشاند:
 *  • PUT/HEAD/GET روی https://<ARVAN_PUBLIC_HOST>/<key> → باکت in-memory که
 *    در MIG_BUCKET_PATH (JSON) دوام دارد (HEAD-دداپ بین پروسه‌ها واقعی می‌شود)
 *    + ثبت رویداد هر PUT در MIG_S3_LOG_PATH (برای ادعای «ترتیب کاربرمحور»).
 *  • GET/HEAD روی باکت قدیمی (product-thumbnails…) → JPEG واقعی (تولید sharp).
 *  • بقیه → fetch واقعی. فقط برای تست — پروداکشن نه.
 */
import { createRequire } from 'node:module';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const req = createRequire('/home/z/my-project/megan-back/package.json');
const ARVAN_HOST = process.env.ARVAN_PUBLIC_HOST || 'imach.s3.ir-central1.arvanstorage.ir';
const BASE = `https://${ARVAN_HOST}/`;
const TMP = process.env.MIG_TEST_DIR || path.join('/home/z/my-project/megan-web/scripts', 'migtest-tmp');
const BUCKET_PATH = path.join(TMP, 'mock-bucket.json');
const S3_LOG = path.join(TMP, 's3-events.log');
const realFetch = globalThis.fetch.bind(globalThis);

let bucket = {};
try { bucket = JSON.parse(readFileSync(BUCKET_PATH, 'utf8')); } catch { bucket = {}; }
function persistBucket() { mkdirSync(TMP, { recursive: true }); writeFileSync(BUCKET_PATH, JSON.stringify(bucket)); }
function recordPut(key, ct) { appendFileSync(S3_LOG, `${JSON.stringify({ op: 'PUT', key, ct, at: Date.now() })}\n`); }
// مقدار ورودی legacy (رشتهٔ خام) = آپلود قدیمی بدون content-type — مثل آپلودهای
// واقعیِ پیشین روی آروان که octet-stream بودند (تستِ تعمیرِ PUT دوباره).
function entryCt(e) { return (e && typeof e === 'object' && e.ct) || 'binary/octet-stream'; }

let jpegBuf = null;
async function remoteJpeg() {
  if (jpegBuf) return jpegBuf;
  const sharp = req('sharp');
  jpegBuf = await sharp({ create: { width: 80, height: 60, channels: 3, background: { r: 200, g: 120, b: 40 } } })
    .jpeg({ quality: 80 }).toBuffer();
  return jpegBuf;
}

globalThis.fetch = async (url, opts = {}) => {
  const u = String(url);
  const method = (opts.method || 'GET').toUpperCase();

  if (u.startsWith(BASE)) {
    const key = decodeURIComponent(u.slice(BASE.length).split('?')[0]);
    if (method === 'PUT') {
      // تأخیر واقعیِ شبکهٔ آروان → تست «توقف وسط کاربر» قطعی می‌شود؛ دنیای ماک
      // بدون تأخیر، کل مهاجرت را سریع‌تر از polling پنل/هارنس تمام می‌کند.
      const delay = Number(process.env.MIG_PUT_DELAY_MS || 0);
      if (delay > 0) await new Promise((r) => setTimeout(r, delay));
      const ct = (opts.headers && (opts.headers['content-type'] || opts.headers['Content-Type'])) || 'binary/octet-stream';
      bucket[key] = { b64: Buffer.from(opts.body).toString('base64'), ct };
      persistBucket();
      recordPut(key, ct);
      return new Response(null, { status: 200 });
    }
    if (method === 'HEAD') {
      if (!(key in bucket)) return new Response(null, { status: 404 });
      return new Response(null, { status: 200, headers: { 'content-type': entryCt(bucket[key]) } });
    }
    if (method === 'GET') {
      if (key in bucket) {
        const e = bucket[key];
        const b = Buffer.from(typeof e === 'string' ? e : e.b64, 'base64');
        return new Response(new Uint8Array(b), { status: 200, headers: { 'content-length': String(b.length), 'content-type': entryCt(e) } });
      }
      return new Response(null, { status: 404 });
    }
    return new Response(null, { status: 405 });
  }

  if (/^(product-thumbnails|daymatfilles)\.s3\.ir-thr-at1\.arvanstorage\.ir$/i.test(new URL(u).hostname)) {
    if (method === 'HEAD') {
      const b = await remoteJpeg();
      return new Response(null, { status: 200, headers: { 'content-length': String(b.length) } });
    }
    if (method === 'GET') {
      const b = await remoteJpeg();
      return new Response(new Uint8Array(b), { status: 200, headers: { 'content-length': String(b.length) } });
    }
  }

  return realFetch(url, opts);
};

if (!existsSync(S3_LOG)) mkdirSync(TMP, { recursive: true });
