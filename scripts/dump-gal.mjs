import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true, executablePath: '/home/z/.cache/ms-playwright/chromium_headless_shell-1200/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
await page.goto('http://127.0.0.1:3100/product-view/-/-/2', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(5000);
const html = await page.evaluate(() => {
  // هر عنصری که aria-label گالری/بدون تصویر دارد + اولین div کنار عنوان
  const byAria = document.querySelector('[aria-label="این آگهی تصویر ندارد"]');
  return { byAria: byAria ? byAria.outerHTML.slice(0, 300) : null };
});
console.log(JSON.stringify(html, null, 2));
await browser.close();
