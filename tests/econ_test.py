# 數值：領養價格曲線、成就照難度給、家裡動物越多每隻越慢、摸摸一天上限
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 500})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    r = sw.evaluate("""(()=>{const S=WEBPET_STATE,H=WEBPET_HOME,s=S.fresh();const ids=Object.keys(WEBPET_CATALOG);s.owned[ids[0]]=S.newPet(ids[0],'adult');s.active=ids[0];
      const prices=[];for(let i=1;i<6;i++){prices.push(S.adoptPrice(s));s.owned[ids[i]]=S.newPet(ids[i],'adult');}
      const s2=S.fresh();s2.owned.shiba=S.newPet('shiba','adult');s2.active='shiba';const c0=s2.coins;S.bump(s2,'pets',1);const first=s2.coins-c0;
      s2.stats.minutes=1500;const c1=s2.coins;S.bump(s2,'minutes',0);const day=s2.coins-c1;
      // 家裡：1 隻母雞 vs 9 隻會做事的動物（含母雞）
      const mk=(n)=>{const t=S.fresh();const makers=ids.filter(i=>H.makeOf(i)).slice(0,n);if(!makers.includes('hen'))makers[0]='hen';for(const i of makers){t.owned[i]=S.newPet(i,'adult');t.owned[i].home={t:Date.now(),n:0};}t.active='shiba';t.owned.shiba=t.owned.shiba||S.newPet('shiba','adult');return t;};
      const one=mk(1),nine=mk(9);const b=S.fresh();b.owned.shiba=S.newPet('shiba','baby');b.active='shiba';for(let i=0;i<40;i++)S.grow(b,10);const capped=b.owned.shiba.growth;
      const c=S.fresh();S.choose(c,WEBPET_STARTERS[0]);const sid=c.active,bottles=c.inv.growmilk,seeds=(c.inv.seed_carrot||0)+(c.inv.seed_hay||0);const t0=c.inv.treat||0;S.bump(c,'pets',1);const giftTreat=(c.inv.treat||0)-t0;const g0=c.owned[sid].growth;for(let i=0;i<30;i++)S.grow(c,10);const okB=S.boost(c,'growmilk');const g1=c.owned[sid].growth;
      c.owned[sid].stage='adult';const adultB=S.boost(c,'growmilk');
      return {seeds,giftTreat,bottles,boost:g1-g0,okB,adultB,capped,prices,first,day,hen1:H.nextIn(one,'hen')/3.6e6,hen9:H.nextIn(nine,'hen')/3.6e6,grow:WEBPET_CATALOG.shiba.grow}})()""")
    print(r)
    if r['seeds'] != 4: errs.append(f"starter seeds {r['seeds']} (want 2 carrot + 2 hay)")
    if r['giftTreat'] != 2: errs.append(f"first_pet should also give 2 treats, gave {r['giftTreat']}")
    if r['bottles'] != 3: errs.append(f"starter should get 3 growth bottles, got {r['bottles']}")
    if not r['okB'] or r['boost'] != 350: errs.append(f"bottle should add 100 on top of the daily 250 (got {r['boost']})")
    if r['adultB']: errs.append('bottle worked on an adult')
    if r['capped'] != 250: errs.append(f"daily growth cap: grew {r['capped']} in one day (want 250)")
    if r['prices'] != [400, 750, 1100, 1550, 2100]: errs.append(f"adopt prices {r['prices']}")
    if r['first'] != 60: errs.append(f"first_pet prize {r['first']} (want 60)")
    if r['day'] != 260: errs.append(f"hour_1 + hour_24 prizes {r['day']} (want 60 + 200)")
    if abs(r['hen1'] - 12) > 0.1: errs.append(f"hen alone should lay every 12h, got {r['hen1']:.1f}")
    if not (r['hen9'] > r['hen1'] * 1.4): errs.append(f"crowded home not slower ({r['hen9']:.1f}h)")
    # 摸摸上限：還沒到上限 → 摸了會加感情；今天已經摸到上限 → 再摸不會加
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,stay:true}})")
    gains = []
    for used in (0, 40):
        sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','baby');s.active='shiba';s.checkin.last=S.today();s.daily={{d:S.today(),rub:{used},min:0,acc:0}};s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(1800)
        love0 = sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.owned.shiba.love||0)")
        v = pg.evaluate(ST).split(); x, y = map(float, v[-1].split(','))
        pg.mouse.move(x, y - 12); pg.mouse.down()
        for k in range(60): pg.mouse.move(x + (14 if k % 2 else -14), y - 12, steps=3); pg.wait_for_timeout(30)
        pg.mouse.up(); pg.wait_for_timeout(800)
        love1 = sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.owned.shiba.love||0)")
        gains.append(love1 - love0); pg.close()
    print('affection from the same rubbing: below cap', gains[0], 'at cap', gains[1])
    if gains[0] < 1: errs.append('rubbing gave no affection even below the cap (test did not hit the pet?)')
    if gains[1] > 0.5: errs.append('rubbing past the daily cap still gave affection')
    print(errs)
