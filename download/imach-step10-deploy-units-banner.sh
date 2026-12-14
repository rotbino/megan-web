#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۱۰: واحد دسته در فرم ثبت آگهی + حذف بنر آزمایشی
#
#  دو تغییر این گام:
#   1) بک (megan-back, کامیت 0bdc257): getTree حالا فیلد unit دارد —
#      واحد فروش غالب هر گره (۷۲۰ کلید، تولیدشده از دیتای واقعی پاسکال).
#      فرانت در گام ۲/۳ ویزارد ثبت آگهی به‌جای پرانتز خالی «()»، واحد
#      واقعی را نشان می‌دهد: «میزان موجودی (کیلوگرم)»، «هر دستگاه»…
#      + فرم درخواست خرید و دفتر خریدار هم همین حالا واحد درست دارند.
#   2) فرانت (megan-web, کامیت 7c0e061): بنر «فیلتر پیشرفته در مرحلهٔ
#      آزمایش است و به‌تدریج کامل می‌شود…» حذف شد (دیگر آزمایشی نیست).
#
#  اجرا به‌عنوان root در PuTTY. idempotent. ~۱۵-۲۰ دقیقه.
# ═══════════════════════════════════════════════════════════════════
set -u
umask 077

BK=/var/www/megan-back
FW=/var/www/megan-web
DOMAIN=imach.ir

hdr(){ echo; echo "═══ $* ═══"; }
echo "### IMACH-STEP10 start: $(date '+%F %T') ###"

# ─── ۱) بک‌اند ───
hdr '1/3 بک‌اند: pull 0bdc257 + بیلد + restart'
cd $BK
echo "HEAD فعلی: $(git rev-parse --short HEAD)"
git fetch origin 2>&1 | sed 's/^/  /'
git reset --hard origin/main 2>&1 | sed 's/^/  /'
echo "HEAD جدید: $(git rev-parse --short HEAD) (باید 0bdc257 باشد)"

rm -rf dist && rm -f tsconfig.tsbuildinfo
if npm run build > /tmp/back-build10.log 2>&1; then
  echo '  ✓ بیلد سبز'
  pm2 restart megan-back --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
  sleep 10
  echo -n '  health: '
  curl -s -m 25 http://127.0.0.1:4000/api/v1/health | head -c 160; echo
else
  echo '[X] BUILD FAIL — ۲۵ خط آخر:'
  tail -25 /tmp/back-build10.log | sed 's/^/    /'
fi

hdr '2/3 تأیید زندهٔ واحد در getTree'
echo -n '  getTree: HTTP '
curl -s -m 90 -o /tmp/t10.json -w '%{http_code}\n' "https://$DOMAIN/api/v1/catalog/v2/getTree" \
  -H 'Content-Type: application/json' -d '{}'
python3 - <<'PY'
import json, sys
try:
    d = json.load(open('/tmp/t10.json'))
    roots = d['data']['roots']
except Exception as e:
    print('  [!] JSON نشد:', e); sys.exit(0)

def find(nodes, key):
    for n in nodes or []:
        if n.get('key') == key: return n
        c = find(n.get('children'), key)
        if c: return c
    return None

def unit_of(key):
    n = find(roots, key)
    return (n or {}).get('unit')

print()
for label, key in [
    ('سیب', 'agri.fruit.apple'),
    ('پسته', 'agri.nuts.pistachio'),
    ('دستگاه برش CNC', 'machinery.workshop.cutter'),
    ('استیل', 'metals.stainless'),
]:
    print(f'  {label}: واحد = {unit_of(key)!r}')

n_unit = 0; total = 0
def walk(nodes):
    global n_unit, total
    for n in nodes or []:
        total += 1
        if n.get('unit'): n_unit += 1
        walk(n.get('children'))
walk(roots)
print(f'\n  گره‌های دارای unit در پاسخ زنده: {n_unit}/{total}')
print('  ✓ واحد زنده است — فرانت هم‌اکنون آن را نشان می‌دهد' if n_unit > 500 else '  [!] کم است — بک قدیم سرو می‌شود؛ دوباره دیپلوی را چک کن')
PY

# ─── ۳) فرانت ───
hdr '3/3 فرانت: pull 7c0e061 + بیلد + restart'
cd $FW
echo "HEAD فعلی: $(git rev-parse --short HEAD)"
git fetch origin 2>&1 | sed 's/^/  /'
git reset --hard origin/main 2>&1 | sed 's/^/  /'
echo "HEAD جدید: $(git rev-parse --short HEAD) (باید 7c0e061 باشد)"

rm -rf .next
if bun run build > /tmp/front-build10.log 2>&1; then
  echo '  ✓ بیلد فرانت سبز'
  pm2 restart megan-web --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
  sleep 8
  echo -n '  صفحهٔ فیلتر (بدون بنر): HTTP '
  curl -s -m 30 -o /dev/null -w '%{http_code}\n' "https://$DOMAIN/product-filter"
  echo -n '  بنر در HTML نیست (خالی=تمیز): '
  curl -s -m 30 "https://$DOMAIN/product-filter" | grep -o 'مرحلهٔ آزمایش' | head -1; echo
else
  echo '[X] FRONT BUILD FAIL — ۲۵ خط آخر:'
  tail -25 /tmp/front-build10.log | sed 's/^/    /'
fi

echo
echo "### IMACH-STEP10 end: $(date '+%F %T') ###"
echo 'کل این خروجی را برای دستیار بفرستید.'
