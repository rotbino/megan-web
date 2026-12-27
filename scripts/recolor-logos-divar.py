#!/usr/bin/env python3
"""بازرنگ‌کردن لوگوهای SVG آیمچ از پالت آبی به قرمز دیوار (۲۴-۱۲ خواستهٔ مالک).

نگاشت پالت آبی برند (60a5fa/3b82f6/2563eb/93c5fd) به هم‌ارزش در خانوادهٔ
قرمز دیوار #a6234f — با همان فرمول mix سفید که boot script پالت‌ها را
می‌سازد تا کیفیت گرادیان حفظ شود.
"""
import pathlib
import re


def hex2rgb(h: str):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def rgb2hex(c):
    return '#%02x%02x%02x' % c


def mix(a: str, b: str, t: float) -> str:
    A, B = hex2rgb(a), hex2rgb(b)
    return rgb2hex(tuple(round(A[i] + (B[i] - A[i]) * t) for i in range(3)))


DIVAR = '#a6234f'
mapping = {
    '#2563eb': DIVAR,
    '#3b82f6': mix(DIVAR, '#ffffff', 0.18),
    '#60a5fa': mix(DIVAR, '#ffffff', 0.42),
    '#93c5fd': mix(DIVAR, '#ffffff', 0.66),
}
for k, v in mapping.items():
    print(k, '→', v)

for name in ['logo.svg', 'logo2.svg', 'logo3.svg', 'logo-short.svg', 'logo-watermark.svg']:
    p = pathlib.Path('public') / name
    if not p.exists():
        print(f'{name}: missing, skip')
        continue
    s = p.read_text()
    orig = s
    for old, new in mapping.items():
        s = re.sub(re.escape(old), new, s, flags=re.IGNORECASE)
    if s != orig:
        p.write_text(s)
        print(f'{name}: updated')
    else:
        print(f'{name}: no blue found (unchanged)')
