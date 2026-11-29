import os
import tempfile, time
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs=[]
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("""(()=>{const s=WEBPET_STATE.fresh();s.owned.cat_grey=WEBPET_STATE.newPet('cat_grey','adult');s.active='cat_grey';s.owned.cat_grey.needs.hunger=30;s.checkin.last=WEBPET_STATE.today();s._w='t';return chrome.storage.local.set({webpet_state:s})})()""")
    host = "document.querySelector('div[data-webpet]')"
    a = ctx.new_page(); a.on('pageerror', lambda e: errs.append(str(e))); a.goto("http://127.0.0.1:8794/page.html"); a.wait_for_timeout(2500)
    r = a.evaluate("(()=>{const b=[...document.querySelectorAll('img,div,canvas,figure')].map(e=>e.getBoundingClientRect()).filter(r=>r.width>300&&r.width<500&&r.top>200&&r.top<300)[0];return [b.left,b.top,b.width]})()")
    print('target', r)
    sw.evaluate("chrome.tabs.query({}).then(ts=>{const t=ts.filter(t=>!t.url||t.url.includes('879')).pop();return chrome.tabs.sendMessage(t.id,{type:'care',action:'feed',food:'kibble'})})")
    a.wait_for_timeout(400)
    x, y = r[0] + r[2] * 0.5, r[1] + 5
    a.mouse.move(x, y); a.mouse.click(x, y)
    t0 = time.time(); seen = set()
    while time.time() - t0 < 25:
        s = a.evaluate(f"{host}.dataset.state"); seen.add(s.split()[1])
        if 'eat' in s and int(s.split()[2].split(',')[1]) < 400: print('eating on top', s); a.screenshot(path='out/feedtop.png'); break
        a.wait_for_timeout(200)
    print('anims', seen, 'ERR', errs)
