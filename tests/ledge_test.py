# 高處：有框的卡片站得住、沒框的按鈕會掉下去；在高處時食物放在地上，牠會走到邊緣下來吃；鸚鵡會講教的話
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
SAY = "document.querySelector('body > div:last-child').dataset.say||''"
HTML = """<!doctype html><meta charset=utf-8><body style="margin:0;background:#fff;font:16px sans-serif">
<button id=bare style="position:absolute;left:100px;top:180px;width:320px;height:40px;border:0;background:none">沒有框的按鈕</button>
<div id=card style="position:absolute;left:560px;top:260px;width:320px;height:120px;border:2px solid #888;border-radius:8px">有框的卡片</div></body>"""
def pos(pg): x, y = pg.evaluate(ST).split()[-1].split(','); return float(x), float(y)
def drag(pg, tx, ty):
    x, y = pos(pg); pg.mouse.move(x, y - 15); pg.mouse.down(); pg.mouse.move(tx, ty - 40, steps=10); pg.mouse.move(tx, ty, steps=6); pg.wait_for_timeout(300); pg.mouse.up()
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 600}, timezone_id="Asia/Taipei")
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';s.checkin.last=S.today();s.owned.shiba.needs.energy=100;s.owned.shiba.needs.hunger=40;s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: print(m.text) if 'PLAT' in m.text else None)
    pg.route("http://127.0.0.1:8794/ledge.html", lambda r: r.fulfill(body=HTML, content_type="text/html"))
    pg.goto("http://127.0.0.1:8794/ledge.html"); pg.wait_for_timeout(1500)
    drag(pg, 260, 150); pg.wait_for_timeout(1500)
    print('dropped over bare button', pg.evaluate(ST))
    if pos(pg)[1] < 590: errs.append('stood on a borderless button')
    drag(pg, 720, 140); pg.wait_for_timeout(1500)
    print('dropped over card', pg.evaluate(ST))
    if abs(pos(pg)[1] - 260) > 4: errs.append('did not land on the bordered card')
    pg.screenshot(path='out/ledge_on_card.png')
    sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'care',action:'feed',food:'kibble'}).catch(()=>0))))")
    pg.wait_for_timeout(400); pg.mouse.click(150, 590); pg.wait_for_timeout(300)
    ys = []
    for i in range(30): ys.append(pos(pg)); pg.wait_for_timeout(200)
    print('after food path', ys[0], ys[8], ys[-1], pg.evaluate(ST))
    if ys[-1][1] < 590: errs.append('did not come down for food')
    pg.screenshot(path='out/ledge_food.png')
    # 鸚鵡（還小、待著）講教的話
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cockatiel=S.newPet('cockatiel');s.owned.cockatiel.words=['早餐吃什麼'];s.active='cockatiel';s.checkin.last=S.today();s.owned.cockatiel.needs.energy=100;s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    sw.evaluate("chrome.storage.sync.get('webpet_settings').then(r=>chrome.storage.sync.set({webpet_settings:{...(r.webpet_settings||{}),stay:true}}))")
    pg.reload(); said = ''
    for i in range(120):
        pg.wait_for_timeout(500); t = pg.evaluate(SAY)
        if '早餐吃什麼' in t: said = t; break
    print('parrot said', repr(said))
    if not said: errs.append('parrot never said the taught words')
    print(errs)
