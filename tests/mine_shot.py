# 深礦坑：各地層的樣子、電梯、收藏
import os, tempfile, json
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    for fl in [1, 14, 24, 34, 44, 55]:
        sw.evaluate(f"""(()=>{{const S=WEBPET_STATE,EX=WEBPET_EXPLORE,s=S.fresh();s.owned.dachshund=S.newPet('dachshund','adult');s.active='dachshund';WEBPET_WORLD.ensure(s);s.checkin.last=S.today();
          s.gear={{drill4:true,lamp2:true}};s.inv.bomb2=2;s.stats.deepest={fl};const e=EX.ensure(s);e.energy=20;EX.newMine(s,1);e.floor={fl};e.grid=[];EX.ensure(s);
          const g=e.grid;for(let i=0;i<7;i++){{EX.dig(s,i);EX.dig(s,i);EX.dig(s,i)}}for(let i=7;i<14;i+=2){{for(let k=0;k<6;k++)EX.dig(s,i)}}
          e.energy=12;for(const k of ['cr_amethyst','re_coin','vo_obsidian','fo_ptero','abyssgem'])e.found[k]=1;
          return chrome.storage.local.set({{webpet_state:s}})}})()""")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(700)
        pg.evaluate("document.querySelectorAll('.sheet').forEach(x=>x.remove())")
        pg.evaluate("goTab('dig')"); pg.wait_for_timeout(700)
        pg.screenshot(path=f'out/mine_{fl}.png', clip={'x': 0, 'y': 90, 'width': 404, 'height': 470})
        if fl == 55:
            pg.evaluate("newMineSheet()"); pg.wait_for_timeout(400); pg.screenshot(path='out/mine_elev.png')
            pg.evaluate("document.querySelectorAll('.sheet').forEach(x=>x.remove());goTab('book')"); pg.wait_for_timeout(500)
            pg.evaluate("document.querySelector('#ex-book h3:nth-of-type(3)')?.scrollIntoView()"); pg.wait_for_timeout(200); pg.screenshot(path='out/mine_book.png')
        pg.close()
    print(errs)
