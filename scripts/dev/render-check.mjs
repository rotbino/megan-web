/**
 * تست بصری تغییرات امروز (سندباکس) — Playwright روی بیلد واقعی:
 *  A) کاتالوگ موبایل: دکمهٔ سبز «ذخیره کاتالوگ» روی بنر + فوتر ته‌رنگ
 *  B) بات‌شیت ورود (مهمان): کلیک «مشاهده قیمت»
 *  C) ویزارد ثبت — «چسب ۱۲۳» (واحد عمده=کارتن): پیش‌فرض هوشمند «عدد» +
 *     کادر تعداد + پلهٔ تخفیف دوگانه (درصد ⇄ قیمت)
 *  D) ویزارد — «سیب» (کیلوگرم): واحد یکسان ⇒ کادر تعداد حذف؛ گرم ⇒ تبدیل خودکار
 * مصرف: node scripts/dev/render-check.mjs [webUrl]
 */
import { chromium } from 'playwright';
import fs from 'node:fs';

const WEB = process.argv[2] || 'http://127.0.0.1:3000';
const API = 'http://127.0.0.1:4000/api/v1';
const OUT = '/tmp/render';
fs.mkdirSync(OUT, { recursive: true });

let pass = 0, fail = 0;
const ok = (cond, label) => { cond ? pass++ : fail++; console.log(`  ${cond ? '✅' : '❌'} ${label}`); };
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
/** فیلتر بخش‌ها — SECTIONS=A,B,C,D (پیش‌فرض همه) */
const SECTIONS = (process.env.SECTIONS ?? 'A,B,C,D').split(',').map((s) => s.trim());
const has = (s) => SECTIONS.includes(s);

/** لاگین API + کانتکست با نشست تزریقی */
async function loggedContext(browser, phone) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone }),
  });
  const json = await res.json();
  const tokens = json.data;
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(
    ([t, p]) => {
      localStorage.setItem('imach:tokens', JSON.stringify(t));
      localStorage.setItem(
        'imach:session-user',
        JSON.stringify({ phone: p, userName: '', firstName: '', lastName: '', avatarUrl: null, role: 'seller', hasPassword: false, tempPassword: null }),
      );
    },
    [tokens, phone],
  );
  return ctx;
}

/** پر کردن ویزارد تا مرحلهٔ قیمت — با راستی‌آزمایی وضعیت هر مرحله و retry
 *  (ری‌ماونت هیدریشن بیلد پرود #418 گاهی لحظه‌ای DOM را عوض می‌کند) */
