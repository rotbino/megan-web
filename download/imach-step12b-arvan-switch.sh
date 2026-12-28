#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۱۲b (۲۹-۱۲): سوییچ منبع تصاویر — آروان | سرور محلی
#
#  bash imach-step12b-arvan-switch.sh arvan   → تصاویر از باکت آروان سرو می‌شوند
#  bash imach-step12b-arvan-switch.sh local   → برگشت به سرو از خود سرور
#
#  فقط یک خط .env عوض می‌شود + ری‌استارت (بدون rebuild). هر دو حالت
#  سالم‌اند چون فایل‌ها روی هر دو طرف موجودند (ذخیرهٔ دوگانه).
#  اجرا به‌عنوان root در PuTTY.
# ═══════════════════════════════════════════════════════════════════
set -u
W=/var/www/megan-web
MODE="${1:-arvan}"
[ "$MODE" = "arvan" ] || [ "$MODE" = "local" ] || { echo "بردار: arvan | local"; exit 2; }

echo "### سوییچ منبع تصاویر → $MODE ###"

cd $W
# مقدار IMAGE_SOURCE را در .env بازنویس/ایجاد کن
if grep -q '^IMAGE_SOURCE=' .env 2>/dev/null; then
  sed -i "s/^IMAGE_SOURCE=.*/IMAGE_SOURCE=$MODE/" .env
else
  printf 'IMAGE_SOURCE=%s\n' "$MODE" >> .env
fi
echo "  .env: IMAGE_SOURCE=$MODE"

pm2 restart megan-web --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
sleep 8

echo -n '  صفحهٔ اصلی: HTTP '
curl -s -o /dev/null -m 25 -w '%{http_code}\n' "https://imach.ir/"

# مود تزریق‌شده در HTML سرور را ببینیم — باید همان حالت فعلی باشد
echo -n '  مود تزریق‌شده در HTML: '
curl -s -m 25 "https://imach.ir/" | grep -o '__IMACH_IMAGE_SOURCE__=[a-z]*' | head -1 || echo '(یافت نشد — کش صفحه؟ دقایقی بعد دوباره)'

if [ "$MODE" = "arvan" ]; then
  echo '  ✓ از این‌پس تصاویر مهاجرت‌شده (مسیر نسبی) از imach.s3.ir-central1.arvanstorage.ir می‌آیند؛'
  echo '    در DevTools → Network هاست تصاویر را چشمی تأیید کنید. URLهای قدیمیِ مطلق همان‌طور کار می‌کنند.'
else
  echo '  ✓ تصاویر از خود سرور (nginx → بک‌اند لوکال) سرو می‌شوند.'
fi
echo 'کل این خروجی را برای دستیار بفرستید.'
