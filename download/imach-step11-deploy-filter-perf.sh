#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۱۱: صفحهٔ فیلتر — سرعت + باگ غیب‌شدن کارت‌ها + کارت جدید
#
#  سه مشکل مالک (۱۴-۱۲):
#   ۱) لود اول ?node=food کند (۳-۶ث): هر getList عمومی ~۱۵ کوئری فاست روی
#      ۶۲k ردیف را از نو اجرا می‌کرد و getTree هم فقط ۶۰ث کش داشت؛
#   ۲) گلابی: کارت‌ها می‌آمدند و غیب می‌شدند با «آگهی‌ای پیدا نشد» —
#      خطای شبکه/سرور خودش را empty-state جا زده بود؛
#   ۳) کارت شلوغ و دکمهٔ «مشاهده قیمت» جای نامناسب.
#
#  این گام:
#   • بک (a0fd3c2): getList مهمان ۶۰ث کش (تگ products؛ هر ثبت/تأیید/ویرایش
#     آگهی کش را فوراً می‌ریزد) + getTree ۵ دقیقه؛
#   • فرانت (ca4c208): گارد isError → «دریافت آگهی‌ها انجام نشد» + دکمهٔ
#     تلاش دوباره + retry ۳بار؛ کارت جدید (عکس تمام‌عرض، عمودی، دکمهٔ
#     «مشاهده قیمت» تمام‌عرض وسطِ پایین کارت).
#
#  اجرا به‌عنوان root در PuTTY. idempotent. ~۱۵-۲۰ دقیقه.
# ═══════════════════════════════════════════════════════════════════
set -u
umask 077

BK=/var/www/megan-back
FW=/var/www/megan-web
DOMAIN=imach.ir

hdr(){ echo; echo "═══ $* ═══"; }
echo "### IMACH-STEP11 start: $(date '+%F %T') ###"

# ─── ۱) بک‌اند ───
hdr '1/3 بک‌اند: pull a0fd3c2 + بیلد + restart'
cd $BK
echo "HEAD فعلی: $(git rev-parse --short HEAD)"
git fetch origin 2>&1 | sed 's/^/  /'
git reset --hard origin/main 2>&1 | sed 's/^/  /'
echo "HEAD جدید: $(git rev-parse --short HEAD) (باید a0fd3c2 باشد)"

rm -rf dist && rm -f tsconfig.tsbuildinfo
if npm run build > /tmp/back-build11.log 2>&1; then
  echo '  ✓ بیلد سبز'
  pm2 restart megan-back --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
  sleep 10
  echo -n '  health: '
  curl -s -m 25 http://127.0.0.1:4000/api/v1/health | head -c 160; echo
else
  echo '[X] BUILD FAIL — ۲۵ خط آخر:'
  tail -25 /tmp/back-build11.log | sed 's/^/    /'
fi

hdr '2/3 تأیید سرعت کش — گلابی باید ۲ بار پشت هم سریع باشد'
t0=$(date +%s%3N)
curl -s -m 170 -o /tmp/t11a.json -X POST "https://$DOMAIN/api/v1/catalog/v2/getList" \
  -H 'Content-Type: application/json' -d '{"nodeKey":"agri.fruit.pear","perPage":24,"sort":"related"}'
t1=$(date +%s%3N)
curl -s -m 170 -o /tmp/t11b.json -X POST "https://$DOMAIN/api/v1/catalog/v2/getList" \
  -H 'Content-Type: application/json' -d '{"nodeKey":"agri.fruit.pear","perPage":24,"sort":"related"}'
t2=$(date +%s%3N)
echo "  گلابی اول (سرد/کش اول): $(( (t1-t0) ))ms"
echo "  گلابی دوم (کش داغ):    $(( (t2-t1) ))ms  ← باید زیر ~۱۰۰ms باشد"
python3 -c "
import json
d = json.load(open('/tmp/t11b.json'))
data = d.get('data') or {}
print('  دوم:', data.get('total'), 'آگهی |', len(data.get('items') or []), 'items ✓')
" 2>/dev/null || echo '  [!] خواندن JSON نشد'

echo -n '  getTree سریع: '
curl -s -m 90 -o /dev/null -w '%{time_total}s\n' "https://$DOMAIN/api/v1/catalog/v2/getTree" \
  -H 'Content-Type: application/json' -d '{}'

# ─── ۳) فرانت ───
hdr '3/3 فرانت: pull ca4c208 + بیلد (npm) + restart'
cd $FW
echo "HEAD فعلی: $(git rev-parse --short HEAD)"
git fetch origin 2>&1 | sed 's/^/  /'
git reset --hard origin/main 2>&1 | sed 's/^/  /'
echo "HEAD جدید: $(git rev-parse --short HEAD) (باید ca4c208 باشد)"

rm -rf .next-prev
mv .next .next-prev 2>/dev/null
if npm run build > /tmp/front-build11.log 2>&1; then
  echo '  ✓ بیلد فرانت سبز'
  rm -rf .next-prev
  pm2 restart megan-web --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
  sleep 8
else
  rm -rf .next
  [ -d .next-prev ] && mv .next-prev .next
  pm2 restart megan-web >/dev/null 2>&1
  echo '[X] FRONT BUILD FAIL — ۲۵ خط آخر (سایت با .next قبلی برگشت):'
  tail -25 /tmp/front-build11.log | sed 's/^/    /'
  echo "### IMACH-STEP11 end (FAIL-front): $(date '+%F %T') ###"
  echo 'کل این خروجی را برای دستیار بفرستید.'
  exit 1
fi

echo -n '  صفحهٔ فیلتر: HTTP '
curl -s -m 30 -o /dev/null -w '%{http_code}\n' "https://$DOMAIN/product-filter?node=agri.fruit.pear"

echo
echo "### IMACH-STEP11 end: $(date '+%F %T') ###"
echo 'کل این خروجی را برای دستیار بفرستید.'
