"""小型宣傳圖 440×280（跟 store_shots2 同風格）：python3 tests/store_promo2.py"""
import os, io, json, base64, sys
from playwright.sync_api import sync_playwright
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); ext = os.path.join(here, '..', 'extension'); out = os.path.join(here, '..', 'docs', 'store', 'promo-440.png')
B64 = lambda b: 'data:image/png;base64,' + base64.b64encode(b).decode()
A = json.load(open(os.path.join(ext, 'sprites', 'atlas.json')))
def FRAME(u, anim='idle', col=0):
    c = A['cell']; r = A['anims'].index(anim)
    im = Image.open(os.path.join(ext, 'sprites', u + '.png')).convert('RGBA').crop((col * c, r * c, col * c + c, r * c + c)); im = im.crop(im.getbbox())
    b = io.BytesIO(); im.save(b, 'PNG'); return B64(b.getvalue()), im.size
def ICON(n): return B64(open(os.path.join(ext, 'sprites', 'items', n + '.png'), 'rb').read())
row = [('rabbit', 'idle'), ('shiba', 'idle'), ('penguin', 'idle'), ('capy', 'idle'), ('cat_calico', 'sit'), ('hen', 'idle')]
K = 1.9; x = 8; ani = ''
for u, a in row:
    src, (w, h) = FRAME(u, a); ani += f"<img src='{src}' style='position:absolute;left:{x}px;bottom:22px;height:{h*K}px'>"; x += w * K - 4
icons = ''
html = f"""<!doctype html><html><head><meta charset=utf-8><style>*{{margin:0}}body{{width:440px;height:280px;overflow:hidden;position:relative;font-family:'Noto Sans CJK TC';background:linear-gradient(135deg,#FFE3D3,#FFD0D6 55%,#E7DBFF)}}
.d{{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.6) 1.5px,transparent 2px);background-size:18px 18px}}
img{{image-rendering:pixelated}} h1{{position:absolute;left:24px;top:30px;font:900 44px/1 'Noto Sans CJK TC';color:#4A2A44;letter-spacing:.04em}}
p{{position:absolute;left:26px;top:86px;font:700 16px/1 'Noto Sans CJK TC';color:#4A2A44;opacity:.8}}
.g{{position:absolute;left:0;right:0;bottom:0;height:26px;background:#BFE3B4;box-shadow:inset 0 3px 0 #9FD08F}}</style></head>
<body><div class=d></div><h1>點點生活</h1><p>住在網頁上的像素小動物</p>{icons}<div class=g></div>{ani}</body></html>"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = b.new_page(viewport={'width': 440, 'height': 280}, device_scale_factor=2)
    pg.set_content(html); pg.wait_for_timeout(400); pg.screenshot(path='/tmp/promo2x.png')
Image.open('/tmp/promo2x.png').convert('RGB').resize((440, 280), Image.LANCZOS).save(sys.argv[1] if len(sys.argv) > 1 else out)
print('ok')
