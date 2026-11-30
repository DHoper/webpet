import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 500})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.owned.capy=S.newPet('capy','adult');s.active='shiba';s.friends={'capy|shiba':60};s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s.owned.shiba.needs&&(s.owned.shiba.needs.energy=100);s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: print(m.text) if 'VISIT' in m.text else None)
    pg.goto("http://127.0.0.1:8794/page.html"); pg.wait_for_timeout(3000)
    for i in range(6):
        sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'visit'}).catch(()=>0))))"); pg.wait_for_timeout(500)
    for t in (2500, 2000, 1800, 4000):
        pg.wait_for_timeout(t); pg.screenshot(path=f'out/visit_{t}.png', clip={'x':0,'y':300,'width':1000,'height':200})
        print(pg.evaluate("document.querySelector('body > div:last-child').dataset.state"))
    print(errs)
