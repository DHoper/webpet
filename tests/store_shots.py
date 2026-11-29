"""Chrome 線上應用程式商店用的截圖素材（1280x800）。"""
import os
import tempfile, time
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); OUT = 'out'
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1280, "height": 800})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    def setup(pid, extra=''):
        sw.evaluate(f"""(()=>{{const s=WEBPET_STATE.fresh();s.owned['{pid}']=WEBPET_STATE.newPet('{pid}','adult');s.active='{pid}';s.checkin.last=WEBPET_STATE.today();s.owned['{pid}'].needs.energy=100;{extra};s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()""")
    host = "document.querySelector('div[data-webpet]')"
    def page(url='demo.html'):
        pg = ctx.new_page(); pg.goto(f"http://127.0.0.1:8794/{url}"); pg.wait_for_timeout(2500); return pg
    def pos(pg):
        m, a, xy = pg.evaluate(f"{host}.dataset.state").split(); x, y = map(int, xy.split(',')); return m, a, x, y
    def msg(m):
        sw.evaluate(f"chrome.tabs.query({{}}).then(ts=>{{const t=ts.filter(t=>!t.url||t.url.includes('879')).pop();return chrome.tabs.sendMessage(t.id,{m})}})")
    # 1 搓揉摸摸
    setup('shiba'); pg = page()
    for _ in range(30):
        m, a, x, y = pos(pg)
        if a in ('idle', 'sitidle', 'sit') and m == 'free' and y > 700: break
        pg.wait_for_timeout(400)
    m, a, x, y = pos(pg)
    pg.mouse.move(x, y - 40)
    for i in range(14):
        pg.mouse.move(x - 30, y - 45, steps=4); pg.mouse.move(x + 30, y - 40, steps=4)
    pg.wait_for_timeout(250); pg.screenshot(path=f'{OUT}/raw1.png'); pg.close()
    # 2 餵食：碗放在圖片上
    setup('cat_calico', 's.owned.cat_calico.needs.hunger=30'); pg = page()
    r = pg.evaluate("(()=>{const b=document.querySelector('.hero').getBoundingClientRect();return [b.left,b.top,b.width]})()")
    msg("{type:'care',action:'feed',food:'can'}"); pg.wait_for_timeout(300)
    x, y = r[0] + r[2] * 0.62, r[1] + 4
    pg.mouse.move(x, y); pg.mouse.click(x, y)
    t0 = time.time()
    while time.time() - t0 < 25:
        m, a, px, py = pos(pg)
        if a == 'eat' and py < 600: pg.wait_for_timeout(700); pg.mouse.move(1200, 120); pg.screenshot(path=f'{OUT}/raw2.png'); break
        pg.wait_for_timeout(150)
    pg.close()
    # 3 釣魚
    setup('cat_grey', 's.inv.tank=1'); pg = page()
    m, a, x, y = pos(pg)
    msg("{type:'fish',where:'pond'}"); pg.wait_for_timeout(1500)
    cx = 1280 * (0.62 if x < 640 else 0.38); wy = 800 - 117 + 117 * 0.68
    t0 = time.time(); last = ''
    while time.time() - t0 < 90:
        ph = pg.evaluate(f"{host}.dataset.fish || ''")
        if ph.startswith('ready'):
            if last.startswith('reel'):
                pg.mouse.up(); pg.wait_for_timeout(700); pg.mouse.move(1200, 120); pg.screenshot(path=f'{OUT}/raw3.png'); break
            pg.mouse.move(cx + 25, wy, steps=3); pg.mouse.down(); pg.mouse.up(); pg.wait_for_timeout(300)
        elif ph.startswith('bite'):
            pg.wait_for_timeout(120); pg.mouse.down(); pg.mouse.up()
        elif ph.startswith('reel'):
            _, ten, prog = ph.split()
            if float(ten) < 0.55: pg.mouse.down()
            else: pg.mouse.up()
            if 0.45 < float(prog) < 0.5: pg.screenshot(path=f'{OUT}/raw3b.png')
            pg.wait_for_timeout(40)
        else: pg.wait_for_timeout(100)
        last = ph
    pg.close()
    # 4 小視窗
    sw.evaluate("""(()=>{const s=WEBPET_STATE.fresh();const S=WEBPET_STATE;for(const id of ['shiba','cat_calico','capy','golden','penguin'])s.owned[id]=S.newPet(id,'adult');s.active='shiba';s.coins=1260;s.inv.tank=1;s.checkin.last=S.today();
      for(const sp of ['fi10','fi02','fi05','fi23','fi18','fi11','fi04','fi14'])S.catchFish(s,sp,WEBPET_FISH[sp].cm[0]+3);
      for(let i=0;i<5;i++)S.toTank(s,s.fish.bucket.find(f=>S.fitsTank(f)).id);s.fish.fedAt=Date.now();s._w='t';return chrome.storage.local.set({webpet_state:s})})()""")
    pp = ctx.new_page(); pp.set_viewport_size({"width": 404, "height": 640})
    pp.goto(f"chrome-extension://{eid}/popup.html"); pp.wait_for_timeout(1500)
    pp.screenshot(path=f'{OUT}/pop_pets.png')
    pp.click('[data-tab="fish"]'); pp.wait_for_timeout(1500)
    pp.screenshot(path=f'{OUT}/pop_fish.png')
    pp.evaluate("document.getElementById('dex').scrollIntoView()"); pp.wait_for_timeout(300)
    pp.screenshot(path=f'{OUT}/pop_dex.png')
    print('done')
