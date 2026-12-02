"""新動物：網頁上（成年、寶寶）和小視窗的樣子。python3 persian_shot.py [動物 id] [花色]"""
import os, sys, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
pet = sys.argv[1] if len(sys.argv) > 1 else 'persian'
colour = sys.argv[2] if len(sys.argv) > 2 else ''
with sync_playwright() as p:
    for stage in ('adult', 'baby'):
        ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), headless=False,
            args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 900, "height": 600})
        sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
        eid = sw.url.split('/')[2]
        sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned['%s']=S.newPet('%s','%s');s.owned['%s'].colour='%s';s.active='%s';s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s,webpet_settings:{...WEBPET_DEFAULTS,size:'l'}})})()" % (pet, pet, stage, pet, colour, pet))
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto("http://127.0.0.1:8794/page.html"); pg.wait_for_timeout(5000)
        pg.screenshot(path=f'out/{pet}_{stage}_{colour}.png', clip={'x': 0, 'y': 400, 'width': 900, 'height': 200})
        if stage == 'adult':
            pop = ctx.new_page(); pop.on('pageerror', lambda e: errs.append(str(e)))
            pop.goto(f"chrome-extension://{eid}/popup.html"); pop.wait_for_timeout(1200)
            pop.screenshot(path=f'out/{pet}_popup.png', clip={'x': 0, 'y': 0, 'width': 404, 'height': 600})
        ctx.close()
print('ERR', errs)
