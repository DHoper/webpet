"""各動物的新招式：觸發後連拍幾張，確認看起來對。"""
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension")
import sys
CASES = [('cat_grey', 'knock'), ('cat_grey', 'teaser'), ('hen', 'peck'), ('hamster', 'stash'), ('horse', 'hurdles'), ('redpanda', 'measureUp'),
         ('shiba', 'type'), ('sheep', 'sheep'), ('alpaca', 'spit'), ('tapir', 'scroll'), ('capy', 'nap'), ('rabbit', 'links'), ('penguin', 'slide'), ('cow', 'graze'), ('golden', 'paper')]
if len(sys.argv) > 1: CASES = [c for c in CASES if c[1] in sys.argv[1].split(',')]
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    for pid, trick in CASES:
        sw.evaluate(f"(()=>{{const s=WEBPET_STATE.fresh();s.owned['{pid}']=WEBPET_STATE.newPet('{pid}','adult');s.active='{pid}';s.checkin.last=WEBPET_STATE.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto("http://127.0.0.1:8794/tricks.html"); pg.wait_for_timeout(2500)
        send = lambda name: sw.evaluate(f"chrome.tabs.query({{}}).then(ts=>Promise.all(ts.filter(t=>(t.url||'').includes('tricks')).map(t=>chrome.tabs.sendMessage(t.id,{{type:'trick',name:'{name}'}}).catch(()=>0))))")
        st = lambda: pg.evaluate("document.querySelector('body > div:last-child').dataset.state").split()
        if trick == 'teaser':
            m, a, xy = st(); x, y = map(int, xy.split(','))
            pg.mouse.move(x + 200, y - 30)
            for k in range(8): pg.mouse.move(x + 160 + (40 if k % 2 else -40), y - 30, steps=3); pg.wait_for_timeout(60)
        elif trick == 'type':
            pg.click('#t')
            pg.keyboard.type('todo: buy milk and eggs today', delay=40)
        elif trick == 'scroll':
            for k in range(12): pg.mouse.wheel(0, 120); pg.wait_for_timeout(80)
        else: send(trick)
        for k, t in enumerate([1200, 2200, 2600, 3000]):
            pg.wait_for_timeout(t); pg.screenshot(path=f'out/trick_{pid}_{trick}_{k}.png', clip={'x': 0, 'y': 0 if trick in ('measureUp', 'type', 'spit') else 380, 'width': 1100, 'height': 700 if trick in ('measureUp', 'type', 'spit') else 320})
        print(pid, trick, st(), errs)
        pg.close()
