"""暫代圖：牧場系統新物品的圖還沒畫，先用「分類底色＋名字第一個字」的小圖頂著。
正式圖做好後，直接用同樣檔名覆蓋 extension/sprites/items/<id>.png 即可（不用改程式）。
已經有正式圖的檔案不會被覆蓋。跑法：python3 scripts/placeholders.py <Cubic_11.ttf>"""
import sys, os, json, subprocess
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extension')
# 用 node 讀出物品表（world.js 加的那些）
js = "globalThis.chrome={};require('./pets.js');require('./shop.js');require('./world.js');console.log(JSON.stringify(WEBPET_ITEMS))"
items = json.loads(subprocess.check_output(['node', '-e', js], cwd=ROOT))
font = ImageFont.truetype(sys.argv[1], 11)
COL = {  # 外框, 底色
    'seed': ('#8a6a3f', '#e8d3a8'), 'crop': ('#b44a3c', '#f4b6a6'), 'food': ('#b44a3c', '#f4b6a6'),
    'material': ('#5d6577', '#c9cfdb'), 'gear': ('#3c6fa8', '#b9d6f2'), 'dish': ('#b8742a', '#fbe0b0'),
}
made = []
for k, it in items.items():
    path = os.path.join(ROOT, 'sprites', 'items', f'{k}.png')
    if os.path.exists(path) or k in ('kibble',): continue  # 飼料用碗的圖
    kind = 'dish' if it.get('dish') else it['kind']
    o, f = COL.get(kind, ('#7d79a0', '#e6e3f3'))
    im = Image.new('RGBA', (24, 24), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if kind == 'seed':   # 小紙袋
        d.rectangle([5, 4, 18, 21], fill=f, outline=o); d.line([5, 7, 18, 7], fill=o)
    elif kind == 'dish':  # 盤子
        d.ellipse([2, 12, 21, 21], fill='#ffffff', outline=o); d.ellipse([6, 5, 17, 17], fill=f, outline=o)
    elif kind == 'gear':  # 方形
        d.rounded_rectangle([3, 3, 20, 20], 3, fill=f, outline=o)
    else:                 # 圓形
        d.ellipse([3, 3, 20, 20], fill=f, outline=o)
    ch = it['name'][0]
    w = d.textlength(ch, font=font)
    d.text((12 - w / 2, 7 if kind != 'dish' else 6), ch, font=font, fill=o)
    im.save(path); made.append(k)
print('暫代圖', len(made), made)
