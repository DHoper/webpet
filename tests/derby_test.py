import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();const d=S.derby(s);const f=WEBPET_FISH[d.sp];S.catchFish(s,d.sp,S.derbyLine(d.sp,1)+0.1);s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    pg.evaluate("goTab('fish')"); pg.wait_for_timeout(400)
    pg.screenshot(path='out/derby.png', clip={'x': 0, 'y': 0, 'width': 404, 'height': 360})
    c0 = pg.evaluate("st.coins"); pg.click('#derby-claim'); pg.wait_for_timeout(200)
    print('derby', pg.evaluate("st.derby"), 'coins +', pg.evaluate("st.coins") - c0, 'btn', pg.locator('#derby-claim').count(), errs)
