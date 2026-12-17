"""睡著就不會自己跑：(1) 睡著時在釣魚，載入網頁後要原地接著睡，不能走去池塘；(2) 別的分頁讓牠睡了，這個分頁的牠也要睡下"""
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []; problems = []
STATE = "document.querySelector('body > div:last-child').dataset.state"
def state(pg): m, a, xy = pg.evaluate(STATE).split(); return m, a, int(xy.split(',')[0])
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1200, "height": 800})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    def setup(js):
        sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';" + js + "for(const a of WEBPET_ACHIEVEMENTS)s.ach[a.id]=1;s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    # (1) 睡著＋釣魚中
    setup("s.owned.shiba.sleeping=true;s.owned.shiba.needs.energy=40;s.angle={where:'pond',t0:Date.now(),last:Date.now(),got:[],lost:0,bite:null,lucky:false,min:false};")
    pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(2500)
    seen = set(); xs = []
    for _ in range(25):
        m, a, x = state(pg); seen.add(a); xs.append(x); pg.wait_for_timeout(200)
    print('(1) anims', sorted(seen), 'x', min(xs), max(xs))
    if seen - {'sleep', 'sleeploop'}: problems.append(f'(1) 睡著卻在動：{sorted(seen)}')
    if max(xs) - min(xs) > 4: problems.append(f'(1) 睡著卻移動了 {max(xs) - min(xs)}px')
    pg.close()
    # (2) 兩個分頁：A 讓牠睡，B 也要睡
    setup("s.owned.shiba.needs.energy=90;")
    a = c.new_page(); a.on('pageerror', lambda e: errs.append(str(e))); a.goto("http://127.0.0.1:8794/blank.html?a")
    b = c.new_page(); b.on('pageerror', lambda e: errs.append(str(e))); b.goto("http://127.0.0.1:8794/blank.html?b"); b.bring_to_front(); b.wait_for_timeout(2500)
    sw.evaluate("chrome.tabs.query({url:'http://127.0.0.1:8794/blank.html?a'}).then(ts=>chrome.tabs.sendMessage(ts[0].id,{type:'trick',name:'nap'}))"); b.wait_for_timeout(3000)
    # 只有在前面的分頁會動（背景分頁不畫），所以看前面那個 B；A 看存檔
    sb = state(b)[1]; slept = sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.owned.shiba.sleeping)")
    print('(2) 存檔 sleeping', slept, '前面分頁 B', sb)
    if not slept: problems.append('(2) 分頁 A 沒讓牠睡')
    if sb not in ('sleep', 'sleeploop'): problems.append(f'(2) 別的分頁讓牠睡了，前面這個分頁的牠還在 {sb}')
    # 再從 A 叫醒（右鍵選單「叫醒」＝care sleep），B 也要醒
    sw.evaluate("chrome.tabs.query({url:'http://127.0.0.1:8794/blank.html?a'}).then(ts=>chrome.tabs.sendMessage(ts[0].id,{type:'care',action:'sleep'}))")
    for _ in range(30):   # 背景分頁的計時器會被放慢，存檔可能晚一秒才寫出去
        b.wait_for_timeout(200); sb = state(b)[1]
        if sb not in ('sleep', 'sleeploop'): break
    print('(3) 叫醒後 B', sb, '存檔 sleeping', sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.owned.shiba.sleeping)"))
    if sb in ('sleep', 'sleeploop'): problems.append('(3) 別的分頁叫醒了，前面這個分頁的牠還在睡')
    print('ERR', errs); print('PROBLEMS', len(problems), problems)
