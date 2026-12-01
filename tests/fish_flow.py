# 垂釣流程：甩竿動畫、普通魚上鉤要自己點才收、收竿動畫、過期會跑掉
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
GETA = "chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.angle)"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 900, "height": 560})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    # 核心：普通魚上鉤不會自己進魚簍，10 分鐘沒收就跑掉
    r = sw.evaluate("""(()=>{const S=WEBPET_STATE,A=WEBPET_ANGLE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';
      A.start(s,'pond');s.angle.last=s.angle.t0=Date.now()-120*60e3;A.tick(s,Date.now());return {got:s.angle.got.length,lost:s.angle.lost,bite:!!s.angle.bite}})()""")
    print('2h offline', r)
    if r['got']: errs.append('fish landed by itself')
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.owned.cat_grey.needs.energy=100;WEBPET_ANGLE.start(s,'pond');s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/page.html"); pg.wait_for_timeout(1000)
    pg.screenshot(path='out/fish_cast.png')
    pg.wait_for_timeout(1500)
    sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>{const s=r.webpet_state;s.angle.bite={sp:'fi01',cm:20,big:false,until:Date.now()+600e3};s.angle.last=Date.now();s._w='x';return chrome.storage.local.set({webpet_state:s})})")
    pg.wait_for_timeout(1200)
    pg.screenshot(path='out/fish_bite.png')
    a = sw.evaluate(GETA); print('before click', len(a['got']), bool(a['bite']))
    # 點池塘（浮標附近）
    box = pg.evaluate("(()=>{const h=document.querySelector('body > div:last-child');return [innerWidth,innerHeight]})()")
    for x in range(box[0] - 300, box[0] - 20, 40):
        pg.mouse.click(x, box[1] - 60); pg.wait_for_timeout(150)
        a = sw.evaluate(GETA)
        if a['got']: break
    pg.wait_for_timeout(250); pg.screenshot(path='out/fish_reel.png')
    print('after click', len(a['got']), bool(a['bite']))
    if not a['got']: errs.append('click did not reel')
    pg.wait_for_timeout(2500); pg.screenshot(path='out/fish_recast.png')
    print(errs)
