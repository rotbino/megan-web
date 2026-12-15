#!/usr/bin/env python3
# ابزار ارزیابی/گزارش عمق ویژگی‌ها برای taxonomy-attrs/*.ts — بعد از هر بازنویسی اجرا شود
# v2: attr واقعی فقط جایی است که key با label دنبال شود (کلیدهای when: {key,...} شمرده نمی‌شوند)
import re, pathlib, sys

BASE = pathlib.Path('/tmp/my-project/megan-back/src/admin/ads-report')
ATTR = re.compile(r'(?:"key"|\'key\'|key)\s*:\s*["\']([a-z_]+)["\']\s*,\s*\n\s*(?:"label"|\'label\'|label)\s*:', re.M)
NODE = re.compile(r'["\']([a-z0-9_.]+\.[a-z0-9_.]+)["\']\s*:\s*\[')

rows = []
for f in sorted((BASE/'taxonomy-attrs').glob('*.ts')):
    if f.name in ('index.ts','universal.ts'): continue
    src = f.read_text()
    counts, weak, seen = {}, [], set()
    for m in NODE.finditer(src):
        node = m.group(1); i = m.end(); depth = 1; start = i
        while depth and i < len(src):
            if src[i]=='[': depth+=1
            elif src[i]==']': depth-=1
            i+=1
        body = src[start:i-1]
        attrs = ATTR.findall(body)
        if node in seen: print(f'⚠️ گره تکراری: {node}')
        seen.add(node)
        counts[node] = attrs
        if len(attrs) <= 1: weak.append(node)
        if len(set(attrs)) != len(attrs):
            print(f'⚠️ کلید attr تکراری در {node}: {[a for a in set(attrs) if attrs.count(a)>1]}')
    vals = [len(v) for v in counts.values()]
    if not vals: continue
    rows.append((f.stem, len(counts), sum(vals)/len(vals), max(vals), len(weak), weak))

print(f"{'شاخه':14s} {'گره':>4s} {'میانگین':>8s} {'بیشینه':>6s} {'≤۱attr':>6s}")
tot = weak = 0
for name, n, avg, mx, w, wl in rows:
    print(f'{name:14s} {n:4d} {avg:8.1f} {mx:6d} {w:6d}')
    tot += n; weak += w
print(f'\nمجموع: {tot} گره | ≤۱ attr: {weak} ({100*weak/max(tot,1):.0f}%)')
if '--weak' in sys.argv:
    for name, n, avg, mx, w, wl in rows:
        if wl: print(f'\n{name}: {wl}')
