"""小視窗亂點：老手存檔，隨機點看得到、能按的按鈕 N 次，抓錯誤。"""
import os, tempfile, random, sys
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
N = int(sys.argv[1]) if len(sys.argv) > 1 else 300
random.seed(int(sys.argv[2]) if len(sys.argv) > 2 else 1)
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker'); eid = sw.url.split('/')[2]
    sw.evaluate("""(()=>{const S=WEBPET_STATE,s=S.fresh();for (const id of ['cat_grey','shiba','hen','cow','sheep','cockatiel','penguin']) s.owned[id]=S.newPet(id,'adult');
      s.owned.cat_calico=S.newPet('cat_calico','baby');s.active='cat_grey';s.coins=99999;s.inv={...s.inv,tank:1,seed_carrot:5,seed_corn:3,carrot:9,egg:6,milk:3,wool:2,fertilizer:3,salad:2,pudding:2};
      for (const [sp,cm] of [['fi01',20],['fi02',50],['fi10',40],['fi15',30],['fi03',12]]) S.catchFish(s,sp,cm);
      s.fish.tank=[{id:9,sp:'fi02',cm:45,at:1,inTank:1},{id:8,sp:'fi02',cm:40,at:1,inTank:1}];s.checkin.last=S.today();s._w='t';return chrome.storage.local.set({webpet_state:s})})()""")
    pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('dialog', lambda d: d.dismiss())
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    clicks = 0
    for i in range(N):
        if i % 25 == 0:
            pg.evaluate(f"goTab('{random.choice(['pets','bag','shop','farm','tank','craft','dig','fish','trip','dex','book','ach','focus','todo','settings'])}')")
        els = pg.evaluate("""(()=>{const out=[];document.querySelectorAll('button:not([disabled]):not([aria-disabled="true"]),[role=button],canvas#dig-cv').forEach((e,i)=>{const r=e.getBoundingClientRect();if(r.width>4&&r.height>4&&r.bottom>0&&r.top<innerHeight&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]')&&!['bk-export','share-dl','share-copy'].includes(e.id))out.push([r.left+r.width/2,r.top+r.height/2,e.id||e.className]);});return out})()""")
        if not els: continue
        x, y, name = random.choice(els)
        try: pg.mouse.click(x, y); clicks += 1
        except Exception: pass
        pg.wait_for_timeout(60)
        if random.random() < 0.1: pg.keyboard.press('Escape')
        if random.random() < 0.15: pg.mouse.wheel(0, random.choice([-400, 400]))
    print('clicks', clicks, 'ERR', errs[:5], len(errs))
