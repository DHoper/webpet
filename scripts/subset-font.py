"""把俐方體11號（Cubic 11，OFL）縮成只含擴充功能用到的字，存成 extension/fonts/px.woff2。

改了介面文字、台詞、物品或成就名稱之後重跑一次：
  git clone --depth 1 https://github.com/ACh-K/Cubic-11 /tmp/cubic
  pip install fonttools brotli
  python3 scripts/subset-font.py /tmp/cubic/fonts/ttf/Cubic_11.ttf
"""
import json, pathlib, sys
from fontTools import subset

root = pathlib.Path(__file__).resolve().parent.parent / 'extension'
chars = set(chr(c) for c in range(0x20, 0x7F))
chars |= set('…～！？，。：；、「」『』（）♥★☆＋－×÷—·%／')
for f in list(root.glob('*.js')) + list(root.glob('*.html')):
    if f.name == 'fontchars.js': continue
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

# 其他字（你自己取的名字、待辦裡打的字）：同一套字型剩下的字另外存一份，要用到才載入
from fontTools.ttLib import TTFont
have = {ord(c) for c in chars}
rest = sorted(set(TTFont(sys.argv[1]).getBestCmap()) - have)
more = root / 'fonts' / 'px-more.woff2'
f2 = subset.load_font(sys.argv[1], opts)
s2 = subset.Subsetter(opts)
s2.populate(unicodes=rest)
s2.subset(f2)
subset.save_font(f2, str(more), opts)
# 小字型裡有哪些字（網頁上的寵物用來判斷要不要載入另一份）
cjk = ''.join(sorted(c for c in chars if ord(c) >= 0x2E80))
(root / 'fontchars.js').write_text('// 自動產生（scripts/subset-font.py）：px.woff2 裡有的中日韓字\nglobalThis.WEBPET_FONT_CHARS = ' + json.dumps(cjk, ensure_ascii=False) + ';\n', encoding='utf-8')
print(f'{more.relative_to(root.parent)}: {len(rest)} 字, {more.stat().st_size // 1024} KB')
