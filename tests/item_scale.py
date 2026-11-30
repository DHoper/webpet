"""物品大小：同一個大小設定下，倉鼠、貓、小馬的碗、便便大小要依體型變，不會比動物大；大小設定改了物品跟著變。"""
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); rows = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    for size in ['s', 'm', 'l']:
        for pid in ['hamster', 'cat_grey', 'horse']:
            sw.evaluate(f"(()=>{{const s=WEBPET_STATE.fresh();s.owned['{pid}']=WEBPET_STATE.newPet('{pid}','adult');s.active='{pid}';s.checkin.last=WEBPET_STATE.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({{webpet_state:s,webpet_settings:{{...WEBPET_DEFAULTS,size:'{size}'}}}})}})()")
            pg = ctx.new_page(); pg.goto("http://127.0.0.1:8794/page.html"); pg.wait_for_timeout(2200)
            m, a, xy = pg.evaluate("document.querySelector('body > div:last-child').dataset.state").split(); x, y = map(int, xy.split(','))
            pg.mouse.click(x, y - 12, button='right'); pg.wait_for_timeout(300); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
            pg.mouse.click(600, 690); pg.wait_for_timeout(900)
            pg.screenshot(path=f'out/scale_{size}_{pid}.png', clip={'x': 0, 'y': 500, 'width': 1100, 'height': 200})
            pg.close()
    print('ok')
