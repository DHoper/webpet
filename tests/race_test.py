import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
GET = "chrome.storage.local.get('webpet_state').then(r=>r.webpet_state)"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 900, "height": 600})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.coins=5000;s.inv.carrot=0;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    tabs = []
    for i in range(2):
        t = ctx.new_page(); t.on('pageerror', lambda e: errs.append(str(e))); t.goto("http://127.0.0.1:8794/page.html"); tabs.append(t)
    tabs[0].wait_for_timeout(2500)
    pp = ctx.new_page(); pp.on('pageerror', lambda e: errs.append(str(e)))
    pp.goto(f"chrome-extension://{eid}/popup.html"); pp.wait_for_timeout(800)
    # popup buys carrots while both tabs feed the pet (page-side writes) via care messages
    for i in range(20):
        pp.evaluate("(()=>{if(ST.spend(st,15)){st.inv.carrot=(st.inv.carrot||0)+1;save();}})()")
        if i % 4 == 0: sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'cheer'}).catch(()=>0))))")
        tabs[i % 2].mouse.move(300 + i * 5, 300)
        tabs[i % 2].wait_for_timeout(60)
    pp.wait_for_timeout(1500)
    s = sw.evaluate(GET)
    print('carrots', s['inv'].get('carrot'), 'coins', s['coins'], 'expected', 20, 5000 - 300)
    # corrupt save -> load repairs?
    sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>{const s=r.webpet_state;s.coins=NaN;delete s.inv;delete s.fish;s.owned.cat_grey.needs.hunger=null;s._w='t';return chrome.storage.local.set({webpet_state:s})})")
    pp.reload(); pp.wait_for_timeout(1000)
    print('after corrupt', pp.evaluate("JSON.stringify({c:st.coins,inv:typeof st.inv,fish:typeof st.fish,h:st.owned.cat_grey.needs.hunger})"))
    print('size', len(str(sw.evaluate(GET))))
    print(errs)
