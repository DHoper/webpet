import os
import tempfile, time
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension")
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    sw.evaluate("""(()=>{const S=WEBPET_STATE;const s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.owned.cat_grey.needs.energy=100;s.checkin.last=S.today();s.inv.cushion=1;S.place(s,'cushion',0.5);s._w='t';return chrome.storage.local.set({webpet_state:s})})()""")
    pg = c.new_page(); pg.goto("http://127.0.0.1:8794/page.html"); pg.wait_for_timeout(2000)
    seen = []
    t0 = time.time()
    while time.time() - t0 < 100:
        s = pg.evaluate("document.querySelector('div[data-webpet]').dataset.state")
        if not seen or seen[-1] != s.split()[1]: seen.append(s.split()[1]); print(round(time.time()-t0), s)
        m,a,xy = s.split(); x = int(xy.split(',')[0])
        if abs(x-550) < 30 and a in ('sit','sitidle'): print('SAT'); break
        pg.wait_for_timeout(500)
