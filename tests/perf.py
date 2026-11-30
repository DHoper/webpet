"""網頁上的 CPU：寵物閒著、垂釣中、魚缸開著，各量 10 秒的腳本時間。"""
import os, tempfile, sys
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension")
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s.inv.tank=1;s.fish.tank=[{id:1,sp:'fi01',cm:20,at:1,inTank:1},{id:2,sp:'fi10',cm:40,at:1,inTank:1}];s.fish.decor=[{k:'helmet',x:.5}];s.fish.decorOwned={helmet:1};s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.goto("http://127.0.0.1:8794/tricks.html"); pg.wait_for_timeout(3000)
    cdp = ctx.new_cdp_session(pg); cdp.send('Performance.enable')
    def measure(label):
        m0 = {m['name']: m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
        pg.wait_for_timeout(10000)
        m1 = {m['name']: m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
        print(f"{label}: script {1000*(m1['ScriptDuration']-m0['ScriptDuration'])/10:.1f} ms/s, layout {1000*(m1['LayoutDuration']-m0['LayoutDuration'])/10:.1f} ms/s, style {1000*(m1['RecalcStyleDuration']-m0['RecalcStyleDuration'])/10:.1f} ms/s")
    measure('寵物閒著')
    sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>{const s=r.webpet_state;s.angle={where:'pond',t0:Date.now(),last:Date.now(),got:[],lost:0,bite:null,min:false};s._w='x';return chrome.storage.local.set({webpet_state:s})})"); pg.wait_for_timeout(1500)
    measure('垂釣中')
    sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'tank'}).catch(()=>0))))"); pg.wait_for_timeout(1500)
    measure('垂釣+魚缸')
