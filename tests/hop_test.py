# 攀爬：貓站在下面的卡片上，會跳上旁邊更高的卡片
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
HTML = """<!doctype html><meta charset=utf-8><body style="margin:0;background:#fff">
<div style="position:absolute;left:300px;top:380px;width:300px;height:80px;border:2px solid #888"></div>
<div style="position:absolute;left:520px;top:250px;width:260px;height:60px;border:2px solid #888"></div></body>"""
def pos(pg): x, y = pg.evaluate(ST).split()[-1].split(','); return float(x), float(y)
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 600})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.owned.cat_grey.needs.energy=100;s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route("http://127.0.0.1:8794/hop.html", lambda r: r.fulfill(body=HTML, content_type="text/html"))
    pg.goto("http://127.0.0.1:8794/hop.html"); pg.wait_for_timeout(1500)
    x, y = pos(pg); pg.mouse.move(x, y - 15); pg.mouse.down(); pg.mouse.move(400, 250, steps=10); pg.wait_for_timeout(200); pg.mouse.up(); pg.wait_for_timeout(1500)
    print('on low card', pg.evaluate(ST))
    if abs(pos(pg)[1] - 380) > 4: errs.append('did not land on the low card')
    top = 999
    sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'hop'}).catch(()=>0))))")
    stood = 0
    for i in range(60):
        pg.wait_for_timeout(100); s = pg.evaluate(ST); top = min(top, pos(pg)[1])
        stood = stood + 1 if abs(pos(pg)[1] - 250) < 2 and 'jump' not in s else 0
        if stood >= 3: break
    print('highest foot', top, pg.evaluate(ST))
    if stood < 3: errs.append(f'not standing on the higher card: {pos(pg)[1]}')
    print(errs)
