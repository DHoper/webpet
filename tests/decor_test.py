import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s.coins=5000;s.inv.tank=1;const n=Date.now();s.fish.tank=[{id:1,sp:'fi01',cm:20,at:n,inTank:n},{id:2,sp:'fi10',cm:40,at:n,inTank:n},{id:3,sp:'fi23',cm:9,at:n,inTank:n}];s.fish.fedAt=n;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pp = ctx.new_page(); pp.set_viewport_size({'width': 404, 'height': 900}); pp.on('pageerror', lambda e: errs.append(str(e)))
    pp.goto(f"chrome-extension://{eid}/popup.html"); pp.wait_for_timeout(700)
    pp.evaluate("goTab('tank')"); pp.wait_for_timeout(300)
    for k in ['castle', 'coral', 'helmet']: pp.click(f'.dc:nth-child({list(["shells","coral","arch","helmet","chest","castle","ship"]).index(k)+1})'); pp.wait_for_timeout(150)
    pp.wait_for_timeout(500)
    pp.screenshot(path='out/decor_popup.png', full_page=True)
    print('decor', pp.evaluate("st.fish.decor"), 'score', pp.evaluate("ST.tankScore(st)"), 'coins', pp.evaluate("st.coins"))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/tricks.html"); pg.wait_for_timeout(2000)
    sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'tank'}).catch(()=>0))))"); pg.wait_for_timeout(2500)
    pg.screenshot(path='out/decor_page.png')
    print(errs)
