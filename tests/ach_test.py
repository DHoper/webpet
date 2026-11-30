import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    # 每個成就：把條件需要的統計設到剛好達標，看 checkAch 會不會給
    res = sw.evaluate("""(()=>{const S=WEBPET_STATE,out=[];for(const a of WEBPET_ACHIEVEMENTS){const s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';
      const src=String(a.test);let m=src.match(/s\\.(\\w+) >= (\\d+)/);
      if(m&&!/st\\./.test(src))s.stats[m[1]]=+m[2];
      else if(/owned/.test(src)){for(const id of Object.keys(WEBPET_CATALOG).slice(0,+src.match(/>= (\\d+)/)[1]))s.owned[id]=S.newPet(id,'adult');}
      else if(/WEBPET_FISH\\)/.test(src)){for(const k of Object.keys(WEBPET_FISH))s.fish.dex[k]={n:1,best:10,first:1};}
      else if(/dex\\?\\.(fi\\d+)/.test(src)){s.fish.dex[src.match(/dex\\?\\.(fi\\d+)/)[1]]={n:1,best:10,first:1};}
      else if(/dex/.test(src)){for(const k of Object.keys(WEBPET_FISH).slice(0,+src.match(/>= (\\d+)/)[1]))s.fish.dex[k]={n:1,best:10,first:1};}
      else if(/tankup/.test(src)){s.inv.tankup=2;}
      else if(/tank/.test(src)){for(let i=0;i<6;i++)s.fish.tank.push({sp:'fi01',cm:20});}
      S.checkAch(s);if(!s.ach[a.id])out.push(a.id);}return out})()""")
    print('unreachable by its own condition', res); errs.extend('unreachable ' + x for x in res)
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.stats.pets=37;s.stats.feeds=3;s.stats.caught=12;return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    pg.evaluate("goTab('ach')"); pg.wait_for_timeout(300)
    pg.screenshot(path='out/ach.png', clip={'x':0,'y':90,'width':404,'height':520})
    print(errs)
