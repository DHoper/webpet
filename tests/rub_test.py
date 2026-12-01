# 摸摸：按住在牠身上來回搓，每種體型（小、一般、很高、怕游標的）都要有摸摸反應
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
def pos(pg): v = pg.evaluate(ST).split(); x, y = map(float, v[-1].split(',')); return v[0], v[1], x, y
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 500})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    for size in ('s', 'l'):
        sw.evaluate(f"chrome.storage.sync.set({{webpet_settings:{{...WEBPET_DEFAULTS,size:'{size}',stay:true}}}})")
        for pet in ('hamster', 'cat_grey', 'giraffe', 'chihuahua', 'cockatiel'):
            sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned.{pet}=S.newPet('{pet}','adult');s.active='{pet}';s.checkin.last=S.today();s.owned.{pet}.needs.energy=100;s.poopDue=Date.now()+9e6;s.stats.pets=9;s._w='t'+Math.random();return chrome.storage.local.set({{webpet_state:s}})}})()")
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(1800)
            m, a, x, y = pos(pg); h = sw.evaluate(f"(()=>{{const a=null;return 0}})()")
            seen = set()
            pg.mouse.move(x, y - 12); pg.mouse.down()
            for k in range(36):
                pg.mouse.move(x + (10 if k % 2 else -10), y - 12, steps=3); pg.wait_for_timeout(40)
                seen.add(pos(pg)[1])
            pg.mouse.up(); pg.wait_for_timeout(300)
            ok = 'pet' in seen
            print(size, pet, 'OK' if ok else 'X', sorted(seen))
            if not ok: errs.append(f'{size} {pet}: rubbing did not pet')
            pg.close()
    print(errs)
