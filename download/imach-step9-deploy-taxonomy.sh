#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۹: دیپلوی بازنگری عمیق ویژگی‌های دسته‌ها (کامیت acdb222)
#
#  تغییرات این کامیت (megan-back):
#   • agri.ts کامل بازنویسی — ارقام واقعی هر محصول بازار ایران:
#     انار (ملس/رب/شیشه/برساوک)، لوبیا (چیتی/فلفزی/کاشی)، کشمش
#     (شمبی/تمسه/سلطانی)، هل (سبز/سقی)، گوجه (ریحانی/کرت‌باز/پاستایی)…
#   • +۳۷ attr تخصصی ماشین‌آلات (ظرفیت/عرض کار/گج بافندگی/طاول برش/CNC)
#   • +۴۷ attr خانواده‌ای در ۱۳ شاخه (بازار مصرف: هوف/رستوران/صنایع/صادرات
#     + بستهٔ عمده: گونی/گالن/کارتن‌هی/فله)
#   • موج ۳: همهٔ ۱۵ ریشهٔ دسته، فیلتر سطح-بازار گرفتند (فصل برداشت،
#     دیم/آبی، فود-گرید، سایزبندی، مقیاس پروژه، خلوص…)
#   • نتیجه: گره‌های «تخصصی≤۲» از ۲۱۱/۷۲۰ → ۱۱/۷۲۰ (۹۵٪ پوشش تخصصی)؛
#     میانگین attr مؤثر هر گره از ۷.۳ → ۹.۳
#   • فرقی در ظاهر سایت نمی‌کند؟ می‌کند: صفحهٔ /product-filter هر دسته
#     الان فیلترهای تخصصی همان بازار را نشان می‌دهد.
#
#  اجرا به‌عنوان root در PuTTY. idempotent. ~۱۰-۱۵ دقیقه.
# ═══════════════════════════════════════════════════════════════════
set -u
umask 077

BK=/var/www/megan-back
DOMAIN=imach.ir

hdr(){ echo; echo "═══ $* ═══"; }
echo "### IMACH-STEP9 start: $(date '+%F %T') ###"

hdr '1/3 بک‌اند: pull acdb222'
cd $BK
echo "HEAD فعلی: $(git rev-parse --short HEAD)"
git fetch origin 2>&1 | sed 's/^/  /'
git reset --hard origin/main 2>&1 | sed 's/^/  /'
echo "HEAD جدید: $(git rev-parse --short HEAD) (باید acdb222 باشد)"

hdr '2/3 بیلد + restart'
rm -rf dist && rm -f tsconfig.tsbuildinfo
if npm run build > /tmp/back-build9.log 2>&1; then
  echo '  ✓ بیلد سبز'
  pm2 restart megan-back --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
  sleep 10
  echo -n '  health: '
  curl -s -m 25 http://127.0.0.1:4000/api/v1/health | head -c 160; echo
else
  echo '  [X] BUILD FAIL — ۲۵ خط آخر:'
  tail -25 /tmp/back-build9.log | sed 's/^/    /'
fi

hdr '3/3 تأیید زندهٔ فیلترهای جدید'
# شاخهٔ نمونه: میوه — باید الان «سورت/اندازه» و «بازار مصرف» تازه بیاید
echo -n '  getList همه: '
curl -s -m 30 -o /tmp/l9.json -w 'HTTP %{http_code} | ' "https://$DOMAIN/api/v1/catalog/v2/getList" \
  -H 'Content-Type: application/json' -d '{"perPage":2}'
grep -q '"status":true' /tmp/l9.json && echo '✓ سالم' || { echo; head -c 200 /tmp/l9.json; }

echo -n '  getTree: HTTP '
curl -s -m 60 -o /tmp/t9.json -w '%{http_code}\n' "https://$DOMAIN/api/v1/catalog/v2/getTree" \
  -H 'Content-Type: application/json' -d '{}'
if grep -q '"status":true' /tmp/t9.json 2>/dev/null; then
  echo '  ✓ درخت دریافت شد — چک فیلتر تازهٔ میوه:'
  python3 - <<'PY'
import json
try:
    d = json.load(open('/tmp/t9.json'))
    data = d.get('data') or {}
    tree = data.get('tree') or data
    found = []
    def walk(nodes):
        for n in nodes or []:
            if n.get('key') == 'agri.fruit':
                found.extend(a.get('key','?') for a in n.get('attrs') or [])
            walk(n.get('children'))
    walk(tree if isinstance(tree, list) else [tree])
    has_new = 'size' in found and 'usage' in found
    print(f'    attrsهای agri.fruit: {found}')
    print('    ✓ فیلتر «سورت/اندازه + بازار مصرف» جدیدِ میوه زنده است' if has_new else '    [!] attrهای جدید دیده نشد — خروجی را بفرستید')
except Exception as e:
    print('    [!] parse fail:', e)
PY
else
  echo '  [!] getTree پاسخ نداد — شاید کند است؛ ۶۰ ثانیه صبر و دوباره خروجی را بفرستید'
fi

echo
echo "### IMACH-STEP9 end: $(date '+%F %T') ###"
echo 'کل این خروجی را برای دستیار بفرستید.'
