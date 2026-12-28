#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۱۲ (۲۹-۱۲): دیپلوی «مهاجرت تصاویر آروان + WebP»
#
#  چه چیزی نصب می‌شود:
#    • پنل جدید دیتا ایمپورت → «مهاجرت تصاویر آروان» (تست آخرین آگهی
#      + مهاجرت resumeپذیر + اسلایدر کیفیت اصلی/تامبنیل)
#    • خروجی WebP برای همهٔ آپلودهای جدید (فرانت — بدون تغییر بک‌اند)
#    • همگام‌سازی خودکارِ پس‌زمینهٔ آپلودهای تازه به باکت imach (مود arvan)
#    • سوییچر IMAGE_SOURCE=arvan|local در .env (پیش‌فرض local — بی‌خطر)
#    • رزالور مشترک تصاویر + ری‌رایت /uploads (dev)
#  اجرا به‌عنوان root در PuTTY. idempotent. ~۳-۵ دقیقه.
#  ⚠ کلیدهای آروان «تایپ تعامتی» می‌شوند — در هیچ فایل کامیت‌شده‌ای ذخیره
#    نمی‌شوند؛ فقط megan-web/.env (خارج از git).
# ═══════════════════════════════════════════════════════════════════
set -u
W=/var/www/megan-web
DOMAIN=imach.ir

hdr(){ echo; echo "═══ $* ═══"; }
echo "### IMACH-STEP12 start: $(date '+%F %T') ###"

hdr '1/4 فرانت: pull'
cd $W
git fetch origin 2>&1 | sed 's/^/  /'
git reset --hard origin/main 2>&1 | sed 's/^/  /'
echo "HEAD: $(git rev-parse --short HEAD)"

hdr '2/4 .env فرانت — کلیدهای آروان + سوییچ local'
# IMAGE_SOURCE=local → تا قبل از سوییچ، هیچ URL سرویس‌شده‌ای عوض نمی‌شود
ensure_line(){
  KEY="$1"; VAL="$2"; DEFAULT="$3"
  CUR=$(grep "^${KEY}=" "$W/.env" 2>/dev/null | tail -1 | cut -d= -f2)
  if [ -z "$CUR" ]; then
    printf '%s=%s\n' "$KEY" "${VAL:-$DEFAULT}" >> "$W/.env"
    echo "  + $KEY نوشته شد"
  else
    echo "  = $KEY از قبل هست: $CUR"
  fi
}
[ -f "$W/.env" ] || printf 'BACKEND_URL=http://127.0.0.1:4000\nNEXT_PUBLIC_SITE_URL=https://imach.ir\n' > "$W/.env"
ensure_line IMAGE_SOURCE "" "local"

# کلیدها: فقط اگر خالی‌اند پرسیده می‌شوند (read -s — هرگز echo نمی‌شود)
if ! grep -q '^ARVAN_ACCESS_KEY=..*' "$W/.env" 2>/dev/null; then
  echo '  کلیدهای API صندوقچه imach را از پنل آروان (فضای ابری → کلیدهای API) بردارید:'
  read -p '  Access Key: ' AK </dev/tty
  printf 'ARVAN_ACCESS_KEY=%s\n' "$AK" >> "$W/.env"
  unset AK
  echo '  ✓ Access Key ثبت شد'
else
  echo '  = ARVAN_ACCESS_KEY از قبل هست'
fi
if ! grep -q '^ARVAN_SECRET_KEY=..*' "$W/.env" 2>/dev/null; then
  read -s -p '  Secret Key (نمایش داده نمی‌شود): ' SK </dev/tty; echo
  printf 'ARVAN_SECRET_KEY=%s\n' "$SK" >> "$W/.env"
  unset SK
  echo '  ✓ Secret Key ثبت شد'
else
  echo '  = ARVAN_SECRET_KEY از قبل هست'
fi
chmod 600 "$W/.env"

hdr '3/4 بیلد + ری‌استارت (بدون وابستگی جدیدی — نصبی لازم نیست)'
rm -rf .next-prev
mv .next .next-prev 2>/dev/null
if npm run build > /tmp/web-build12.log 2>&1; then
  pm2 restart megan-web --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
  sleep 8
  echo -n '  صفحهٔ اصلی: HTTP '
  curl -s -o /dev/null -m 25 -w '%{http_code}\n' "https://$DOMAIN/"
else
  rm -rf .next; [ -d .next-prev ] && mv .next-prev .next
  pm2 restart megan-web >/dev/null 2>&1
  echo '  [X] BUILD FAIL — ۲۵ خط آخر:'
  tail -25 /tmp/web-build12.log | sed 's/^/    /'
  exit 1
fi

hdr '4/4 سلامت موتور مهاجرت (بدون تغییر چیزی — فقط status)'
cd $W
set -a; . $W/.env; set +a
node scripts/migrate-images.mjs status 2>/dev/null | tail -1 > /tmp/mig-status.json
python3 - <<'PY' 2>/dev/null || echo '  (خروجی خام:)' && cat /tmp/mig-status.json
import json
try:
    j=json.load(open('/tmp/mig-status.json'))
    print('  فایل‌های دیسک:', j.get('totalFiles','?'), '| تامبنیل باکت قدیمی:', j.get('totalRemote','?'))
    print('  فیلدهای پایش:', ' , '.join(j.get('collections',[])))
    print('  وضعیت موتور:', 'سالم ✓' if j.get('ok') else 'خطا: '+str(j.get('message')))
except Exception:
    print('  json خوانده نشد — خروجی خام را ببینید')
PY

echo
echo '□□□ قدم‌های بعدی (به‌ترتیب):'
echo '  ۱) پنل: https://imach.ir/data-import/arvan-migrate → «اجرای تست» (آخرین آگهی)'
echo '     → کیفیت قبل/بعد را ببینید؛ اسلایدر کیفیت را در صورت نیاز تنظیم و دوباره تست کنید'
echo '  ۲) «شروع مهاجرت» → تا پایان پیشرفت (اگر قطع شد، دکمه دوباره = ادامه از همان‌جا)'
echo '  ۳) چشمی چند آگهی را در imach.ir باز کنید (تا این لحظه همه‌چیز از خود سرور سرو می‌شود)'
echo '  ۴) سوییچ به آروان: bash imach-step12b-arvan-switch.sh arvan'
echo '     (برگشت: bash imach-step12b-arvan-switch.sh local)'
echo
echo "### IMACH-STEP12 end: $(date '+%F %T') ###"
echo 'کل این خروجی را برای دستیار بفرستید.'
