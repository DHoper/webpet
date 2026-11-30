"""垂釣：開始、自己上鉤、大魚收線、縮小、收竿；截圖右下角。"""
import os, sys, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
PET = sys.argv[1] if len(sys.argv) > 1 else 'cat_grey'
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    # 已經釣了 25 分鐘
    sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned['{PET}']=S.newPet('{PET}','adult');s.active='{PET}';s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s._w='t';"
                "s.angle={where:'pond',t0:Date.now()-25*60e3,last:Date.now()-25*60e3,got:[],lost:0,bite:null,lucky:false,min:false};return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None)
    pg.goto("http://127.0.0.1:8794/tricks.html"); pg.wait_for_timeout(6000)
    pg.screenshot(path='out/angle_page.png')
    print('got', sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.angle.got.length)"))
    # 大魚上鉤
    sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>{const s=r.webpet_state;s.angle.bite={sp:'fi10',cm:44,until:Date.now()+30e3};s._w='x';return chrome.storage.local.set({webpet_state:s})})")
    pg.wait_for_timeout(1500)
    pg.screenshot(path='out/angle_bite.png')
    # 點池塘的浮標位置（右下角池塘左邊 38%）
    R = pg.evaluate("(()=>{const w=Math.min(3,(innerWidth-24)/102)*102,h=w/102*39;return [innerWidth-w-16+w*(0.2+0.6*0.38), innerHeight-h+h*(0.47+0.43*0.5)]})()")
    pg.mouse.move(R[0], R[1]); pg.mouse.down()
    for k in range(60):
        if k % 4 == 3: pg.mouse.up(); pg.wait_for_timeout(300); pg.mouse.down()
        pg.wait_for_timeout(100)
        if k == 12: pg.screenshot(path='out/angle_reel.png')
    pg.mouse.up(); pg.wait_for_timeout(800)
    a = sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.angle)")
    print('after reel bite', a['bite'], 'got', len(a['got']), 'lost', a['lost'], 'koi caught', any(f['sp']=='fi10' for f in a['got']))
    pg.screenshot(path='out/angle_after.png')
    # 小視窗
    pp = ctx.new_page(); pp.set_viewport_size({'width': 404, 'height': 900}); pp.on('pageerror', lambda e: errs.append(str(e)))
    pp.goto(f"chrome-extension://{eid}/popup.html"); pp.wait_for_timeout(700)
    pp.evaluate("goTab('fish')"); pp.wait_for_timeout(400)
    pp.screenshot(path='out/angle_popup.png', clip={'x': 0, 'y': 0, 'width': 404, 'height': 420})
    print('ERR', errs)
    sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>{const s=r.webpet_state;s.angle.min=true;s.angle.bite={sp:'fi08',cm:20,until:Date.now()+30e3};s._w='x';return chrome.storage.local.set({webpet_state:s})})")
    pg.bring_to_front(); pg.wait_for_timeout(1500)
    pg.screenshot(path='out/angle_min.png', clip={'x': 700, 'y': 560, 'width': 400, 'height': 140})
    pg.mouse.click(1060, 670); pg.wait_for_timeout(800)
    print('min after click', sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.angle.min)"))
