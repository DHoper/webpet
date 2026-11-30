import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.owned.hen=S.newPet('hen','adult');s.active='cat_grey';s.checkin.last=S.today();s.inv.carrot=1;s.inv.egg=2;s.inv.ore=1;return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    pg.evaluate("goTab('craft')"); pg.wait_for_timeout(300)
    pg.screenshot(path='out/craft_cook.png', clip={'x':0,'y':90,'width':404,'height':560})
    print([b.text_content() for b in pg.query_selector_all('#recipes li b')])
    pg.click('#recipes button.lack'); pg.wait_for_timeout(200); print('went', pg.evaluate('tab'), pg.evaluate("typeof exMode!=='undefined'?exMode:''"))
    pg.evaluate("goTab('craft')"); pg.click('[data-mode=forge]'); pg.wait_for_timeout(200)
    pg.screenshot(path='out/craft_forge.png', clip={'x':0,'y':90,'width':404,'height':460})
    pg.click('#recipes button.lack'); pg.wait_for_timeout(200); print('went', pg.evaluate('tab'), pg.evaluate("typeof exMode!=='undefined'?exMode:''"))
    pg.evaluate("goTab('trip')"); pg.wait_for_timeout(200); pg.screenshot(path='out/trip.png', clip={'x':0,'y':90,'width':404,'height':460})
    print(errs)
