"""探索：挖掘（點格子、敲原石、寶箱）、旅行（出發、時間到、打開行李）、收藏頁截圖。"""
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
SETUP = """s.owned.dachshund=S.newPet('dachshund','adult'); s.owned.horse=S.newPet('horse','adult'); s.active='dachshund'; s.coins=3000; WEBPET_WORLD.ensure(s);
s.market.rep=95; s.inv.rough_s=3; s.inv.rough_l=2; s.inv.orebox=1; s.inv.charm=1; s.inv.stamina=2; s.inv.omurice=1; s.inv.salad=2;"""
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); pg.on('requestfailed', lambda r: errs.append(r.url))
    pg.add_init_script("const d=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');Object.defineProperty(HTMLImageElement.prototype,'src',{set(v){if(String(v).includes('undefined'))console.error('BADIMG '+new Error().stack);d.set.call(this,v)},get(){return d.get.call(this)}});const ih=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');Object.defineProperty(Element.prototype,'innerHTML',{set(v){if(String(v).includes('undefined.png'))console.error('BADHTML '+new Error().stack);ih.set.call(this,v)},get(){return ih.get.call(this)}})")
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(500)
    pg.evaluate(f"(()=>{{const S=WEBPET_STATE;const s=S.fresh();{SETUP}s.checkin.last=S.today();s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
    pg.reload(); pg.wait_for_timeout(900)
    pg.evaluate("goTab('dig')"); pg.wait_for_timeout(400)
    cv = pg.locator('#dig-cv'); b = cv.bounding_box()
    # 往下挖一條：第 3 欄從上到下，每格點到挖開
    for col, r, hits in [(3, 0, 1), (3, 1, 2), (3, 2, 2), (2, 1, 2), (4, 0, 1), (3, 3, 1)]:
        for k in range(hits):
            pg.mouse.click(b['x'] + (4 + col * 24 + 12) * 2, b['y'] + (40 + r * 19 + 9) * 2); pg.wait_for_timeout(60)
    pg.mouse.move(b['x'] + (4 + 1 * 24 + 12) * 2, b['y'] + (40 + 1 * 19 + 9) * 2)
    pg.wait_for_timeout(200)
    pg.screenshot(path='out/ex_dig.png', full_page=True)
    for _ in range(4):
        btn = pg.locator('#dig-crack button').first
        if btn.count(): btn.click(); pg.wait_for_timeout(150)
    pg.evaluate("goTab('trip')"); pg.wait_for_timeout(300)
    pg.screenshot(path='out/ex_trip.png', full_page=True)
    pg.locator('.trips button:not([disabled]):not([aria-disabled="true"])').first.click(); pg.wait_for_timeout(300)
    pg.evaluate("st.explore.trip.end = Date.now() - 1; renderExplore()"); pg.wait_for_timeout(200)
    pg.screenshot(path='out/ex_trip2.png', full_page=True)
    pg.click('.trip-now button'); pg.wait_for_timeout(300)
    pg.evaluate("goTab('book')"); pg.wait_for_timeout(400)
    pg.screenshot(path='out/ex_book.png', full_page=True)
    print('inv', pg.evaluate("JSON.stringify(st.inv)"))
    print('found', pg.evaluate("Object.keys(st.explore.found).join()"), 'energy', pg.evaluate("st.explore.energy"))
    print('ERR', errs)
