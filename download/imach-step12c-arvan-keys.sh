#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۱۲ج (۲۹-۱۲): کلیدهای آروان در .env فرانت + ری‌استارت
#
#  کد قبلاً با اکشن گیت‌هاب دیپلوی شده؛ این فقط کلیدهای آروان را به
#  /var/www/megan-web/.env اضافه می‌کند (فقط اگر نباشند) و فرانت را
#  ری‌استارت می‌کند تا کلیدها لود شوند. بدون rebuild، ۱-۲ دقیقه.
#  اجرا به‌عنوان root در PuTTY. idempotent.
# ═══════════════════════════════════════════════════════════════════
set -u
W=/var/www/megan-web

echo "### IMACH-STEP12c start: $(date '+%F %T') ###"

[ -f "$W/.env" ] || printf 'BACKEND_URL=http://127.0.0.1:4000\nNEXT_PUBLIC_SITE_URL=https://imach.ir\n' > "$W/.env"

grep -q '^ARVAN_ACCESS_KEY=..*' "$W/.env" 2>/dev/null || printf 'ARVAN_ACCESS_KEY=ce5e8203-e392-4c94-a5b1-60b29e95167e\n' >> "$W/.env"
grep -q '^ARVAN_SECRET_KEY=..*' "$W/.env" 2>/dev/null || printf 'ARVAN_SECRET_KEY=d9f7bef90fc2c6e23af2eb904647722619012c34947437664320ad640866b405\n' >> "$W/.env"
grep -q '^IMAGE_SOURCE=' "$W/.env" 2>/dev/null || printf 'IMAGE_SOURCE=local\n' >> "$W/.env"
chmod 600 "$W/.env"

echo "  خطوط تنظیم‌شده (مقدار مخفی):"
grep -oE '^(ARVAN_ACCESS_KEY|ARVAN_SECRET_KEY|IMAGE_SOURCE)=' "$W/.env" | sed 's/^/    /'

pm2 restart megan-web --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
sleep 8

echo -n '  سایت: HTTP '
curl -s -o /dev/null -m 25 -w '%{http_code}\n' https://imach.ir/

echo
echo '□□ قدم بعدی در مرورگر:'
echo '  https://imach.ir/data-import/arvan-migrate'
echo '  ۱) «اجرای تست» (آخرین آگهی) → کیفیت قبل/بعد + درصد کاهش'
echo '  ۲) در صورت نیاز اسلایدر کیفیت را تغییر بده و دوباره تست کن'
echo '  ۳) «شروع مهاجرت» → تا ۱۰۰٪ (قطع شد؟ دوباره دکمه = ادامه از همان‌جا)'
echo '  ۴) بعد از پایان، به دستیار خبر بده تا سوییچ arvan را فعال کند'
echo "### IMACH-STEP12c end: $(date '+%F %T') ###"
