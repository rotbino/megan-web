# پوش تصاویر به گیت از سرور پارس‌پک (>۷GB) — راهنمای ۲۰-۱۲

## واقعیت حجم‌ها (قبل از تصمیم)

- مخزن رایگان GitHub: سقف هارد **۵GB برای کل ریپو** و هر فایل ≤۲GB (با LFS هم فقط سقف فایل حل
  می‌شود، نه سقف ریپو). با ۷GB+ تصاویر، پوش مستقیم به گیت رایگان عملاً بسته است.
- گیت برای ۱۰ها هزار فایل JPG کوچک بهینه نیست: هر fetch/pull کل تاریخچهٔ باینری‌ها را می‌کشد و
  کلون‌شدنش سنگین می‌شود؛ CI/برخی ابزارها هم با LFS مشکل دارند.

## توصیه: گیت برای «کد»، بک‌آپ سرد برای «بایت‌ها» (هر دو با هم)

مسیر پیشنهادی من — اما سه گزینهٔ اجرایی کامل نوشتم:

### گزینهٔ A — بک‌آپ سرد + پوش گیت فقط برای کد (پیشنهاد من)
```bash
cd /var/www/megan-back
tar -caf /root/uploads-$(date +%F).tar.zst uploads/          # فشرده؛ ۷GB → معمولا ~۵-۶GB
# بک‌آپ را ببرید روی درایو/فضای ابری دیگر (آروان/پارس‌پک Object Storage هم می‌شود)
```
گیت فقط کد را نگه می‌دارد (مثل الان). اگر ریپوی جدا با تاریخچهٔ تصاویر بخواهید، گزینهٔ B.

### گزینهٔ B — ریپوی جدا «megan-uploads» با Git LFS (اگر گیتِ واقعی می‌خواهید)
پوش تصاویر به «ریپوی جدا» (نه megan-back که متن‌ها/تاریخچه‌اش سبک بماند) و روی اکانت پولی
(Pro) با فضای پکیج LFS کافی، یا self-host (Gitea/Forgejo روی خود سرور — رایگان و بدون سقف):

```bash
# روی سرور — یک‌بار
git lfs install                                   # اگر نبود: apt install git-lfs
mkdir -p /root/megan-uploads && cd /root/megan-uploads
git init -b main
git lfs track "*.jpg" "*.jpeg" "*.png" "*.webp"
git add .gitattributes && git commit -m "lfs"
# کپی تصاویر با همان ساختار (users/<id>/...) داخل همین ریپو:
cp -a /var/www/megan-back/uploads .
git add -A && git commit -m "uploads snapshot ۲۰-۱۲"
git remote add origin <آدرس-ریپوی-جدا>
git push -u origin main                           # push اول سنگین است — یک‌شبه بگذارید
```
دفعات بعد فقط تغییرات push می‌شوند (فایل‌های جدید/تغییرکرده).

### گزینهٔ C — sync به سرویس ابری از خود سرور (بدون گیت)
آروان/هر S3 با همان کلیدهای ARVAN_* بک‌اند + `rclone` (یا اسکریپت restore موجود):
```bash
rclone sync /var/www/megan-back/uploads remote:megan-uploads --transfers 8
```

## روی کامپیوتر لوکال خودتان
- گزینهٔ A: فایل tar را دانلود و باز کنید (`tar -xaf uploads-....tar.zst`).
- گزینهٔ B: `git lfs install` (یک‌بار) بعد `git clone <ریپو>` — تصاویر با pull می‌آیند.
- گزینهٔ C: `rclone sync remote:megan-uploads ./uploads`

## نکتهٔ مهم
مسیر storage روی سرور `/var/www/megan-back/uploads` است (ریشهٔ ریپو — بعد از فیکس، دیگر نه dist).
اگر قبلاً تصویری در `dist/uploads` نشسته، قبل از پاک‌شدنش با build بعدی منتقلشان کنید:
```bash
cd /var/www/megan-back
[ -d dist/uploads ] && rsync -a dist/uploads/ uploads/ && rm -rf dist/uploads
```
