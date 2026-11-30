"""網頁亂玩：隨機摸、拖、丟、右鍵選單隨便選、捲動、按鍵，抓錯誤。usage: fuzz_page.py [次數] [動物]"""
import os, tempfile, random, sys
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
N = int(sys.argv[1]) if len(sys.argv) > 1 else 120
PET = sys.argv[2] if len(sys.argv) > 2 else 'cat_grey'
random.seed(7)
def st(pg):
    try: m, a, xy = pg.evaluate("document.querySelector('body > div:last-child').dataset.state").split(); x, y = map(int, xy.split(',')); return m, a, x, y
    except Exception: return None
def menu_buttons(cdp):
    doc = cdp.send('DOM.getDocument', {'depth': -1, 'pierce': True}); out = []
    def walk(n, inm=False):
        cls = dict(zip(n.get('attributes', [])[::2], n.get('attributes', [])[1::2])).get('class', '')
        inm = inm or (n.get('nodeName') == 'DIV' and cls.split()[:1] == ['menu'])
        if inm and n.get('nodeName') == 'BUTTON':
            try: q = cdp.send('DOM.getBoxModel', {'nodeId': n['nodeId']})['model']['content']; out.append(((q[0] + q[4]) / 2, (q[1] + q[5]) / 2))
            except Exception: pass
        for ch in n.get('children', []) + n.get('shadowRoots', []): walk(ch, inm)
    walk(doc['root']); return out
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    sw.evaluate(f"""(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned['{PET}']=S.newPet('{PET}','adult');s.active='{PET}';s.coins=9999;s.inv={{...s.inv,tank:1,carrot:5,can:3,seeds:3,ball:1}};
      s.fish.tank=[{{id:1,sp:'fi01',cm:20,at:1,inTank:1}}];s.checkin.last=S.today();s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()""")
    pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') and '404' not in m.text else None)
    pg.goto("http://127.0.0.1:8794/tricks.html"); pg.wait_for_timeout(2500)
    cdp = c.new_cdp_session(pg)
    for i in range(N):
        s = st(pg)
        if not s: pg.wait_for_timeout(200); continue
        m, a, x, y = s
        r = random.random()
        try:
            if r < 0.25:
                pg.mouse.click(x, y - 14, button='right'); pg.wait_for_timeout(250)
                b = menu_buttons(cdp)
                if b: bx, by = random.choice(b); pg.mouse.click(bx, by); pg.wait_for_timeout(300)
                if random.random() < 0.5: pg.mouse.click(random.randint(100, 1000), random.randint(400, 680)); pg.wait_for_timeout(200)
            elif r < 0.4:
                pg.mouse.move(x, y - 14); pg.mouse.down(); pg.wait_for_timeout(120)
                for k in range(1, 7): pg.mouse.move(x + random.randint(-60, 60) * k // 3, y - 14 - random.randint(0, 50) * k, steps=1)
                pg.mouse.up(); pg.wait_for_timeout(600)
            elif r < 0.55:
                pg.mouse.move(x, y - 14); pg.mouse.down()
                for k in range(10): pg.mouse.move(x + (12 if k % 2 else -12), y - 14); pg.wait_for_timeout(40)
                pg.mouse.up()
            elif r < 0.65: pg.mouse.wheel(0, random.choice([-300, 300]))
            elif r < 0.72: pg.keyboard.press('Escape')
            elif r < 0.8: pg.mouse.click(random.randint(50, 1050), random.randint(50, 680))
            else: pg.wait_for_timeout(random.randint(200, 1200))
        except Exception as e: errs.append('driver: ' + str(e)[:80])
        if i % 40 == 39:   # 被躲起來了：叫回來
            sw.evaluate("chrome.storage.sync.get('webpet_settings').then(r=>chrome.storage.sync.set({webpet_settings:{...(r.webpet_settings||{}),enabled:true,stay:false}}))")
    print(PET, 'ERR', errs[:5], len(errs))
