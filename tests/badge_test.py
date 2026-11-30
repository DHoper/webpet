import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    def setst(js):
        sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();" + js + ";s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
        sw.evaluate("new Promise(r=>setTimeout(r,400))")
        return sw.evaluate("chrome.action.getBadgeText({})")
    print('none', repr(setst("")))
    print('trip', repr(setst("s.explore={...(s.explore||{}),trip:{id:'tw',pet:'cat_grey',start:Date.now()-9e6,end:Date.now()-1000}}")))
    print('bucket+tank', repr(setst("s.inv.tank=1;for(let i=0;i<39;i++)s.fish.bucket.push({sp:'fi01',cm:20});s.fish.tank.push({sp:'fi01',cm:20});s.fish.fedAt=0")))
    print('bite', repr(setst("s.angle={t0:Date.now(),got:[],bite:{sp:'fi11',until:Date.now()+20000},w:'pond'}")))
    # popup dots for the bucket+tank state
    setst("s.inv.tank=1;for(let i=0;i<39;i++)s.fish.bucket.push({sp:'fi01',cm:20});s.fish.tank.push({sp:'fi01',cm:20});s.fish.fedAt=0")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    print('dots', pg.evaluate("[...document.querySelectorAll('.tabs [role=tab].warn')].map(b=>b.dataset.tab)"))
    print(errs)
