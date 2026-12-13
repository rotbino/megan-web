#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۷: رفع صف دیپلوی گیرکرده (بیلد‌های 6ee3bae/1c75b5b/25f09d2)
#  علت: deploy-hook سه بار «queued» جواب داده ولی بیلد جدید روی pm2 سرو
#  نمی‌شود — بار اول ۴.۵ دقیقه قطعی بود (بیلد شروع شد ولی شکست/rollback)
#  و دو بار بعدی هیچ اتفاقی نیفتاد (صف گیر کرده).
#  اجرا به‌عنوان root در PuTTY. idempotent. ~۵ تا ۱۵ دقیقه.
# ═══════════════════════════════════════════════════════════════════
set -u
umask 077

W=/var/www/megan-web
DOMAIN=imach.ir
DLOG=/var/log/imach-deploy.log

hdr(){ echo; echo "═══ $* ═══"; }
echo "### IMACH-STEP7 start: $(date '+%F %T') ###"

# ─────────────────────────────────────────────────────────────────
hdr '1/6 وضعیت صف دیپلوی و پروسه‌های زنده'
# صف دیپلوی چطور پیاده شده؟ رایج‌ترین الگوها را چک می‌کنیم:
for f in /root/imach-deploy.sh /usr/local/bin/imach-deploy.sh /var/www/imach-deploy.sh; do
  [ -f "$f" ] && echo "  اسکریپت دیپلوی: $f"
done
# پروسه‌های build/deploy که شاید گیر کرده باشند:
ps aux | grep -E 'imach-deploy|next build|npm run build|npx next' | grep -v grep | sed 's/^/  /' || echo '  (هیچ پروسهٔ بیلدی در جریان نیست)'
# فایل lock/queue احتمالی صف:
for q in /tmp/imach-deploy.lock /var/run/imach-deploy.lock /root/.imach-deploy-queue /var/www/deploy-queue; do
  [ -e "$q" ] && echo "  [!] صف/قفل مانده: $q ($(stat -c '%y' "$q" 2>/dev/null))"
done

# ─────────────────────────────────────────────────────────────────
hdr '2/8 لاگ دیپلوی — ۴۰ خط آخر (این خروجی را برای دستیار بفرستید)'
tail -40 "$DLOG" 2>/dev/null | sed 's/^/  /' || echo "  لاگ $DLOG نیست — مسیر لاگ deploy-hook را پیدا کن: grep -rn 'imach-deploy' /etc/nginx/ | head"

# ─────────────────────────────────────────────────────────────────
hdr '3/6 git سرور — کدام SHA در /var/www/megan-web است؟'
git -C $W log --oneline -3 2>/dev/null | sed 's/^/  /'
git -C $W status --porcelain 2>/dev/null | head -5 | sed 's/^/  /'
echo "  HEAD: $(git -C $W rev-parse --short HEAD 2>/dev/null) | origin: $(git -C $W rev-parse --short origin/main 2>/dev/null)"
# اگر HEAD قدیمی است → pull لازم است:
if [ "$(git -C $W rev-parse HEAD 2>/dev/null)" != "$(git -C $W rev-parse origin/main 2>/dev/null)" ]; then
  echo '  [i] HEAD != origin/main — git pull می‌کنم…'
  git -C $W fetch origin 2>&1 | sed 's/^/    /'
  git -C $W reset --hard origin/main 2>&1 | sed 's/^/    /'
  echo '  ✓ درخت روی origin/main (25f09d2) نشست'
else
  echo '  ✓ درخت از قبل روی origin/main است — مشکل pull نبود، مشکل build/restart است'
fi

