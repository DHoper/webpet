"""Pack extracted frame strips into one atlas per pet (and per colour variant).

art/frames/<unit>/<anim>.png  (strip of 21 x 68px frames, frame 0 = start pose)
-> extension/sprites/<unit>[@<colour>].png  (one row per animation, ANIMS order)
-> extension/sprites/atlas.json  (which units/colours exist, frame counts, ground line)
"""
import colorsys, json, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
EXT = os.path.join(HERE, '..', 'extension')
CELL = 68
ANIMS = ['walk', 'run', 'idle', 'sit', 'sitidle', 'sleep', 'sleeploop', 'stretch', 'groom',
         'shake', 'happy', 'eat', 'poop', 'held', 'tumble', 'land', 'look', 'pet', 'drink', 'jumpup', 'jumpdown', 'pounce', 'swipe', 'startle', 'knead', 'trait1', 'trait2']


def rgb2hls(p):
    return colorsys.rgb_to_hls(p[0] / 255, p[1] / 255, p[2] / 255)


def hls2rgb(h, l, s, a):
    r, g, b = colorsys.hls_to_rgb(h, max(0, min(1, l)), max(0, min(1, s)))
    return (round(r * 255), round(g * 255), round(b * 255), a)


def is_fur(h, l, s):
    # the grey tabby's coat: low saturation greys between the darkest stripes and the cream chest
    return s < 0.22 and 0.22 <= l <= 0.72


def recolour(img, kind):
    img = img.copy()
    px = img.load()
    for y in range(img.size[1]):
        for x in range(img.size[0]):
            p = px[x, y]
            if p[3] == 0:
                continue
            h, l, s = rgb2hls(p)
            if kind == 'brown' and is_fur(h, l, s):
                px[x, y] = hls2rgb(0.07, l * 0.92, 0.32, p[3])
            elif kind == 'orange' and is_fur(h, l, s):
                px[x, y] = hls2rgb(0.075, 0.18 + l * 0.72, 0.68, p[3])
            elif kind == 'black':
                if l < 0.22:                       # eyes become amber
                    px[x, y] = hls2rgb(0.12, 0.6, 0.75, p[3])
                elif is_fur(h, l, s):
                    px[x, y] = hls2rgb(0.7, 0.14 + (l - 0.22) * 0.38, 0.08, p[3])
            elif kind == 'lilac' and s < 0.22 and 0.22 <= l <= 0.86:    # 英短丁香：帶粉的淺灰
                px[x, y] = hls2rgb(0.97, 0.40 + (l - 0.22) * 0.75, 0.14, p[3])
            elif kind == 'cream' and s < 0.22 and 0.22 <= l <= 0.86:    # 英短奶油：暖的淺米色
                px[x, y] = hls2rgb(0.085, 0.50 + (l - 0.22) * 0.62, 0.42, p[3])
            elif kind in ('p_cream', 'p_blue', 'p_choco') and 0.0 < h < 0.17 and l > 0.38 and p[0] - p[1] < 30:   # 波斯：白色長毛（暖色、很亮；腮紅、耳朵的粉紅不換）
                if kind == 'p_cream':
                    px[x, y] = hls2rgb(0.09, 0.34 + (l - 0.38) * 0.98, 0.48, p[3])
                elif kind == 'p_blue':
                    px[x, y] = hls2rgb(0.62, 0.30 + (l - 0.38) * 0.80, 0.09, p[3])
                else:
                    px[x, y] = hls2rgb(0.06, 0.16 + (l - 0.38) * 0.80, 0.30, p[3])
            elif kind == 'white' and is_fur(h, l, s):
                px[x, y] = hls2rgb(0.6, 0.60 + (l - 0.22) * 0.66, 0.10, p[3])
    return img


VARIANTS = {'cat_grey': ['grey', 'brown', 'orange', 'black', 'white']}
VARIANTS['cat_grey_baby'] = VARIANTS['cat_grey']
VARIANTS['british'] = VARIANTS['british_baby'] = ['blue', 'lilac', 'cream']
VARIANTS['persian'] = VARIANTS['persian_baby'] = ['white', 'cream', 'blue', 'choco']
# 同一個花色名在不同品種要用不同的換色方式
RECOL = {'persian': {'cream': 'p_cream', 'blue': 'p_blue', 'choco': 'p_choco'}}

