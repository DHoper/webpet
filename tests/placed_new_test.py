# 新的玩具、小窩：放到網頁上看得到；飛盤丟出去狗會追；累了會去紙箱睡
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
def pos(pg): v = pg.evaluate(ST).split(); x, y = map(float, v[-1].split(',')); return v[0], v[1], x, y
def setup(sw, pet, extra=''):
    sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned.{pet}=S.newPet('{pet}','adult');s.active='{pet}';s.checkin.last=S.today();const n=s.owned.{pet}.needs;n.energy=100;n.hunger=100;s.poopDue=Date.now()+9e6;s.stats.pets=9;{extra}s._w='t'+Math.random();return chrome.storage.local.set({{webpet_state:s}})}})()")
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 500})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m'}})")
    items = ['frisbee', 'mousetoy', 'duck', 'pompom', 'box', 'hammock', 'mat', 'pool']
    pl = ','.join(f"{{item:'{k}',x:{0.08 + i * 0.11:.2f},id:{i + 1}}}" for i, k in enumerate(items))
    setup(sw, 'golden', f"s.placed=[{pl}];")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(2500)
    pg.screenshot(path='out/placed_new.png')
    # 1 飛盤：狗追
    bx = 1100 * 0.08; pg.mouse.move(bx, 488); pg.mouse.down(); pg.mouse.move(bx + 80, 470, steps=3); pg.mouse.move(bx + 420, 460, steps=3); pg.mouse.up()
    xs = []
    for k in range(40): pg.wait_for_timeout(150); m, a, x, y = pos(pg); xs.append(a)
    ok = any(a in ('run', 'walk') for a in xs); print('frisbee fetch', 'OK' if ok else 'X')
    if not ok: errs.append('dog did not chase the frisbee')
    pg.close()
    # 2 累了：去紙箱睡
    setup(sw, 'cat_grey', "s.placed=[{item:'box',x:.7,id:1}];s.owned.cat_grey.needs.energy=5;")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto("http://127.0.0.1:8794/blank.html")
    slept = None
    for k in range(80):
        pg.wait_for_timeout(250); m, a, x, y = pos(pg)
        if 'sleep' in a: slept = x; break
    print('box sleep', slept)
    if slept is None or abs(slept - 770) > 80: errs.append(f'cat did not sleep in the box ({slept})')
    pg.close()
    print(errs)
