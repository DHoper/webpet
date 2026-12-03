"""魚缸：同種兩條以上、有餵、乾淨 → 開小視窗時生魚苗；色變、取名、加大、截圖。"""
import os, sys, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("""(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.coins=3000;s.inv.tank=1;s.inv.ingot=3;s.inv.gem_quartz=2;s.market={rep:100};
      const n=Date.now();s.fish.tank=[{id:1,sp:'fi02',cm:30,at:n,inTank:n-3*864e5},{id:2,sp:'fi02',cm:42,at:n,inTank:n-3*864e5},{id:3,sp:'fi02',cm:35,at:n,inTank:n},{id:4,sp:'fi10',cm:40,at:n,inTank:n,hue:200,nick:'小紅'},{id:5,sp:'fi01',cm:8,at:n,inTank:n,fry:true}];
      s.fish.dex={fi02:{n:3,best:42},fi10:{n:1,best:40},fi01:{n:1,best:8}};s.fish.fedAt=n-3600e3;s.fish.dirt=0;s.fish.breedDay='x';s._w='t';
      Math.random=()=>0.01;return chrome.storage.local.set({webpet_state:s})})()""")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.add_init_script("Math.random = () => 0.02;")   # 一定會生、一定色變
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    t = pg.evaluate("st.fish.tank.map(f=>[f.sp,f.cm,!!f.fry,f.hue??null,f.nick||''])"); print('tank', t)
    pg.evaluate("goTab('tank')"); pg.wait_for_timeout(600)
    pg.screenshot(path='out/tank_panel.png', full_page=True)
    pg.click('#tank-up'); pg.wait_for_timeout(200); print('max', pg.evaluate("ST.tankMax(st)"), pg.inner_text('#tank-count'))
    pg.click('#tank-list li:nth-child(1) .acts button'); pg.wait_for_timeout(200); pg.fill('.fname input', '阿金'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
    print('nick', pg.evaluate("st.fish.tank[0].nick"))
    pg.evaluate("ST.feedTank(st); st.fish.fedAt=0; ST.feedTank(st)"); print('fry cm', pg.evaluate("st.fish.tank.filter(f=>f.fry).map(f=>f.cm)"))
    print('ERR', errs)
