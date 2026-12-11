# 挖掘：梯子往下一層、硬石、泉水、化石、炸藥、礦燈、體力慢慢回
import os, tempfile, json
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    core = sw.evaluate("""(()=>{const S=WEBPET_STATE,EX=WEBPET_EXPLORE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';WEBPET_WORLD.ensure(s);
      const e=EX.ensure(s);e.energy=999;const out={floors:[]};
      for(let f=0;f<6;f++){const g=EX.ensure(s).grid;out.floors.push({floor:e.floor,rocks:g.filter(c=>c.t==='rock').length,spring:g.filter(c=>c.t==='spring').length,fossils:g.filter(c=>c.item&&c.item.startsWith('fo_')).length});
        for(let n=0;n<400&&!EX.ladderOpen(s);n++){for(let i=0;i<35;i++){if(EX.diggable(s,i)&&!EX.tooHard(s,EX.ensure(s).grid[i])){EX.dig(s,i);break;}}}
        if(!EX.descend(s)){out.stuck=f;break;}}
      out.deepest=s.stats.deepest;out.fossilsGot=s.stats.fossils||0;
      // 炸藥
      s.inv.bomb=1;const b=EX.blast(s,3);out.blast=b.ok?b.got.length:b.why;
      // 體力回復
      e.energy=0;e.regen=Date.now()-EX.REGEN*2-1000;EX.ensure(s);out.regen=e.energy;
      return out})()""")
    print(json.dumps(core))
    if core.get('stuck') is not None: errs.append('could not reach the ladder')
    if core['regen'] != 2: errs.append('regen wrong')
    sw.evaluate("(()=>{const S=WEBPET_STATE,EX=WEBPET_EXPLORE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';WEBPET_WORLD.ensure(s);s.checkin.last=S.today();s.gear={scraper:true,lamp:true};s.inv.bomb=2;const e=EX.ensure(s);e.energy=999;for(let k=0;k<3;k++){for(let n=0;n<400&&!EX.ladderOpen(s);n++){for(let i=0;i<35;i++){if(EX.diggable(s,i)&&!EX.tooHard(s,EX.ensure(s).grid[i])){EX.dig(s,i);break;}}}if(k<1)EX.descend(s)}e.energy=6;return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    while pg.locator('.sheet button:has-text("好")').count(): pg.locator('.sheet button:has-text("好")').first.click(); pg.wait_for_timeout(200)   # 打開時補解鎖的成就卡
    pg.evaluate("goTab('dig')"); pg.wait_for_timeout(600)
    pg.screenshot(path='out/dig_floor2.png', clip={'x': 0, 'y': 90, 'width': 404, 'height': 470})
    print('ladder open', pg.evaluate('EX.ladderOpen(st)'))
    f0 = pg.evaluate("EX.ensure(st).floor")
    # 點挖開的梯子往下一層
    lx, ly = pg.evaluate("""(()=>{const i=EX.ensure(st).grid.findIndex(c=>c.t==='ladder'&&c.open),q=digRect(i),cv=document.getElementById('dig-cv'),b=cv.getBoundingClientRect();
      return [b.left+(q.x+q.w/2)*b.width/DG.L, b.top+(q.y+q.h/2)*b.height/DG.H]})()""")
    pg.mouse.click(lx, ly); pg.wait_for_timeout(600)
    if pg.evaluate("EX.ensure(st).floor") != f0 + 1: errs.append('clicking the ladder did not go down')
    pg.screenshot(path='out/dig_floor3.png', clip={'x': 0, 'y': 90, 'width': 404, 'height': 470})
    print('floor now', pg.evaluate("EX.ensure(st).floor"))
    print(errs)
