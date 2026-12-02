import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.owned.shiba=S.newPet('shiba','adult');s.active='cat_grey';s.checkin.last=S.today();const W=S.weekly(s);s.stats[W.list[0].k]+=W.list[0].n;s.stats[W.list[1].k]+=Math.floor(W.list[1].n/2);s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    while pg.locator('.sheet-ok').count(): pg.click('.sheet-ok'); pg.wait_for_timeout(120)   # 先把一打開跳出來的卡片（成就等）收掉
    pg.screenshot(path='out/weekly.png', full_page=True)
    c0 = pg.evaluate('st.coins'); pg.click('[data-wk="0"]'); pg.wait_for_timeout(200); [pg.click('.sheet-ok') or pg.wait_for_timeout(120) for _ in range(6) if pg.locator('.sheet-ok').count()]; pg.click('[data-swap="2"]'); pg.wait_for_timeout(200)
    print('coins+', pg.evaluate('st.coins') - c0, pg.evaluate('st.weekly'), errs)
    pg.screenshot(path='out/weekly2.png', clip={'x': 0, 'y': 380, 'width': 404, 'height': 200})
