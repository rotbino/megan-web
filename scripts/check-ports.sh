#!/bin/bash
# ── بررسی دسترسی‌پذیری عمومی پورت‌های سرور کاربر (45.159.150.182) از اینترنت ──
# فقط TCP connect probe روی پورت‌هایی که در ss دیده شدند + چند HTTP probe.
IP=45.159.150.182
echo "── TCP probe از اینترنت (سرویرِ بیرونی):"
for p in 22 53 80 443 3000 4000 4021 953 323 27017; do
  if timeout 4 bash -c "echo > /dev/tcp/$IP/$p" 2>/dev/null; then
    echo "  TCP $p : OPEN ← از اینترنت قابل دسترسی است"
  else
    echo "  TCP $p : closed/filtered"
  fi
done
echo "── HTTP probes:"
curl -s -o /dev/null -m 8 -w '  https://imach.ir → HTTP %{http_code}\n' https://imach.ir || echo '  https://imach.ir → ناموفق'
curl -s -o /dev/null -m 8 -w "  http://\$IP:3000 (Next مستقیم) → HTTP %{http_code}\n" "http://$IP:3000" || echo '  :3000 HTTP ناموفق'
curl -s -o /dev/null -m 8 -w "  http://\$IP:4000/docs (Swagger مستقیم) → HTTP %{http_code}\n" "http://$IP:4000/docs" || echo '  :4000 HTTP ناموفق'
