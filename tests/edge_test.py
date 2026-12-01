# 底部有「只畫了中間一塊」的輸入框（外層透明、滿版）：框上站得住，走到框外要掉回視窗底
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
HTML = """<!doctype html><meta charset=utf-8><body style="margin:0;height:2000px">
<div style="position:fixed;left:0;right:0;bottom:0;height:130px;padding:20px 0 30px;box-sizing:border-box">
 <div style="margin-left:420px;margin-right:20px;height:80px;background:#fff;border:1px solid #ccc;border-radius:16px"></div></div></body>"""
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 500})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.hen=S.newPet('hen','adult');s.owned.hen.chicks=2;s.active='hen';s.checkin.last=S.today();s.owned.hen.needs.energy=100;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route("http://127.0.0.1:8794/edge.html", lambda r: r.fulfill(body=HTML, content_type="text/html"))
    pg.goto("http://127.0.0.1:8794/edge.html"); pg.wait_for_timeout(1500)
    seen = set(); cnt = {}
    for i in range(40):
        st = pg.evaluate(ST); x, y = map(float, st.split()[-1].split(',')); seen.add((x > 430, round(y))); k = (x > 430, round(y)); cnt[k] = cnt.get(k, 0) + 1
        pg.wait_for_timeout(250)
    print('x>box_left, foot:', sorted(seen)[:12])
    bad = [y for (inbox, y), n in cnt.items() if not inbox and y < 495 and n >= 3]   # 掉落途中的一兩格不算
    if bad: errs.append(f'floating outside box: {bad[:5]}')
    st = pg.evaluate(ST); x, y = map(float, st.split()[-1].split(','))
    pg.mouse.move(x, y - 15); pg.mouse.down(); pg.mouse.move(300, 250, steps=8); pg.mouse.move(200, 250, steps=8); pg.mouse.up(); pg.wait_for_timeout(2500)
    st = pg.evaluate(ST); print('dropped left of box', st)
    if float(st.split()[-1].split(',')[1]) < 495: errs.append('landed on air: ' + st)
    pg.wait_for_timeout(1500)
    pg.screenshot(path='out/edge.png')
    print(errs)
