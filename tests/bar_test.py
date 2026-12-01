# 底部浮著的框（像聊天輸入框）：沒空間鑽過去時，上框一定要用跳的，不能直接「升」上去；有空間時可以從底下走過去
import os, sys, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
def page(gap): return f"""<!doctype html><meta charset=utf-8><body style="margin:0;background:#fff;height:100vh">
<div style="position:fixed;left:0;right:0;bottom:0;height:110px"><div style="position:absolute;left:250px;right:250px;bottom:{gap}px;height:56px;background:#eee;border:2px solid #888;border-radius:12px"></div></div></body>"""
GAPS = [int(g) for g in sys.argv[1:]] or [20, 90]
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 900, "height": 500})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m'}})")
    for gap in GAPS:
        sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';s.checkin.last=S.today();s.owned.shiba.needs.energy=100;s.owned.shiba.needs.hunger=100;s.poopDue=Date.now()+9e6;s._w='t'+Math.random();return chrome.storage.local.set({webpet_state:s})})()")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: print(m.text) if 'BARDBG' in m.text else None)
        pg.route("http://127.0.0.1:8794/b.html", lambda r, g=gap: r.fulfill(body=page(g), content_type="text/html"))
        pg.goto("http://127.0.0.1:8794/b.html"); pg.wait_for_timeout(1500)
        prev = None; pops = 0; under = 0; ontop = 0; jumps = 0; xs_min = 9999; xs_max = -1; anims = set()
        for i in range(400):
            v = pg.evaluate(ST).split(); a = v[1]; x, y = map(float, v[-1].split(','))
            if prev and prev[1] - y > 8 and a not in ('jumpup', 'held', 'tumble', 'jumpdown', 'pounce', 'happy') and prev[0] not in ('jumpup',): pops += 1; print('pop', prev, (a, y, x))
            if 260 < x < 640: 
                if y > 480: under += 1
                elif y < 440:
                    ontop += 1
                    if ontop < 6: print('top', a, x, y)
            if a == 'jumpup': jumps += 1
            xs_min = min(xs_min, x); xs_max = max(xs_max, x); anims.add(a + ':' + str(int(y)))
            prev = (a, y, x); pg.wait_for_timeout(100)
        print('xs', xs_min, xs_max, sorted(anims))
        print('gap', gap, 'pops', pops, 'under', under, 'ontop', ontop, 'jump frames', jumps)
        if pops: errs.append(f'gap {gap}: rose without jumping')
        if gap == 20 and under > 20: errs.append('walked inside a bar with no room under it')
        pg.close()
    print(errs)
