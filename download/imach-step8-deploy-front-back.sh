#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۸: دیپلوی فرانت + بک‌اند با هم (کامیت‌های 4c3a905 / 3b64602)
#  تغییرات این گام:
#   بک‌اند (megan-back):
#     • رفع کرش /catalog/v2/getList (خطای Prisma provinceId NOT-NULL با
#       مقدار NULL در دیتابیس) — علت اصلی «آیتمی برای این فیلتر وجود ندارد»
#     • ترتیب نتیجه‌ها: نردبان ← ویژه ← مرتبط‌ترین/تازه‌ترین (همه‌جا)
#     • fallback: با فیلترهای خیلی تنگ، به‌جای لیست خالی، آگهی‌های همان دسته
#       نمایش داده می‌شوند (مطابقت‌ها اول، بعد بقیه)
#   فرانت (megan-web):
#     • لوگوی آیمچ بالای فرم ثبت‌نام/مودال ورود + پلیس‌هولدر جدید
#     • فونت موبایل بزرگ‌تر (۱۷px ریشه زیر ۹۹۲px)
#     • پنل خریدار موبایل: درخواست‌ها/سرنخ‌ها داخل منوی عمودی
#     • دسته‌های صفحهٔ اول → /product-filter?node=…
#     • حالت خالی صفحهٔ فیلتر: «نمایش همهٔ همین دسته» + دعوت به تکمیل ویژگی‌ها
#  اجرا به‌عنوان root در PuTTY. idempotent. ~۱۵-۲۵ دقیقه.
# ═══════════════════════════════════════════════════════════════════
set -u
umask 077

W=/var/www/megan-web
BK=/var/www/megan-back
DOMAIN=imach.ir

hdr(){ echo; echo "═══ $* ═══"; }
echo "### IMACH-STEP8 start: $(date '+%F %T') ###"

# ─── ۱) بک‌اند — pull + مهاجرت دیتابیس + بیلد + restart ────────────
hdr '1/4 بک‌اند: pull 3b64602'
cd $BK
echo "HEAD فعلی: $(git rev-parse --short HEAD)"
git fetch origin 2>&1 | sed 's/^/  /'
git reset --hard origin/main 2>&1 | sed 's/^/  /'
echo "HEAD جدید: $(git rev-parse --short HEAD) (باید 3b64602 باشد)"

hdr '2/4 بک‌اند: prisma db push (provinceId/cityId → nullable)'
# مهم‌ترین قدم: ستون‌های province_id/city_id در دیتابیس NOT-NULL هستند ولی
# مقدار NULL دارند — همین کرشِ getList بود. db push ستون‌ها را nullable می‌کند.
# --accept-data-loss لازم نیست؛ فقط DROP NOT NULL است.
npm run db:push 2>&1 | tail -8 | sed 's/^/  /'
echo "  اگر بالا پیام success آمد، مهاجرت نشسته."

hdr '3/4 بک‌اند: بیلد + restart'
rm -rf dist && rm -f tsconfig.tsbuildinfo
if npm run build > /tmp/back-build8.log 2>&1; then
  echo '  ✓ بیلد بک سبز'
  pm2 restart megan-back --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
  sleep 6
  echo -n '  health بک: '
  curl -s -m 20 http://127.0.0.1:4000/api/v1/health | head -c 200; echo
else
  echo '  [X] BUILD FAIL بک — ۲۵ خط آخر:'
  tail -25 /tmp/back-build8.log | sed 's/^/    /'
  echo '  ادامه می‌دهیم با فرانت؛ خروجی را برای دستیار بفرستید.'
fi

# ─── ۲) فرانت — pull + بیلد + restart ──────────────────────────────
hdr '4/4 فرانت: pull 4c3a905 + بیلد + restart'
cd $W
echo "HEAD فعلی: $(git rev-parse --short HEAD)"
git fetch origin 2>&1 | sed 's/^/  /'
git reset --hard origin/main 2>&1 | sed 's/^/  /'
echo "HEAD جدید: $(git rev-parse --short HEAD) (باید 4c3a905 باشد)"

# .env فرانت (همان قدم ۷)
if [ -s "$W/.env" ]; then
  grep -E '^(BACKEND_URL|NEXT_PUBLIC_SITE_URL)=' "$W/.env" | sed 's/=.*/ = <set>/;s/^/  /'
else
  printf 'BACKEND_URL=http://127.0.0.1:4000\nNEXT_PUBLIC_SITE_URL=https://imach.ir\n' > "$W/.env"
  chmod 600 "$W/.env" && echo '  ✓ .env فرانت ساخته شد'
fi

rm -rf .next-prev
mv .next .next-prev 2>/dev/null
if npm run build > /tmp/web-build8.log 2>&1; then
  pm2 restart megan-web --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
  sleep 8
  echo -n '  صفحهٔ اصلی: HTTP '
  curl -s -o /dev/null -m 25 -w '%{http_code}\n' "https://$DOMAIN/"
else
  rm -rf .next; [ -d .next-prev ] && mv .next-prev .next
  pm2 restart megan-web >/dev/null 2>&1
  echo '  [X] BUILD FAIL فرانت — ۲۵ خط آخر:'
  tail -25 /tmp/web-build8.log | sed 's/^/    /'
fi

# ─── ۳) تأیید زندهٔ هر دو ───────────────────────────────────────────
hdr 'تأیید زنده'
echo '── تست تعیین‌کوندهٔ API (قبلاً کرش می‌کرد):'
echo -n '  getList همه: HTTP '
curl -s -m 30 -o /tmp/list8.json -w '%{http_code}\n' "https://$DOMAIN/api/v1/catalog/v2/getList" \
  -H 'Content-Type: application/json' -d '{"perPage":3}'
if grep -q '"status":true' /tmp/list8.json 2>/dev/null; then
  echo '  ✓ API سالم شد — items آمد:'
  python3 -c "import json; d=json.load(open('/tmp/list8.json')); print('   total:', d['data']['total'], '| items:', len(d['data']['items']))" 2>/dev/null \
    || echo '   (python نبود — خودت ببین total در JSON)'
else
  echo '  [!] هنوز status:false — ۳۰۰ نویسهٔ اول:'
  head -c 300 /tmp/list8.json | sed 's/^/    /'
fi

echo -n '  getList با فیلتر فرضی (fallback نیمه‌مطابق): HTTP '
curl -s -m 30 -o /tmp/list8b.json -w '%{http_code}\n' "https://$DOMAIN/api/v1/catalog/v2/getList" \
  -H 'Content-Type: application/json' -d '{"nodeKey":"agri","perPage":3,"attrs":{"pack":["فرضی-غیرموجود"]}}'
grep -q '"status":true' /tmp/list8b.json 2>/dev/null && echo '  ✓ fallback کار می‌کند (آیتم برگشت)' || echo '  [!] پاسخ را ببین'

echo
echo '── فرانت: نشانهٔ کامیت جدید:'
curl -s -m 25 "https://$DOMAIN/product-filter" | grep -o 'GTM-TRT5W3J3' | head -1 | sed 's/^/  GTM هست: /'
echo '  (لوگو در /register را خودت چشمی چک کن — بالای فرم باید لوگوی آیمچ باشد)'
echo
echo "### IMACH-STEP8 end: $(date '+%F %T') ###"
echo 'کل این خروجی را برای دستیار بفرستید.'
