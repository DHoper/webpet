# 能站的判斷：看得出邊的才算——框線、陰影、跟背景明顯不同的實心色塊；淡淡的底色、透明框線不算
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
HTML = """<!doctype html><meta charset=utf-8><body style="margin:0;background:#fff">
<div style="position:absolute;left:60px;top:200px;width:260px;height:80px;background:#e8eef8"></div>
<div style="position:absolute;left:380px;top:200px;width:260px;height:80px;box-shadow:0 2px 6px rgba(0,0,0,.25)"></div>
<div style="position:absolute;left:700px;top:200px;width:260px;height:80px;border:2px solid transparent"></div>
<div style="position:absolute;left:60px;top:380px;width:260px;height:80px;border:1px solid #ccc"></div>
<div style="position:absolute;left:380px;top:380px;width:260px;height:80px;border:2px dashed #888"></div>
<div style="position:absolute;left:700px;top:380px;width:260px"><div style="height:40px;background:#307ECC;color:#fff">分配給我的</div><div style="height:60px;border:1px solid #307ECC;border-top:0"></div></div></body>"""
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
    for name, x, y, want in [('faint fill (falls to bordered card below)', 190, 120, 380), ('shadow card', 510, 120, 200), ('transparent border (falls to blue header below)', 830, 120, 380), ('solid border', 190, 300, 380), ('dashed border', 510, 300, 380), ('blue header bar', 830, 300, 380)]:
        got = drop(pg, x, y); print(name, got)
        if abs(got - want) > 4: errs.append(f'{name}: foot {got}, want {want}')
    print(errs)
