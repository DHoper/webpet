# 拍照：截下分頁、裁出寵物，做成拍立得分享圖
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 640})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.owned.shiba.nick='阿柴';s.active='shiba';s.checkin.last=S.today();s.owned.shiba.needs.energy=100;return chrome.storage.local.set({webpet_state:s})})()")
    pp = ctx.new_page(); pp.on('pageerror', lambda e: errs.append(str(e)))
    pp.goto(f"chrome-extension://{eid}/popup.html"); pp.wait_for_timeout(800)
    pp.screenshot(path='out/photo_btns.png', clip={'x': 0, 'y': 90, 'width': 404, 'height': 220})
    pg = ctx.new_page(); pg.goto("http://127.0.0.1:8794/demo.html"); pg.wait_for_timeout(3000)
    pg.bring_to_front()
    tid = sw.evaluate("chrome.tabs.query({url:'http://127.0.0.1:8794/*'}).then(t=>t[0].id)")
    pp.evaluate(f"(()=>{{const q=chrome.tabs.query.bind(chrome.tabs);chrome.tabs.query=(o)=>o.active?chrome.tabs.get({tid}).then(t=>[t]):q(o)}})()")
    pp.evaluate("document.getElementById('card-photo').click()"); pp.wait_for_timeout(2500)
    ok = pp.evaluate("!document.getElementById('share-modal').hidden")
    print('modal', ok)
    if not ok: errs.append('photo did not open the share modal')
    else:
        pp.bring_to_front(); pp.wait_for_timeout(300)
        pp.locator('#share-img').screenshot(path='out/photo_card.png')
    print(errs)
