import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs=[]
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s.gear={tank:1};s.inv.tank=1;s.fish.tank=[{id:1,sp:'fi01',cm:12,t:Date.now()},{id:2,sp:'fi10',cm:40,t:Date.now(),hue:200,nick:'小紅'},{id:3,sp:'fi02',cm:9,fry:true,t:Date.now()}];s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/tricks.html"); pg.wait_for_timeout(2000)
    sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'tank'}).catch(()=>0))))"); pg.wait_for_timeout(2500)
    pg.screenshot(path='out/tank_open.png')
    sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'fish',where:'sea'}).catch(()=>0))))"); pg.wait_for_timeout(2000)
    print('angle', sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.angle&&r.webpet_state.angle.where)"), errs)
