"""按著滑鼠在動物身上來回搓 → 摸摸（不會被抓起來）；按著往上拉 → 抓起來；點一下 → 打招呼。"""
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); bad = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    for pid in ['cat_grey', 'shiba', 'hamster', 'horse']:
        sw.evaluate(f"(()=>{{const s=WEBPET_STATE.fresh();s.owned['{pid}']=WEBPET_STATE.newPet('{pid}','adult');s.active='{pid}';s.checkin.last=WEBPET_STATE.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto("http://127.0.0.1:8794/page.html"); pg.wait_for_timeout(2500)
        stv = lambda: pg.evaluate("document.querySelector('body > div:last-child').dataset.state").split()
        # 等牠停下來
        for _ in range(30):
            m, a, xy = stv()
            if m == 'free': break
            pg.wait_for_timeout(200)
        m, a, xy = stv(); x, y = map(int, xy.split(','))
        pets0 = sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.stats.pets||0)")
        cy = y - 14
        pg.mouse.move(x, cy); pg.mouse.down()
        modes = set()
        for _ in range(10):
            pg.mouse.move(x + 10, cy, steps=3); pg.mouse.move(x - 10, cy, steps=3); modes.add(stv()[0])
        anim = stv()[1]
        pg.mouse.up(); pg.wait_for_timeout(600)
        pets1 = sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.stats.pets||0)")
        ok_rub = 'held' not in modes and pets1 > pets0
        # 往上拉＝抓起來
        pg.wait_for_timeout(1500)
        m, a, xy = stv(); x, y = map(int, xy.split(',')); cy = y - 14
        pg.mouse.move(x, cy); pg.mouse.down()
        for i in range(6): pg.mouse.move(x, cy - i * 10); pg.wait_for_timeout(30)
        grabbed = stv()[0] == 'held'
        pg.wait_for_timeout(150); pg.mouse.up(); pg.wait_for_timeout(1500)
        print(pid, '按著搓', 'OK' if ok_rub else 'FAIL', modes, anim, '摸摸次數', pets0, '→', pets1, '| 往上拉', 'OK' if grabbed else 'FAIL', errs)
        if not ok_rub or not grabbed or errs: bad.append(pid)
        pg.close()
print('PROBLEMS', bad)
