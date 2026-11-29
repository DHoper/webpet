import os
import tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs=[]
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1280, "height": 800})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    getS = lambda: sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state)")
    sw.evaluate("""(()=>{const S=WEBPET_STATE;const s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';s.checkin.last=S.today();s.inv.bed=1;S.place(s,'bed',0.3);s.owned.shiba.needs.energy=8;s._w='t';return chrome.storage.local.set({webpet_state:s})})()""")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto("http://127.0.0.1:8794/demo.html"); pg.wait_for_timeout(2500)
    print('before', getS()['placed'])
    x, y = 1280 * 0.3, 800 - 30
    pg.screenshot(path='out/drag0.png')
    pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x + 300, y - 10, steps=15); pg.mouse.up(); pg.wait_for_timeout(800)
    print('after', getS()['placed'])
    pg.screenshot(path='out/drag1.png')
    # 拖到圖片上緣
    hero = pg.evaluate("(()=>{const b=document.querySelector('.hero').getBoundingClientRect();return [b.left,b.top,b.width]})()")
    bx = 1280 * 0.534375
    pg.mouse.move(bx, y); pg.mouse.down(); pg.mouse.move(hero[0] + hero[2] * 0.4, hero[1] - 15, steps=20); pg.wait_for_timeout(200)
    pg.screenshot(path='out/drag2.png')
    pg.mouse.up(); pg.wait_for_timeout(800)
    pg.screenshot(path='out/drag3.png')
    import time; t0=time.time(); ok=False
    while time.time()-t0 < 60:
        st0 = pg.evaluate("document.querySelector('div[data-webpet]').dataset.state")
        if int(st0.split()[2].split(',')[1]) < 300: ok=True; pg.wait_for_timeout(2500); pg.screenshot(path='out/drag5.png'); print('pet on bed surface', pg.evaluate("document.querySelector('div[data-webpet]').dataset.state")); break
        if int(time.time()-t0) % 5 == 0: print(round(time.time()-t0), st0)
        pg.wait_for_timeout(1000)
    print('went up', ok)
    # 拖到空中放開：應該掉回地上
    pg.mouse.move(hero[0] + hero[2] * 0.4, hero[1] - 15); pg.mouse.down(); pg.mouse.move(1000, 300, steps=15); pg.mouse.up(); pg.wait_for_timeout(1200)
    pg.screenshot(path='out/drag4.png')
    print('final', getS()['placed'])
    print('ERR', errs)
