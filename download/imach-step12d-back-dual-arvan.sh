#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
#  IMACH - گام ۱۲د (۳۰-۱۲): ذخیرهٔ دوگانهٔ تصاویر — کلیدهای باکت imach
#  در .env «بک‌اند» + STORAGE_DUAL_ARVAN + ری‌استارت
#
#  چی‌کار می‌کند: از این پس هر تصویر تازه (ثبت‌نام/آگهی/تعویض/چت/ایمپورت)
#  هم‌زمان هم روی دیسک پارس‌پک هم روی باکت آروان imach می‌نشیند؛ آروان
#  اصل است و کپی دیسک موازی است (بدون تاخیر). URLهای تازه نسبی می‌شوند
#  تا سوییچ IMAGE_SOURCE فرانت (arvan|local) رویشان کار کند.
#
#  ⚠ اگر ARVAN_* قدیمی (باکت daymatfilles قدیمی) در .env بک‌اند باشد،
#  این اسکریپت آن‌ها را با باکت جدید imach جایگزین می‌کند (بک‌اپ اول).
#  ایمپورتر دیمت به DAYMAT_FILE_BASE اختصاصی منتقل شده و اثری نمی‌گیرد.
#
#  کد قبلاً با اکشن گیت‌هاب دیپلوی شده باشد؛ این فقط .env را درست می‌کند.
#  اجرا به‌عنوان root در PuTTY. idempotent.
# ═══════════════════════════════════════════════════════════════════
set -u
B=/var/www/megan-back

echo "### IMACH-STEP12d start: $(date '+%F %T') ###"

[ -f "$B/.env" ] || { echo "❌ $B/.env پیدا نشد — پروژه بک‌اند دیپلوی نشده است."; exit 1; }

# ── بک‌اپ .env ──
cp "$B/.env" "$B/.env.bak-dual-$(date '+%F-%H%M')" && echo "  ✓ بک‌اپ .env گرفته شد"

# ── نوشتن/جایگزینی متغیرها (همیشه با مقادیر باکت imach — حتی اگر قدیمی‌ها بودند) ──
set_kv() { # name value  → خط را جایگزین یا اضافه می‌کند
  if grep -qE "^\s*#?\s*$1=" "$B/.env" 2>/dev/null; then
    sed -i -E "s|^\s*#?\s*$1=.*$|$1=$2|" "$B/.env"
  else
    printf '%s=%s\n' "$1" "$2" >> "$B/.env"
  fi
}

set_kv ARVAN_ENDPOINT "https://imach.s3.ir-central1.arvanstorage.ir"
set_kv ARVAN_REGION   "ir-central1"
set_kv ARVAN_BUCKET_NAME "imach"
set_kv ARVAN_ACCESS_KEY "ce5e8203-e392-4c94-a5b1-60b29e95167e"
set_kv ARVAN_SECRET_KEY "d9f7bef90fc2c6e23af2eb904647722619012c34947437664320ad640866b405"
set_kv STORAGE_DUAL_ARVAN "true"
chmod 600 "$B/.env"

echo "  خطوط تنظیم‌شده (مقادیر مخفی):"
grep -oE '^(ARVAN_ENDPOINT|ARVAN_REGION|ARVAN_BUCKET_NAME|STORAGE_DUAL_ARVAN)=..*' "$B/.env" | sed 's/^/    /'
grep -oE '^(ARVAN_ACCESS_KEY|ARVAN_SECRET_KEY)=' "$B/.env" | sed 's/^/    /'

# ── ری‌استارت بک‌اند ──
pm2 restart megan-back --update-env 2>&1 | grep -E 'online|errored' | head -2 | sed 's/^/  /'
sleep 8

# ── راستی‌آزمایی: خط فعال‌شدن درایور دوگانه در لاگ بوت ──
echo "  لاگ بوت (جستجوی درایور دوگانه):"
pm2 logs megan-back --lines 60 --nostream 2>/dev/null | grep -E "درایور دوگانه|STORAGE_DUAL_ARVAN|dual" | tail -3 | sed 's/^/    /' || true

echo -n '  سایت: HTTP '
curl -s -o /dev/null -m 25 -w '%{http_code}\n' https://imach.ir/

echo
echo "□□ راستی‌آزمایی دستی (۱ دقیقه):"
echo "  ۱) در پنل سایت یک آگهی آزمایشی با عکس ثبت کن (یا آواتار پروفایل را عوض کن)"
echo "  ۲) در پنل آروان (باکت imach) پوشهٔ uploads/users/<id>/ همان لحظه فایل جدید را نشان می‌دهد"
echo "  3) همان فایل در /var/www/megan-back/uploads/users/<id>/ روی دیسک هم هست"
echo "  — اگر خط «درایور دوگانه فعال» در لاگ نبود، خروجی را برای دستیار بفرست."
echo "### IMACH-STEP12d end: $(date '+%F %T') ###"
