import os
import tempfile, time
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension")
with sync_playwright() as p:
    def ctxn(w, h):
        c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
            args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": w, "height": h})
        sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
        sw.evaluate("""(()=>{const S=WEBPET_STATE;const s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.owned.cat_grey.needs.energy=100;s.checkin.last=S.today();s.inv.tank=1;
          for(const sp of ['fi10','fi02','fi23'])S.catchFish(s,sp,20);s.fish.tank=s.fish.bucket.splice(0,3);s._w='t';return chrome.storage.local.set({webpet_state:s})})()""")
        return c, sw
    host = "document.querySelector('div[data-webpet]')"
    msg = lambda sw, m: sw.evaluate(f"chrome.tabs.query({{}}).then(ts=>{{const t=ts.filter(t=>!t.url||t.url.includes('879')).pop();return chrome.tabs.sendMessage(t.id,{m})}})")
    # 1 CSP 頁面
    c, sw = ctxn(1280, 800); errs = []
    pg = c.new_page(); pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/csp2.html"); pg.wait_for_timeout(3000)
    vis = pg.evaluate(f"!!{host} && getComputedStyle({host}).display")
    msg(sw, "{type:'tank'}"); pg.wait_for_timeout(1500)
    pg.screenshot(path='out/csp.png')
    print('CSP host', vis, 'errors', [e[:120] for e in errs][:5])
    c.close()
    # 2 很窄的視窗
    c, sw = ctxn(420, 700); errs = []
    pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto("http://127.0.0.1:8794/demo.html"); pg.wait_for_timeout(2500)
    msg(sw, "{type:'fish',where:'sea'}"); pg.wait_for_timeout(1500); pg.screenshot(path='out/narrow_fish.png')
    msg(sw, "{type:'tank'}"); pg.wait_for_timeout(1500); pg.screenshot(path='out/narrow_tank.png')
    print('narrow errors', errs)
    c.close()
    # 3 很多元素的頁面：CPU
    c, sw = ctxn(1280, 800)
    pg = c.new_page(); pg.goto("http://127.0.0.1:8794/heavy.html"); pg.wait_for_timeout(3000)
    cdp = c.new_cdp_session(pg); cdp.send('Performance.enable')
    m0 = {m['name']: m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
    pg.wait_for_timeout(10000)
    m1 = {m['name']: m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
    print('heavy page', {k: round((m1[k] - m0[k]) * 1000, 1) for k in ('TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration')}, 'ms/10s')
    pg.screenshot(path='out/heavy.png')
    c.close()
