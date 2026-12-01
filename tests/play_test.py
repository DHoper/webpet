# 互動稽核：貓看到游標左右晃會追過來撲；海綿洗澡搓一搓會變乾淨；丟球狗會去撿
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
GET = "chrome.storage.local.get('webpet_state').then(r=>r.webpet_state)"
def pos(pg): v = pg.evaluate(ST).split(); x, y = map(float, v[-1].split(',')); return v[0], v[1], x, y
def setup(sw, pet, extra=''):
    sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned.{pet}=S.newPet('{pet}','adult');s.active='{pet}';s.checkin.last=S.today();const n=s.owned.{pet}.needs;n.energy=100;n.hunger=100;s.poopDue=Date.now()+9e6;s.stats.pets=9;{extra}s._w='t'+Math.random();return chrome.storage.local.set({{webpet_state:s}})}})()")
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 500})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m'}})")
    # 1 逗貓
    setup(sw, 'cat_grey'); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(2000)
    seen = set()
    for r in range(6):
        m, a, x, y = pos(pg); cx = x + 160 if x < 550 else x - 160
        for k in range(8): pg.mouse.move(cx + (60 if k % 2 else -60), y - 30, steps=4); pg.wait_for_timeout(60); seen.add(pos(pg)[1])
        for k in range(10): pg.wait_for_timeout(120); seen.add(pos(pg)[1])
        if 'pounce' in seen: break
    print('teaser', 'OK' if 'pounce' in seen else 'X', sorted(seen))
    if 'pounce' not in seen: errs.append('cat ignored the teaser')
    pg.close()
    # 2 洗澡：髒的狗，選單拿海綿搓
    setup(sw, 'golden', "s.owned.golden.needs.clean=20;"); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(2000)
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m',stay:true}})"); pg.wait_for_timeout(800)
    sw.evaluate("chrome.tabs.query({active:true}).then(([t])=>chrome.tabs.sendMessage(t.id,{type:'care',action:'bath'}))"); pg.wait_for_timeout(500)
    m, a, x, y = pos(pg)
    for k in range(60): pg.mouse.move(x + (14 if k % 2 else -14), y - 25, steps=2); pg.wait_for_timeout(40)
    pg.wait_for_timeout(1500)
    c = sw.evaluate(GET)['owned']['golden']['needs']['clean']; print('bath clean', c)
    if c < 50: errs.append(f'bath did not clean ({c})')
    pg.close()
    # 3 丟球：狗去撿
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m'}})")
    setup(sw, 'golden', "s.placed=[{item:'ball',x:.3,id:5}];"); pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(2000)
    bx = 1100 * 0.3; pg.mouse.move(bx, 488); pg.mouse.down(); pg.mouse.move(bx + 80, 470, steps=3); pg.mouse.move(bx + 400, 460, steps=3); pg.mouse.up()
    xs = []
    for k in range(40): pg.wait_for_timeout(150); m, a, x, y = pos(pg); xs.append((a, round(x)))
    ran = any(a in ('run', 'walk') for a, _ in xs); print('fetch', 'OK' if ran else 'X', xs[::8])
    if not ran: errs.append('dog did not chase the thrown ball')
    print(errs)
