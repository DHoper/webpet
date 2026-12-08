"""商店截圖 1280×800（第二版）：每張自己的底色和主題，左邊標題＋標籤，右邊瀏覽器框裡的實際畫面，動物放大特寫。
python3 tests/store_shots2.py  → docs/store/1.png ～ 5.png"""
import os, tempfile, base64, json
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); ext = os.path.join(here, "..", "extension"); outd = os.path.join(here, "..", "docs", "store")
os.makedirs(outd, exist_ok=True)
B64 = lambda b: 'data:image/png;base64,' + base64.b64encode(b).decode()

def setup(sw, js):
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();" + js + "for(const a of WEBPET_ACHIEVEMENTS)s.ach[a.id]=1;s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
def pet_xy(pg):
    m, a, xy = pg.evaluate("document.querySelector('body > div:last-child').dataset.state").split(); x, y = map(int, xy.split(',')); return m, a, x, y
def wait_idle(pg):
    for _ in range(40):
        m, a, x, y = pet_xy(pg)
        if m == 'free' and a in ('idle', 'sit', 'sitidle'): return x, y
        pg.wait_for_timeout(250)
    return x, y
def popup(c, eid, tab, js_after='', h=600, scroll=None):
    pp = c.new_page(); pp.set_viewport_size({'width': 380, 'height': h}); pp.goto(f"chrome-extension://{eid}/popup.html"); pp.wait_for_timeout(1000)
    pp.evaluate(f"document.querySelectorAll('.sheet').forEach(x=>x.remove());goTab('{tab}')"); pp.wait_for_timeout(700)
    if js_after: pp.evaluate(js_after); pp.wait_for_timeout(500)
    if scroll: pp.evaluate(scroll); pp.wait_for_timeout(300)
    b = pp.screenshot(); pp.close(); return B64(b)

# ---------- 版面 ----------
CSS = """
*{box-sizing:border-box;margin:0}
body{width:1280px;height:800px;overflow:hidden;font-family:'Noto Sans CJK TC',sans-serif;position:relative}
.bg{position:absolute;inset:0}
.dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.55) 2px,transparent 2.5px);background-size:28px 28px;opacity:.6}
.copy{position:absolute;left:64px;top:0;bottom:0;width:400px;display:flex;flex-direction:column;justify-content:center;gap:18px;z-index:3}
.tag{align-self:flex-start;font:700 15px/1 'Noto Sans CJK TC';letter-spacing:.12em;padding:9px 14px 8px;border-radius:999px;background:rgba(255,255,255,.75);color:var(--ink)}
h1{font:900 52px/1.18 'Noto Sans CJK TC';color:var(--ink);letter-spacing:.01em}
p.sub{font:500 20px/1.6 'Noto Sans CJK TC';color:var(--ink);opacity:.8}
.chips{display:flex;flex-wrap:wrap;gap:10px;margin-top:6px}
.chip{display:flex;align-items:center;gap:8px;padding:8px 14px 8px 8px;border-radius:14px;background:#fff;box-shadow:0 3px 0 rgba(51,48,90,.12);font:700 16px/1 'Noto Sans CJK TC';color:#33305A}
.chip img{width:30px;height:30px;image-rendering:pixelated}
.win{position:absolute;border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 24px 60px rgba(40,30,80,.28),0 0 0 1px rgba(0,0,0,.06);z-index:2}
.win .bar{height:34px;background:#EDEBF3;display:flex;align-items:center;gap:7px;padding:0 14px}
.win .bar i{width:11px;height:11px;border-radius:50%;background:#D6D2E3}
.win .bar i:nth-child(1){background:#F28B82}.win .bar i:nth-child(2){background:#F6C26B}.win .bar i:nth-child(3){background:#8BD48E}
.win .bar u{margin-left:14px;flex:1;height:20px;border-radius:10px;background:#fff;text-decoration:none;font:12px/20px 'Noto Sans CJK TC';color:#9a97ad;padding-left:12px}
.win img.shot{display:block;width:100%}
.pop{position:absolute;border-radius:16px;overflow:hidden;box-shadow:0 24px 60px rgba(40,30,80,.3),0 0 0 1px rgba(0,0,0,.06);z-index:4;background:#fff}
.pop img{display:block;width:100%}
.zoom{position:absolute;border-radius:50%;overflow:hidden;border:6px solid #fff;box-shadow:0 14px 34px rgba(40,30,80,.3);z-index:5;background:#fff}
.zoom img{position:absolute;image-rendering:pixelated}
.card{position:absolute;border-radius:16px;overflow:hidden;background:#fff;box-shadow:0 18px 44px rgba(40,30,80,.26);z-index:3}
.card img{display:block;width:100%}
.card b{position:absolute;left:12px;bottom:12px;font:700 15px/1 'Noto Sans CJK TC';padding:8px 12px 7px;border-radius:10px;background:rgba(51,48,90,.86);color:#fff}
"""
def page(bg, ink, body):
    return f"<!doctype html><html><head><meta charset=utf-8><style>{CSS}</style></head><body style='--ink:{ink}'><div class=bg style='background:{bg}'></div><div class=dots></div>{body}</body></html>"
