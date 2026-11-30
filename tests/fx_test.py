import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 600})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    # 一隻來家裡剛好 100 天
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.owned.cat_grey.born=Date.now()-100*864e5;s.active='cat_grey';s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/tricks.html"); pg.wait_for_timeout(3500)
    pg.screenshot(path='out/anniv.png')
    for k in ('snow', 'confetti', 'hearts'):
        sw.evaluate(f"chrome.tabs.query({{}}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{{type:'trick',name:'{k}'}}).catch(()=>0))))"); pg.wait_for_timeout(2600)
        pg.screenshot(path=f'out/fx_{k}.png')
    print('coins', sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>[r.webpet_state.coins,r.webpet_state.annivDay])"), errs)
