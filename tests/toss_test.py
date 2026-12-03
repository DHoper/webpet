# 放手的三種：停住放下（直直掉）、中等速度丟出去（飛一段弧線）、甩很快（翻滾）；小尺寸也丟得出去
import os, sys, tempfile, json
from playwright.sync_api import sync_playwright
ext = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1200, "height": 650})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'s',stay:true}})")
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';s.checkin.last=S.today();const n=s.owned.shiba.needs;n.energy=100;n.hunger=100;s.poopDue=Date.now()+9e6;s.stats.pets=9;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(2500)
    pos = lambda: (lambda v: (v[1], *map(float, v[-1].split(','))))(pg.evaluate(ST).split())
    def fling(step_px, steps, label):
        a, x, y = pos()
        sx, sy = 300, 300
        pg.mouse.move(x, y - 8); pg.mouse.down(); pg.mouse.move(x, y - 60, steps=4); pg.mouse.move(sx, sy, steps=8); pg.wait_for_timeout(200)
        for k in range(1, steps + 1): pg.mouse.move(sx + step_px * k, sy - step_px * 0.4 * k, steps=1); pg.wait_for_timeout(16)
        pg.mouse.up()
        end = sx + step_px * steps; xs = []
        for k in range(60):
            pg.wait_for_timeout(25); a, x, y = pos(); xs.append(x)
            if a not in ('held', 'tumble', 'jumpdown', 'idle') and k > 4: pass
        fly = max(xs) - end
        print(label, 'release at', end, 'flew', round(fly)); pg.wait_for_timeout(800)
        return fly
    drop = fling(0, 1, 'drop')
    mid = fling(18, 5, 'medium toss')
    print(json.dumps({'drop': round(drop), 'medium': round(mid)}))
    if mid < 120: errs.append(f'medium toss only flew {round(mid)}px')
    if drop > 40: errs.append(f'a still release drifted {round(drop)}px')
    print(errs)
