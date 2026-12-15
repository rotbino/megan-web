#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۱۰b: ادامهٔ گام ۱۰ — فرانت (بک قبلاً سبز شد و ۷۲۰/۷۲۰
#  واحد در getTree زنده است ✓)
#
#  چرا این گام: اسکریپت گام ۱۰ روی سرور `bun run build` زد ولی bun روی
#  سرور نیست (بیلد شکست) و چون `rm -rf .next` را قبل از بیلد زده بودیم،
#  فایل‌های استاتیک فعلی پاک شده‌اند. این اسکریپت:
#   • با npm بیلد می‌کند (همان الگوی سبزِ گام ۸)؛
#   • اول .next موجود را به .next-prev می‌برد تا اگر بیلد شکست، سایتِ
#     فعلی سر جایش بماند و بعد بازیابی شود (الگوی گام ۸)؛
#   • کامیت هدف همان 7c0e061 است (origin/main بالاتر رفته باشد هم
#     reset --hard origin/main همین را می‌گیرد؛ گام «HEAD جدید» نشان می‌دهد).
#
#  اجرا به‌عنوان root در PuTTY. idempotent. ~۱۰-۱۵ دقیقه.
# ═══════════════════════════════════════════════════════════════════
set -u
umask 077

FW=/var/www/megan-web
DOMAIN=imach.ir

hdr(){ echo; echo "═══ $* ═══"; }
echo "### IMACH-STEP10b start: $(date '+%F %T') ###"

hdr '1/2 فرانت: pull + بیلد (npm) + restart'
cd $FW
echo "HEAD فعلی: $(git rev-parse --short HEAD)"
git fetch origin 2>&1 | sed 's/^/  /'
git reset --hard origin/main 2>&1 | sed 's/^/  /'
echo "HEAD جدید: $(git rev-parse --short HEAD) (باید 7c0e061 یا بالاتر باشد)"

# .env باید باشد (گام ۸ ساخته بود؛ فقط اطمینان)
if [ ! -s "$FW/.env" ]; then
  printf 'BACKEND_URL=http://127.0.0.1:4000\nNEXT_PUBLIC_SITE_URL=https://imach.ir\n' > "$FW/.env"
  chmod 600 "$FW/.env" && echo '  ✓ .env فرانت ساخته شد'
else
  echo '  ✓ .env هست'
fi

# ── بیلد با پشتیبان (الگوی گام ۸) ──
rm -rf .next-prev
mv .next .next-prev 2>/dev/null
if npm run build > /tmp/front-build10b.log 2>&1; then
  echo '  ✓ بیلد فرانت سبز'
  rm -rf .next-prev
  pm2 restart megan-web --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
  sleep 8
else
  # بیلد شکست → بازیابی .next قبلی تا سایت زنده بماند
  rm -rf .next
  [ -d .next-prev ] && mv .next-prev .next
  pm2 restart megan-web >/dev/null 2>&1
  echo '[X] FRONT BUILD FAIL — ۲۵ خط آخر (سایت با .next قبلی برگشت):'
  tail -25 /tmp/front-build10b.log | sed 's/^/    /'
  echo
  echo "### IMACH-STEP10b end (FAIL): $(date '+%F %T') ###"
  echo 'کل این خروجی را برای دستیار بفرستید.'
  exit 1
fi

hdr '2/2 تأیید زنده'
echo -n '  صفحهٔ اصلی: HTTP '
curl -s -m 30 -o /dev/null -w '%{http_code}\n' "https://$DOMAIN/"
echo -n '  صفحهٔ فیلتر: HTTP '
curl -s -m 30 -o /dev/null -w '%{http_code}\n' "https://$DOMAIN/product-filter"
echo -n '  بنر «مرحلهٔ آزمایش» در HTML نیست (خالی=تمیز): '
curl -s -m 30 "https://$DOMAIN/product-filter" | grep -o 'مرحلهٔ آزمایش' | head -1; echo
echo -n '  صفحهٔ ثبت آگهی (ورود لازم — 200/3xx سالم): HTTP '
curl -s -m 30 -o /dev/null -w '%{http_code}\n' "https://$DOMAIN/panel/products/new"

echo -n '  بک‌اند هنوز زنده: '
curl -s -m 25 http://127.0.0.1:4000/api/v1/health | head -c 80; echo

echo
echo "### IMACH-STEP10b end: $(date '+%F %T') ###"
echo 'کل این خروجی را برای دستیار بفرستید.'
