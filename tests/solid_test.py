# 能站的判斷：白底上的白色方塊、透明陰影不算；有框線、有對比底色、有陰影的卡片算
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
HTML = """<!doctype html><meta charset=utf-8><body style="margin:0;background:#fff">
<div style="position:absolute;left:60px;top:200px;width:260px;height:80px;background:#fff"></div>
<div style="position:absolute;left:380px;top:200px;width:260px;height:80px;box-shadow:0 0 0 rgba(0,0,0,0)"></div>
<div style="position:absolute;left:700px;top:200px;width:260px;height:80px;background:#fafafa"></div>
<div style="position:absolute;left:60px;top:380px;width:260px;height:80px;background:#e8eef8"></div>
<div style="position:absolute;left:380px;top:380px;width:260px;height:80px;box-shadow:0 2px 6px rgba(0,0,0,.15)"></div></body>"""
def pos(pg): x, y = pg.evaluate(ST).split()[-1].split(','); return float(x), float(y)
def drop(pg, x, y):
    px, py = pos(pg); pg.mouse.move(px, py - 15); pg.mouse.down(); pg.mouse.move(x, y, steps=10); pg.wait_for_timeout(200); pg.mouse.up(); pg.wait_for_timeout(1400); return pos(pg)[1]
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 600}, timezone_id="Asia/Taipei")
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';s.checkin.last=S.today();s.owned.shiba.needs.energy=100;s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route("http://127.0.0.1:8794/solid.html", lambda r: r.fulfill(body=HTML, content_type="text/html"))
    pg.goto("http://127.0.0.1:8794/solid.html"); pg.wait_for_timeout(1500)
    for name, x, y, want in [('white on white (falls to card below)', 190, 120, 380), ('transparent shadow (falls to card below)', 510, 120, 380), ('near-white', 830, 120, 600), ('tinted card', 190, 300, 380), ('shadow card', 510, 300, 380)]:
        got = drop(pg, x, y); print(name, got)
        if abs(got - want) > 4: errs.append(f'{name}: foot {got}, want {want}')
    print(errs)
