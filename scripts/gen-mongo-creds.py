#!/usr/bin/env python3
# ── تولید جفت نام‌کاربری/رمز قوی برای MongoDB (کاربر admin + کاربر اپ) ──
# فقط کاراکترهای URL-امن (حروف/رقم/خط-تیره) تا داخل mongodb:// نیاز به انکودینگ نداشته باشند.
import secrets, string

def rand(alphabet, n):
    return ''.join(secrets.choice(alphabet) for _ in range(n))

alnum = string.ascii_letters + string.digits          # برای نام‌کاربری
pwset = string.ascii_letters + string.digits + '-_'  # برای رمز (URL-safe کامل)

admin_user = 'mgnA' + rand(alnum, 6)
app_user   = 'mgnB' + rand(alnum, 6)
admin_pass = rand(pwset, 26)
app_pass   = rand(pwset, 26)

print('ADMIN_USERNAME = ' + admin_user)
print('ADMIN_PASSWORD = ' + admin_pass)
print('APP_USERNAME   = ' + app_user)
print('APP_PASSWORD    = ' + app_pass)
# طول و آنتروپی: رمز ۲۶ کاراکتری از الفبای ۶۴تایی ≈ ۱۵۶ بیت
