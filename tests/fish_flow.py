# 垂釣：拉住竿子往後甩、浮標落水；上鉤後竿子往上拉收魚；收上來之後要再甩；線沒甩出去不會有魚咬
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
GETA = "chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.angle)"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 900, "height": 560})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    r = sw.evaluate("""(()=>{const S=WEBPET_STATE,A=WEBPET_ANGLE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';
      A.start(s,'pond');s.angle.last=s.angle.t0=Date.now()-60*60e3;A.tick(s,Date.now());const notCast={bite:!!s.angle.bite,lost:s.angle.lost};
      A.cast(s,.5);s.angle.last=s.angle.castAt=Date.now()-120*60e3;A.tick(s,Date.now());return {notCast,got:s.angle.got.length,lost:s.angle.lost}})()""")
    print('core', r)
    b = sw.evaluate("""(()=>{const S=WEBPET_STATE,A=WEBPET_ANGLE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.inv.worm=2;s.bait='worm';
      A.start(s,'pond');A.cast(s,.5);s.angle.last=s.angle.castAt=Date.now()-150*60e3;A.tick(s,Date.now());return {worm:s.inv.worm||0,bite:!!s.angle.bite}})()""")
    w = sw.evaluate("""(()=>{const S=WEBPET_STATE,A=WEBPET_ANGLE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';let n=0;for(let k=0;k<40;k++){A.start(s,'pond');A.cast(s,.5);s.angle.last=s.angle.castAt=Date.now()-89*60e3;A.tick(s,Date.now());if(s.angle.bite)n++;}return n})()""")
    print('bites within 89 min', w)
    if w: errs.append('fish bit before the 90-minute wait')
    # 最晚 3 小時一定有魚咬（就算沒餌沒浮標）
    m = sw.evaluate("""(()=>{const S=WEBPET_STATE,A=WEBPET_ANGLE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';let n=0;for(let k=0;k<40;k++){A.start(s,'pond');A.cast(s,.5);s.angle.last=s.angle.castAt=Date.now()-181*60e3;A.tick(s,Date.now());if(s.angle.bite||s.angle.lost)n++;}return n})()""")
    print('bit by 3 hours', m, '/ 40')
    if m != 40: errs.append('no bite after 3 hours')
    # 跑掉的魚：要重新等 40 分鐘，不會馬上又有魚咬（工作時不會一直被叫）
    esc = sw.evaluate("""(()=>{const S=WEBPET_STATE,A=WEBPET_ANGLE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';let again=0,lost=0;
      for(let k=0;k<40;k++){A.start(s,'pond');A.cast(s,.5);const t=Date.now();s.angle.last=s.angle.castAt=t-100*60e3;s.angle.bite={sp:'fi01',cm:10,big:false,until:t-30*60e3};
        A.tick(s,t);lost+=s.angle.lost;if(s.angle.bite)again++;}return {again,lost}})()""")
    print('after escape', esc)
    if esc['lost'] != 40: errs.append('hooked fish did not get away after its time ran out')
    if esc['again']: errs.append('new bite came before the wait restarted after an escape')
    print('bait', b)
    if b['bite'] and b['worm'] != 1: errs.append('bait not eaten on bite')
    if r['notCast']['bite'] or r['notCast']['lost']: errs.append('bites without a cast line')
    if r['got']: errs.append('fish landed by itself')
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.owned.cat_grey.needs.energy=100;s.inv.worm=3;s.bait='worm';WEBPET_ANGLE.start(s,'pond');s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/page.html"); pg.wait_for_timeout(1500)
    pg.screenshot(path='out/fish_0_ready.png')
    # 竿子的位置：照 angle.js 的 rect() 算（池塘靠右下，竿子從左邊岸上斜向水面）
    P = sw.evaluate("WEBPET_WATERS.pond"); W, H = 900, 560
    k = min(3, (W - 24) / P['w']); w, h = P['w'] * k, P['h'] * k; x0, y0 = W - w - 16, H - h
    g0 = (x0 + w * 0.03, y0 + h * 0.72); tip = (x0 + w * 0.34, y0 - h * 0.18)
    found = (int((g0[0] + tip[0]) / 2), int((g0[1] + tip[1]) / 2))
    print('rod at', found)
    if not found: errs.append('no grabbable rod')
    else:
        x, y = found
        pg.mouse.move(x, y); pg.mouse.down(); pg.mouse.move(x - 120, y - 60, steps=8); pg.wait_for_timeout(150)
        pg.screenshot(path='out/fish_1_pull.png'); pg.mouse.up(); pg.wait_for_timeout(120)
        pg.screenshot(path='out/fish_2a_cast.png'); pg.wait_for_timeout(200)
        pg.screenshot(path='out/fish_2_cast.png'); pg.wait_for_timeout(900)
        a = sw.evaluate(GETA); print('cast', a.get('cast'), round(a.get('u', 0), 2), 'bait', a.get('bait'))
        if a.get('bait') != 'worm': errs.append('cast without the chosen bait')
        if not a.get('cast'): errs.append('drag did not cast')
        sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>{const s=r.webpet_state;s.angle.bite={sp:'fi01',cm:20,big:false,until:Date.now()+600e3};s.angle.last=Date.now();s._w='x';return chrome.storage.local.set({webpet_state:s})})")
        pg.wait_for_timeout(1200); pg.screenshot(path='out/fish_3_bite.png')
        # 按住收線（按在水面上，竿子抬高了位置會變）：按一下放一下，別讓拉力爆掉
        wr = P['water']; pg.mouse.move(x0 + w * (wr['x0'] + wr['x1']) / 2 + 20, y0 + h * (wr['y0'] + wr['y1']) / 2)
        for i in range(40):
            pg.mouse.down(); pg.wait_for_timeout(260); pg.mouse.up(); pg.wait_for_timeout(140)
            if i == 4: pg.screenshot(path='out/fish_3b_fight.png')
            if sw.evaluate(GETA)['got']: break
        pg.wait_for_timeout(300)
        pg.wait_for_timeout(900); pg.screenshot(path='out/fish_4_reel.png'); pg.wait_for_timeout(1200)
        a = sw.evaluate(GETA); print('after reel', len(a['got']), bool(a['bite']), a.get('cast'))
        if not a['got']: errs.append('pulling the rod up did not land the fish')
        if not a.get('cast'): errs.append('line not recast after reeling in (收完要自動再甩一竿)')
    print(errs)
