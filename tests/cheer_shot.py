"""鼓勵台詞：上班族的柴犬、學生的倉鼠、其他的乳牛，各講幾句截圖。"""
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension")
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 900, "height": 400})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    shots = []
    for pid, who in [('shiba', 'work'), ('hamster', 'student'), ('cow', 'other')]:
        sw.evaluate(f"(()=>{{const s=WEBPET_STATE.fresh();s.owned['{pid}']=WEBPET_STATE.newPet('{pid}','adult');s.active='{pid}';s.checkin.last=WEBPET_STATE.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({{webpet_state:s,webpet_settings:{{...WEBPET_DEFAULTS,who:'{who}'}}}})}})()")
        pg = ctx.new_page(); pg.goto("http://127.0.0.1:8794/page.html"); pg.wait_for_timeout(2500)
        for k in range(3):
            sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.filter(t=>(t.url||'').includes('8794')).map(t=>chrome.tabs.sendMessage(t.id,{type:'cheer'}).catch(()=>0))))")
            pg.wait_for_timeout(500)
            m, a, xy = pg.evaluate("document.querySelector('body > div:last-child').dataset.state").split(); x, y = map(int, xy.split(','))
            pg.screenshot(path=f'out/cheer_{pid}_{k}.png', clip={'x': max(0, x - 130), 'y': 400 - 170, 'width': 260, 'height': 170})
            pg.wait_for_timeout(2800)
        pg.close()
