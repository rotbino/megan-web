#!/usr/bin/env python3
# گزارش attrs مؤثر از روی dump واقعی (esbuild) — پارامتر: مسیر فایل dump
import json, sys, statistics
from collections import Counter
rows = json.load(open(sys.argv[1] if len(sys.argv)>1 else '/tmp/tax_nodes.json'))
UNI = {'pack','brand','grade','country'}
byroot = {}
for r in rows:
    root = r['key'].split('.')[0]
    byroot.setdefault(root, []).append((len(r['attrs']), len(set(r['attrs'])-UNI)))
print(f"{'ریشه':14s} {'گره':>4s} {'میانگین کل':>10s} {'میانگین تخصصی':>13s} {'تخصصی≤۲':>8s}")
tw = 0
for root in sorted(byroot):
    vals = byroot[root]
    tot = statistics.mean(v[0] for v in vals); sp = statistics.mean(v[1] for v in vals)
    w = sum(1 for v in vals if v[1]<=2); tw += w
    print(f'{root:14s} {len(vals):4d} {tot:10.1f} {sp:13.1f} {w:8d}')
print(f'\nکل گره‌های با تخصصی≤۲: {tw}/{len(rows)}')
