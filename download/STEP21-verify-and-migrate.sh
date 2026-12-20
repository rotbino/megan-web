#!/bin/bash
# ── STEP 21 (۲۰-۱۲) — تأیید نهایی + اجرای مهاجرت از CLI ══════════════════════
# پنل ادمین را می‌شود استفاده کرد؛ این نسخهٔ CLI برای سرعت/تأیید خودکار است.
# پیش‌نیاز: STEP20 انجام شده (بک‌اند روی پروفایل local بالا آمده).
set -u
cd /var/www/megan-back
say(){ echo "[$(date '+%F %T')] $*"; }

echo '═══ [A] جاب مهاجرت ۱۰ کاربر (از طریق API ادمین) ═══'
# ۱) ورود ادمین → توکن؛ ۲) start؛ ۳) poll getJob
# (اگر ADMIN_DEFAULT_USERNAME در .env نیست، همان نام کاربری پنل را بدهید)
ADMIN_USER=$(grep '^ADMIN_DEFAULT_USERNAME=' .env | cut -d= -f2)
[ -z "$ADMIN_USER" ] && read -p 'نام کاربری ادمین: ' ADMIN_USER </dev/tty
read -p 'رمز ادمین را وارد کنید: ' ADMIN_PASS </dev/tty
TOKEN=$(curl -s -X POST http://127.0.0.1:4000/api/v1/admin/auth/login \
  -H 'Content-Type: application/json' \
  -d "{\"username\":\"$ADMIN_USER\",\"password\":\"$ADMIN_PASS\"}" \
  | python3 -c 'import sys,json;print(json.load(sys.stdin).get("data",{}).get("token",""))')
[ -z "$TOKEN" ] && { say 'ورود ادمین ناموفق'; exit 1; }
say 'ورود ادمین ✓'

JOB=$(curl -s -X POST http://127.0.0.1:4000/api/v1/admin/atlas-transfer/start \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"limit":10,"images":true}' | python3 -c 'import sys,json;print(json.load(sys.stdin).get("data",{}).get("jobId",""))')
[ -z "$JOB" ] && { say 'start ناموفق'; exit 1; }
say "جاب شروع شد: $JOB"

for i in $(seq 1 120); do
  sleep 5
  ST=$(curl -s -X POST http://127.0.0.1:4000/api/v1/admin/atlas-transfer/getJob \
    -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
    -d "{\"jobId\":\"$JOB\"}")
  STATUS=$(echo "$ST" | python3 -c 'import sys,json;d=json.load(sys.stdin).get("data") or {};print(d.get("status",""))')
  DONE=$(echo "$ST" | python3 -c 'import sys,json;d=json.load(sys.stdin).get("data") or {};print(d.get("usersDone",0))')
  FAIL=$(echo "$ST" | python3 -c 'import sys,json;d=json.load(sys.stdin).get("data") or {};print(d.get("usersFailed",0))')
  DOCS=$(echo "$ST" | python3 -c 'import sys,json;d=json.load(sys.stdin).get("data") or {};print(d.get("docsCopied",0))')
  IMGS=$(echo "$ST" | python3 -c 'import sys,json;d=json.load(sys.stdin).get("data") or {};print(d.get("imagesDone",0))')
  echo "  [$i] status=$STATUS done=$DONE failed=$FAIL docs=$DOCS images=$IMGS"
  [ "$STATUS" != running ] && break
done

echo '═══ [B] تصاویر — کجا نشسته‌اند؟ ═══'
du -sh /var/www/megan-back/uploads 2>/dev/null
find /var/www/megan-back/uploads -type f 2>/dev/null | wc -l
ls /var/www/megan-back/dist/uploads 2>/dev/null && say '⚠ هنوز dist/uploads هست — باید خالی/غایب باشد' || echo 'dist/uploads: غایب ✓'

echo '═══ [C] نمونهٔ URL بازنویسی‌شده ═══'
node -e '
require("dotenv").config({path:".env",override:true});
const {MongoClient}=require("mongodb");
(async()=>{
  const u=process.env.PARS_MONGO_URL||"mongodb://127.0.0.1:27017";
  const db=process.env.PARS_MONGO_DB||"megan_online_db";
  const c=new MongoClient(u,{serverSelectionTimeoutMS:4000});await c.connect();
  const f=await c.db(db).collection("File").find({url:{$regex:"imach.ir/uploads"}}).limit(3).toArray();
  for (const x of f) console.log("  ", x.url);
  const av=await c.db(db).collection("User").find({avatar_url:{$regex:"imach.ir/uploads"}}).limit(2).toArray();
  for (const a of av) console.log("  avatar:", a.user_name, a.avatar_url);
  await c.close();
})().catch(e=>console.error("FAIL:",e.message))'

echo '═══ [D] تست HTTP یک تصویر از مرورگر ═══'
URL=$(node -e '
require("dotenv").config({path:".env",override:true});
const {MongoClient}=require("mongodb");
(async()=>{
  const u=process.env.PARS_MONGO_URL||"mongodb://127.0.0.1:27017";
  const db=process.env.PARS_MONGO_DB||"megan_online_db";
  const c=new MongoClient(u,{serverSelectionTimeoutMS:4000});await c.connect();
  const f=await c.db(db).collection("File").findOne({url:{$regex:"^https://imach.ir/uploads"}});
  console.log(f?f.url:"");await c.close();
})()')
[ -n "$URL" ] && curl -ks -o /dev/null -w 'HTTP %{http_code} ← %{url_effective}\n' "$URL" || echo 'URL یافت نشد'
say 'STEP21 DONE'
