"""鸚鵡 60 秒內有多少時間在飛、最高飛到哪。"""
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs=[]
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("(()=>{const s=WEBPET_STATE.fresh();s.owned.cockatiel=WEBPET_STATE.newPet('cockatiel','adult');s.active='cockatiel';s.checkin.last=WEBPET_STATE.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/tricks.html"); pg.wait_for_timeout(2000)
    fly = n = 0; ys = []
    for k in range(240):
        m, a, xy = pg.evaluate("document.querySelector('body > div:last-child').dataset.state").split(); x, y = map(int, xy.split(','))
        n += 1; fly += a == 'trait1'; ys.append(y)
        if k in (60, 120, 180): pg.screenshot(path=f'out/bird_air_{k}.png')
        pg.wait_for_timeout(250)
    print(f'在飛 {fly}/{n}，最高 y={min(ys)}，最低 y={max(ys)}', errs)
