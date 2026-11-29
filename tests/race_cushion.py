"""小馬賽跑、孵蛋、坐墊、小視窗釣魚頁。"""
import os
import tempfile, time
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    getS = lambda: sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state)")
    def setup(pid, extra=''):
        sw.evaluate(f"""(()=>{{const s=WEBPET_STATE.fresh();s.owned['{pid}']=WEBPET_STATE.newPet('{pid}','adult');s.active='{pid}';s.checkin.last=WEBPET_STATE.today();{extra};s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()""")
    def page():
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto("http://127.0.0.1:8794/page.html"); pg.wait_for_timeout(2000); return pg
    host = "document.querySelector('body > div:last-child')"
    st = lambda pg: pg.evaluate(f"{host}.dataset.state")
    def pos(pg):
        m, a, xy = st(pg).split(); x, y = map(int, xy.split(',')); return m, a, x, y
    def settle(pg):
        for _ in range(40):
            if pos(pg)[1] not in ('walk', 'run'): return
            pg.wait_for_timeout(300)
    # ---- 賽跑：贏一次、輸一次 ----
    for want_win in (True, False):
        setup('horse', 's.inv={}')
        pg = page(); settle(pg)
        m, a, x, y = pos(pg)
        pg.mouse.click(x, y - 30, button='right'); pg.wait_for_timeout(300)
        pg.keyboard.press('Tab'); pg.keyboard.press('Tab'); pg.keyboard.press('Enter')
        t0 = time.time(); clicked = 0
        while time.time() - t0 < 25:
            r = pg.evaluate(f"{host}.dataset.race || ''")
            if r and want_win:
                fx, fy = map(int, r.split(','))
                pg.wait_for_timeout(120); pg.mouse.click(fx, fy); clicked += 1; pg.wait_for_timeout(60)
                if clicked == 2: pg.screenshot(path='out/race.png')
            elif r and not want_win and clicked == 0:
                pg.screenshot(path='out/race_l.png'); clicked = -1
            pg.wait_for_timeout(80)
            s = getS()
            if s['stats']['races'] >= 1: break
        s = getS(); print('race win?', want_win, 'races', s['stats']['races'], 'wins', s['stats']['raceWins'], 'coins', s['coins'], 'clicks', clicked)
        pg.close()
    # ---- 坐墊 ----
    setup('cat_grey', "s.inv.cushion=1;WEBPET_STATE.place(s,'cushion',0.5)")
    pg = page()
    sat = False
    for _ in range(240):
        m, a, x, y = pos(pg)
        if abs(x - 550) < 30 and a in ('sit', 'sitidle'): sat = True; break
        pg.wait_for_timeout(500)
    print('sat on cushion', sat)
    pg.screenshot(path='out/cushion.png', clip={'x': 400, 'y': 560, 'width': 300, 'height': 140})
    pg.close()
    print('ERR', errs[:10])
    ctx.close()
