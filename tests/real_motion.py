# 真實網站的動態情況：內層捲動時站在卡片上的寵物要跟著動；聊天輸入框（sticky 在底部）放上去要站得住
import os, tempfile
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); ext = os.path.join(here, "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
def pos(pg): x, y = pg.evaluate(ST).split()[-1].split(','); return float(x), float(y)
def drop(pg, x, y):
    px, py = pos(pg); pg.mouse.move(px, py - 15); pg.mouse.down(); pg.mouse.move(x, y, steps=25); pg.wait_for_timeout(250); pg.mouse.up(); pg.wait_for_timeout(1300); return pos(pg)
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1280, "height": 800})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m',stay:true}})")
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/real/fluent.html"); pg.wait_for_timeout(1800)
    card = pg.evaluate("(()=>{const r=document.querySelectorAll('.card')[0].getBoundingClientRect();return [r.left+r.width/2,r.top]})()")
    x, y = drop(pg, card[0], card[1] - 60); print('on card', y, 'card top', card[1])
    if abs(y - card[1]) > 4: errs.append('did not land on shadow card')
    pg.evaluate("document.getElementById('canvas').scrollTop = 30"); pg.wait_for_timeout(500)
    top2 = pg.evaluate("document.querySelectorAll('.card')[0].getBoundingClientRect().top"); x, y = pos(pg); print('after inner scroll', y, 'card top', top2)
    if abs(y - top2) > 4: errs.append('did not follow the card when the inner container scrolled')
    # 再捲到快到畫面最上面：不要被帶上去，跳下來
    pg.evaluate("document.getElementById('canvas').scrollTop = 90"); pg.wait_for_timeout(1500)
    top3 = pg.evaluate("document.querySelectorAll('.card')[0].getBoundingClientRect().top"); x, y = pos(pg); print('scrolled near the top', y, 'card top', top3)
    if y < 80: errs.append(f'rode the card up to the top of the screen ({y})')
    pg.goto("http://127.0.0.1:8794/real/chat.html"); pg.wait_for_timeout(1800)
    b = pg.evaluate("(()=>{const r=document.getElementById('box').getBoundingClientRect();return [r.left+r.width/2,r.top]})()")
    x, y = drop(pg, b[0], b[1] - 70); print('on composer', y, 'box top', b[1])
    if abs(y - b[1]) > 4: errs.append('did not stand on the chat box')
    # 新寫法的輸入框（oklch 顏色、0.5px 框線、底下還有一行小字，框下面有空間）：放上去要站得住，放低一點也算
    pg.goto("http://127.0.0.1:8794/real/chat3.html"); pg.wait_for_timeout(1800)
    b = pg.evaluate("(()=>{const r=document.getElementById('box').getBoundingClientRect();return [r.left+r.width/2,r.top]})()")
    for dy in (-70, 0):
        x, y = drop(pg, b[0], b[1] + dy); print('on modern composer', dy, y, 'box top', b[1])
        if abs(y - b[1]) > 4: errs.append(f'did not stand on the modern chat box (dropped at {dy})')
    # Mantis 的表單（表格裡的輸入框）：游標指著框的上緣放手，要放在這一列（框或它那格的上緣），不要掉到下一列
    pg.goto("http://127.0.0.1:8794/real/mantisform.html"); pg.wait_for_timeout(1800)
    for fid in ('sum', 'desc'):
        b = pg.evaluate(f"(()=>{{const r=document.getElementById('{fid}').getBoundingClientRect();return [r.left+r.width/2,r.top]}})()")
        x, y = drop(pg, b[0], b[1]); print('on form field', fid, y, 'field top', b[1])
        if not (b[1] - 10 <= y <= b[1] + 1): errs.append(f'form field {fid}: landed at {y}, field top {b[1]}')
    print(errs)
