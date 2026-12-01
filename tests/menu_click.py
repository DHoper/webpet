"""右鍵選單用真的滑鼠點：餵食、待著、躲起來（立刻消失＝顯示寵物關掉）；丟鳥、丟貓。"""
import os, sys, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
PET = sys.argv[1] if len(sys.argv) > 1 else 'cockatiel'
def st(pg): m, a, xy = pg.evaluate("document.querySelector('body > div:last-child').dataset.state").split(); x, y = map(int, xy.split(',')); return m, a, x, y
def menu_buttons(pg, cdp):
    doc = cdp.send('DOM.getDocument', {'depth': -1, 'pierce': True})
    out = []
    def walk(n, inmenu=False):
        cls = dict(zip(n.get('attributes', [])[::2], n.get('attributes', [])[1::2])).get('class', '')
        inm = inmenu or (n.get('nodeName') == 'DIV' and cls.split()[:1] == ['menu'])
        if inm and n.get('nodeName') == 'BUTTON':
            txt = ''.join(c.get('nodeValue', '') for c in n.get('children', []) if c.get('nodeType') == 3)
            try:
                q = cdp.send('DOM.getBoxModel', {'nodeId': n['nodeId']})['model']['content']; out.append((txt, (q[0] + q[4]) / 2, (q[1] + q[5]) / 2))
            except Exception: pass
        for c in n.get('children', []) + n.get('shadowRoots', []): walk(c, inm)
    walk(doc['root']); return out
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate(f"(()=>{{const s=WEBPET_STATE.fresh();s.owned['{PET}']=WEBPET_STATE.newPet('{PET}','adult');s.active='{PET}';s.inv={{can:2,treat:2,seeds:3,carrot:1}};s.checkin.last=WEBPET_STATE.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/tricks.html"); pg.wait_for_timeout(2500)
    cdp = ctx.new_cdp_session(pg)
    def open_menu():
        for _ in range(40):
            m, a, x, y = st(pg)
            if m == 'free' and a in ('idle', 'sitidle', 'sit', 'walk', 'look'): break
            pg.wait_for_timeout(250)
        for dy in (14, 24, 8, 34):
            m, a, x, y = st(pg)
            pg.mouse.click(x, y - dy, button='right'); pg.wait_for_timeout(300)
            b = menu_buttons(pg, cdp)
            if b: return b
        print('no menu at', st(pg)); return []
    b = open_menu(); print('menu', [t for t, *_ in b]); pg.mouse.move(b[1][1], b[1][2]); pg.wait_for_timeout(150); m_, a_, x_, y_ = st(pg); pg.screenshot(path=f'out/menu_{PET}.png', clip={'x': max(0, x_ - 330), 'y': max(0, y_ - 200), 'width': 660, 'height': 230})
    feed = next(t for t in b if t[0] in ('餵食',) or '餵' in t[0] or t[0] in ('綜合瓜子',))
    pg.mouse.click(feed[1], feed[2]); pg.wait_for_timeout(400); sub = menu_buttons(pg, cdp); print('feed submenu', [t for t, *_ in sub])
    if len(sub) < 3 or sub[-1][0] != '返回': errs.append('feed did not open a food list')
    else: pg.mouse.click(sub[1][1], sub[1][2]); pg.wait_for_timeout(400)
    print('after feed click', st(pg)[:2], 'menu left', len(menu_buttons(pg, cdp)))
    pg.mouse.click(600, 600); pg.wait_for_timeout(300)
    b = open_menu(); s = next(t for t in b if t[0] == '待著'); pg.mouse.click(s[1], s[2]); pg.wait_for_timeout(500)
    print('stay', sw.evaluate("chrome.storage.sync.get('webpet_settings').then(r=>r.webpet_settings.stay)"))
    xs = []
    for _ in range(30): xs.append(st(pg)[2]); pg.wait_for_timeout(300)
    print('stay x range', max(xs) - min(xs))
    b = open_menu(); s = next(t for t in b if t[0] == '自由活動'); pg.mouse.click(s[1], s[2]); pg.wait_for_timeout(300)
    # 丟出去
    m, a, x, y = st(pg); pg.mouse.move(x, y - 14); pg.mouse.down(); pg.wait_for_timeout(200)
    for k in range(1, 9): pg.mouse.move(x - 6 * k, y - 14 - 45 * k, steps=1)
    pg.mouse.up()
    seq = []
    for _ in range(30): seq.append(st(pg)[:2]); pg.wait_for_timeout(60)
    print('throw', [f'{m}:{a}' for m, a in seq[::3]])
    pg.wait_for_timeout(3000)
    b = open_menu(); h = next(t for t in b if t[0] == '躲起來'); pg.mouse.click(h[1], h[2]); pg.wait_for_timeout(150)
    print('hidden display', pg.evaluate("getComputedStyle(document.querySelector('body > div:last-child')).display"), 'enabled', sw.evaluate("chrome.storage.sync.get('webpet_settings').then(r=>r.webpet_settings.enabled)"))
    sw.evaluate("chrome.storage.sync.get('webpet_settings').then(r=>chrome.storage.sync.set({webpet_settings:{...r.webpet_settings,enabled:true}}))"); pg.wait_for_timeout(1500)
    print('back', st(pg))
    print('ERR', errs)
