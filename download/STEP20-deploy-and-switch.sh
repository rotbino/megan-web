#!/bin/bash
# ── STEP 20 (۲۰-۱۲-۲۰۲۶) ─────────────────────────────────────────────────────
# دیپلوی وصله‌های atlas-transfer روی سرور + سوییچ بک‌اند به مونگوی پارس‌پک.
# کد از GitHub می‌آید (megan-back: f718863) — کامیت‌ها آنجا push شده‌اند.
# نکتهٔ مهم: f718863 باگ «لاگین ادمین در لودینگ» را رفع می‌کند — دیپلوی حتماً
# تا این sha برود (کامیت‌های c4c7151 و f718863 هر دو لازم‌اند).
#
# کارها:
#  ۱) دیپلوی بک‌اند (imach-deploy.sh megan-back <sha>)
#  ۲) نوشتن کلیدهای سوییچ در .env بک‌اند (اگر نباشند؛ DATABASE_URL دست نمی‌خورد —
#     آدرس اطلس به‌صورت خودکار به ATLAS_SOURCE_URL منتقل می‌شود)
#  ۳) ری‌استارت + تست: پینگ API + اتصال Prisma به مونگوی لوکال + پنل مهاجرت
#  ۴) دیپلوی فرانت (megan-web a4ef2fa — متن پنل)
set -u
say(){ echo "[$(date '+%F %T')] $*"; }

echo '═══ [A0] نجات تصاویری که در dist نشسته‌اند (قبل از build!) ═══'
cd /var/www/megan-back
if [ -d dist/uploads ] && [ -n "$(ls -A dist/uploads 2>/dev/null)" ]; then
  mkdir -p uploads
  rsync -a dist/uploads/ uploads/ && rm -rf dist/uploads
  echo '  منتقل شد dist/uploads → uploads ✓'
else
  echo '  dist/uploads خالی/غایب — نیازی نیست ✓'
fi

echo '═══ [A] دیپلوی بک‌اند ═══'
cd /var/www/megan-back
# HEAD ریموت — deploy script خودش fetch می‌کند؛ اگر خالی بود sha دستی بدهید
BACK_SHA=$(git ls-remote origin HEAD 2>/dev/null | cut -f1)
[ -z "$BACK_SHA" ] && { say 'ls-remote ناموفق — sha دستی بدهید (f718863)'; BACK_SHA=f718863; }
say "megan-back HEAD=$BACK_SHA"
bash /var/www/deploy/imach-deploy.sh megan-back "$BACK_SHA" 2>&1 | tail -5
sleep 3

echo '═══ [B] کلیدهای سوییچ در .env ═══'
ENV=/var/www/megan-back/.env
set_env(){ grep -q "^$1=" "$ENV" && sed -i "s|^$1=.*|$1=$2|" "$ENV" || echo "$1=$2" >> "$ENV"; }
set_env APP_PROFILE local
set_env PARS_MONGO_URL mongodb://127.0.0.1:27017
set_env PARS_MONGO_DB megan_online_db
set_env STORAGE_DRIVER local
set_env PUBLIC_BASE_URL https://imach.ir
grep -E '^APP_PROFILE|^PARS_MONGO|^STORAGE_DRIVER|^PUBLIC_BASE_URL' "$ENV"

echo '═══ [C] ری‌استارت + سلامت ═══'
PMN=$(cat /var/www/deploy/back.pm2 2>/dev/null)
pm2 restart ${PMN:-megan-back} --update-env >/dev/null 2>&1
sleep 6
systemctl is-active mongod && echo 'mongod: active' || echo 'mongod: DOWN — ابتدا STEP18'
pm2 logs ${PMN:-megan-back} --lines 12 --nostream | grep -E 'پروفایل|DB|مونگو|error' | tail -6

echo '═══ [C2] تست لاگین ادمین (همان چیزی که قفل بود) ═══'
LOGIN=$(curl -s --max-time 15 -X POST http://127.0.0.1:4000/api/v1/admin/auth/login \
  -H 'Content-Type: application/json' -d '{"username":"test-probe","password":"wrong"}')
echo "$LOGIN" | grep -q '"status"' && echo '  API پاسخ داد ✓ (اگر status:false با رمز غلط، یعنی اتصال DB سالم)' || echo "  ⚠ بی‌پاسخ: $LOGIN"

echo '═══ [D] تست دیتا از مونگوی لوکال ═══'
cd /var/www/megan-back
node -e '
require("dotenv").config({path:".env", override:true});
process.env.APP_PROFILE="local";
const u=process.env.PARS_MONGO_URL||"mongodb://127.0.0.1:27017";
const db=process.env.PARS_MONGO_DB||"megan_online_db";
const {MongoClient}=require("mongodb");
(async()=>{
  const c=new MongoClient(u+"/"+db,{serverSelectionTimeoutMS:4000});
  await c.connect();
  for (const col of ["User","Product","File","__atlasTransfer"]) {
    const n=await c.db().collection(col).countDocuments().catch(()=>-1);
    console.log("  "+col+": "+n);
  }
  await c.close();
})().catch(e=>{console.error("FAIL:",e.message);process.exit(1)})'
echo '— سایت حالا باید دیتای همین مونگو را ببیند (APP_PROFILE=local)'

echo '═══ [E] دیپلوی فرانت (متن پنل) ═══'
bash /var/www/deploy/imach-deploy.sh megan-web a4ef2fa 2>&1 | tail -3
say 'STEP20 DONE — حالا از پنل، جاب انتقال با limit=۱۰ بزنید'
