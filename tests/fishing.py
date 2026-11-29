"""釣魚整套流程、魚缸、孵蛋、賽跑的實測。"""
import os
import tempfile, time, json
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
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text and 'favicon' not in m.text else None)
        pg.goto("http://127.0.0.1:8794/page.html"); pg.wait_for_timeout(2000); return pg
    host = "document.querySelector('body > div:last-child')"
    st = lambda pg: pg.evaluate(f"{host}.dataset.state")
    fs = lambda pg: pg.evaluate(f"{host}.dataset.fish || ''")
    def pos(pg):
        m, a, xy = st(pg).split(); x, y = map(int, xy.split(',')); return m, a, x, y
    def menu(pg, label):
        m, a, x, y = pos(pg)
        pg.mouse.click(x, y - 25, button='right'); pg.wait_for_timeout(300)
        # 選單在 closed shadow 裡，用鍵盤找：Tab 到想要的那一項
        labels = []
        for i in range(12):
            pg.keyboard.press('Tab') if i else None
        return
    setup('cat_grey', 's.inv.tank=1')
    pg = page()
    # 用小視窗的訊息開始釣魚
    m, a, x, y = pos(pg)
    sw.evaluate("chrome.tabs.query({}).then(ts=>{const t=ts.filter(t=>!t.url||t.url.includes('879')).pop();return chrome.tabs.sendMessage(t.id,{type:'fish'})})")
    pg.wait_for_timeout(800)
    print('phase', fs(pg))
    cx = 1100 * (0.62 if x < 550 else 0.38)
    wy = 700 - 117 + 117 * 0.68
    pg.mouse.move(cx, wy - 120); pg.wait_for_timeout(100)
    pg.screenshot(path='out/fish0.png')
    caught = 0; t0 = time.time(); last = ''
    while time.time() - t0 < 90 and caught < 1:
        ph = fs(pg)
        if ph.startswith('ready'):
            pg.mouse.move(cx + 10, wy, steps=3); pg.mouse.down(); pg.mouse.up(); pg.wait_for_timeout(300)
        elif ph.startswith('bite'):
            pg.wait_for_timeout(150); pg.mouse.down(); pg.mouse.up(); pg.wait_for_timeout(50)
        elif ph.startswith('reel'):
            _, ten, prog = ph.split()
            if float(ten) < 0.55: pg.mouse.down()
            else: pg.mouse.up()
            pg.wait_for_timeout(40)
            if not last.startswith('reel'): pg.screenshot(path='out/fish_reel.png')

        else:
            pg.wait_for_timeout(100)
        if last.startswith('reel') and ph.startswith('ready'):
            pg.mouse.up(); caught += 1; pg.wait_for_timeout(300); pg.screenshot(path=f'out/fish_c{caught}.png'); print('after reel', time.time() - t0)
        if ph.split(' ')[:2] != last.split(' ')[:2] and not ph.startswith('reel'): print(round(time.time() - t0, 1), ph.split(' ')[:2])
        last = ph
    s = getS(); print('bucket', [(f['sp'], f['cm']) for f in s['fish']['bucket']], 'caught stat', s['stats']['caught'])
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500); print('after esc', repr(fs(pg)))
    pg.close()
    print('ERR', errs[:10])
    ctx.close()
