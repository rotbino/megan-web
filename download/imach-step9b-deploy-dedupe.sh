#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۹b: دیپلوی رفع کلیدهای دوبل (کامیت 2ce04a6)
#
#  چرا: STEP9 زنده شد و فیلترهای تخصصی جدید به فرانت می‌رسند (۷۱۴/۷۲۰ گره
#  attr دارند)، ولی اسکن زندهٔ getTree نشان داد ۲۹ گره کلید attr تکراری
#  داشتند (مثل انار که دو «نوع کالا» با دو سری گزینهٔ متفاوت می‌دید —
#  inline قدیمی درخت + نسخهٔ جدید فایل شاخه). فرانت هر دو را رندر
#  می‌کرد → فیلتر تکراری و گیج‌کننده.
#  این کامیت نسخه‌های تکراری را حذف کرد (نسخهٔ inline درخت مقدم — گزینه‌هایش
#  از نمونه‌گیری واقعی ۴۰۰۰ آگهی آمده). تأیید محلی: صفر کلید دوبل در ۷۲۰ گره.
#
#  اجرا به‌عنوان root در PuTTY. idempotent. ~۱۰ دقیقه.
# ═══════════════════════════════════════════════════════════════════
set -u
umask 077

BK=/var/www/megan-back
DOMAIN=imach.ir

hdr(){ echo; echo "═══ $* ═══"; }
echo "### IMACH-STEP9b start: $(date '+%F %T') ###"

hdr '1/2 بک‌اند: pull 2ce04a6 + بیلد + restart'
cd $BK
echo "HEAD فعلی: $(git rev-parse --short HEAD)"
git fetch origin 2>&1 | sed 's/^/  /'
git reset --hard origin/main 2>&1 | sed 's/^/  /'
echo "HEAD جدید: $(git rev-parse --short HEAD) (باید 2ce04a6 باشد)"

rm -rf dist && rm -f tsconfig.tsbuildinfo
if npm run build > /tmp/back-build9b.log 2>&1; then
  echo '  ✓ بیلد سبز'
  pm2 restart megan-back --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
  sleep 10
  echo -n '  health: '
  curl -s -m 25 http://127.0.0.1:4000/api/v1/health | head -c 160; echo
else
  echo '[X] BUILD FAIL — ۲۵ خط آخر:'
  tail -25 /tmp/back-build9b.log | sed 's/^/    /'
fi

hdr '2/2 تأیید زنده — این‌بار مسیر درست: data.roots'
# توجه: پاسخ getTree در data.roots است (نه data.tree) — باگ چکِ STEP9 همین بود.
echo -n '  getTree: HTTP '
curl -s -m 90 -o /tmp/t9b.json -w '%{http_code}\n' "https://$DOMAIN/api/v1/catalog/v2/getTree" \
  -H 'Content-Type: application/json' -d '{}'
python3 - <<'PY'
import json, sys
try:
    d = json.load(open('/tmp/t9b.json'))
    roots = d['data']['roots']
except Exception as e:
    print('  [!] خواندن JSON نشد:', e); sys.exit(0)

def find(nodes, key):
    for n in nodes or []:
        if n.get('key') == key: return n
        c = find(n.get('children'), key)
        if c: return c
    return None

def attrs(key):
    n = find(roots, key)
    return [a['key'] for a in (n or {}).get('attrs') or []]

print()
print('  ۱) میوه (agri.fruit):', attrs('agri.fruit'))
print('     → فیلترهای جدید «سورت/اندازه» و «بازار مصرف» باید باشد')
f = attrs('agri.fruit')
print('     ✓' if 'size' in f and 'usage' in f else '     [!]!')

print('  ۲) انار (pomegranate):', attrs('agri.fruit.pomegranate'))
print('     → «ctype» باید فقط یک‌بار باشد (نه دوبل)')
p = attrs('agri.fruit.pomegranate')
print('     ✓' if p.count('ctype') == 1 else '     [!] هنوز دوبل!')

print('  ۳) دستگاه برش (machinery.workshop.cutter):', attrs('machinery.workshop.cutter'))
print('     → فیلترهای جدید «نوع برش» و «طاول»')
m = attrs('machinery.workshop.cutter')
print('     ✓' if 'system' in m and 'table' in m else '     [!]!')

# اسکن کامل دوبل‌ها
dups = []
def walk(nodes):
    for n in nodes or []:
        keys = [a['key'] for a in (n.get('attrs') or [])]
        d = {k for k in keys if keys.count(k) > 1}
        if d: dups.append(f"{n['key']}: {sorted(d)}")
        walk(n.get('children'))
walk(roots)
print()
print('  ۴) اسکن کل درخت — گره‌های با کلید دوبل:', len(dups))
for x in dups[:10]: print('     ', x)
print('     ✓ صفر دوبل — تمیز' if not dups else '     [!] بالا را گزارش بده')
PY

echo
echo "### IMACH-STEP9b end: $(date '+%F %T') ###"
echo 'کل این خروجی را برای دستیار بفرستید.'
