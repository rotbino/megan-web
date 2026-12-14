#!/bin/bash
# STEP10c — فایل اینماد: فوری، بدون build و بدون ری‌استارت pm2
# مکانیزم: فایل‌های public در next start از دیسک در لحظهٔ درخواست سرو می‌شوند؛
# پس کافی است فایل کنار robots.txt (که الان 200 است) گذاشته شود.
F=60858684.txt
C=60858684          # اگر پنل اینماد محتوای دیگری داده، فقط همین خط را عوض کن

cd /var/www/megan-web || { echo "ERROR: مسیر پروژه پیدا نشد"; exit 1; }

echo "── [1] کدام public الان سرو می‌شود؟ ──"
ls -la public/robots.txt 2>/dev/null && echo "  ↑ robots.txt اینجاست (این مسیر کار می‌کند)"
ls -la .next/standalone/public/robots.txt 2>/dev/null && echo "  ↑ نسخهٔ standalone هم دارد"
if [ -f "public/$F" ]; then echo "  فایل اینماد از قبل در public هست ولی سرو نمی‌شود"; else echo "  فایل اینماد در public نیست ⇒ STEP10b اجرا نشده/ناقص بوده"; fi

echo "── [2] نوشتن فایل در همهٔ public های موجود ──"
for d in public .next/standalone/public; do
  if [ -d "$d" ]; then
    printf '%s' "$C" > "$d/$F"
    chmod 644 "$d/$F"
    echo "  ✓ نوشته شد: $d/$F"
  fi
done

echo "── [3] تست روی پروسهٔ در حال اجرا (بدون ری‌استارت) ──"
for p in 3000 3001 8080; do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 6 "http://127.0.0.1:$p/$F" 2>/dev/null)
  if [ -n "$code" ] && [ "$code" != "000" ]; then echo "  127.0.0.1:$p/$F => HTTP $code"; fi
done

echo "── [4] تست واقعی از بیرون ──"
curl -s -o /dev/null -w "  https://imach.ir/$F => HTTP %{http_code}\n" --max-time 20 "https://imach.ir/$F"
echo "  محتوا از وب: [$(curl -s --max-time 20 "https://imach.ir/$F")]"

echo "── [5] اگر هنوز 404 بود، این خروجی را برای من کپی کن ──"
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "https://imach.ir/$F")
if [ "$code" != "200" ]; then
  echo "--- nginx conf (بخش‌های مهم) ---"
  nginx -T 2>/dev/null | grep -nE 'server_name|listen|root|location|proxy_pass|try_files' | head -60
  echo "--- pm2 megan-web ---"
  pm2 describe megan-web 2>/dev/null | grep -iE 'script|exec|cwd|status|uptime'
fi
echo "── STEP10c تمام ──"
