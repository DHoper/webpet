# 各種彈窗都有關閉鈕：網頁上的通知、比較久的對話框；彈出視窗的提示。按了就馬上關掉
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
SEND = "(m)=>chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,m).catch(()=>0))))"
# 寵物的 shadow root 是 closed：用畫面座標找關閉鈕（截圖確認），點下去後看 dataset / 截圖
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 900, "height": 500})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker'); eid = sw.url.split('/')[2]
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,stay:true}})")
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(1800)
    sw.evaluate(SEND, {'type': 'toast', 'html': '解鎖成就：<b>第一條魚</b>　+20 小魚乾', 'act': {'label': '分享', 'q': 'kind=pet'}})
    sw.evaluate(SEND, {'type': 'cheer'}); pg.wait_for_timeout(500)
    pg.screenshot(path='out/close_page.png')
    # 用 elementFromPoint 不行（closed shadow），改成找畫面上的位置：通知在上方置中，關閉鈕在最右邊
    import io
    from PIL import Image
    def ink_box(img, y0, y1):
        px = img.load(); xs = []; ys = []
        for y in range(y0, y1):
            for x in range(img.width):
                r, g, b = px[x, y][:3]
                if r < 70 and g < 70 and b < 110 and b > r: xs.append(x); ys.append(y)
        return (min(xs), min(ys), max(xs), max(ys)) if xs else None
    img = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
    tb = ink_box(img, 0, 80); sb = ink_box(img, 120, 480)
    print('toast box', tb, 'bubble box', sb)
    pg.mouse.click(sb[2] - 7, sb[1] + 7); pg.mouse.click(tb[2] - 18, (tb[1] + tb[3]) // 2); pg.wait_for_timeout(400)
    img = Image.open(io.BytesIO(pg.screenshot())).convert('RGB'); pg.screenshot(path='out/close_after.png')
    if ink_box(img, 0, 80): errs.append('toast still showing after close')
    if ink_box(img, 120, sb[3] - 30 if sb[3] - 30 > 130 else 140): errs.append('bubble still showing after close')
    # 彈出視窗的提示
    pp = ctx.new_page(); pp.on('pageerror', lambda e: errs.append(str(e)))
    pp.set_viewport_size({'width': 380, 'height': 600}); pp.goto(f"chrome-extension://{eid}/popup.html"); pp.wait_for_timeout(900)
    pp.evaluate("toast('已存檔')"); pp.wait_for_timeout(200); pp.screenshot(path='out/close_popup.png')
    pp.click('.toast-x'); pp.wait_for_timeout(100)
    if pp.locator('.toast').count(): errs.append('popup toast did not close')
    print(errs)
