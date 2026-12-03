"""folk.py：畫小舖的客人「點點族」——同一個圓點身體，換顏色和頭上的配件。24px 畫，存 48px（2 倍）。"""
from PIL import Image
import os, sys
OUT = os.path.join(os.path.dirname(__file__), '..', 'extension', 'sprites', 'folk')
INK = (43, 35, 64, 255)
def hx(h, a=255): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4)) + (a,)
def mix(c, d, t): return tuple(round(c[i] + (d[i] - c[i]) * t) for i in range(3)) + (255,)

def body(px, base):
    cx, cy, r = 11.5, 12.8, 8.0
    dark, light = mix(base, tuple(int(v * .62) for v in base[:3]), .55), mix(base, (255, 255, 255), .45)
    inside = lambda x, y, rr=r: (x - cx) ** 2 + (y - cy) ** 2 <= rr * rr
    for y in range(24):
        for x in range(24):
            if inside(x, y):
                c = base
                if (x - cx + 1.6) ** 2 + (y - cy + 1.8) ** 2 > 8.4 ** 2: c = dark      # 右下陰影
                if (x - cx + 3) ** 2 + (y - cy + 3.5) ** 2 < 3.2: c = light          # 左上反光
                px[x, y] = c
    for y in range(24):   # 外框
        for x in range(24):
            if not inside(x, y) and any(inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): px[x, y] = INK
    # 腳
    for fx in (8, 13):
        for x in range(fx, fx + 3): px[x, 22] = INK
        px[fx - 1, 21] = INK; px[fx + 3, 21] = INK
        for x in range(fx, fx + 3): px[x, 21] = dark
    # 眼睛、腮紅
    for ex in (9, 14):
        px[ex, 13] = INK; px[ex, 14] = INK
    for x, y in ((7, 16), (8, 16), (15, 16), (16, 16)): px[x, y] = hx('#f29aa8')
    px[11, 16] = INK; px[12, 16] = INK   # 嘴

def put(px, pts, c):
    for x, y in pts:
        if 0 <= x < 24 and 0 <= y < 24: px[x, y] = c

ACC = {}
def acc(f): ACC[f.__name__] = f; return f
@acc
def bow(px):      # 紅蝴蝶結
    r, d = hx('#e2475e'), hx('#a82a42')
    put(px, [(13, 4), (14, 4), (12, 5), (13, 5), (14, 5), (15, 5), (13, 6), (14, 6), (18, 4), (19, 4), (17, 5), (18, 5), (19, 5), (20, 5), (18, 6), (19, 6)], r)
    put(px, [(16, 5), (15, 4), (17, 4), (16, 6)], d)
    put(px, [(12, 4), (12, 6), (20, 4), (20, 6), (13, 3), (14, 3), (18, 3), (19, 3), (13, 7), (14, 7), (18, 7), (19, 7), (16, 4), (16, 7), (15, 3), (17, 3)], INK)
@acc
def strawhat(px): # 草帽
    y1, y2, rb = hx('#f1cd6b'), hx('#c99a3b'), hx('#d9534f')
    for x in range(3, 21): put(px, [(x, 6)], y2)
    for x in range(4, 20): put(px, [(x, 5)], y1)
    for x in range(8, 16): put(px, [(x, 2), (x, 3)], y1)
    for x in range(8, 16): put(px, [(x, 4)], rb)
    put(px, [(x, 7) for x in range(3, 21)] + [(2, 6), (21, 6), (3, 5), (20, 5)] + [(x, 1) for x in range(8, 16)] + [(7, 2), (7, 3), (7, 4), (16, 2), (16, 3), (16, 4)], INK)
@acc
def sprout(px):   # 頭上一株雙葉芽
    g, gd = hx('#7cc870'), hx('#4c9a4a')
    put(px, [(11, 5), (11, 4), (12, 3)], gd)
    put(px, [(8, 3), (9, 3), (10, 3), (9, 2), (13, 2), (14, 2), (15, 2), (14, 1)], g)
    put(px, [(7, 3), (8, 2), (9, 1), (10, 2), (11, 3), (12, 2), (13, 1), (14, 0), (15, 1), (16, 2), (15, 3), (14, 3), (13, 3), (8, 4), (9, 4), (10, 4)], INK)
