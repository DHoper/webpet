# 待著：開著「待著」時，換分頁、回來、各種情況都不會自己走來走去（只能原地坐、躺、理毛）
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child')?.dataset.state || ''"
def pos(pg):
    v = pg.evaluate(ST).split()
    return (v[1], float(v[-1].split(',')[0])) if v else (None, None)
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 600})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m',stay:true}})")
    # 有點餓、快要便便、身上有技能——平常會讓牠走動的事都擺著
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';s.checkin.last=S.today();s.poopDue=Date.now()+20e3;s.placed=[{item:'bed',x:.9,id:2},{item:'ball',x:.1,id:3}];s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    a = ctx.new_page(); a.on('pageerror', lambda e: errs.append(str(e))); a.goto("http://127.0.0.1:8794/blank.html"); a.wait_for_timeout(1500)
    b = ctx.new_page(); b.on('pageerror', lambda e: errs.append(str(e))); b.goto("http://127.0.0.1:8794/store.html"); b.wait_for_timeout(1500)
    for rnd in range(3):
        for pg, name in ((a, 'A'), (b, 'B')):
            pg.bring_to_front(); pg.wait_for_timeout(300)
            xs, anims = [], set()
            for i in range(60):
                an, x = pos(pg)
                if x is not None: xs.append(x); anims.add(an)
                pg.wait_for_timeout(250)
            span = max(xs) - min(xs) if xs else 0
            print(rnd, name, 'x span', round(span), sorted(anims))
            if span > 30: errs.append(f'tab {name} round {rnd}: moved {round(span)}px while staying')
    print(errs)
