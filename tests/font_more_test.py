# 自己取的名字裡有小字型沒有的字（例如「仔」）：還是用同一套像素字型（另一份字檔用到才載入），不會掉成系統字
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
SEND = "(m)=>chrome.tabs.query({active:true}).then(([t])=>chrome.tabs.sendMessage(t.id,m))"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 380, "height": 600}, device_scale_factor=2)
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker'); eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.hen=S.newPet('hen','baby');s.owned.hen.nick='黃毛仔';s.active='hen';s.checkin.last=S.today();s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pp = ctx.new_page(); pp.goto(f"chrome-extension://{eid}/popup.html"); pp.wait_for_timeout(1500)
    pp.locator('#pet-card, .pet-card, .hero').first.screenshot(path='out/font_popup.png') if pp.locator('#pet-card, .pet-card, .hero').count() else pp.screenshot(path='out/font_popup.png', clip={'x': 0, 'y': 90, 'width': 380, 'height': 120})
    used = pp.evaluate("document.fonts.check('16px \"webpet px2\"','仔') && [...document.fonts].filter(f=>f.family.includes('px2')).map(f=>f.status)")
    print('popup px2', used)
    if not used or 'loaded' not in used: errs.append(f'popup did not load the extra glyphs {used}')
    pg = ctx.new_page(); pg.set_viewport_size({'width': 700, 'height': 300}); pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(1500)
    sw.evaluate(SEND, {'type': 'toast', 'html': '黃毛仔長大了！'}); pg.wait_for_timeout(1200)
    pg.screenshot(path='out/font_page.png', clip={'x': 150, 'y': 0, 'width': 400, 'height': 70})
    print(errs)
