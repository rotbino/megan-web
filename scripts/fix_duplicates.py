#!/usr/bin/env python3
# فیکس ۲۹ گرهٔ با کلید attr دوبل (نمونهٔ زندهٔ getTree):
#   1) agri: بلوک‌های AGRI_ATTRS من با inline درختِ taxonomy-v2.ts تصادم
#      (پسته نه — انار/گلابی/پرتقال/…) → نسخهٔ درون agri.ts را حذف کن (inline
#      کامل‌تر است چون گزینه‌هایش از نمونه‌گیری واقعی ۴۰۰۰ آگهی آمده)؛
#      ولی «ctype انار» نسخهٔ من (ملس ساوه/رب/شیشه/برساوک) تخصصی‌تر از inline
#      (ملس/رباب/شیرین/سیاه/دون/قرمز) است؟ NO — inline قدیمی بازار-محورتر است؛
#      تصمیم: نگه‌داشتن inline درخت، حذف نسخهٔ شاخه‌ایِ تکراری.
#   2) ریشه‌ها: موج۳ من (usage/packtype/...) با universal-spread ترکیب شد و
#      موج ۱/۲ قبلاً usage داشتند → در فایل شاخه، attr «usage» ریشه دوبل شد.
#      → در بلوک ریشهٔ هر فایل، attrهای تکراریِ ناشی از دو منبع را یکتا کن.
# الگوریتم کلی: برای هر فایل شاخه، اگر attr با کلید k در بلوک گره دوبار آمد،
# نسخهٔ دوم (آخرین) را حذف می‌کنیم — چون ترتیب [inline, ...extra] است و
# نسخهٔ اول inline درخت است که تصمیم گرفتم مقدم باشد.
import re, pathlib, json, subprocess, sys

BASE = pathlib.Path('/tmp/my-project/megan-back/src/admin/ads-report/taxonomy-attrs')

def block_span(src, node):
    """(start_of_node_key, end_after_close_bracket) یا None"""
    m = re.search(rf'["\']?{re.escape(node)}["\']?\s*:\s*\[', src)
    if not m: return None
    i = m.end(); depth = 1
    while depth and i < len(src):
        if src[i] == '[': depth += 1
        elif src[i] == ']': depth -= 1
        i += 1
    return m.end(), i  # inner = src[st:i-1]

def split_attrs(inner):
    """لیست [شماره‌سرِهرattr] داخل inner — شیءها سطح‌۱ (هر {...}) که «key:» سطح attr دارد"""
    spans = []
    i, depth, n = 0, 0, 0
    cur_start = None
    for ch_idx, ch in enumerate(inner):
        if ch == '{':
            n += 1
            if n == 1 and cur_start is None: cur_start = ch_idx
        elif ch == '}':
            n -= 1
            if n == 0 and cur_start is not None:
                spans.append((cur_start, ch_idx + 1))
                cur_start = None
    return spans

def attr_key_of(chunk):
    m = re.search(r'["\']?key["\']?\s*:\s*["\']([a-z_]+)["\']', chunk)
    return m.group(1) if m else None

DUPS = {
 # فایل: گره‌ها
 'agri.ts': ['agri.fruit.pear','agri.fruit.pomegranate','agri.fruit.orange','agri.fruit.tangerine','agri.fruit.kiwi',
             'agri.veg.tomato','agri.veg.onion','agri.veg.potato','agri.veg.cucumber','agri.veg.eggplant',
             'agri.veg.cabbage','agri.veg.lettuce','agri.veg.mushroom','agri.veg.watermelon','agri.veg.melon',
             'agri.nuts.raisin','agri.nuts.dried-fruit'],
}

# ۱) agri.ts — بلوک‌های تکراری با inline: کامل حذف بلوک (گره اصلاً inline دارد)
path = BASE / 'agri.ts'
src = path.read_text()
removed = []
for node in DUPS['agri.ts']:
    m = re.search(rf"\n  '{re.escape(node)}': \[.*?\n  \],", src, re.S)
    if m:
        src = src[:m.start()] + '\n' + src[m.end():]
        removed.append(node)
path.write_text(src)
print(f'✓ agri.ts: {len(removed)} بلوک تکراری با inline درخت حذف شد')
for r in removed: print(f'   - {r}')

# ۲) agri.veg / agri.nuts خانواده‌ها — attr تکراری درون خودشان:
#    agri.veg: state دوبل (inline + من). inline مقدم — منِ دومی حذف.
#    agri.nuts: harvest دوبل.
for node, dupkey in [('agri.veg','state'), ('agri.nuts','harvest')]:
    path = BASE / 'agri.ts'
    src = path.read_text()
    st, e = block_span(src, node)
    if not st: print(f'⚠️ {node} نیست'); continue
    inner = src[st:e-1]
    spans = split_attrs(inner)
    # پیدا آخرین attr با کلید dupkey → حذف
    hits = [sp for sp in spans if attr_key_of(inner[sp[0]:sp[1]]) == dupkey]
    if len(hits) >= 2:
        s, e2 = hits[-1]
        # کامای قبلش هم حذف (بین attrها)
        pre = inner[:s].rstrip()
        if pre.endswith(','):
            pre = pre[:-1]
        new_inner = pre + inner[e2:].lstrip('\n') and None
        # ساده‌تر: بازسازی
        # حذف [s:e2] + کامای مربوط
        seg = inner[:s].rstrip()
        if seg.endswith(','): seg = seg[:-1]
        new_inner = seg + inner[e2:]
        # اگر بعد از حذف، شروع با ',' شد — پاک کن
        new_inner = re.sub(r'^\s*,', '', new_inner)
        new_inner = re.sub(r'\n\s*\n', '\n', new_inner)
        src = src[:st] + new_inner + src[e-1:]
        path.write_text(src)
        print(f'✓ {node}: آخرین «{dupkey}» دوبل حذف شد')

# ۳) ریشه‌ها در ۱۱ فایل — دوبل usage/size/grade: آخرین را حذف
ROOT_DUP = {
 'machinery.ts': 'usage', 'tools.ts': 'usage', 'packaging.ts': 'size',
 'metals.ts': 'size', 'chemicals.ts': 'grade', 'automotive.ts': 'usage',
 'apparel.ts': 'usage', 'home.ts': 'usage', 'health.ts': 'usage', 'sports.ts': 'usage',
}
for fname, dupkey in ROOT_DUP.items():
    path = BASE / fname
    src = path.read_text()
    root = fname.replace('.ts','')
    st, e = block_span(src, root)
    if not st: print(f'⚠️ ریشه {root} نیست'); continue
    inner = src[st:e-1]
    spans = split_attrs(inner)
    hits = [sp for sp in spans if attr_key_of(inner[sp[0]:sp[1]]) == dupkey]
    if len(hits) >= 2:
        s, e2 = hits[-1]
        seg = inner[:s].rstrip()
        if seg.endswith(','): seg = seg[:-1]
        new_inner = seg + inner[e2:]
        new_inner = re.sub(r'^\s*,', '', new_inner)
        new_inner = re.sub(r'\n\s*\n', '\n', new_inner)
        src = src[:st] + new_inner + src[e-1:]
        path.write_text(src)
        print(f'✓ {root}: آخرین «{dupkey}» دوبل حذف شد')
    elif len(hits) == 1:
        print(f'- {root}: {dupkey} یکتاست (خوب)')
print('\nانجام شد')
