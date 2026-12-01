# 便便、食物碗、池塘都拖得動；便便點一下（沒拖）會掃掉
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
GET = "chrome.storage.local.get('webpet_state').then(r=>r.webpet_state)"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 800, "height": 400})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'l',stay:true}})")
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s.poops=[{x:.5,id:3},{x:.8,id:4}];s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(1800)
    # 先把寵物拎到最左邊，免得擋住便便
    v = pg.evaluate("document.querySelector('body > div:last-child').dataset.state").split(); px, py = map(float, v[-1].split(','))
    pg.mouse.move(px, py - 20); pg.mouse.down(); pg.mouse.move(60, py - 20, steps=30); pg.wait_for_timeout(300); pg.mouse.up(); pg.wait_for_timeout(1500)
    # 便便在 x=400、底部：往左拖 200
    pg.mouse.move(400, 393); pg.mouse.down(); pg.mouse.move(300, 393, steps=5); pg.mouse.move(200, 393, steps=5); pg.mouse.up(); pg.wait_for_timeout(400)
    s = sw.evaluate(GET); xs = sorted(round(q['x'], 2) for q in s['poops']); print('poops after drag', xs)
    if not any(abs(x - 0.25) < 0.04 for x in xs): errs.append('poop did not move')
    pg.mouse.click(640, 393); pg.wait_for_timeout(2500)
    s = sw.evaluate(GET); print('poops after tap', len(s['poops']))
    if len(s['poops']) != 1: errs.append('tap did not sweep poop')
    # 池塘
    sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>{const s=r.webpet_state;s.poops=[];WEBPET_ANGLE.start(s,'pond');s._w='y';return chrome.storage.local.set({webpet_state:s})})")
    pg.wait_for_timeout(1500)
    P = sw.evaluate("WEBPET_WATERS.pond"); W, H = 800, 400
    k = min(3, (W - 24) / P['w']); w, h = P['w'] * k, P['h'] * k; x0, y0 = W - w - 16, H - h; wr = P['water']
    wx, wy = x0 + w * (wr['x0'] + wr['x1']) / 2 + 20, y0 + h * (wr['y0'] + wr['y1']) / 2   # 水面中間偏右（左邊是竿子）
    pg.mouse.move(wx, wy); pg.mouse.down(); pg.mouse.move(wx - 200, wy, steps=6); pg.mouse.move(wx - 400, wy, steps=6); pg.mouse.up(); pg.wait_for_timeout(500)
    a = sw.evaluate(GET)['angle']; print('pond px', a.get('px'))
    if not a.get('px') or a['px'] > 0.7: errs.append('pond did not move')
    pg.screenshot(path='out/drag_pond.png')
    print(errs)
