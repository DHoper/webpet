# 移動能力：貓沿著高箱子側邊爬上去；乳牛跳不上高的；母雞拍翅膀飛上中等高度；鸚鵡自己會飛
import os, sys, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
def page(top, bottom): return f"""<!doctype html><meta charset=utf-8><body style="margin:0;background:#fff;height:100vh;overflow:hidden">
<div style="position:absolute;left:560px;top:{top}px;width:240px;height:{bottom - top}px;border:2px solid #888;box-sizing:border-box"></div></body>"""
def pos(pg): v = pg.evaluate(ST).split(); x, y = v[-1].split(','); return v[1], float(x), float(y)
def setup(sw, pet):
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m'}})")
    sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned.{pet}=S.newPet('{pet}','adult');s.active='{pet}';s.checkin.last=S.today();s.owned.{pet}.needs.energy=100;s.owned.{pet}.needs.hunger=100;s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
UP = "chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'up'}).catch(()=>0))))"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 600})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    def trial(pet, top, bottom, secs=14, shot=None):
        setup(sw, pet)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route("http://127.0.0.1:8794/c.html", lambda r: r.fulfill(body=page(top, bottom), content_type="text/html"))
        pg.goto("http://127.0.0.1:8794/c.html"); pg.wait_for_timeout(1500)
        best, anims, mid = 999, set(), None
        for i in range(secs * 5):
            if i == 0 or (i % 15 == 0 and pos(pg)[0] in ('idle', 'sit', 'sitidle', 'look') and abs(pos(pg)[2] - top) > 4): sw.evaluate(UP)
            pg.wait_for_timeout(200); a, x, y = pos(pg); best = min(best, y); anims.add(a)
            if shot and mid is None and a == 'jumpup' and top + 30 < y < 560: mid = 1; pg.screenshot(path=shot)
            if abs(y - top) < 3 and a not in ('jumpup', 'jumpdown') and i > 10: break
        pg.close(); print(pet, 'top', top, 'highest', round(best), 'final', round(y), a, sorted(anims)); return y if pet != 'cow' else best
    if abs(trial('cat_grey', 140, 600, 30, 'out/climb_mid.png') - 140) > 4: errs.append('cat did not climb the tall box')
    if trial('cow', 140, 600, 8) < 400: errs.append('cow got up a tall box')
    if abs(trial('hen', 450, 600, 40) - 450) > 4: errs.append('hen did not flap up')
    # 鸚鵡：不用叫，自己會飛起來
    setup(sw, 'cockatiel')
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route("http://127.0.0.1:8794/c.html", lambda r: r.fulfill(body=page(450, 600), content_type="text/html"))
    pg.goto("http://127.0.0.1:8794/c.html"); pg.wait_for_timeout(1500)
    best = 999
    for i in range(150):
        pg.wait_for_timeout(200); best = min(best, pos(pg)[2])
        if best < 400: break
    print('cockatiel highest', round(best))
    if best > 500: errs.append('cockatiel never flew')
    print(errs)
