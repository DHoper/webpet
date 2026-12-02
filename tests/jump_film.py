# 拍跳躍的連續畫面：柴犬跳上框（一格一格排開＋疊在一起看弧線），小雞搆不到在底下跳
import os, tempfile, io, time
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageDraw
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); H = 600
def page(bars): return '<!doctype html><meta charset=utf-8><body style="margin:0;background:#fff;height:100vh;overflow:hidden">' + ''.join(f'<div style="position:absolute;left:120px;top:{t}px;width:680px;height:34px;background:#4f8fc4"></div>' for t in bars) + '</body>'
ST = "document.querySelector('body > div:last-child').dataset.state"
def setup(sw, pet, age):
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m'}})")
    sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned.{pet}=S.newPet('{pet}','{age}');s.active='{pet}';s.checkin.last=S.today();const n=s.owned.{pet}.needs;n.energy=100;n.hunger=20;s.poopDue=Date.now()+9e6;s.inv.corn=9;s.inv.meat=9;s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
FEED = "chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'care',action:'feed'}).catch(()=>0))))"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": H})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    def film(name, pet, age, bars, click_y, anims, html=None, before=None):
        setup(sw, pet, age)
        pg = ctx.new_page(); pg.route("http://127.0.0.1:8794/f.html", lambda r: r.fulfill(body=html or page(bars), content_type="text/html"))
        pg.goto("http://127.0.0.1:8794/f.html"); pg.wait_for_timeout(1800)
        if before: before(pg)
        else:
            sw.evaluate(FEED); pg.wait_for_timeout(300); pg.mouse.click(620, click_y)
        shots, t0 = [], time.time()
        while time.time() - t0 < 12:
            a = pg.evaluate(ST).split()[1]
            if a in anims: break
            pg.wait_for_timeout(15)
        while time.time() - t0 < 14:
            v = pg.evaluate(ST).split(); shots.append((v[1], pg.screenshot()))
            if v[1] not in anims and len(shots) > 3: break
        pg.close()
        ims = [Image.open(io.BytesIO(b)).convert('RGB') for _, b in shots]
        # 裁出動作範圍
        diff = ImageChops.difference(ims[0], ims[len(ims) // 2]).getbbox() or (0, 0, 1000, H)
        box = (max(0, diff[0] - 90), max(0, diff[1] - 70), min(1000, diff[2] + 90), H)
        crops = [im.crop(box) for im in ims]
        onion = crops[0]
        for c in crops[1:]: onion = ImageChops.darker(onion, c)
        onion.save(f'out/{name}_arc.png')
        w, h = crops[0].size; n = len(crops); cols = min(n, 6)
        strip = Image.new('RGB', (w * cols, (h + 16) * ((n + cols - 1) // cols)), 'white'); d = ImageDraw.Draw(strip)
        for i, c in enumerate(crops):
            x, y = (i % cols) * w, (i // cols) * (h + 16); strip.paste(c, (x, y + 16)); d.text((x + 4, y + 2), f'{i} {shots[i][0]}', fill='black')
        strip.save(f'out/{name}_strip.png'); print(name, n, 'frames', box)
    film('shiba_jump', 'shiba', 'adult', [H - 100], H - 108, ('jumpup', 'jumpdown'))
    film('chick_hop', 'hen', 'baby', [H - 80], H - 88, ('walk', 'run'))

    CARDS = """<!doctype html><meta charset=utf-8><body style="margin:0;background:#fff">
<div style="position:absolute;left:300px;top:380px;width:300px;height:80px;border:2px solid #888"></div>
<div style="position:absolute;left:520px;top:250px;width:260px;height:60px;border:2px solid #888"></div></body>"""
    def onto_low(pg):
        x, y = [float(v) for v in pg.evaluate(ST).split()[-1].split(',')]
        pg.mouse.move(x, y - 15); pg.mouse.down(); pg.mouse.move(400, 250, steps=10); pg.wait_for_timeout(200); pg.mouse.up(); pg.wait_for_timeout(1800)
        sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'hop'}).catch(()=>0))))")
    film('cat_cards', 'cat_grey', 'adult', [], 0, ('jumpup',), html=CARDS, before=onto_low)