async function wizardToPricing(page, leafQuery, productType, wholesalePrice, shotName) {
  const waitText = async (re, timeout = 8000) => {
    try {
      await page.getByText(re).first().waitFor({ state: 'visible', timeout });
      return true;
    } catch {
      return false;
    }
  };
  await page.goto(`${WEB}/panel/products/new`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(9000);

  // ── مرحله ۰: جستجوی دسته → انتخاب برگ (تا ورود به مرحلهٔ بعد retry) ──
  let onStep1 = false;
  for (let attempt = 0; attempt < 4 && !onStep1; attempt++) {
    const search = page.getByRole('textbox').first();
    await search.fill(leafQuery);
    await page.waitForTimeout(1300);
    const rows = page.locator('button', { hasText: leafQuery });
    const n = await rows.count();
    if (n > 0) {
      // نتیجهٔ کامل مسیر — آخری معمولاً خودِ برگ است
      await rows.last().click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(900);
    }
    await page.getByRole('button', { name: /ادامه/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1400);
    onStep1 = await waitText(new RegExp(`نوع.*را وارد کنید`), 6000);
    if (!onStep1) console.log(`    retry دسته (${attempt + 1}) — نتیجه‌ها: ${n}`);
  }
  if (!onStep1) throw new Error('از مرحلهٔ دسته رد نشد');

  // ── مرحله ۱: نوع کالا + استان/شهر (با retry) ──
  await page.getByPlaceholder(/مثلا/).first().fill(productType);
  let onStep2 = false;
  for (let attempt = 0; attempt < 4 && !onStep2; attempt++) {
    const provTrigger = page.getByRole('combobox').filter({ hasText: 'انتخاب استان' }).first();
    await provTrigger.click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1400);
    const tehran = page.getByRole('option', { name: 'تهران' }).first();
    if (await tehran.isVisible().catch(() => false)) {
      await tehran.click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(1000);
      const cityTrigger = page.getByRole('combobox').filter({ hasText: /انتخاب شهر|شهر مبدا/ }).first();
      await cityTrigger.click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(1400);
      const city = page.getByRole('option', { name: 'تهران' }).first();
      if (await city.isVisible().catch(() => false)) {
        await city.click({ timeout: 8000 }).catch(() => undefined);
        await page.waitForTimeout(1000);
      }
      await page.getByRole('button', { name: /ادامه/ }).first().click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(1500);
      onStep2 = await waitText(/میزان موجودی/, 7000);
    }
    if (!onStep2) console.log(`    retry استان/شهر (${attempt + 1})`);
  }
  if (!onStep2) throw new Error('از مرحلهٔ نوع/مکان رد نشد');

  // ── مرحله ۲: موجودی و قیمت ──
  await page.locator('#stock').fill('500');
  await page.locator('#min-amount').fill('10');
  await page.locator('#price').fill(String(wholesalePrice));
  await page.waitForTimeout(700);
  await shot(page, shotName);
}

const browser = await chromium.launch();

// ─── A) کاتالوگ موبایل — بنر/ذخیره/فوتر ───────────────────────────────────
console.log('── A) کاتالوگ (موبایل) ──');
if (has('A')) {
  const ctx = await loggedContext(browser, '09120000001');
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('    [pageerror]', String(e).slice(0, 200)));
  await page.goto(`${WEB}/c/testseller`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);

  const saveBtn = page.getByRole('button', { name: /ذخیره/ }).first();
  await saveBtn.waitFor({ state: 'visible', timeout: 20000 });
  ok(true, 'دکمهٔ «ذخیره کاتالوگ» روی بنر دیده می‌شود');
  const [isGreen, bgRaw] = await saveBtn.evaluate((el) => {
    const cls = String(el.className);
    return [cls.includes('bg-emerald-600'), getComputedStyle(el).backgroundColor, cls];
  });
  console.log('    کلاس/رنگ:', bgRaw);
  ok(isGreen, 'دکمه سبز emerald-600 است (نه سفید/رنگ برند)');
  await shot(page, 'm-catalog-top');

  await page.evaluate(() => window.scrollTo(0, 1200));
  await page.waitForTimeout(500);
  const chat = page.getByRole('button', { name: /گفتگو/ }).first();
  const call = page.getByRole('button', { name: /تماس/ }).first();
  ok(await chat.isVisible(), 'دکمهٔ گفتگو در فوتر هست');
  ok(await call.isVisible(), 'دکمهٔ تماس در فوتر هست');
  ok(await page.getByRole('link', { name: /بازار/ }).first().isVisible(), 'دکمهٔ بازار در فوتر هست');
  const chatBg = await chat.evaluate((el) => getComputedStyle(el).backgroundColor);
  const callBg = await call.evaluate((el) => getComputedStyle(el).backgroundColor);
  console.log('    گفتگو:', chatBg, '| تماس:', callBg);
  ok(chatBg !== callBg && chatBg !== 'rgba(0, 0, 0, 0)', 'دکمه‌های فوتر خنثی نیستند (ته‌رنگ متفاوت دارند)');
  await shot(page, 'm-catalog-footer');

  await page.evaluate(() => window.scrollTo(0, 250));
  await page.waitForTimeout(500);
  ok(await page.getByText('تخفیف پله‌ای').first().isVisible().catch(() => false), 'بج «تخفیف پله‌ای» روی کارت (عضو) دیده می‌شود');
  await shot(page, 'm-catalog-products');
  await ctx.close();
}

// ─── B) بات‌شیت ورود (مهمان) ───────────────────────────────────────────────
console.log('── B) بات‌شیت ورود (مهمان) ──');
if (has('B')) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  try {
    await page.goto(`${WEB}/c/testseller`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(2000);
    const priceBtn = page.getByRole('button', { name: /مشاهده قیمت/ }).first();
    if (await priceBtn.isVisible().catch(() => false)) {
      await priceBtn.click();
      await page.waitForTimeout(1000);
      ok(await page.getByRole('button', { name: /ورود به آیمچ/ }).isVisible(), 'بات‌شیت ورود باز شد و دکمهٔ تایید داخلش است');
      await shot(page, 'm-auth-sheet');
    } else {
      ok(false, 'دکمهٔ «مشاهده قیمت» پیدا نشد');
    }
  } catch (e) {
    ok(false, `بات‌شیت ورود خطا: ${String(e).slice(0, 200)}`);
  }
  await ctx.close();
}