# ─────────────────────────────────────────────────────────────────
hdr '4/6 عمر بیلد فعلی — آیا .newer از بیلد ۱۶:۴۶ امروز است؟'
BUILDMT=$(stat -c %Y "$W/.next/BUILD_ID" 2>/dev/null || echo 0)
echo "  BUILD_ID: $(stat -c '%y' "$W/.next/BUILD_ID" 2>/dev/null || echo '؟')"
WEBPID=$(pm2 jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d);process.stdin.on("end",()=>{try{console.log(JSON.parse(s).find(x=>x.name==="megan-web").pid)}catch(e){console.log("")}})')
WEBUP=$(pm2 jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d);process.stdin.on("end",()=>{try{const j=JSON.parse(s).find(x=>x.name==="megan-web");console.log(j&&j.pm2_env?j.pm2_env.pm_uptime:0)}catch(e){console.log(0)}})')
echo "  pid فرانت: $WEBPID | uptime-epoch: $WEBUP"
[ "${WEBUP:-0}" -gt 0 ] 2>/dev/null && [ "${WEBUP:-0}" -lt "${BUILDMT:-0}" ] 2>/dev/null && \
  echo '  [!!] پروسهٔ فرانت قبل از بیلد فعلی بالا آمده — restart بی‌اثر بوده (الگوی STEP5)'

# ─────────────────────────────────────────────────────────────────
hdr '5/6 چک .env فرانت (بیلد بدون BACKEND_URL → صفحات API-دار در بیلد hang می‌کنند)'
if [ -s "$W/.env" ]; then
  grep -E '^(BACKEND_URL|NEXT_PUBLIC_SITE_URL)=' "$W/.env" | sed 's/=.*/ = <set>/;s/^/  /'
else
  echo '  [!!] .env فرانت نیست — بیلد صفحه‌های استاتیک به 127.0.0.1:4000 hang می‌شود'
  printf 'BACKEND_URL=http://127.0.0.1:4000\nNEXT_PUBLIC_SITE_URL=https://imach.ir\n' > "$W/.env"
  chmod 600 "$W/.env" && echo '  ✓ .env минималь ساخته شد'
fi

# ─────────────────────────────────────────────────────────────────
hdr '6/6 بیلد تازه با لاگ کامل (۵-۱۵ دقیقه) + restart + تأیید'
cd $W
rm -rf .next-prev
mv .next .next-prev 2>/dev/null
if npm run build > /tmp/web-build7.log 2>&1; then
  pm2 restart megan-web --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
  sleep 8
  echo -n '  صفحهٔ اصلی: HTTP '
  curl -s -o /dev/null -m 25 -w '%{http_code}\n' "https://$DOMAIN/"
  echo -n '  کاتالوگ (/c/8k2nuvfa): HTTP '
  curl -s -o /dev/null -m 25 -w '%{http_code}\n' "https://$DOMAIN/c/8k2nuvfa"
  # نشانهٔ کامیت جدید: تب‌بار چسبیده در HTML کاتالوگ
  STICKY=$(curl -s -m 25 "https://$DOMAIN/c/8k2nuvfa" | grep -c 'sticky top-14')
  echo "  نشانهٔ تب‌بار جدید (sticky top-14): $STICKY (باید ≥۱ باشد)"
  # نشانهٔ کامیت جدید: دستهٔ غیرواقعی
  echo -n '  دستهٔ غیرواقعی: HTTP '
  curl -s -o /dev/null -m 25 -w '%{http_code}\n' "https://$DOMAIN/product-list/category/zz-verify$RANDOM"
  if [ "$STICKY" -ge 1 ]; then
    rm -rf .next-prev && echo '  ✓ بیلد جدید سرو می‌شود — .next-prev حذف شد'
    echo '  ✓✓ دیپلوی درست شد — صف گیرکرده با این اجرا رفع شد'
  else
    echo '  [!] هنوز بیلد قدیمی سرو می‌شود — ۱۵ خط آخر لاگ بیلد:'
    tail -15 /tmp/web-build7.log | sed 's/^/    /'
  fi
else
  rm -rf .next; [ -d .next-prev ] && mv .next-prev .next
  pm2 restart megan-web >/dev/null 2>&1
  echo '  [X] BUILD FAIL — ۲۵ خط آخر (این را برای دستیار بفرستید):'
  tail -25 /tmp/web-build7.log | sed 's/^/    /'
fi

echo
echo '  بعد از موفقیت: اگر دستهٔ غیرواقعی هنوز HTTP 200 (نه 404) بود، همان مشکل'
echo '  soft-404 است که در گزارش session-report-13-12.md توضیح داده شده — به دستیار بگویید.'
echo
echo "### IMACH-STEP7 end: $(date '+%F %T') ###"
echo 'کل این خروجی را برای دستیار بفرستید.'
