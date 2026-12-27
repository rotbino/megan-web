#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════════════════════
# انتقال سریع تصاویر → باکت جدید آروان «imach» (منطقهٔ ایران مرکزی)
#   https://imach.s3.ir-central1.arvanstorage.ir
# نوشته برای پروژهٔ imach — سرور ۱هسته/۲GB؛ همه‌چیز با کنترل دقیق منابع.
#
# کار می‌کند با rclone (S3-compatible)؛ نصب خودکار اگر نبود.
# سه منبع ورودی پشتیبانی می‌شود (به‌ دلخواه فعال کن):
#   SRC_MODE=local  → آپلودهای دیسک سرور: مثلاً /var/www/uploads
#   SRC_MODE=arvan  → باکت قدیمی آروان (daymatfilles / product-thumbnails)
#   SRC_MODE=both   → هر دو
#
# نکات سرعت:
#  · --transfers 4 + --checkers 8 → ملایم با ۱ هسته (نه بیلد/سایت را می‌گیرد)
#  · --size-only → چک‌سام آپلود نیست؛ سرعت انتقال بیشتر (نام‌ها یکتاست)
#  · acl=public-read + Cache-Control یک‌ساله → آمادهٔ سرو مستقیم از باکت
# ═══════════════════════════════════════════════════════════════════════════
set -euo pipefail

# ── تنظیمات باکت مقصد ──────────────────────────────────────────────────────
ARVAN_ENDPOINT="s3.ir-central1.arvanstorage.ir"   # منطقهٔ باکت جدید
BUCKET="imach"
ACCESS_KEY="${ARVAN_ACCESS_KEY:?کلید دسترسی (access key) را از پنل آروان بده: export ARVAN_ACCESS_KEY=...}"
SECRET_KEY="${ARVAN_SECRET_KEY:?رمز دسترسی (secret key) را بده: export ARVAN_SECRET_KEY=...}"

# ── تنظیمات منبع ────────────────────────────────────────────────────────────
SRC_MODE="${SRC_MODE:-local}"                     # local | arvan | both
LOCAL_DIR="${LOCAL_DIR:-/var/www/uploads}"        # پوشهٔ آپلودهای روی سرور
OLD_BUCKET="${OLD_BUCKET:-daymatfilles}"          # باکت قدیمی (اگر arvan/both)
OLD_ENDPOINT="${OLD_ENDPOINT:-s3.ir-thr-at1.arvanstorage.ir}"
LOG="/home/z/my-project/scripts/arvan-migrate.log"

# ── نصب rclone اگر نیست ────────────────────────────────────────────────────
if ! command -v rclone >/dev/null 2>&1; then
  echo "→ rclone نصب نیست؛ نسخهٔ رسمی تک‌فایلی نصب می‌شود…"
  curl -fsSL https://rclone.org/install.sh | sudo bash
fi
rclone version | head -1

# ── ساخت فایل تنظیم بدون تعامل ────────────────────────────────────────────
RCONF="/home/z/my-project/scripts/rclone-arvan.conf"
cat > "$RCONF" <<EOF
[imach]
type = s3
provider = Other
env_auth = false
access_key_id = ${ACCESS_KEY}
secret_access_key = ${SECRET_KEY}
endpoint = ${ARVAN_ENDPOINT}
acl = public-read
no_check_bucket = true

[old-arvan]
type = s3
provider = Other
env_auth = false
access_key_id = ${OLD_ACCESS_KEY:-${ACCESS_KEY}}
secret_access_key = ${OLD_SECRET_KEY:-${SECRET_KEY}}
endpoint = ${OLD_ENDPOINT}
acl = public-read
no_check_bucket = true
EOF
chmod 600 "$RCONF"

# هدرهای کشِ سالانه — روی همهٔ تصاویر (immutable چون نام فایل‌ها هش‌دار/یکتاست)
CACHE_OPTS=(
  --header-upload "Cache-Control: public, max-age=31536000, immutable"
  --transfers 4 --checkers 8
  --size-only --stats-one-line --stats 30s
  --log-file "$LOG" --log-level INFO
  -P
)

echo "✓ اتصال به باکت مقصد…"
rclone lsd "${RCONF}:imach:" --config "$RCONF" 2>/dev/null | head -5 || true

# ── انتقال از باکت قدیمی → جدید (اگر فعال) ─────────────────────────────────
if [[ "$SRC_MODE" == "arvan" || "$SRC_MODE" == "both" ]]; then
  echo "→ انتقال از باکت قدیمی ${OLD_BUCKET}@${OLD_ENDPOINT} → ${BUCKET}…"
  rclone copy "old-arvan:${OLD_BUCKET}" "imach:" "${CACHE_OPTS[@]}"
  # ساب‌دامنهٔ باکت قدیمی معمولاً عمومی است؛ACL عمومی + هدر کش برده شد
fi

# ── انتقال آپلودهای لوکال سرور → باکت ──────────────────────────────────────
if [[ "$SRC_MODE" == "local" || "$SRC_MODE" == "both" ]]; then
  if [[ -d "$LOCAL_DIR" ]]; then
    echo "→ انتقال ${LOCAL_DIR} → باکت ${BUCKET}…"
    rclone copy "$LOCAL_DIR" "imach:uploads" "${CACHE_OPTS[@]}"
  else
    echo "⚠ پوشهٔ ${LOCAL_DIR} پیدا نشد — SRC_MODE=arvan بزن یا مسیر LOCAL_DIR را بده"
  fi
fi

# ── راستی‌آزمایی: شمار فایل و حجم دو طرف ───────────────────────────────────
echo "── راستی‌آزمایی …"
echo "منبع (لوکال):  $(rclone size "${LOCAL_DIR}" 2>/dev/null | tr '\n' ' ' || echo '—')"
echo "مقصد (باکت):   $(rclone size "imach:" --config "$RCONF" | tr '\n' ' ')"

# تست HTTP — یکی از فایل‌ها باید عمومی باشد
TEST_KEY=$(rclone lsf "imach:" --config "$RCONF" | head -1)
if [[ -n "${TEST_KEY}" ]]; then
  echo "── تست عمومی بودن: https://${BUCKET}.${ARVAN_ENDPOINT}/${TEST_KEY}"
  curl -sI "https://${BUCKET}.${ARVAN_ENDPOINT}/${TEST_KEY}" | head -6
fi

echo
echo "✅ تمام. آدرس عمومی فایل‌ها: https://${BUCKET}.${ARVAN_ENDPOINT}/uploads/<نام‌فایل>"
echo "   قدم بعدی: هاست باکت را در next.config.ts (remotePatterns) بگذار —"
echo "   { protocol: 'https', hostname: 'imach.s3.ir-central1.arvanstorage.ir' }"
