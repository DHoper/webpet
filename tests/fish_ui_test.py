# 釣魚好操作：拉竿拖過網頁上的字、圖、連結不會反藍選到、不會點到；收線時按在網頁任何地方都算拉、不會點到網頁
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
W, H = 900, 560
GETA = "chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.angle)"
TXT = ''.join(f'<p>第 {i} 段文字，<a href="#l{i}" class="lk">連結 {i}</a>，這裡是一些可以被選起來的字。<img src="/blank.png" width="60" height="40" style="background:#ccd"></p>' for i in range(30))
HTML = f"""<!doctype html><meta charset=utf-8><body style="margin:20px;font:16px sans-serif;line-height:2">{TXT}
<script>window.clicks=0;window.drags=0;document.addEventListener('click',e=>{{if(e.target.closest('a,img,p'))window.clicks++;e.preventDefault()}});document.addEventListener('dragstart',()=>window.drags++);</script></body>"""
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": W, "height": H})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.owned.cat_grey.needs.energy=100;WEBPET_ANGLE.start(s,'pond');s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route("http://127.0.0.1:8794/fui.html", lambda r: r.fulfill(body=HTML, content_type="text/html"))
    pg.goto("http://127.0.0.1:8794/fui.html"); pg.wait_for_timeout(1500)
    P = sw.evaluate("WEBPET_WATERS.pond")
    k = min(3, (W - 24) / P['w']); w, h = P['w'] * k, P['h'] * k; x0, y0 = W - w - 16, H - h
    g0 = (x0 + w * 0.03, y0 + h * 0.72); tip = (x0 + w * 0.34, y0 - h * 0.18)
    x, y = int((g0[0] + tip[0]) / 2), int((g0[1] + tip[1]) / 2)
    # 1) 拉竿：一路拖過文字、圖片、連結，放開在連結上
    pg.mouse.move(x, y); pg.mouse.down()
    for (tx, ty) in [(x - 150, y - 80), (300, 200), (120, 90), (60, 60)]: pg.mouse.move(tx, ty, steps=10)
    pg.wait_for_timeout(100); pg.screenshot(path='out/fish_ui_drag.png'); pg.mouse.up(); pg.wait_for_timeout(300)
    sel = pg.evaluate("String(getSelection())"); clicks = pg.evaluate("window.clicks"); drags = pg.evaluate("window.drags")
    print('after rod drag: selected', repr(sel[:30]), 'clicks', clicks, 'drags', drags, 'cast', sw.evaluate(GETA).get('cast'))
    if sel.strip(): errs.append('dragging the rod selected page text')
    if clicks: errs.append('dragging the rod clicked the page')
    if drags: errs.append('dragging the rod dragged a page image')
    # 2) 收線：上鉤後按水面開始，之後按在網頁的連結上也算拉、不會點到
    sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>{const s=r.webpet_state;s.angle.cast=true;s.angle.bite={sp:'fi01',cm:20,big:false,until:Date.now()+600e3};s.angle.last=Date.now();s._w='x';return chrome.storage.local.set({webpet_state:s})})")
    pg.wait_for_timeout(1200)
    wr = P['water']; pg.mouse.move(x0 + w * (wr['x0'] + wr['x1']) / 2, y0 + h * (wr['y0'] + wr['y1']) / 2); pg.mouse.down(); pg.wait_for_timeout(200); pg.mouse.up()
    link = pg.locator('a.lk').nth(2).bounding_box()
    pg.mouse.move(link['x'] + 10, link['y'] + 8)
    for i in range(45):
        pg.mouse.down(); pg.wait_for_timeout(260); pg.mouse.up(); pg.wait_for_timeout(140)
        if sw.evaluate(GETA)['got']: break
    a = sw.evaluate(GETA); clicks = pg.evaluate("window.clicks"); sel = pg.evaluate("String(getSelection())")
    print('after fight: landed', len(a['got']), 'clicks', clicks, 'selected', repr(sel[:20]))
    if not a['got']: errs.append('pressing elsewhere on the page did not reel in')
    if clicks: errs.append('reeling clicked the page')
    if sel.strip(): errs.append('reeling selected page text')
    # 3) 釣完：網頁恢復正常可以點
    pg.wait_for_timeout(1500); pg.mouse.click(link['x'] + 10, link['y'] + 8); pg.wait_for_timeout(200)
    if pg.evaluate("window.clicks") != 1: errs.append('page not clickable after the fight')
    print(errs)
