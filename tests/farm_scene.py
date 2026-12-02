"""農場畫面：各種狀態的田、拖曳澆水、種子模式連種、全部收成；小視窗和網頁上的視窗都截圖。"""
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
SETUP = os.environ.get("FARM_SETUP") or """
const W=WEBPET_WORLD; s.owned.sheep=S.newPet('sheep','adult'); s.active='sheep'; s.coins=5000; W.ensure(s);
while (s.farm.plots.length<9) s.farm.plots.push({crop:null,grown:0,wetUntil:0,last:0,fert:false});
s.gear.hoe=true; s.inv.seed_carrot=5; s.inv.seed_corn=3; s.inv.seed_tomato=2; s.inv.fertilizer=4;
const H=3600e3, now=Date.now(), P=s.farm.plots;
const set=(i,crop,frac,wet,fert)=>Object.assign(P[i],{crop,grown:W.CROPS[crop].hours*H*frac,wetUntil:wet?now+3*H:0,last:now,fert:!!fert});
set(0,'carrot',1,true); set(1,'tomato',1,false); set(2,'corn',.7,true,true); set(3,'strawberry',.3,false);
set(4,'rice',1,true); set(5,'hay',.05,true); set(6,'corn',1,false);
"""
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 760})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(500)
    pg.evaluate(f"(()=>{{const S=WEBPET_STATE;const s=S.fresh();{SETUP}s.checkin.last=S.today();s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
    pg.reload(); pg.wait_for_timeout(1000)
    pg.evaluate("goTab('farm')"); pg.wait_for_timeout(900)
    cv = pg.locator('.fs-stage canvas'); b = cv.bounding_box()
    pg.mouse.move(b['x'] + 60, b['y'] + 160); pg.wait_for_timeout(300)
    pg.screenshot(path='out/farm_popup.png', full_page=True)
    # 澆水工具，從左拖到右（前排）
    pg.click('[data-tool="water"]')
    y = b['y'] + 232
    pg.mouse.move(b['x'] + 20, y); pg.mouse.down()
    for x in range(20, 340, 20): pg.mouse.move(b['x'] + x, y); pg.wait_for_timeout(20)
    pg.mouse.up(); pg.wait_for_timeout(250)
    pg.screenshot(path='out/farm_water_fx.png', clip={'x': b['x'], 'y': b['y'] - 40, 'width': b['width'], 'height': b['height'] + 60})
    # 收成全部
    pg.click('[data-go="harvest"]'); pg.wait_for_timeout(250)
    pg.screenshot(path='out/farm_harvest_fx.png', clip={'x': b['x'], 'y': b['y'] - 40, 'width': b['width'], 'height': b['height'] + 60})
    pg.wait_for_timeout(800)
    # 第一次收成會跳成就卡，先關掉
    while pg.locator('.sheet button:has-text("好")').count(): pg.locator('.sheet button:has-text("好")').first.click(); pg.wait_for_timeout(200)
    # 種子模式：點種子 → 選紅蘿蔔 → 拖過前排
    pg.click('[data-tool="seed"]'); pg.wait_for_timeout(150)
    print('seeds', pg.evaluate("document.querySelector('.fs-seeds').hidden + ' ' + document.querySelector('.fs-seeds').innerText"))
    pg.locator('.fs-seeds .fs-tool').first.click(); pg.wait_for_timeout(100)
    print('pressed', pg.evaluate("[...document.querySelectorAll('[data-tool]')].map(b=>b.dataset.tool+b.getAttribute('aria-pressed')).join()"))
    pg.mouse.move(b['x'] + 20, y); pg.mouse.down()
    for x in range(20, 340, 20): pg.mouse.move(b['x'] + x, y); pg.wait_for_timeout(20)
    pg.mouse.up(); pg.wait_for_timeout(50)
    b2 = cv.bounding_box(); print('b', b, b2); y2 = b2['y'] + 170
    pg.mouse.move(b['x'] + 20, y2); pg.mouse.down()
    for x in range(20, 340, 20): pg.mouse.move(b['x'] + x, y2); pg.wait_for_timeout(20)
    pg.mouse.up(); pg.wait_for_timeout(120)
    print('mem', pg.evaluate("JSON.stringify([st.farm.plots.map(p=>p.crop), st.inv])"))
    pg.screenshot(path='out/farm_plant_fx.png', clip={'x': b['x'], 'y': b['y'] - 40, 'width': b['width'], 'height': b['height'] + 60})
    pg.wait_for_timeout(600)
    pg.screenshot(path='out/farm_after.png', full_page=True)
    plots = sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.farm.plots.map(p=>p.crop))")
    print('plots', plots)
    # 網頁上的視窗
    page = c.new_page(); page.on('pageerror', lambda e: errs.append('page: ' + str(e)))
    page.goto('http://127.0.0.1:8794/page.html'); page.wait_for_timeout(2500)
    page.bring_to_front()
    sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.filter(t=>(t.url||t.pendingUrl||'').includes('8794')||!t.url).map(t=>chrome.tabs.sendMessage(t.id,{type:'farm'}).catch(()=>0))))")
    page.wait_for_timeout(1200)
    page.screenshot(path='out/farm_page.png')
    print('ERR', errs)
