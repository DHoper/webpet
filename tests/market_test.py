import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,W=WEBPET_WORLD,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.owned.hen=S.newPet('hen','adult');s.active='cat_grey';s.checkin.last=S.today();s.level=6;const o=W.orders(s);const k=o[0].item;s.inv[k]=(o[0].qty||1)+2;s.inv.tomato=3;s._k=k;return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    print('orders', pg.evaluate("WEBPET_WORLD.orders(st).map(o=>[o.item,o.qty])"))
    pg.evaluate("goTab('shop')"); pg.wait_for_timeout(300)
    pg.screenshot(path='out/market_buy.png', full_page=True)
    print(pg.evaluate("[...document.querySelectorAll('.tag')].map(t=>t.textContent)"))
    btn = pg.evaluate("[...document.querySelectorAll('button')].filter(b=>/賣|全部|留著/.test(b.textContent)).map(b=>b.textContent+(b.disabled?'(x)':''))")
    print(btn)
    print(errs)
