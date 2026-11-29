"""把俐方體11號（Cubic 11，OFL）縮成只含擴充功能用到的字，存成 extension/fonts/px.woff2。

改了介面文字、台詞、物品或成就名稱之後重跑一次：
  git clone --depth 1 https://github.com/ACh-K/Cubic-11 /tmp/cubic
  pip install fonttools brotli
  python3 scripts/subset-font.py /tmp/cubic/fonts/ttf/Cubic_11.ttf
"""
import pathlib, sys
from fontTools import subset

root = pathlib.Path(__file__).resolve().parent.parent / 'extension'
chars = set(chr(c) for c in range(0x20, 0x7F))
chars |= set('…～！？，。：；、「」『』（）♥★☆＋－×÷—·%／')
for f in list(root.glob('*.js')) + list(root.glob('*.html')):
    chars |= set(f.read_text(encoding='utf-8'))
chars = {c for c in chars if c.isprintable() and c != '﻿'}
out = root / 'fonts' / 'px.woff2'
out.parent.mkdir(exist_ok=True)
opts = subset.Options()
opts.flavor = 'woff2'
opts.layout_features = ['*']
opts.name_IDs = ['*']
opts.notdef_outline = True
font = subset.load_font(sys.argv[1], opts)
s = subset.Subsetter(opts)
s.populate(text=''.join(sorted(chars)))
s.subset(font)
subset.save_font(font, str(out), opts)
print(f'{out.relative_to(root.parent)}: {len(chars)} 字, {out.stat().st_size // 1024} KB')