// ─── C) ویزارد — چسب ۱۲۳ (کارتن): پیش‌فرض عدد + پلهٔ دوگانه ───────────────
console.log('── C) ویزارد: چسب ۱۲۳ (واحد عمده=کارتن) ──');
if (has('C')) {
  const ctx = await loggedContext(browser, '09120000002');
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('    [pageerror]', String(e).slice(0, 200)));
  try {
    await wizardToPricing(page, 'چسب ۱۲۳', 'آکفیکس', 150000, 'w-carton-step2');
    ok(true, 'ویزارد تا مرحلهٔ قیمت آمد');

    const amountLabel = page.locator('label[for="consumer-amount"]');
    ok(await amountLabel.isVisible(), 'کادر «تعداد در بسته» دیده می‌شود (کارتن→عدد)');
    const labelText = (await amountLabel.textContent()) ?? '';
    console.log('    لیبل:', labelText.trim());
    ok(/تعداد در هر کارتن/.test(labelText), 'لیبل «تعداد در هر کارتن» است (نه «تعداد عدد در هر کارتن»)');
    const chipSelected = page.locator('button[aria-pressed="true"]').filter({ hasText: 'عدد' });
    ok((await chipSelected.count()) > 0, 'چیپ «عدد» پیش‌فرض هوشمند انتخاب است');

    await page.locator('#consumer-amount').fill('24');
    await page.locator('#consumer-price').fill('20000');
    await page.waitForTimeout(600);
    ok(await page.getByText(/سود خریدار/).first().isVisible(), 'پیش‌نمایش سود خریدار ظاهر شد');

    await page.getByRole('button', { name: /افزودن پله/ }).click();
    await page.waitForTimeout(500);
    const minInput = page.locator('input[aria-label="آستانهٔ پلهٔ 1"]');
    const percentInput = page.locator('input[aria-label="درصد پلهٔ 1"]');
    const priceInput = page.locator('input[aria-label="قیمت پس از تخفیف پلهٔ 1"]');
    await minInput.fill('10');
    await percentInput.fill('5');
    await page.waitForTimeout(500);
    const autoPrice = await priceInput.inputValue();
    console.log('    قیمت خودکار پله (۵٪ از ۱۵۰٬۰۰۰):', autoPrice);
    ok(autoPrice.replace(/[^\d]/g, '') === '142500', 'درصد ۵ ⇒ قیمت ۱۴۲٬۵۰۰ خودکار');

    await priceInput.fill('120000');
    await page.waitForTimeout(500);
    const autoPercent = await percentInput.inputValue();
    console.log('    درصد خودکار (۱۲۰٬۰۰۰ از ۱۵۰٬۰۰۰):', autoPercent);
    ok(autoPercent.replace(/[^\d]/g, '') === '20', 'قیمت ۱۲۰٬۰۰۰ ⇒ درصد ۲۰ خودکار');
    await page.screenshot({ path: `${OUT}/w-carton-tier-full.png`, fullPage: true });
  } catch (e) {
    ok(false, `ویزارد کارتن خطا: ${String(e).slice(0, 260)}`);
  }
  await ctx.close();
}

// ─── D) ویزارد — سیب (کیلوگرم): واحد یکسان + گرم خودکار ───────────────────
console.log('── D) ویزارد: سیب (واحد عمده=کیلوگرم) ──');
if (has('D')) {
  const ctx = await loggedContext(browser, '09120000003');
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('    [pageerror]', String(e).slice(0, 200)));
  try {
    await wizardToPricing(page, 'سیب', 'ولیز', 50000, 'w-apple-step2');
    ok(true, 'ویزارد سیب تا مرحلهٔ قیمت آمد');

    const amountInput = page.locator('#consumer-amount');
    ok(!(await amountInput.isVisible().catch(() => false)), 'کادر «تعداد در بسته» حذف شد (کیلوگرم=کیلوگرم — خواستهٔ اصلی)');
    const sameChip = page.locator('button[aria-pressed="true"]').filter({ hasText: 'همان کیلوگرم' });
    ok((await sameChip.count()) > 0, 'چیپ «همان کیلوگرم» انتخاب است');

    await page.locator('#consumer-price').fill('65000');
    await page.waitForTimeout(500);
    ok(await page.getByText(/سود خریدار/).first().isVisible(), 'پیش‌نمایش سود (نسبت ۱)');

    await page.getByRole('button', { name: 'گرم', exact: true }).click();
    await page.waitForTimeout(600);
    ok(await page.getByText(/۱٬۰۰۰|1,000/).first().isVisible().catch(() => false), 'نشانگر «هر کیلوگرم = ۱٬۰۰۰ گرم» (تبدیل استاندارد جدول)');
    ok(!(await amountInput.isVisible().catch(() => false)), 'با گرم، کادر ورودی بازنگشت (نسبت خودکار)');
    ok(await page.getByText(/هر گرم عمده/).first().isVisible().catch(() => false), 'پیش‌نمایش قیمت هر گرم (۵۰ تومان)');
    await shot(page, 'w-apple-gram');
  } catch (e) {
    ok(false, `ویزارد سیب خطا: ${String(e).slice(0, 260)}`);
  }
  await ctx.close();
}

await browser.close();
console.log(fail === 0 ? `\n✅ RENDER ALL ${pass} PASS` : `\n❌ ${fail} FAILED of ${pass + fail}`);
process.exit(fail === 0 ? 0 : 1);