# 打包進擴充的動物：第一版只放開放的三隻（含寶寶）。其他的圖留在 frames/，之後開放時加進來。
SHIP = ['cat_grey', 'shiba', 'capy', 'golden', 'tapir', 'cat_calico', 'british', 'siamese', 'dachshund', 'chihuahua', 'husky', 'rabbit', 'hamster', 'redpanda', 'penguin', 'cow', 'sheep', 'hen', 'horse', 'alpaca', 'giraffe', 'cockatiel', 'persian']
SHIP_UNITS = set(SHIP) | {u + '_baby' for u in SHIP} | {'chick'}


def ground_line(strip):
    """Lowest opaque row of the start pose: where the feet touch the floor."""
    f = strip.crop((0, 0, CELL, CELL))
    a = f.getchannel('A').load()
    for y in range(CELL - 1, -1, -1):
        if any(a[x, y] > 0 for x in range(CELL)):
            return y
    return CELL - 1


def build():
    os.makedirs(os.path.join(EXT, 'sprites'), exist_ok=True)
    for f in os.listdir(os.path.join(EXT, 'sprites')):
        if f.endswith('.png'):
            os.remove(os.path.join(EXT, 'sprites', f))
    meta = {'cell': CELL, 'anims': ANIMS, 'units': {}}
    frames_root = os.path.join(HERE, 'frames')
    for unit in sorted(os.listdir(frames_root)):
        if unit not in SHIP_UNITS:
            continue
        d = os.path.join(frames_root, unit)
        have = [a for a in ANIMS if os.path.exists(os.path.join(d, a + '.png'))]
        if not have:
            continue
        strips = {a: Image.open(os.path.join(d, a + '.png')).convert('RGBA') for a in have}
        cols = max(s.size[0] // CELL for s in strips.values())
        atlas = Image.new('RGBA', (cols * CELL, len(ANIMS) * CELL))
        counts = {}
        for r, a in enumerate(ANIMS):
            if a in strips:
                atlas.paste(strips[a], (0, r * CELL))
                counts[a] = strips[a].size[0] // CELL
        base_strip = strips.get('idle') or strips[have[0]]
        info = {'frames': counts, 'ground': ground_line(base_strip)}
        # 嘴巴伸多遠（吃、喝時最前面的像素離中心幾格），用來把碗放在嘴前面
        reach = []
        for a in ('eat', 'drink'):
            s_ = strips.get(a)
            if not s_: continue
            px = s_.load(); n = s_.size[0] // CELL
            for f in range(max(1, n // 3), max(2, 2 * n // 3)):
                xs = [x for y in range(info['ground'] - 18, info['ground']) for x in range(CELL) if px[f * CELL + x, y][3] > 40]
                if xs: reach.append(max(xs) - CELL // 2)
        if reach: info['mouth'] = int(sorted(reach)[len(reach) // 2])
        # 站著時的身高（像素），用來把每種動物畫成合理的相對大小
        bb = base_strip.crop((0, 0, CELL, CELL)).getbbox()
        if bb: info['h'] = bb[3] - bb[1]
        variants = VARIANTS.get(unit)
        def thumb(img, name):   # 小視窗用的縮圖＝待機第一格；內容一樣就不重寫（避免圖檔重新壓縮）
            t = img.crop((0, ANIMS.index('idle') * CELL, CELL, ANIMS.index('idle') * CELL + CELL)).convert('RGBA')
            path = os.path.join(EXT, 'sprites', 'thumbs', name + '.png')
            if os.path.exists(path) and Image.open(path).convert('RGBA').tobytes() == t.tobytes():
                return
            t.save(path, optimize=True)
        if variants:
            info['colours'] = variants
            for v in variants:
                out = atlas if v == variants[0] else recolour(atlas, RECOL.get(unit.replace('_baby', ''), {}).get(v, v))
                out.save(os.path.join(EXT, 'sprites', f'{unit}@{v}.png'), optimize=True)
                thumb(out, f'{unit}@{v}')
                if v == variants[0]: thumb(out, unit)
        else:
            atlas.save(os.path.join(EXT, 'sprites', f'{unit}.png'), optimize=True)
            thumb(atlas, unit)
        meta['units'][unit] = info
        print(unit, len(counts), 'anims', info.get('colours', ''))
    with open(os.path.join(EXT, 'sprites', 'atlas.json'), 'w') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    import settle   # 動作收尾：哪些動作最後一格沒站回來，換動作時要補過渡
    settle.main()


if __name__ == '__main__':
    build()
    import optimize  # 圖片無損壓縮（需要 pyoxipng）
    optimize.main('../extension')
