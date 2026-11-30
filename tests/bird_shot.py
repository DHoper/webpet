import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs=[]
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const s=WEBPET_STATE.fresh();s.owned.cockatiel=WEBPET_STATE.newPet('cockatiel','adult');s.owned.cockatiel.words=['早安','下班了嗎'];s.active='cockatiel';s.checkin.last=WEBPET_STATE.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s,webpet_settings:{...WEBPET_DEFAULTS,size:'l'}})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/tricks.html"); pg.wait_for_timeout(2000)
    shots = {}
    for k in range(600):
        st = pg.evaluate("document.querySelector('body > div:last-child').dataset.state").split()
        m, a, xy = st; x, y = map(int, xy.split(','))
        key = 'fly' if a == 'trait1' and y < 630 else 'perch' if y < 650 and a != 'trait1' else None
        if key and key not in shots:
            pg.screenshot(path=f'out/bird_{key}.png', clip={'x': max(0, x - 200), 'y': max(0, y - 160), 'width': 400, 'height': 200}); shots[key] = 1
        if len(shots) == 2: break
        pg.wait_for_timeout(120)
    print('shots', shots, errs)
    pop = ctx.new_page(); pop.goto(f"chrome-extension://{eid}/popup.html"); pop.wait_for_timeout(1200)
    pop.screenshot(path='out/bird_popup.png', clip={'x': 0, 'y': 90, 'width': 404, 'height': 560})
