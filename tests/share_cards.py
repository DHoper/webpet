import os
import tempfile, base64
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs=[]
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 700})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("""(()=>{const S=WEBPET_STATE;const s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.owned.shiba.born=Date.now()-23*86400000;s.owned.shiba.love=170;s.active='shiba';s.checkin.last=S.today();
      Object.assign(s.stats,{pets:342,feeds:88,caught:27});for(const sp of ['fi10','fi02','fi11','fi26','fi23'])S.catchFish(s,sp,WEBPET_FISH[sp].cm[1]*0.9);S.checkAch(s);s._w='t';return chrome.storage.local.set({webpet_state:s})})()""")
    pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(1200)
    for name, js in [('pet', 'WEBPET_SHARE.pet(st, atlas)'), ('ach', "WEBPET_SHARE.ach(st, atlas, 'salmon')"), ('fish', "WEBPET_SHARE.fish(st, 'fi11')")]:
        d = pg.evaluate(f"{js}.then(c=>c.toDataURL('image/png'))")
        open(f'out/share_{name}.png', 'wb').write(base64.b64decode(d.split(',')[1]))
    pg.screenshot(path='out/share_head.png', clip={'x':0,'y':0,'width':404,'height':200})
    pg.click('.tabs [data-tab="ach"]'); pg.wait_for_timeout(300)
    pg.click('#share-pet'); pg.wait_for_timeout(1200)
    pg.screenshot(path='out/share_modal.png')
    print('ERR', errs)
