# 小視窗大小：切每個分頁、打開農場種子清單，外框高度都不變
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.inv.seed_carrot=3;s.coins=900;return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    H = "document.documentElement.getBoundingClientRect().height"
    sizes = {}
    for t in ['pets', 'items', 'shop', 'market', 'farm', 'tank', 'craft', 'dig', 'fish', 'trip', 'focus', 'todo', 'dex', 'book', 'ach']:
        pg.evaluate(f"goTab('{t}')"); pg.wait_for_timeout(200); sizes[t] = pg.evaluate(H)
    pg.evaluate("goTab('farm')"); pg.wait_for_timeout(300)
    stage = pg.evaluate("(()=>{const r=document.querySelector('.fs-stage').getBoundingClientRect();return r.top})()")
    pg.click('.seedbtn'); pg.wait_for_timeout(200)
    stage2 = pg.evaluate("(()=>{const r=document.querySelector('.fs-stage').getBoundingClientRect();return r.top})()")
    sizes['farm+seeds'] = pg.evaluate(H)
    pg.screenshot(path='out/farm_seeds.png', clip={'x': 0, 'y': 0, 'width': 404, 'height': 600})
    print(sizes, 'stage moved', stage2 - stage)
    if len(set(sizes.values())) > 1: errs.append(f'popup height changes {set(sizes.values())}')
    if abs(stage2 - stage) > 0.5: errs.append('seed list pushes the farm down')
    print(errs)
