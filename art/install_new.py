"""install_new.py：把 PixelLab 下載的圖裁邊、放到 sprites（作物階段、物品、種子包）。用法：python3 install_new.py 名稱=檔案 ..."""
import sys, os, glob
from PIL import Image
D = os.path.join(os.path.dirname(__file__), '..', 'extension', 'sprites')
def trim(p):
    im = Image.open(p).convert('RGBA'); return im.crop(im.getbbox())
def item(c):
    w, h = c.size; n = max(w, h) + 2; o = Image.new('RGBA', (n, n)); o.paste(c, ((n - w) // 2, n - h - 1)); return o
def seed(crop_icon):
    base = Image.open(os.path.join(D, 'items', 'seed_corn.png')).convert('RGBA')
    pk = base.crop((0, 0, 19, 19))                       # 種子包（左上那一塊）
    o = Image.new('RGBA', base.size); o.alpha_composite(pk, (0, 0))
    ic = crop_icon.copy(); s = 16 / max(ic.size)
    if s < 1: ic = ic.resize((max(1, round(ic.width * s)), max(1, round(ic.height * s))), Image.NEAREST)
    o.alpha_composite(ic, (base.width - ic.width, base.height - ic.height)); return o
for arg in sys.argv[1:]:
    name, f = arg.split('=', 1)
    f = glob.glob(f'/tmp/claude-tool-results/*/*{f}*.png')[0]
    c = trim(f)
    if name.startswith('crop:'): c.save(os.path.join(D, 'crops', name[5:] + '.png'))
    else:
        item(c).save(os.path.join(D, 'items', name + '.png'))
        if name.startswith('item+seed:'): pass
    print(name, c.size)
