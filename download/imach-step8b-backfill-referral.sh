#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۸b: تکمیل db push — بک‌فیل کدهای رفرال + مهاجرت نشستن
#
#  چرا: STEP8 موفق بود ولی `prisma db push` وسط راه روی ایندکس
#  User_referral_code_key خطای E11000 خورد (کلید null تکراری) و قبل از
#  رسیدن به ستون‌های province_id/city_id متوقف شد. اما نکتهٔ مهم:
#  خود بک‌اند با HEAD جدید بالا آمده و Prisma در حال اجرا، ستون‌های
#  province_id/city_id را خودکار nullable گرفته — getList الان سالم است
#  (تأیید شد: ۶۲,۶۹۸ آگهی + fallback کار می‌کند).
#  این گام فقط دیتابیس را کاملاً هم‌گام می‌کند تا db pushهای آینده شکست نخورند.
#
#  کامیت c44e98d (megan-back) — نسخهٔ v2:
#   • scripts/backfill-referral-codes.mjs — حالا با فیلتر خام مونگو
#     ($or: null صریح + $exists:false) همهٔ کاربرانِ بدونِ کد را می‌گیرد؛
#     قبلاً فیلتر Prisma «null» سندهای «بدون فیلد» را نمی‌دید → «۰ کاربر»
#     گزارش می‌شد و ایندکس unique روی همان nullها دوباره می‌شکست.
#   • ثبت‌نام معمولی هم از حالا کد رفرال می‌سازد
#
#  اجرا به‌عنوان root در PuTTY. idempotent. ~۵-۱۰ دقیقه.
# ═══════════════════════════════════════════════════════════════════
set -u
umask 077

BK=/var/www/megan-back
DOMAIN=imach.ir

hdr(){ echo; echo "═══ $* ═══"; }
echo "### IMACH-STEP8b start: $(date '+%F %T') ###"

hdr '1/3 بک‌اند: pull c44e98d'
cd $BK
echo "HEAD فعلی: $(git rev-parse --short HEAD)"
git fetch origin 2>&1 | sed 's/^/  /'
git reset --hard origin/main 2>&1 | sed 's/^/  /'
echo "HEAD جدید: $(git rev-parse --short HEAD) (باید c44e98d باشد)"

hdr '2/3 بک‌فیل کدهای رفرال null'
# این‌بار فیلتر خام مونگو است — تعداد واقعی را می‌بیند (نه «۰»).
# اجرای مکرر ایمن است (فقط nullها/غایب‌ها را می‌گیرد).
node scripts/backfill-referral-codes.mjs 2>&1 | tail -6 | sed 's/^/  /'

hdr '3/3 prisma db push — این‌بار باید کامل رد شود'
npm run db:push 2>&1 | tail -10 | sed 's/^/  /'
echo
if npm run db:push 2>&1 | grep -qE 'already in sync|No changes'; then
  echo '✓ اسکیمای دیتابیس کاملاً هم‌گام است'
fi

# بیلد+ری‌استارت بک (کد auth هم عوض شده — کد رفرال از ثبت‌نام)
rm -rf dist && rm -f tsconfig.tsbuildinfo
if npm run build > /tmp/back-build8b.log 2>&1; then
  pm2 restart megan-back --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
  sleep 6
  echo -n '  health: '
  curl -s -m 20 http://127.0.0.1:4000/api/v1/health | head -c 160; echo
else
  echo '[X] BUILD FAIL — ۲۰ خط آخر:'
  tail -20 /tmp/back-build8b.log | sed 's/^/  /'
  pm2 restart megan-back >/dev/null 2>&1
fi

hdr 'تأیید نهایی'
echo -n '  getList (بدون فیلتر): '
curl -s -m 30 -o /tmp/l8b.json -w 'HTTP %{http_code} | ' "https://$DOMAIN/api/v1/catalog/v2/getList" \
  -H 'Content-Type: application/json' -d '{"perPage":2}'
grep -q '"status":true' /tmp/l8b.json && echo '✓ سالم' || { echo; head -c 200 /tmp/l8b.json; }

echo -n '  getList (node=agri): '
curl -s -m 30 -o /tmp/l8b2.json -w 'HTTP %{http_code} | ' "https://$DOMAIN/api/v1/catalog/v2/getList" \
  -H 'Content-Type: application/json' -d '{"nodeKey":"agri","perPage":2}'
grep -q '"status":true' /tmp/l8b2.json && echo '✓ سالم' || { echo; head -c 200 /tmp/l8b2.json; }

echo
echo "### IMACH-STEP8b end: $(date '+%F %T') ###"
echo 'خروجی را برای دستیار بفرستید.'
