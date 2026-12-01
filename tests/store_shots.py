"""商店截圖（1280×800）和宣傳圖（440×280）：在 demo.html 上擺好情境、加說明條，存到 docs/store/。"""
import os, tempfile, base64, time
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); ext = os.path.join(here, "..", "extension"); outd = os.path.join(here, "..", "docs", "store")
CAP = """(([t, s, side]) => { document.getElementById('cap')?.remove(); const d = document.createElement('div'); d.id = 'cap';
  d.style.cssText = `position:fixed;${side}:40px;top:470px;z-index:1;background:#33305A;color:#fff;border-radius:18px;padding:18px 26px 16px;font:700 30px/1.3 'Noto Sans CJK TC',sans-serif;box-shadow:0 6px 0 rgba(51,48,90,.2)`;
  d.innerHTML = `${t}<div style="font:500 17px/1.5 'Noto Sans CJK TC',sans-serif;color:#E8E4FF;margin-top:4px">${s}</div>`; document.body.appendChild(d); })"""
def setup(sw, js):
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();" + js + "for(const a of WEBPET_ACHIEVEMENTS)s.ach[a.id]=1;s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
def st(pg):
    m, a, xy = pg.evaluate("document.querySelector('body > div:last-child').dataset.state").split(); x, y = map(int, xy.split(',')); return m, a, x, y
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1280, "height": 800})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker'); eid = sw.url.split('/')[2]
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'l'}})")
    # 1 摸摸
    setup(sw, "s.owned.shiba=S.newPet('shiba','adult');s.owned.shiba.nick='阿柴';s.active='shiba';")
    pg = c.new_page(); pg.goto("http://127.0.0.1:8794/demo.html"); pg.wait_for_timeout(3000)
    sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'trick',name:'nap'}).catch(()=>0))))") if False else None
    for _ in range(30):
        m, a, x, y = st(pg)
        if m == 'free' and a in ('idle', 'sit', 'sitidle'): break
        pg.wait_for_timeout(300)
    pg.mouse.move(x, y - 40); pg.mouse.down()
    for k in range(26): pg.mouse.move(x + (22 if k % 2 else -22), y - 40, steps=3); pg.wait_for_timeout(45)
    pg.evaluate(CAP, ['按住搓揉就是摸摸', '像素小動物住在你瀏覽的網頁上', 'right'])
    pg.screenshot(path=f'{outd}/1.png'); pg.mouse.up(); pg.close()
    # 2 垂釣
    setup(sw, "s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';const n=Date.now();s.angle={where:'pond',cast:true,u:0.55,t0:n-42*60e3,last:n,got:[{sp:'fi01',cm:24},{sp:'fi03',cm:18},{sp:'fi09',cm:38},{sp:'fi05',cm:12},{sp:'fi02',cm:51}],lost:0,bite:{sp:'fi10',cm:48,until:n+60e3},lucky:false,min:false};")
    pg = c.new_page(); pg.goto("http://127.0.0.1:8794/demo.html"); pg.wait_for_timeout(5000)
    pg.evaluate(CAP, ['拉住竿子往後甩', '魚上鉤時按住竿子收線，看拉力別讓線斷', 'left'])
    pg.screenshot(path=f'{outd}/2.png'); pg.close()
    # 3 小視窗（家）
    setup(sw, "for (const id of ['cat_grey','shiba','hen','cow','cockatiel','capy']) s.owned[id]=S.newPet(id,'adult');s.owned.cat_grey.nick='米米';s.owned.cow.home={t:Date.now(),n:1};s.friends={'cat_grey|shiba':60};s.active='cat_grey';s.coins=1680;")
    pp = c.new_page(); pp.set_viewport_size({'width': 380, 'height': 640}); pp.goto(f"chrome-extension://{eid}/popup.html"); pp.wait_for_timeout(1200)
    pop = base64.b64encode(pp.screenshot()).decode(); pp.close()
    pg = c.new_page(); pg.goto("http://127.0.0.1:8794/demo.html"); pg.wait_for_timeout(3000)
    pg.evaluate("(src)=>{const i=document.createElement('img');i.src='data:image/png;base64,'+src;i.style.cssText='position:fixed;right:60px;top:40px;width:380px;border-radius:10px;box-shadow:0 12px 40px rgba(51,48,90,.35);z-index:2';document.body.appendChild(i)}", pop)
    pg.evaluate(CAP, ['大家都住在家裡', '點縮圖切換、取名、照顧；長大會自己生產', 'left'])
    pg.evaluate("document.getElementById('cap').style.top='560px'")
    pg.wait_for_timeout(400); pg.screenshot(path=f'{outd}/3.png'); pg.close()
    # 4 魚缸
    setup(sw, "s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.inv.tank=1;s.inv.tankup=1;const n=Date.now();s.fish.tank=[{id:1,sp:'fi10',cm:52,at:n,inTank:n},{id:2,sp:'fi10',cm:44,at:n,inTank:n,hue:200},{id:3,sp:'fi23',cm:10,at:n,inTank:n},{id:4,sp:'fi02',cm:40,at:n,inTank:n},{id:5,sp:'fi02',cm:14,at:n,inTank:n,fry:true}];s.fish.fedAt=n;s.fish.decorOwned={castle:1,coral:1,helmet:1,chest:1};s.fish.decor=[{k:'castle',x:.12},{k:'helmet',x:.5},{k:'coral',x:.88},{k:'chest',x:.68}];")
    pg = c.new_page(); pg.goto("http://127.0.0.1:8794/demo.html"); pg.wait_for_timeout(2500)
    side = 'left' if st(pg)[2] < 640 else 'right'   # 魚缸開在寵物（打開那一刻）的另一邊：說明條放寵物這邊
    sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'tank'}).catch(()=>0))))"); pg.wait_for_timeout(3000)
    pg.evaluate(CAP, ['養魚、生魚苗、擺裝飾', '同種兩條會生魚苗，偶爾還會色變', side])
    pg.evaluate("document.getElementById('cap').style.top='180px'")
    pg.screenshot(path=f'{outd}/4.png'); pg.close()
    # 5 挖掘（小視窗）
    setup(sw, "s.owned.dachshund=S.newPet('dachshund','adult');s.active='dachshund';s.gear={scraper:true,lamp:true};s.inv.bomb=2;s.inv.rough_l=3;s.inv.fo_ammonite=1;WEBPET_WORLD.ensure(s);const EX=WEBPET_EXPLORE,e=EX.ensure(s);e.energy=999;for(let k=0;k<2;k++){for(let n=0;n<400&&!EX.ladderOpen(s);n++){for(let i=0;i<35;i++){if(EX.diggable(s,i)){EX.dig(s,i);break;}}}EX.descend(s)}for(let n=0;n<6;n++){for(let i=0;i<35;i++){if(EX.diggable(s,i)){EX.dig(s,i);EX.dig(s,i);EX.dig(s,i);break;}}}e.energy=7;")
    pp = c.new_page(); pp.set_viewport_size({'width': 380, 'height': 600}); pp.goto(f"chrome-extension://{eid}/popup.html"); pp.wait_for_timeout(900)
    pp.evaluate("goTab('dig')"); pp.wait_for_timeout(900)
    pop = base64.b64encode(pp.screenshot()).decode(); pp.close()
    pg = c.new_page(); pg.goto("http://127.0.0.1:8794/demo.html"); pg.wait_for_timeout(3000)
    pg.evaluate("(src)=>{const i=document.createElement('img');i.src='data:image/png;base64,'+src;i.style.cssText='position:fixed;right:60px;top:40px;width:380px;border-radius:10px;box-shadow:0 12px 40px rgba(51,48,90,.35);z-index:2';document.body.appendChild(i)}", pop)
    pg.evaluate(CAP, ['每天一座礦坑', '挖到梯子就往下一層，越深寶石越好，還有化石', 'left'])
    pg.evaluate("document.getElementById('cap').style.top='560px'")
    pg.wait_for_timeout(400); pg.screenshot(path=f'{outd}/5.png'); pg.close()
    # 宣傳圖
    setup(sw, "s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';")
    pg = c.new_page(); pg.set_viewport_size({'width': 440, 'height': 280})
    pg.goto("http://127.0.0.1:8794/demo.html"); pg.wait_for_timeout(500)
    pg.evaluate("document.querySelector('header').remove();document.querySelector('main').remove();document.body.insertAdjacentHTML('afterbegin','<div style=\"position:fixed;inset:0;background:linear-gradient(#DCEBFF 0 70%,#A6DDB4 70%)\"></div><div style=\"position:fixed;left:28px;top:34px;font:800 46px/1.1 Noto Sans CJK TC,sans-serif;color:#33305A\">網頁寵物</div><div style=\"position:fixed;left:30px;top:96px;font:500 17px/1.5 Noto Sans CJK TC,sans-serif;color:#4a4670\">住在網頁上的像素小動物</div>')")
    pg.wait_for_timeout(2500)
    for _ in range(40):   # 等寵物走到中間偏右、站著或坐著
        m, a, x, y = st(pg)
        if 200 < x < 360 and a in ('idle', 'sit', 'sitidle', 'walk'): break
        pg.wait_for_timeout(400)
    pg.screenshot(path=f'{outd}/promo-440.png'); pg.close()
    print('done')
