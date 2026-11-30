import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();const b=S.buyer(s);const f=WEBPET_FISH[b.sp];S.catchFish(s,b.sp,b.min+2);S.catchFish(s,b.sp,f.cm[0]);S.catchFish(s,'fi03',12);s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    pg.evaluate("goTab('shop')"); pg.wait_for_timeout(300); pg.screenshot(path='out/buyer_shop.png', clip={'x':0,'y':100,'width':404,'height':330})
    pg.evaluate("goTab('fish')"); pg.wait_for_timeout(300); pg.screenshot(path='out/buyer_fish.png', clip={'x':0,'y':300,'width':404,'height':260})
    c0 = pg.evaluate('st.coins'); pg.click('.list .acts button.buyer'); pg.wait_for_timeout(200)
    print('coins+', pg.evaluate('st.coins') - c0, pg.evaluate('st.buyer'), errs)
