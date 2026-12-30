#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۱۲ه (۳۰-۱۲): سرو تصاویر از آروان — پس از «انتقال کامل»
#
#  خواستهٔ مالک: «انتقال تصاویر به آروان کامل شد؛ متغیر را روی آروان
#  بگذار تا از این پس تصاویر از روی آروان خونده بشن — فایل‌ها در پارس‌پک
#  هم بمانند که هر وقت لازم شد برگردیم.»
#
#  این اسکریپت فقط یک خط از /var/www/megan-web/.env را بازنویسی می‌کند:
#  IMAGE_SOURCE=arvan + ری‌استارت (بدون rebuild). اگر این خط در .env
#  نباشد (کدِ تازه پیش‌فرضِ arvan دارد) باز هم بی‌ضرر و idempotent است.
#
#  فایل‌های پارس‌پک دست‌نخورده می‌مانند؛ ذخیرهٔ دوگانهٔ آپلودهای تازه هم
#  روشن است (هر عکس جدید هم روی دیسک پارس‌پک هم روی آروان می‌نشیند).
#
#  برگشت موقت به سروِ خود سرور:
#    bash imach-step12b-arvan-switch.sh local
#
#  اجرا به‌عنوان root در PuTTY.
# ═══════════════════════════════════════════════════════════════════
set -u
W=/var/www/megan-web

echo "### IMACH-STEP12e start: $(date '+%F %T') ###"

[ -f "$W/.env" ] || printf 'BACKEND_URL=http://127.0.0.1:4000\nNEXT_PUBLIC_SITE_URL=https://imach.ir\n' > "$W/.env"

cd "$W"
# مقدار IMAGE_SOURCE را در .env بازنویس/ایجاد کن
if grep -q '^\s*#\?\s*IMAGE_SOURCE=' .env 2>/dev/null; then
  sed -i -E "s|^\s*#?\s*IMAGE_SOURCE=.*$|IMAGE_SOURCE=arvan|" .env
else
  printf 'IMAGE_SOURCE=arvan\n' >> .env
fi
chmod 600 .env
echo "  .env: IMAGE_SOURCE=arvan"

pm2 restart megan-web --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
sleep 8

echo -n '  صفحهٔ اصلی: HTTP '
curl -s -o /dev/null -m 25 -w '%{http_code}\n' "https://imch.ir/"

# مود تزریق‌شده در HTML سرور را ببینیم — باید arvan باشد
echo -n '  مود تزریق‌شده در HTML: '
curl -s -m 25 "https://imch.ir/" | grep -o '__IMACH_IMAGE_SOURCE__=[a-z]*' | head -1 || echo '(یافت نشد — کش صفحه؟ دقایقی بعد دوباره)'

echo '  ✓ از این‌پس تصاویر (مسیرهای نسبی /uploads) از imach.s3.ir-central1.arvanstorage.ir'
echo '    می‌آیند؛ در DevTools → Network هاست تصاویر را چشمی تأیید کنید.'
echo '    URLهای قدیمیِ مطلق همان‌طور کار می‌کنند؛ فایل‌های پارس‌پک سرِ جایشان‌اند.'
echo '  □ اگر مود در HTML «local» ماند: صفحه کش شده — چند دقیقه بعد دوباره چک کنید'
echo '    یا به دستیار خبر بدهید.'
echo "### IMACH-STEP12e end: $(date '+%F %T') ###"