@acc
def chef(px):     # 廚師帽
    w, s = hx('#ffffff'), hx('#d9dbe6')
    for x in range(7, 17): put(px, [(x, 4), (x, 5)], w)
    for x in range(8, 16): put(px, [(x, 6)], s)
    for (cx, cy) in ((8, 2), (12, 1), (15, 2)):
        put(px, [(cx + dx, cy + dy) for dx in (-1, 0, 1) for dy in (0, 1, 2)], w)
    put(px, [(6, 4), (6, 5), (6, 6), (17, 4), (17, 5), (17, 6)] + [(x, 7) for x in range(7, 17)] + [(6, 2), (6, 3), (7, 1), (8, 1), (9, 1), (10, 0), (11, 0), (12, 0), (13, 0), (14, 1), (15, 1), (16, 1), (17, 2), (17, 3)], INK)
@acc
def drop(px):     # 頭頂一撮水滴捲毛
    b, l = hx('#5fb3ea'), hx('#bfe6ff')
    put(px, [(11, 3), (11, 4), (12, 4), (10, 4), (11, 5), (12, 5), (10, 5), (11, 2)], b)
    put(px, [(10, 4)], l)
    put(px, [(11, 1), (10, 2), (12, 2), (10, 3), (12, 3), (9, 4), (13, 4), (9, 5), (13, 5)], INK)
@acc
def starclip(px): # 星星髮夾
    y, d = hx('#ffd84a'), hx('#e0a52a')
    put(px, [(17, 3), (16, 4), (17, 4), (18, 4), (15, 5), (16, 5), (17, 5), (18, 5), (19, 5), (16, 6), (17, 6), (18, 6), (16, 7), (18, 7)], y)
    put(px, [(17, 6)], d)
    put(px, [(17, 2), (16, 3), (18, 3), (15, 4), (19, 4), (14, 5), (20, 5), (15, 6), (19, 6), (15, 7), (17, 7), (19, 7), (16, 8), (18, 8)], INK)
@acc
def beanie(px):   # 毛線帽
    k, kd, pom = hx('#3f8f7a'), hx('#2c6b5a'), hx('#f4efe4')
    for y in range(3, 8):
        w = {3: (9, 15), 4: (7, 17), 5: (6, 18), 6: (5, 19), 7: (5, 19)}[y]
        for x in range(*w): put(px, [(x, y)], kd if y == 7 or x % 2 == 0 and y > 4 else k)
    put(px, [(11, 1), (12, 1), (11, 2), (12, 2)], pom)
    put(px, [(10, 0), (11, 0), (12, 0), (13, 0), (10, 1), (13, 1), (10, 2), (13, 2), (8, 3), (9, 2), (14, 2), (15, 3), (6, 4), (17, 4), (5, 5), (18, 5), (4, 6), (19, 6), (4, 7), (19, 7)], INK)
@acc
def scarf(px):    # 紅格紋圍巾（在脖子）
    r, d = hx('#d9534f'), hx('#a8322f')
    for x in range(5, 19): put(px, [(x, 18)], r if x % 3 else d)
    for x in range(6, 18): put(px, [(x, 19)], d if x % 3 else r)
    put(px, [(15, 20), (16, 20), (15, 21), (16, 21)], r)
    put(px, [(x, 17) for x in range(5, 19)] + [(4, 18), (19, 18), (5, 19), (18, 19), (14, 20), (17, 20), (14, 21), (17, 21), (15, 22), (16, 22)], INK)

FOLK = {
    'berry':  ('#f5b3c4', 'bow'),
    'wheat':  ('#f3dfa2', 'strawhat'),
    'moss':   ('#b5e3a6', 'sprout'),
    'peach':  ('#f8c08d', 'chef'),
    'dew':    ('#a9d8f5', 'drop'),
    'star':   ('#c9b8f0', 'starclip'),
    'cocoa':  ('#c99f7d', 'beanie'),
    'cotton': ('#f6f2ea', 'scarf'),
}
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT): os.remove(os.path.join(OUT, f))
    sheet = Image.new('RGBA', (8 * 52, 52), (232, 230, 242, 255))
    for i, (k, (col, a)) in enumerate(FOLK.items()):
        im = Image.new('RGBA', (24, 24)); px = im.load()
        body(px, hx(col)); ACC[a](px)
        big = im.resize((48, 48), Image.NEAREST); big.save(os.path.join(OUT, k + '.png'))
        sheet.alpha_composite(big, (i * 52 + 2, 2))
    sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save('/home/claude/folk_sheet.png')
