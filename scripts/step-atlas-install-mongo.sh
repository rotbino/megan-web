#!/bin/bash
# ── STEP-ATLAS ───────────────────────────────────────────────────────────────
# نصب و راه‌اندازی MongoDB روی سرور پارس‌پک برای «انتقال اطلس و تصاویر باسکول»
# (بحران حذف بکت آروان — ۱۹-۱۲-۲۰۲۶)
#
# اجرا (روی سرور پارس‌پک، با root):
#   bash step-atlas-install-mongo.sh
#
# کارها:
#  ۱) نصب mongod (Ubuntu 26.04 official repo)
#  ۲) bind روی 127.0.0.1 فقط (بیرون از سرور قابل دسترسی نیست — امن)
#  ۳) mkdir داده با مجوز درست + سرویس enable/start
#  ۴) تنظیم auth اولیه؟ نه — در این فاز بک‌اند و مونگو هر دو روی همین سرورند؛
#     بدون احرازِ روتی هم امن است چون فقط localhost گوش می‌دهد.
#  ۵) پینگ سلامت + ساخت دیتابیس مقصد
#  ۶) یادآوری .env بک‌اند (PARS_MONGO_URL / PARS_MONGO_DB)
#
# امنیت: این اسکریپت فقط نصب است؛ هیچ دیتایی جابه‌جا نمی‌کند.

set -euo pipefail

MONGO_VERSION="8.0"
DB_NAME="${PARS_MONGO_DB:-megan_online_db}"

echo "═══ [0] پیش‌بازدید سرور ═══"
uname -a
free -m | head -2 | tail -1
df -h / | tail -1
command -v mongod && { echo "mongod از قبل نصب است — فقط سرویس/سلامت چک می‌شود"; SKIP_INSTALL=1; } || SKIP_INSTALL=0

if [ "${SKIP_INSTALL:-0}" = "0" ]; then
  echo "═══ [1] نصب MongoDB ${MONGO_VERSION} (repo رسمی) ═══"
  apt-get update -y
  apt-get install -y gnupg curl
  curl -fsSL https://www.mongodb.org/static/pgp/server-${MONGO_VERSION}.asc | \
    gpg --dearmor -o /usr/share/keyrings/mongodb-server-${MONGO_VERSION}.gpg
  echo "deb [ arch=amd64,arm64 signed-by=/usr/share/keyrings/mongodb-server-${MONGO_VERSION}.gpg ] https://repo.mongodb.org/apt/ubuntu noble/mongodb-org/${MONGO_VERSION}/multiverse amd64" \
    > /etc/apt/sources.list.d/mongodb-org-${MONGO_VERSION}.list
  # noble = 24.04؛ روی 26.04 هم همین repo کار می‌کند (mongodb-org مستقل از نسخهٔ اوبونتو است)
  apt-get update -y
  apt-get install -y mongodb-org mongodb-org-database mongodb-org-server mongodb-mongosh
fi

echo "═══ [2] پیکربندی — فقط localhost ═══"
mkdir -p /etc/mongo /var/lib/mongodb /var/log/mongodb
chown -R mongodb:mongodb /var/lib/mongodb /var/log/mongodb 2>/dev/null || true

cat > /etc/mongo/mongod-primary.conf <<'EOF'
# آیمچ — مونگوی پارس‌پک (بحران آروان ۱۹-۱۲)
storage:
  dbPath: /var/lib/mongodb
  journal:
    enabled: true
net:
  bindIp: 127.0.0.1
  port: 27017
processManagement:
  fork: false
systemLog:
  destination: file
  path: /var/log/mongodb/mongod.log
  logAppend: true
EOF

echo "═══ [3] systemd service ═══"
cat > /etc/systemd/system/mongod.service <<EOF
[Unit]
Description=MongoDB Database Server (iMach — Pars Pack)
Documentation=https://docs.mongodb.org/manual
After=network.target

[Service]
User=mongodb
Group=mongodb
ExecStart=/usr/bin/mongod --config /etc/mongo/mongod-primary.conf
Restart=always
RestartSec=5
LimitNOFILE=64000
TimeoutStopSec=120

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable mongod
systemctl restart mongod || { echo "!! ری‌استارت ناموفق — لاگ:"; tail -30 /var/log/mongodb/mongod.log; exit 1; }
sleep 3

echo "═══ [4] سلامت ═══"
systemctl is-active mongod
mongosh --quiet --eval 'db.runCommand({ping: 1})' | head -3

echo "═══ [5] دیتابیس مقصد ═══"
mongosh --quiet --eval "db = db.getSiblingDB('${DB_NAME}'); db.createCollection('User'); db.User.createIndex({b_user_name: 1}); db.User.createIndex({user_name: 1}); print('created ${DB_NAME}')"

echo "═══ [6] فایروال — 27017 فقط localhost ═══"
if command -v ufw >/dev/null; then
  ufw status | grep -q '27017' || ufw deny in on eth0 to any port 27017 proto tcp 2>/dev/null || true
  ufw status | head -5
fi

echo "═══ [7] بعد از نصب — دو خط در .env بک‌اند ═══"
cat <<ENVEOF
PARS_MONGO_URL=mongodb://127.0.0.1:27017
# اگر نام دیتابیس مقصد چیز دیگری است:
# PARS_MONGO_DB=${DB_NAME}
ENVEOF

echo "═══ STEP-ATLAS تمام — مونگو آماده است ═══"
echo "حالا: دیتا ایمپورت → انتقال اطلس و تصاویر باسکول → «شروع / ادامهٔ انتقال»"
echo "پس از اتمام همهٔ کاربران، برای قطع اتصال از اطلس:"
echo "  DATABASE_URL=mongodb://127.0.0.1:27017/${DB_NAME}"
echo "  STORAGE_DRIVER=local"
echo "  PUBLIC_BASE_URL=https://imach.ir"
echo "  + ری‌استارت بک‌اند"
