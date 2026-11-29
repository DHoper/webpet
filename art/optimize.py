"""optimize.py：extension/sprites 底下的 PNG 無損壓縮（顏色不超過 256 就轉調色盤，再用 oxipng）。
需要：pip install pyoxipng"""
from PIL import Image
import oxipng, os, sys

def to_palette(path):
    im = Image.open(path)
    if im.mode == 'P':
        return
    im = im.convert('RGBA')
    cols = im.getcolors(256)
    if not cols:
        return
    pal = [c for _, c in cols]
    idx = {c: i for i, c in enumerate(pal)}
    p = Image.new('P', im.size)
    p.putdata([idx[c] for c in im.get_flattened_data()] if hasattr(im, 'get_flattened_data') else [idx[c] for c in im.getdata()])
    flat = [v for c in pal for v in c[:3]]
    alpha = bytes(c[3] for c in pal)
    p.putpalette(flat)
    p.save(path, optimize=True, transparency=alpha)

def main(root):
    before = after = 0
    for d, _, fs in os.walk(root):
        for f in fs:
            if not f.endswith('.png'):
                continue
            p = os.path.join(d, f)
            orig = Image.open(p).convert('RGBA').tobytes()
            before += os.path.getsize(p)
            to_palette(p)
            oxipng.optimize(p, level=4, strip=oxipng.StripChunks.safe())
            assert Image.open(p).convert('RGBA').tobytes() == orig, p  # 一定要跟原圖一樣
            after += os.path.getsize(p)
    print(f'png {before/1e6:.1f}MB -> {after/1e6:.1f}MB')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '../extension/sprites')