def copy(tag, h1, sub, chips):
    ch = ''.join(f"<span class=chip><img src='{ic}'>{t}</span>" for ic, t in chips)
    return f"<div class=copy><span class=tag>{tag}</span><h1>{h1}</h1><p class=sub>{sub}</p><div class=chips>{ch}</div></div>"
def win(shot, x, y, w, url):
    return f"<div class=win style='left:{x}px;top:{y}px;width:{w}px'><div class=bar><i></i><i></i><i></i><u>{url}</u></div><img class=shot src='{shot}'></div>"
def zoom(shot, sw, sh, cx, cy, k, x, y, d):
    """把截圖（sw×sh，CSS px 座標）以 cx,cy 為中心放大 k 倍，裝在直徑 d 的圓裡"""
    return f"<div class=zoom style='left:{x}px;top:{y}px;width:{d}px;height:{d}px'><img src='{shot}' style='width:{sw*k}px;height:{sh*k}px;left:{d/2-cx*k}px;top:{d/2-cy*k}px'></div>"

def ICON(name):
    with open(os.path.join(ext, 'sprites', 'items', name + '.png'), 'rb') as f: return B64(f.read())
def FRAME(unit, anim='idle', col=0):
    import io, json
    from PIL import Image
    a = json.load(open(os.path.join(ext, 'sprites', 'atlas.json'))); cell = a['cell']; row = a['anims'].index(anim)
    im = Image.open(os.path.join(ext, 'sprites', unit + '.png')).convert('RGBA').crop((col * cell, row * cell, col * cell + cell, row * cell + cell))
    im = im.crop(im.getbbox()); b = io.BytesIO(); im.save(b, 'PNG'); return B64(b.getvalue())
def SPR(path):
    with open(os.path.join(ext, 'sprites', path), 'rb') as f: return B64(f.read())

with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False, device_scale_factor=2,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1280, "height": 800})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker'); eid = sw.url.split('/')[2]
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'l'}})")
    raw = {}
    # 1 摸摸（部落格）
    setup(sw, "s.owned.shiba=S.newPet('shiba','adult');s.owned.shiba.nick='阿柴';s.active='shiba';")
    pg = c.new_page(); pg.goto("http://127.0.0.1:8794/store_room.html"); pg.wait_for_timeout(3000)
    x, y = wait_idle(pg)
    pg.mouse.move(x, y - 40); pg.mouse.down()
    for k in range(26): pg.mouse.move(x + (22 if k % 2 else -22), y - 40, steps=3); pg.wait_for_timeout(45)
    raw['rub'] = (B64(pg.screenshot()), x, y - 40); pg.mouse.up(); pg.close()
    # 2 釣魚（海邊文章）
    setup(sw, "s.owned.cat_calico=S.newPet('cat_calico','adult');s.active='cat_calico';const n=Date.now();s.angle={where:'pond',cast:true,u:0.55,t0:n-42*60e3,last:n,got:[{sp:'fi01',cm:24},{sp:'fi03',cm:18},{sp:'fi09',cm:38},{sp:'fi05',cm:12},{sp:'fi02',cm:51}],lost:0,bite:{sp:'fi10',cm:48,until:n+60e3},lucky:false,min:false};")
    pg = c.new_page(); pg.goto("http://127.0.0.1:8794/store_beach.html"); pg.wait_for_timeout(5000)
    raw['fish'] = B64(pg.screenshot()); pg.close()
    # 3 家：一群動物
    setup(sw, "for (const id of ['cat_grey','shiba','hen','cow','cockatiel','capy','rabbit','redpanda']) if(WEBPET_CATALOG[id]) s.owned[id]=S.newPet(id,'adult');s.owned.cat_grey.nick='米米';s.owned.cow.home={t:Date.now(),n:1};s.friends={'cat_grey|shiba':60};s.active='cat_grey';s.coins=1680;")
    raw['home'] = popup(c, eid, 'pets')
    # 4 小舖
    setup(sw, "s.owned.shiba=S.newPet('shiba','adult');s.owned.hen=S.newPet('hen','adult');s.active='shiba';s.coins=3420;WEBPET_WORLD.ensure(s);s.market.rep=60;const SR=WEBPET_STORE,T=SR.ensure(s);T.lvxp=260;T.up.shelf=1;SR.ensure(s);T.served=40;T.rep=78;T.decor='pink';T.decors={pink:1};T.open=true;T.last=Date.now();[['g_soda'],['pudding'],['cheese'],['milk'],['g_cookie'],['g_cone']].forEach(([k],i)=>{T.shelf[i]={k,n:4+i,price:SR.ref(s,k)||60,cost:0}});const n=Date.now();T.q=[{id:'a',who:'berry',items:[{k:'pudding',price:88,w:'shelf',cost:0,exp:0,fav:true}],at:n},{id:'b',who:'wheat',items:[{k:'cheese',price:96,w:'shelf',cost:0,exp:0},{k:'milk',price:40,w:'shelf',cost:0,exp:0}],at:n},{id:'c',who:'star',items:[{k:'g_cone',price:70,w:'shelf',cost:0,exp:0}],at:n}];T.folk.star={v:20,fav:9};T.orders=[{id:'o1',who:'peach',k:'egg',n:3,price:54,fame:5,until:n+5*3600e3},{id:'o2',who:'cocoa',k:'jam',n:1,price:180,fame:8,until:n+9*3600e3}];s.inv.egg=4;")
    raw['store'] = popup(c, eid, 'store', h=640, scroll="document.querySelector('#st-counter').scrollIntoView({block:'start'});window.scrollBy(0,-120)")
    # 5 魚缸（筆記頁）＋挖礦、農場
    setup(sw, "s.owned.capy=S.newPet('capy','adult');s.active='capy';s.inv.tank=1;s.inv.tankup=1;const n=Date.now();s.fish.tank=[{id:1,sp:'fi10',cm:52,at:n,inTank:n},{id:2,sp:'fi10',cm:44,at:n,inTank:n,hue:200},{id:3,sp:'fi23',cm:10,at:n,inTank:n},{id:4,sp:'fi02',cm:40,at:n,inTank:n},{id:5,sp:'fi02',cm:14,at:n,inTank:n,fry:true}];s.fish.fedAt=n;s.fish.decorOwned={castle:1,coral:1,helmet:1,chest:1};s.fish.decor=[{k:'castle',x:.12},{k:'helmet',x:.5},{k:'coral',x:.88},{k:'chest',x:.68}];")
    pg = c.new_page(); pg.goto("http://127.0.0.1:8794/store_snow.html"); pg.wait_for_timeout(2500)
    sw.evaluate("chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'tank'}).catch(()=>0))))"); pg.wait_for_timeout(3000)
    raw['tank'] = (B64(pg.screenshot()), None); pg.close()
    setup(sw, "s.owned.dachshund=S.newPet('dachshund','adult');s.active='dachshund';s.gear={scraper:true,lamp:true};s.inv.bomb=2;WEBPET_WORLD.ensure(s);const EX=WEBPET_EXPLORE,e=EX.ensure(s);e.energy=999;for(let k=0;k<2;k++){for(let n=0;n<400&&!EX.ladderOpen(s);n++){for(let i=0;i<35;i++){if(EX.diggable(s,i)){EX.dig(s,i);break;}}}EX.descend(s)}for(let n=0;n<6;n++){for(let i=0;i<35;i++){if(EX.diggable(s,i)){EX.dig(s,i);EX.dig(s,i);EX.dig(s,i);break;}}}e.energy=7;")
    raw['dig'] = popup(c, eid, 'dig', h=560)
    setup(sw, "s.owned.cow=S.newPet('cow','adult');s.owned.hen=S.newPet('hen','adult');s.active='cow';WEBPET_WORLD.ensure(s);s.market.rep=60;s.inv.seed_carrot=4;s.inv.seed_tomato=3;const W=WEBPET_WORLD,now=Date.now();const ks=['carrot','tomato','cabbage','corn','strawberry','sweetpotato'];(s.farm.plots||[]).forEach((pl,i)=>{const k=ks[i%ks.length];Object.assign(pl,{crop:k,at:now-(i%3)*6*3600e3-3600e3,water:now,stage:i%3})});")
    raw['farm'] = popup(c, eid, 'farm', h=560)

    # ---------- 組版 ----------
    slides = []
    shot, px, py = raw['rub']
    slides.append(page('linear-gradient(135deg,#FFE3D3,#FFC9C9)', '#5A2E3A',
        copy('網頁寵物', '像素小動物<br>住在你的網頁上', '散步、發呆、跳上網頁的方塊，追你的游標。按住來回搓，牠就冒愛心。',
             [(FRAME('shiba'), '23 種動物'), (ICON('heart'), '摸摸・餵食・洗澡'), (ICON('treat'), '從寶寶養大')])
        + win(shot, 500, 92, 740, 'walk-diary.tw/desk') + zoom(shot, 1280, 800, px, py + 4, 1.6, 520 if px > 640 else 960, 450, 270)))
    slides.append(page('linear-gradient(135deg,#D3EEFF,#B6DDF7)', '#1E3E5C',
        copy('垂釣', '在網頁角落<br>釣一下魚', '拉住竿子往後甩，上鉤時按住收線，看拉力別讓線斷。收完自動再甩，縮小也照樣釣。',
             [(ICON('fish'), '29 種魚'), (ICON('worm') if os.path.exists(os.path.join(ext,'sprites','items','worm.png')) else ICON('fish'), '蚯蚓・假餌'), (ICON('coin'), '每週釣魚大賽')])
        + win(raw['fish'], 500, 92, 740, 'walk-diary.tw/beach') + zoom(raw['fish'], 1280, 800, 1120, 715, 1.5, 520, 450, 300)))
    slides.append(page('linear-gradient(135deg,#E2F5DF,#C4E8C1)', '#24452B',
        copy('一起住', '大家都住在家裡', '取名、照顧、看牠們變成好朋友。長大後會自己生產牛奶、雞蛋、羊毛和禮物。',
             [(ICON('milk'), '在家會生產'), (ICON('egg'), '寶寶 → 成年'), (ICON('heart'), '好朋友')])
        + f"<div class=pop style='left:640px;top:60px;width:400px'><img src='{raw['home']}'></div>"
        + ''.join(f"<img src='{FRAME(u, a)}' style='position:absolute;left:{x}px;top:{y}px;width:{w}px;image-rendering:pixelated;z-index:6'>" for u, a, x, y, w in [('cow', 'idle', 1060, 560, 170), ('hen', 'idle', 560, 640, 90), ('capy', 'sit', 1080, 140, 120)])))
    slides.append(page('linear-gradient(135deg,#FFEFC8,#FFD9A0)', '#5A3A12',
        copy('點點小舖', '開一間<br>自己的小舖', '跟批發商進貨、定價、看今天的行情。點點族上門結帳、下預訂，熟客還會給小費。',
             [(ICON('g_soda') if os.path.exists(os.path.join(ext,'sprites','items','g_soda.png')) else ICON('coin'), '31 種商品'), (SPR('folk/berry.png'), '8 位點點族'), (ICON('coin'), '行情每天變')])
        + f"<div class=pop style='left:660px;top:50px;width:400px'><img src='{raw['store']}'></div>"
        + ''.join(f"<img src='{SPR('folk/' + w + '.png')}' style='position:absolute;left:{x}px;top:{y}px;width:96px;image-rendering:pixelated;z-index:6'>" for w, x, y in [('star', 1090, 600), ('peach', 560, 640)])))
    tank, _ = raw['tank']
    slides.append(page('linear-gradient(135deg,#E9E2FF,#D2C6F7)', '#2F2A5A',
        copy('還有更多', '養魚・挖礦<br>種田', '魚缸會生魚苗、偶爾色變；礦坑一層層往下挖寶石和化石；農場種 24 種作物、做料理。',
             [(ICON('gem_ruby'), '30 種寶石'), (ICON('fo_ammonite') if os.path.exists(os.path.join(ext,'sprites','items','fo_ammonite.png')) else ICON('gem_opal'), '16 種化石'), (ICON('carrot'), '24 種作物')])
        + win(tank, 560, 40, 660, 'walk-diary.tw/snow')
        + f"<div class=card style='left:490px;top:450px;width:330px;height:320px'><img src='{raw['dig']}' style='margin-top:-70px'><b>挖礦</b></div>"
        + f"<div class=card style='left:850px;top:450px;width:390px;height:320px'><img src='{raw['farm']}' style='margin-top:-150px'><b>農場</b></div>"))
    pg = c.new_page(); pg.set_viewport_size({'width': 1280, 'height': 800})
    for i, html in enumerate(slides, 1):
        pg.set_content(html); pg.wait_for_timeout(500)
        pg.screenshot(path=f'{outd}/{i}.png')
        from PIL import Image   # 商店要剛好 1280×800
        Image.open(f'{outd}/{i}.png').convert('RGB').resize((1280, 800), Image.LANCZOS).save(f'{outd}/{i}.png')
    print('done')
